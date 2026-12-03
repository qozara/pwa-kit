import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AGENT_BRIDGE_EN } from './i18n.js';
import { detectAgentPlatform, getOrderedAgentChannels } from './platform.js';
import { buildAgentChannelPrompt } from './prompts.js';
import {
  AgentReplayStore,
  extractAgentEnvelope,
  isPlainObject,
  parseEnvelopeCandidate,
  validateActionPayload,
} from './protocol.js';
import type {
  AgentActionDescriptor,
  AgentBridgeLabels,
  AgentChannelId,
  AgentIngressSource,
  AgentPlatformInfo,
  ClipboardImportResult,
  QozaraAgentEnvelope,
} from './types.js';
import { registerWebMcpTools } from './webmcp.js';

export interface AgentBridgeContextValue {
  appId: string;
  appName: string;
  appUrl?: string;
  iosShortcutUrl?: string;
  actions: readonly AgentActionDescriptor[];
  platform: AgentPlatformInfo;
  orderedChannels: AgentChannelId[];
  labels: AgentBridgeLabels;
  isClipboardBridgeEnabled: boolean;
  setClipboardBridgeEnabled: (enabled: boolean) => void;
  isHandoffBannerVisible: boolean;
  dismissHandoffBanner: () => void;
  hasDeferredEnvelope: boolean;
  pasteFromClipboard: () => Promise<ClipboardImportResult>;
  flushDeferredEnvelopes: () => Promise<number>;
  runSampleAction: (actionName?: string) => Promise<boolean>;
  getChannelPrompt: (channel: Exclude<AgentChannelId, 'webmcp'>) => string;
}

const AgentBridgeContext = createContext<AgentBridgeContextValue | null>(null);

export interface AgentBridgeProviderProps {
  appId: string;
  appName: string;
  appUrl?: string;
  iosShortcutUrl?: string;
  actions: readonly AgentActionDescriptor[];
  labels?: Partial<AgentBridgeLabels>;
  shareParamNames?: {
    title?: string;
    text?: string;
    url?: string;
  };
  onInvalidCommand?: (reason: string, source: AgentIngressSource) => void;
  children: React.ReactNode;
}

const VALID_SOURCES = new Set<AgentIngressSource>([
  'url_hash',
  'share_target',
  'clipboard',
  'webmcp',
  'self_test',
]);

function getClipboardPrefKey(appId: string): string {
  return `qozara_agent_clipboard_enabled_${appId}`;
}

function getDeferredQueueKey(appId: string): string {
  return `qozara_agent_deferred_queue_${appId}`;
}

interface StoredDeferredItem {
  envelope: QozaraAgentEnvelope;
  source: AgentIngressSource;
}

function readDeferredQueue(appId: string): StoredDeferredItem[] {
  if (typeof sessionStorage === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(getDeferredQueueKey(appId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const validItems: StoredDeferredItem[] = [];
    for (const item of parsed) {
      if (!isPlainObject(item)) continue;
      const source = item.source as AgentIngressSource;
      if (!VALID_SOURCES.has(source)) continue;
      const envCheck = parseEnvelopeCandidate(item.envelope, appId);
      if (envCheck.ok) {
        validItems.push({ envelope: envCheck.envelope, source });
      }
    }
    return validItems;
  } catch {
    return [];
  }
}

function writeDeferredQueue(appId: string, items: StoredDeferredItem[]): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    if (items.length === 0) {
      sessionStorage.removeItem(getDeferredQueueKey(appId));
    } else {
      sessionStorage.setItem(getDeferredQueueKey(appId), JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function AgentBridgeProvider({
  appId,
  appName,
  appUrl,
  iosShortcutUrl,
  actions,
  labels: labelOverrides,
  shareParamNames,
  onInvalidCommand,
  children,
}: AgentBridgeProviderProps) {
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const onInvalidRef = useRef(onInvalidCommand);
  onInvalidRef.current = onInvalidCommand;

  const inFlightCmdIdsRef = useRef<Set<string>>(new Set());

  const replayStore = useMemo(
    () => new AgentReplayStore(`qozara_agent_consumed_${appId}_v1`, 50),
    [appId]
  );

  const titleParam = shareParamNames?.title ?? 'qozara_share_title';
  const textParam = shareParamNames?.text ?? 'qozara_share_text';
  const urlParam = shareParamNames?.url ?? 'qozara_share_url';

  const [platform, setPlatform] = useState<AgentPlatformInfo>(() => detectAgentPlatform());
  const [isClipboardBridgeEnabled, setIsClipboardBridgeEnabledState] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(getClipboardPrefKey(appId)) === 'true';
  });
  const [isHandoffBannerVisible, setIsHandoffBannerVisible] = useState<boolean>(false);
  const [hasDeferredEnvelope, setHasDeferredEnvelope] = useState<boolean>(
    () => readDeferredQueue(appId).length > 0
  );

  useEffect(() => {
    setPlatform((prev) => {
      const next = detectAgentPlatform();
      if (
        prev.kind === next.kind &&
        prev.isStandalone === next.isStandalone &&
        prev.supportsWebMcp === next.supportsWebMcp
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const mergedLabels = useMemo<AgentBridgeLabels>(
    () => ({ ...AGENT_BRIDGE_EN, ...labelOverrides }),
    [labelOverrides]
  );

  const setClipboardBridgeEnabled = useCallback(
    (enabled: boolean) => {
      setIsClipboardBridgeEnabledState(enabled);
      if (typeof localStorage !== 'undefined') {
        try {
          if (enabled) {
            localStorage.setItem(getClipboardPrefKey(appId), 'true');
          } else {
            localStorage.removeItem(getClipboardPrefKey(appId));
          }
        } catch {
          // Ignore storage errors
        }
      }
    },
    [appId]
  );

  const dispatchEnvelope = useCallback(
    async (
      envelope: QozaraAgentEnvelope,
      source: AgentIngressSource,
      skipReplayCheck = false
    ): Promise<'executed' | 'deferred' | 'replayed' | 'invalid'> => {
      if (!skipReplayCheck) {
        if (
          inFlightCmdIdsRef.current.has(envelope.cmdId) ||
          replayStore.hasConsumed(envelope.cmdId)
        ) {
          return 'replayed';
        }
      }

      const actionDesc = actionsRef.current.find((a) => a.name === envelope.action);
      if (!actionDesc) {
        onInvalidRef.current?.(`Unknown action "${envelope.action}"`, source);
        return 'invalid';
      }

      const validation = validateActionPayload(actionDesc.inputSchema, envelope.payload);
      if (!validation.valid) {
        onInvalidRef.current?.(validation.errors.join('; '), source);
        return 'invalid';
      }

      inFlightCmdIdsRef.current.add(envelope.cmdId);
      let wasDeferred = false;
      try {
        await actionDesc.execute(envelope.payload, {
          source,
          cmdId: envelope.cmdId,
          envelope,
          defer: () => {
            wasDeferred = true;
          },
        });
      } catch (err) {
        onInvalidRef.current?.(
          err instanceof Error ? err.message : 'Action execution failed',
          source
        );
        return 'invalid';
      } finally {
        inFlightCmdIdsRef.current.delete(envelope.cmdId);
      }

      if (wasDeferred) {
        const existing = readDeferredQueue(appId).filter(
          (item) => item.envelope.cmdId !== envelope.cmdId
        );
        existing.push({ envelope, source });
        writeDeferredQueue(appId, existing);
        setHasDeferredEnvelope(true);
        return 'deferred';
      }

      if (!skipReplayCheck) {
        replayStore.markConsumed(envelope.cmdId);
      }
      return 'executed';
    },
    [appId, replayStore]
  );

  const scrubCurrentUrl = useCallback(
    (options: { clearHash?: boolean; clearParams?: string[] }) => {
      if (typeof window === 'undefined') return;
      const url = new URL(window.location.href);
      let changed = false;

      if (options.clearHash && url.hash) {
        url.hash = '';
        changed = true;
      }
      if (options.clearParams) {
        for (const param of options.clearParams) {
          if (url.searchParams.has(param)) {
            url.searchParams.delete(param);
            changed = true;
          }
        }
      }

      if (changed) {
        const nextUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState(window.history.state, document.title, nextUrl);
      }
    },
    []
  );

  const inspectUrlIngress = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const hash = window.location.hash;
    if (hash && hash.includes('qozara_cmd=')) {
      const extracted = extractAgentEnvelope(hash, appId);
      scrubCurrentUrl({ clearHash: true });
      if (extracted.ok) {
        await dispatchEnvelope(extracted.envelope, 'url_hash');
      } else {
        onInvalidRef.current?.(extracted.reason, 'url_hash');
      }
    }

    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('qozara_handoff') === '1') {
      setIsHandoffBannerVisible(true);
      scrubCurrentUrl({ clearParams: ['qozara_handoff'] });
    }

    const sharedParts = [
      searchParams.get(textParam),
      searchParams.get(urlParam),
      searchParams.get(titleParam),
    ].filter((v): v is string => Boolean(v && v.trim()));

    if (sharedParts.length > 0) {
      const combinedShare = sharedParts.join('\n');
      scrubCurrentUrl({ clearParams: [titleParam, textParam, urlParam] });
      const extracted = extractAgentEnvelope(combinedShare, appId);
      if (extracted.ok) {
        await dispatchEnvelope(extracted.envelope, 'share_target');
      } else {
        onInvalidRef.current?.(extracted.reason, 'share_target');
      }
    }
  }, [appId, dispatchEnvelope, scrubCurrentUrl, textParam, titleParam, urlParam]);

  useEffect(() => {
    void inspectUrlIngress();
    if (typeof window === 'undefined') return;

    const onHashChange = () => {
      void inspectUrlIngress();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [inspectUrlIngress]);

  // Register WebMCP tools when supported
  useEffect(() => {
    const cleanupWebMcp = registerWebMcpTools(actions, async (actionName, payload) => {
      const envelope: QozaraAgentEnvelope = {
        v: 1,
        appId,
        cmdId: `webmcp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        action: actionName,
        payload,
      };
      const outcome = await dispatchEnvelope(envelope, 'webmcp', true);
      if (outcome === 'invalid') {
        return { ok: false, error: `Invalid payload for action ${actionName}` };
      }
      return { ok: true };
    });

    return cleanupWebMcp;
  }, [actions, appId, dispatchEnvelope]);

  const flushDeferredEnvelopes = useCallback(async (): Promise<number> => {
    const snapshot = readDeferredQueue(appId);
    if (snapshot.length === 0) {
      setHasDeferredEnvelope(false);
      return 0;
    }

    writeDeferredQueue(appId, []);
    let executedCount = 0;
    const retained: StoredDeferredItem[] = [];

    for (const item of snapshot) {
      const res = await dispatchEnvelope(item.envelope, item.source);
      if (res === 'executed') {
        executedCount += 1;
      } else if (res === 'invalid') {
        // Retain item if handler threw transiently unless schema itself is invalid
        const actionDesc = actionsRef.current.find((a) => a.name === item.envelope.action);
        if (
          actionDesc &&
          validateActionPayload(actionDesc.inputSchema, item.envelope.payload).valid
        ) {
          retained.push(item);
        }
      }
    }

    if (retained.length > 0) {
      const newlyDeferred = readDeferredQueue(appId);
      const merged = [...retained];
      for (const next of newlyDeferred) {
        if (!merged.some((m) => m.envelope.cmdId === next.envelope.cmdId)) {
          merged.push(next);
        }
      }
      writeDeferredQueue(appId, merged);
    }

    setHasDeferredEnvelope(readDeferredQueue(appId).length > 0);
    return executedCount;
  }, [appId, dispatchEnvelope]);

  const pasteFromClipboard = useCallback(async (): Promise<ClipboardImportResult> => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      return { status: 'permission_denied' };
    }

    let rawText = '';
    try {
      rawText = await navigator.clipboard.readText();
    } catch {
      return { status: 'permission_denied' };
    }

    if (!rawText || !rawText.trim()) {
      return { status: 'empty' };
    }

    const extracted = extractAgentEnvelope(rawText, appId);
    if (!extracted.ok) {
      return { status: 'invalid', reason: extracted.reason };
    }

    const outcome = await dispatchEnvelope(extracted.envelope, 'clipboard');
    if (outcome === 'replayed') {
      setIsHandoffBannerVisible(false);
      return { status: 'replayed', cmdId: extracted.envelope.cmdId };
    }
    if (outcome === 'invalid') {
      return { status: 'invalid', reason: 'schema_invalid' };
    }

    setIsHandoffBannerVisible(false);
    if (typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText('').catch(() => {});
    }

    return {
      status: outcome,
      action: extracted.envelope.action,
      cmdId: extracted.envelope.cmdId,
    };
  }, [appId, dispatchEnvelope]);

  const runSampleAction = useCallback(
    async (actionName?: string): Promise<boolean> => {
      const target = actionName
        ? actionsRef.current.find((a) => a.name === actionName)
        : actionsRef.current.find((a) => a.samplePayload !== undefined) ?? actionsRef.current[0];

      if (!target || !target.samplePayload) {
        return false;
      }

      const envelope: QozaraAgentEnvelope = {
        v: 1,
        appId,
        cmdId: `selftest-${Date.now()}`,
        action: target.name,
        payload: target.samplePayload,
      };
      const res = await dispatchEnvelope(envelope, 'self_test', true);
      return res === 'executed' || res === 'deferred';
    },
    [appId, dispatchEnvelope]
  );

  const getChannelPrompt = useCallback(
    (channel: Exclude<AgentChannelId, 'webmcp'>): string =>
      buildAgentChannelPrompt(channel, {
        appId,
        appName,
        appUrl,
        actions: actionsRef.current,
      }),
    [appId, appName, appUrl]
  );

  const orderedChannels = useMemo(() => getOrderedAgentChannels(platform), [platform]);

  const dismissHandoffBanner = useCallback(() => {
    setIsHandoffBannerVisible(false);
  }, []);

  const contextValue = useMemo<AgentBridgeContextValue>(
    () => ({
      appId,
      appName,
      appUrl,
      iosShortcutUrl,
      actions,
      platform,
      orderedChannels,
      labels: mergedLabels,
      isClipboardBridgeEnabled,
      setClipboardBridgeEnabled,
      isHandoffBannerVisible,
      dismissHandoffBanner,
      hasDeferredEnvelope,
      pasteFromClipboard,
      flushDeferredEnvelopes,
      runSampleAction,
      getChannelPrompt,
    }),
    [
      actions,
      appId,
      appName,
      appUrl,
      dismissHandoffBanner,
      flushDeferredEnvelopes,
      getChannelPrompt,
      hasDeferredEnvelope,
      iosShortcutUrl,
      isClipboardBridgeEnabled,
      isHandoffBannerVisible,
      mergedLabels,
      orderedChannels,
      pasteFromClipboard,
      platform,
      runSampleAction,
      setClipboardBridgeEnabled,
    ]
  );

  return <AgentBridgeContext.Provider value={contextValue}>{children}</AgentBridgeContext.Provider>;
}

export function useAgentBridge(): AgentBridgeContextValue {
  const ctx = useContext(AgentBridgeContext);
  if (!ctx) {
    throw new Error('useAgentBridge must be used within an <AgentBridgeProvider />');
  }
  return ctx;
}

export function useOptionalAgentBridge(): AgentBridgeContextValue | null {
  return useContext(AgentBridgeContext);
}

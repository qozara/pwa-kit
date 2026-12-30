import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AgentCommandDispatcher } from '../core/dispatcher.js';
import { extractAgentEnvelope } from '../core/extractor.js';
import { scrubUrlIngress } from '../core/url-ingress.js';
import { AgentDiagnosticsCollector } from '../diagnostics/logger.js';
import { AGENT_BRIDGE_EN, mergeAgentBridgeLabels } from '../i18n/index.js';
import {
  DEFAULT_ANDROID_SHARE_PARAMS,
  extractAndroidShareText,
  type AndroidShareParamNames,
} from '../platforms/android/android-share.js';
import { detectAgentPlatform, getOrderedAgentChannels } from '../platforms/detect.js';
import { inspectIosShortcutUrl } from '../platforms/ios/ios-adapter.js';
import { clearClipboardBestEffort, readClipboardTextSafely } from '../platforms/ios/ios-clipboard.js';
import { buildAgentChannelPrompt } from '../platforms/prompts.js';
import { registerWebMcpTools } from '../platforms/webmcp/webmcp-adapter.js';
import type { AgentBridgeLogger, AgentErrorCode } from '../types/diagnostics.js';
import type { AgentBridgeLabels, DeepPartial } from '../types/i18n.js';
import type {
  AgentChannelId,
  AgentPlatformInfo,
  ClipboardImportResult,
} from '../types/platform.js';
import type {
  AgentActionDescriptor,
  AgentDispatchResult,
  AgentIngressSource,
  AgentPromptOptions,
  QozaraAgentEnvelope,
} from '../types/protocol.js';

export type AgentIngressBannerState =
  | { kind: 'handoff' }
  | {
      kind: 'error' | 'warning';
      code: AgentErrorCode | 'COMMAND_REPLAYED';
      source: AgentIngressSource;
      message: string;
      details?: readonly string[];
    };

export interface AgentBridgeContextValue {
  appId: string;
  appName: string;
  appUrl?: string;
  isReady: boolean;
  iosShortcutUrl: string | null;
  actions: readonly AgentActionDescriptor[];
  platform: AgentPlatformInfo;
  orderedChannels: AgentChannelId[];
  labels: AgentBridgeLabels;
  diagnostics: AgentDiagnosticsCollector;
  isDiagnosticsEnabled: boolean;
  autoReadClipboard: boolean;
  isPasteButtonEnabled: boolean;
  setPasteButtonEnabled: (enabled: boolean) => void;
  activeBanner: AgentIngressBannerState | null;
  dismissBanner: () => void;
  hasDeferredEnvelope: boolean;
  pasteFromClipboard: () => Promise<ClipboardImportResult>;
  flushDeferredEnvelopes: () => Promise<number>;
  runSampleAction: (actionName?: string) => Promise<boolean>;
  getChannelPrompt: (channel: Exclude<AgentChannelId, 'webmcp'>) => string;
}

export const AgentBridgeContext = createContext<AgentBridgeContextValue | null>(null);

export interface AgentBridgeProviderProps {
  appId: string;
  appName: string;
  appUrl?: string;
  iosShortcutUrl?: string;
  actions: readonly AgentActionDescriptor[];
  /** Declarative readiness flag. Commands arriving while false are buffered and auto-flushed when true. */
  isReady?: boolean;
  /** Optional host context key (e.g., active group ID) so switching contexts allows re-processing the same command. */
  contextKey?: string;
  /** Automatically inspect the clipboard on mount, window focus, and visibilitychange. Defaults to true. */
  autoReadClipboard?: boolean;
  /** Default visibility for `<AgentPasteButton />` when no user preference is saved. Defaults to false (hidden). */
  defaultPasteButtonEnabled?: boolean;
  promptOptions?: AgentPromptOptions;
  labels?: DeepPartial<AgentBridgeLabels>;
  shareParamNames?: Partial<AndroidShareParamNames>;
  /** Enables ring-buffer capture for `<DiagnosticsDrawer />`. Defaults to false (zero render/memory overhead). */
  enableDiagnostics?: boolean;
  logger?: AgentBridgeLogger;
  onDispatchResult?: (result: AgentDispatchResult) => void;
  children: React.ReactNode;
}

function formatDispatchFailureBanner(
  res: Extract<AgentDispatchResult, { status: 'invalid' | 'replayed' }>,
  labels: AgentBridgeLabels,
  appName: string
): AgentIngressBannerState {
  if (res.status === 'replayed') {
    return {
      kind: 'warning',
      code: 'COMMAND_REPLAYED',
      source: res.source,
      message: labels.errors.replayedCommand,
    };
  }

  let message = labels.errors.malformedCommand;
  switch (res.code) {
    case 'APP_ID_MISMATCH':
      message = labels.errors.appMismatch
        .replace('{targetApp}', res.targetAppId ?? '?')
        .replace('{appName}', appName);
      break;
    case 'UNKNOWN_ACTION':
      message = labels.errors.unknownAction
        .replace('{action}', res.action ?? '?')
        .replace('{appName}', appName);
      break;
    case 'SCHEMA_VALIDATION_FAILED':
      message = labels.errors.schemaInvalid.replace('{appName}', appName);
      break;
    case 'ACTION_EXECUTION_FAILED':
      message = labels.errors.executionFailed;
      break;
    case 'PAYLOAD_TOO_LARGE':
      message = labels.errors.payloadTooLarge;
      break;
    default:
      message = labels.errors.malformedCommand;
  }

  const details =
    res.validationErrors && res.validationErrors.length > 0
      ? res.validationErrors
      : res.message
        ? [res.message]
        : undefined;

  return {
    kind: 'error',
    code: res.code,
    source: res.source,
    message,
    details,
  };
}

export function AgentBridgeProvider({
  appId,
  appName,
  appUrl,
  iosShortcutUrl: rawIosShortcutUrl,
  actions,
  isReady = true,
  contextKey,
  autoReadClipboard = true,
  defaultPasteButtonEnabled = false,
  promptOptions,
  labels: labelOverrides,
  shareParamNames,
  enableDiagnostics = false,
  logger,
  onDispatchResult,
  children,
}: AgentBridgeProviderProps) {
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const promptOptionsRef = useRef(promptOptions);
  promptOptionsRef.current = promptOptions;

  const onDispatchResultRef = useRef(onDispatchResult);
  onDispatchResultRef.current = onDispatchResult;

  const mergedLabels = useMemo<AgentBridgeLabels>(
    () => mergeAgentBridgeLabels(AGENT_BRIDGE_EN, labelOverrides),
    [labelOverrides]
  );
  const labelsRef = useRef(mergedLabels);
  labelsRef.current = mergedLabels;

  // Lazy per-appId refs guarantee single instance without disable-comment lint violations
  const instancesRef = useRef<{
    appId: string;
    diagnostics: AgentDiagnosticsCollector;
    dispatcher: AgentCommandDispatcher;
  } | null>(null);

  if (!instancesRef.current || instancesRef.current.appId !== appId) {
    const diagnostics = new AgentDiagnosticsCollector({
      captureHistory: enableDiagnostics,
      logger,
    });
    const dispatcher = new AgentCommandDispatcher({
      appId,
      actions,
      isReady,
      contextKey,
      diagnostics,
    });
    instancesRef.current = { appId, diagnostics, dispatcher };
  }

  const { diagnostics, dispatcher } = instancesRef.current;

  dispatcher.setActions(actions);
  dispatcher.setReady(isReady);
  dispatcher.setContextKey(contextKey);

  useEffect(() => {
    diagnostics.setCaptureHistory(enableDiagnostics);
  }, [diagnostics, enableDiagnostics]);

  useEffect(() => {
    diagnostics.setLogger(logger);
  }, [diagnostics, logger]);

  // Pure sanitization in render phase; unsafe URL diagnostics emitted post-render in useEffect
  const shortcutInspection = useMemo(
    () => inspectIosShortcutUrl(rawIosShortcutUrl),
    [rawIosShortcutUrl]
  );

  useEffect(() => {
    if (shortcutInspection.rejectedReason === 'unsupported_protocol') {
      diagnostics.emit({
        level: 'warn',
        code: 'UNSAFE_SHORTCUT_URL',
        message: `Blocked unsupported iOS shortcut URL protocol "${shortcutInspection.protocol}"`,
        details: {
          reason: shortcutInspection.rejectedReason,
          protocol: shortcutInspection.protocol ?? '',
        },
      });
    } else if (shortcutInspection.rejectedReason === 'malformed_url') {
      diagnostics.emit({
        level: 'warn',
        code: 'UNSAFE_SHORTCUT_URL',
        message: 'Blocked malformed iOS shortcut URL',
        details: { reason: shortcutInspection.rejectedReason },
      });
    }
  }, [
    diagnostics,
    rawIosShortcutUrl,
    shortcutInspection.protocol,
    shortcutInspection.rejectedReason,
  ]);

  const titleParam = shareParamNames?.title ?? DEFAULT_ANDROID_SHARE_PARAMS.title;
  const textParam = shareParamNames?.text ?? DEFAULT_ANDROID_SHARE_PARAMS.text;
  const urlParam = shareParamNames?.url ?? DEFAULT_ANDROID_SHARE_PARAMS.url;

  const [platform, setPlatform] = useState<AgentPlatformInfo>(() => detectAgentPlatform());
  const pasteBtnStorageKey = `qozara_agent_paste_btn_${appId}_v1`;
  const [isPasteButtonEnabled, setIsPasteButtonEnabledState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return defaultPasteButtonEnabled;
    try {
      const stored = window.localStorage.getItem(pasteBtnStorageKey);
      if (stored === 'true') return true;
      if (stored === 'false') return false;
    } catch {
      // Storage unavailable (private mode / restricted context)
    }
    return defaultPasteButtonEnabled;
  });

  useEffect(() => {
    if (typeof window === 'undefined') {
      setIsPasteButtonEnabledState(defaultPasteButtonEnabled);
      return;
    }
    try {
      const stored = window.localStorage.getItem(pasteBtnStorageKey);
      if (stored === 'true') {
        setIsPasteButtonEnabledState(true);
        return;
      }
      if (stored === 'false') {
        setIsPasteButtonEnabledState(false);
        return;
      }
    } catch {
      // Ignore storage read errors
    }
    setIsPasteButtonEnabledState(defaultPasteButtonEnabled);
  }, [pasteBtnStorageKey, defaultPasteButtonEnabled]);

  const setPasteButtonEnabled = useCallback(
    (enabled: boolean) => {
      setIsPasteButtonEnabledState(enabled);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(pasteBtnStorageKey, enabled ? 'true' : 'false');
        } catch {
          // Ignore storage write errors
        }
      }
    },
    [pasteBtnStorageKey]
  );

  const [activeBanner, setActiveBanner] = useState<AgentIngressBannerState | null>(null);
  const [hasDeferredEnvelope, setHasDeferredEnvelope] = useState<boolean>(() =>
    dispatcher.hasDeferred()
  );

  const inFlightAutoClipboardRef = useRef(false);
  const inFlightManualClipboardRef = useRef(false);
  const pendingAutoClipboardRetryRef = useRef(false);
  const autoRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastClipboardAttemptAtRef = useRef(Number.NEGATIVE_INFINITY);
  const lastIgnoredClipboardTextRef = useRef<string | null>(null);
  const lastEmptyLoggedRef = useRef(false);
  const hasWarnedAutoClipboardStatusRef = useRef<'unavailable' | 'permission_denied' | null>(null);

  useEffect(() => {
    lastIgnoredClipboardTextRef.current = null;
  }, [contextKey]);

  useEffect(() => {
    return () => {
      if (autoRetryTimerRef.current !== null) {
        clearTimeout(autoRetryTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setPlatform((prev) => {
      const next = detectAgentPlatform();
      if (
        prev.kind === next.kind &&
        prev.isStandalone === next.isStandalone &&
        prev.supportsWebMcp === next.supportsWebMcp &&
        prev.supportsClipboardRead === next.supportsClipboardRead &&
        prev.supportsClipboardWrite === next.supportsClipboardWrite
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const handleDispatchResult = useCallback(
    (result: AgentDispatchResult, surfaceBanner: boolean) => {
      setHasDeferredEnvelope(dispatcher.hasDeferred());
      onDispatchResultRef.current?.(result);

      if (surfaceBanner && (result.status === 'invalid' || result.status === 'replayed')) {
        setActiveBanner(formatDispatchFailureBanner(result, labelsRef.current, appName));
      }
    },
    [appName, dispatcher]
  );

  const inspectUrlIngress = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const hash = window.location.hash;
    if (hash && hash.includes('qozara_cmd=')) {
      scrubUrlIngress({ clearHash: true }, diagnostics);
      const result = await dispatcher.dispatchRawInput(hash, 'url_hash');
      handleDispatchResult(result, true);
    }

    const searchParams = new URLSearchParams(window.location.search);
    const queryCmd = searchParams.get('qozara_cmd');
    if (queryCmd) {
      scrubUrlIngress({ clearParams: ['qozara_cmd'] }, diagnostics);
      const rawQueryPayload = queryCmd.trim().startsWith('{')
        ? queryCmd
        : `#qozara_cmd=${encodeURIComponent(queryCmd)}`;
      const result = await dispatcher.dispatchRawInput(rawQueryPayload, 'url_hash');
      handleDispatchResult(result, true);
    }

    if (searchParams.get('qozara_handoff') === '1') {
      setActiveBanner({ kind: 'handoff' });
      scrubUrlIngress({ clearParams: ['qozara_handoff'] }, diagnostics);
    }

    const combinedShare = extractAndroidShareText(searchParams, {
      title: titleParam,
      text: textParam,
      url: urlParam,
    });
    if (combinedShare) {
      scrubUrlIngress({ clearParams: [titleParam, textParam, urlParam] }, diagnostics);
      const result = await dispatcher.dispatchRawInput(combinedShare, 'share_target');
      handleDispatchResult(result, true);
    }
  }, [diagnostics, dispatcher, handleDispatchResult, textParam, titleParam, urlParam]);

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

  // Declarative auto-flush whenever `isReady` transitions to true & forward flushed outcomes
  const flushDeferredEnvelopes = useCallback(async (): Promise<number> => {
    const results = await dispatcher.flushDeferredResults();
    for (const res of results) {
      handleDispatchResult(res, res.source !== 'clipboard');
    }
    setHasDeferredEnvelope(dispatcher.hasDeferred());
    return results.filter((r) => r.status === 'executed').length;
  }, [dispatcher, handleDispatchResult]);

  useEffect(() => {
    if (isReady && hasDeferredEnvelope) {
      void flushDeferredEnvelopes();
    }
  }, [flushDeferredEnvelopes, hasDeferredEnvelope, isReady]);

  // Register WebMCP tools when supported
  useEffect(() => {
    const cleanupWebMcp = registerWebMcpTools(
      actions,
      async (actionName, payload) => {
        const envelope: QozaraAgentEnvelope = {
          v: 1,
          appId,
          cmdId: `webmcp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          action: actionName,
          payload,
        };
        const result = await dispatcher.dispatchEnvelope(envelope, 'webmcp', true);
        handleDispatchResult(result, false);
        if (result.status === 'invalid') {
          return { ok: false, error: result.message };
        }
        return { ok: true };
      },
      diagnostics
    );

    return cleanupWebMcp;
  }, [actions, appId, diagnostics, dispatcher, handleDispatchResult]);

  const inspectClipboardIngress = useCallback(
    async (mode: 'auto' | 'manual'): Promise<ClipboardImportResult> => {
      if (mode === 'manual') {
        if (inFlightManualClipboardRef.current) {
          return { status: 'empty' };
        }
        inFlightManualClipboardRef.current = true;
      } else {
        if (inFlightAutoClipboardRef.current) {
          pendingAutoClipboardRetryRef.current = true;
          return { status: 'empty' };
        }

        const now = Date.now();
        if (now - lastClipboardAttemptAtRef.current < 400) {
          return { status: 'empty' };
        }
        inFlightAutoClipboardRef.current = true;
      }

      try {
        if (mode === 'auto' && hasWarnedAutoClipboardStatusRef.current === 'unavailable') {
          return { status: 'empty' };
        }

        // Always pass diagnostics so DiagnosticsDrawer records resume attempts; skipConsole suppresses repeat console noise
        const readRes = await readClipboardTextSafely(diagnostics, {
          skipConsole: mode === 'auto' && hasWarnedAutoClipboardStatusRef.current !== null,
          isIosAutoRead: mode === 'auto' && platform.isIos,
        });
        if (readRes.status === 'unavailable') {
          if (mode === 'auto') {
            hasWarnedAutoClipboardStatusRef.current = 'unavailable';
          }
          return { status: 'unavailable', message: readRes.message };
        }
        if (readRes.status === 'permission_denied') {
          if (mode === 'auto') {
            hasWarnedAutoClipboardStatusRef.current = 'permission_denied';
          }
          return { status: 'permission_denied', message: readRes.message };
        }
        hasWarnedAutoClipboardStatusRef.current = null;

        if (readRes.status === 'read_failed') {
          return {
            status: 'invalid',
            code: 'CLIPBOARD_READ_FAILED',
            message: readRes.message,
          };
        }

        lastClipboardAttemptAtRef.current = Date.now();

        if (readRes.status === 'empty') {
          lastIgnoredClipboardTextRef.current = null;
          if (mode === 'manual' || !lastEmptyLoggedRef.current) {
            diagnostics.emit({
              level: 'info',
              code: 'EMPTY_INPUT',
              source: 'clipboard',
              message: 'Clipboard is empty',
            });
            lastEmptyLoggedRef.current = true;
          }
          return { status: 'empty' };
        }

        lastEmptyLoggedRef.current = false;

        if (mode === 'auto' && lastIgnoredClipboardTextRef.current === readRes.text) {
          return { status: 'empty' };
        }

        const extracted = extractAgentEnvelope(readRes.text, appId);
        if (!extracted.ok && extracted.code === 'ENVELOPE_NOT_FOUND' && mode === 'auto') {
          lastIgnoredClipboardTextRef.current = readRes.text;
          diagnostics.emit({
            level: 'info',
            code: 'ENVELOPE_NOT_FOUND',
            source: 'clipboard',
            message: 'Clipboard text did not contain a Qozara command envelope',
            details: { length: readRes.text.length },
          });
          return { status: 'empty' };
        }

        // Explicit manual Paste always re-executes (bypasses passive replay store; in-flight lock still prevents double-tap stacking)
        const skipReplayCheck = mode === 'manual';
        const result = extracted.ok
          ? await dispatcher.dispatchEnvelope(extracted.envelope, 'clipboard', skipReplayCheck)
          : await dispatcher.dispatchRawInput(readRes.text, 'clipboard', skipReplayCheck);

        // Clipboard errors are logged to console and DiagnosticsDrawer without surfacing intrusive UI banners
        handleDispatchResult(result, false);

        if (result.status === 'replayed') {
          lastIgnoredClipboardTextRef.current = readRes.text;
          setActiveBanner((prev) => (prev?.kind === 'handoff' ? null : prev));
          return { status: 'replayed', cmdId: result.cmdId };
        }
        if (result.status === 'invalid') {
          if (mode === 'auto') {
            lastIgnoredClipboardTextRef.current = readRes.text;
          }
          return {
            status: 'invalid',
            code: result.code,
            message: result.message,
            targetAppId: result.targetAppId,
            validationErrors: result.validationErrors,
          };
        }

        lastIgnoredClipboardTextRef.current = null;
        setActiveBanner((prev) => (prev?.kind === 'handoff' ? null : prev));
        void clearClipboardBestEffort(diagnostics);

        return result.status === 'deferred'
          ? {
              status: 'deferred',
              action: result.action,
              cmdId: result.cmdId,
              reason: result.reason,
            }
          : { status: 'executed', action: result.action, cmdId: result.cmdId };
      } finally {
        if (mode === 'manual') {
          inFlightManualClipboardRef.current = false;
        } else {
          inFlightAutoClipboardRef.current = false;
          if (pendingAutoClipboardRetryRef.current) {
            pendingAutoClipboardRetryRef.current = false;
            if (autoRetryTimerRef.current !== null) {
              clearTimeout(autoRetryTimerRef.current);
            }
            autoRetryTimerRef.current = setTimeout(() => {
              autoRetryTimerRef.current = null;
              void inspectClipboardIngress('auto');
            }, 150);
          }
        }
      }
    },
    [appId, diagnostics, dispatcher, handleDispatchResult, platform.isIos]
  );

  const pasteFromClipboard = useCallback(
    (): Promise<ClipboardImportResult> => inspectClipboardIngress('manual'),
    [inspectClipboardIngress]
  );

  useEffect(() => {
    if (!autoReadClipboard) return;

    void inspectClipboardIngress('auto');

    if (typeof window === 'undefined') return;
    const onFocus = () => {
      void inspectClipboardIngress('auto');
    };
    const onPageShow = () => {
      void inspectClipboardIngress('auto');
    };
    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void inspectClipboardIngress('auto');
      }
    };

    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onPageShow);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    let cancelled = false;
    let permStatus: PermissionStatus | null = null;
    const onPermissionChange = () => {
      if (!cancelled && permStatus?.state === 'granted') {
        hasWarnedAutoClipboardStatusRef.current = null;
        void inspectClipboardIngress('auto');
      }
    };

    if (typeof navigator !== 'undefined' && typeof navigator.permissions?.query === 'function') {
      void Promise.resolve()
        .then(() => navigator.permissions.query({ name: 'clipboard-read' as PermissionName }))
        .then((status) => {
          if (cancelled) return;
          permStatus = status;
          permStatus.addEventListener?.('change', onPermissionChange);
        })
        .catch(() => {
          // Browsers without clipboard-read Permissions API support ignore silently
        });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onPageShow);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      permStatus?.removeEventListener?.('change', onPermissionChange);
    };
  }, [autoReadClipboard, inspectClipboardIngress]);

  const runSampleAction = useCallback(
    async (actionName?: string): Promise<boolean> => {
      const target = actionName
        ? actionsRef.current.find((a) => a.name === actionName)
        : (actionsRef.current.find((a) => a.samplePayload !== undefined) ?? actionsRef.current[0]);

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
      const res = await dispatcher.dispatchEnvelope(envelope, 'self_test', true);
      handleDispatchResult(res, false);
      return res.status === 'executed' || res.status === 'deferred';
    },
    [appId, dispatcher, handleDispatchResult]
  );

  const getChannelPrompt = useCallback(
    (channel: Exclude<AgentChannelId, 'webmcp'>): string =>
      buildAgentChannelPrompt(channel, {
        appId,
        appName,
        appUrl,
        actions: actionsRef.current,
        promptOptions: promptOptionsRef.current,
      }),
    [appId, appName, appUrl]
  );

  const orderedChannels = useMemo(() => getOrderedAgentChannels(platform), [platform]);

  const dismissBanner = useCallback(() => {
    setActiveBanner(null);
  }, []);

  const contextValue = useMemo<AgentBridgeContextValue>(
    () => ({
      appId,
      appName,
      appUrl,
      isReady,
      iosShortcutUrl: shortcutInspection.validUrl,
      actions,
      platform,
      orderedChannels,
      labels: mergedLabels,
      diagnostics,
      isDiagnosticsEnabled: enableDiagnostics,
      autoReadClipboard,
      isPasteButtonEnabled,
      setPasteButtonEnabled,
      activeBanner,
      dismissBanner,
      hasDeferredEnvelope,
      pasteFromClipboard,
      flushDeferredEnvelopes,
      runSampleAction,
      getChannelPrompt,
    }),
    [
      actions,
      activeBanner,
      appId,
      appName,
      appUrl,
      autoReadClipboard,
      diagnostics,
      dismissBanner,
      enableDiagnostics,
      flushDeferredEnvelopes,
      getChannelPrompt,
      hasDeferredEnvelope,
      isPasteButtonEnabled,
      isReady,
      mergedLabels,
      orderedChannels,
      pasteFromClipboard,
      platform,
      runSampleAction,
      setPasteButtonEnabled,
      shortcutInspection.validUrl,
    ]
  );

  return <AgentBridgeContext.Provider value={contextValue}>{children}</AgentBridgeContext.Provider>;
}

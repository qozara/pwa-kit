import React, { useEffect, useMemo, useRef, useState } from 'react';
import { extractErrorMessage } from '../../diagnostics/errors.js';
import { mergeAgentBridgeLabels } from '../../i18n/index.js';
import type { AgentBridgeLabels, DeepPartial } from '../../types/i18n.js';
import type { AgentChannelId } from '../../types/platform.js';
import { useAgentBridge } from '../hooks.js';
import { AndroidGeminiPanel } from './panels/AndroidGeminiPanel.js';
import { ChatAssistantsPanel } from './panels/ChatAssistantsPanel.js';
import { DiagnosticsDrawer } from './panels/DiagnosticsDrawer.js';
import { IosShortcutsPanel } from './panels/IosShortcutsPanel.js';
import { WebMcpPanel } from './panels/WebMcpPanel.js';

export interface AgentSetupWizardClassNames {
  root?: string;
  header?: string;
  title?: string;
  subtitle?: string;
  tabList?: string;
  tab?: string;
  tabActive?: string;
  select?: string;
  panel?: string;
  primaryButton?: string;
  secondaryButton?: string;
  promptPreview?: string;
  selfTestBox?: string;
}

export interface AgentSetupWizardProps {
  labels?: DeepPartial<AgentBridgeLabels>;
  classNames?: AgentSetupWizardClassNames;
  /** Only show channels included in this list (in platform-recommended order). Defaults to all 4 channels. */
  enabledChannels?: readonly AgentChannelId[];
  /** Custom footer slots per channel tab for app-specific extensions. */
  channelFooterSlots?: Partial<Record<AgentChannelId, React.ReactNode>>;
  /** Shows the collapsible Diagnostics & Recent Activity drawer when provider diagnostics are enabled. Defaults to false. */
  showDiagnostics?: boolean;
  defaultSelfTestExpanded?: boolean;
  onSampleTriggered?: () => void;
  testIds?: {
    root?: string;
    iosShortcutLink?: string;
    copyPromptBtn?: string;
    selfTestToggle?: string;
    selfTestBtn?: string;
  };
}

function selectElementText(el: HTMLElement | null): void {
  if (!el || typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
  } catch {
    // Non-DOM environments may omit Selection API
  }
}

export function AgentSetupWizard({
  labels: propLabels,
  classNames,
  enabledChannels,
  channelFooterSlots,
  showDiagnostics = false,
  defaultSelfTestExpanded = false,
  onSampleTriggered,
  testIds,
}: AgentSetupWizardProps) {
  const {
    actions,
    iosShortcutUrl,
    platform,
    orderedChannels,
    labels: ctxLabels,
    diagnostics,
    isDiagnosticsEnabled,
    isPasteButtonEnabled,
    setPasteButtonEnabled,
    runSampleAction,
    getChannelPrompt,
  } = useAgentBridge();

  const labels = useMemo(
    () => mergeAgentBridgeLabels(ctxLabels, propLabels),
    [ctxLabels, propLabels]
  );

  const visibleChannels = useMemo(() => {
    if (!enabledChannels || enabledChannels.length === 0) {
      return orderedChannels;
    }
    const allowed = new Set(enabledChannels);
    const filtered = orderedChannels.filter((ch) => allowed.has(ch));
    return filtered.length > 0 ? filtered : orderedChannels;
  }, [enabledChannels, orderedChannels]);

  const [selectedChannel, setSelectedChannel] = useState<AgentChannelId>(
    () => visibleChannels[0] ?? 'chatgpt_claude'
  );
  const [copiedChannel, setCopiedChannel] = useState<AgentChannelId | null>(null);
  const [copyFallbackMessage, setCopyFallbackMessage] = useState<string | null>(null);
  const [isSelfTestExpanded, setIsSelfTestExpanded] = useState(defaultSelfTestExpanded);

  const promptPreRef = useRef<HTMLPreElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    if (!visibleChannels.includes(selectedChannel) && visibleChannels[0]) {
      setSelectedChannel(visibleChannels[0]);
    }
  }, [selectedChannel, visibleChannels]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (copyFallbackMessage) {
      selectElementText(promptPreRef.current);
    }
  }, [copyFallbackMessage]);

  const getChannelTitle = (id: AgentChannelId): string => {
    switch (id) {
      case 'apple_shortcuts':
        return labels.channels.appleTitle;
      case 'gemini':
        return labels.channels.geminiTitle;
      case 'chatgpt_claude':
        return labels.channels.chatTitle;
      case 'webmcp':
        return labels.channels.webMcpTitle;
    }
  };

  const getChannelDesc = (id: AgentChannelId): string => {
    switch (id) {
      case 'apple_shortcuts':
        return labels.channels.appleDesc;
      case 'gemini':
        return labels.channels.geminiDesc;
      case 'chatgpt_claude':
        return labels.channels.chatDesc;
      case 'webmcp':
        return labels.channels.webMcpDesc;
    }
  };

  const handleCopyPrompt = async (channel: Exclude<AgentChannelId, 'webmcp'>) => {
    setCopyFallbackMessage(null);
    if (typeof navigator === 'undefined' || typeof navigator.clipboard?.writeText !== 'function') {
      diagnostics.emit({
        level: 'warn',
        code: 'CLIPBOARD_WRITE_FAILED',
        message: 'Clipboard writeText is unavailable when copying channel prompt',
        details: { channel },
      });
      selectElementText(promptPreRef.current);
      setCopyFallbackMessage(labels.common.copyFailedFallbackHint);
      return;
    }

    const prompt = getChannelPrompt(channel);
    try {
      await navigator.clipboard.writeText(prompt);
      if (!isMountedRef.current) return;
      setCopiedChannel(channel);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedChannel(null);
        }
      }, 2200);
    } catch (err) {
      diagnostics.emit({
        level: 'warn',
        code: 'CLIPBOARD_WRITE_FAILED',
        message: `Failed to copy channel prompt to clipboard: ${extractErrorMessage(err, 'write rejected')}`,
        details: { channel },
        cause: err,
      });
      if (!isMountedRef.current) return;
      selectElementText(promptPreRef.current);
      setCopyFallbackMessage(labels.common.copyFailedFallbackHint);
    }
  };

  const handleRunSelfTest = async () => {
    const ran = await runSampleAction();
    if (ran) {
      onSampleTriggered?.();
    }
  };

  const activePrompt =
    selectedChannel === 'webmcp' ||
    (selectedChannel === 'apple_shortcuts' && iosShortcutUrl !== null)
      ? null
      : getChannelPrompt(selectedChannel);

  return (
    <div
      data-testid={testIds?.root ?? 'agent-setup-wizard'}
      className={classNames?.root ?? 'space-y-4 text-sm'}
    >
      <div className={classNames?.header ?? 'space-y-1'}>
        <h3 className={classNames?.title ?? 'text-base font-semibold'}>
          {labels.common.wizardTitle}
        </h3>
        <p className={classNames?.subtitle ?? 'text-xs opacity-80'}>
          {labels.common.wizardSubtitle}
        </p>
      </div>

      {/* Header Paste Button Visibility Toggle (Hidden by default) */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-current/15 bg-current/[0.03] px-3.5 py-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs font-semibold">{labels.common.pasteToggleLabel}</div>
          <p className="text-[11px] opacity-75 leading-snug">{labels.common.pasteToggleDesc}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isPasteButtonEnabled}
          aria-label={labels.common.pasteToggleLabel}
          data-testid="agent-paste-button-toggle"
          onClick={() => setPasteButtonEnabled(!isPasteButtonEnabled)}
          style={{
            backgroundColor: isPasteButtonEnabled
              ? 'var(--qozara-accent, #0ea5e9)'
              : 'var(--qozara-border, #64748b)',
          }}
          className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
        >
          <span
            aria-hidden="true"
            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
              isPasteButtonEnabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Compact OS-Ordered Channel Selector Dropdown */}
      <label className="block space-y-1.5">
        <span className="block text-xs font-semibold opacity-90">
          {labels.common.channelSelectorLabel}
        </span>
        <select
          data-testid="agent-wizard-channel-select"
          value={selectedChannel}
          onChange={(e) => {
            setSelectedChannel(e.target.value as AgentChannelId);
            setCopyFallbackMessage(null);
          }}
          style={{
            borderColor: 'var(--qozara-border, rgba(148,163,184,0.4))',
            backgroundColor: 'var(--qozara-surface, transparent)',
            color: 'var(--qozara-fg, inherit)',
          }}
          className={
            classNames?.select ??
            'min-h-[44px] w-full rounded-xl border px-3 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-500'
          }
        >
          {visibleChannels.map((ch, idx) => (
            <option key={ch} value={ch}>
              {getChannelTitle(ch)}
              {idx === 0 ? ` (${labels.common.recommendedBadge})` : ''}
            </option>
          ))}
        </select>
      </label>

      {/* Active Channel Panel */}
      <div
        role="region"
        aria-label={getChannelTitle(selectedChannel)}
        className={
          classNames?.panel ??
          'space-y-3 rounded-xl border border-current/15 bg-current/[0.03] p-3.5'
        }
      >
        <p className="text-xs opacity-85">{getChannelDesc(selectedChannel)}</p>

        {selectedChannel === 'apple_shortcuts' && (
          <IosShortcutsPanel
            labels={labels}
            platform={platform}
            iosShortcutUrl={iosShortcutUrl}
            primaryButtonClassName={classNames?.primaryButton}
            shortcutLinkTestId={testIds?.iosShortcutLink}
            footerSlot={channelFooterSlots?.apple_shortcuts}
          />
        )}

        {selectedChannel === 'gemini' && (
          <AndroidGeminiPanel
            labels={labels}
            platform={platform}
            footerSlot={channelFooterSlots?.gemini}
          />
        )}

        {selectedChannel === 'chatgpt_claude' && (
          <ChatAssistantsPanel labels={labels} footerSlot={channelFooterSlots?.chatgpt_claude} />
        )}

        {selectedChannel === 'webmcp' && (
          <WebMcpPanel
            labels={labels}
            platform={platform}
            actions={actions}
            footerSlot={channelFooterSlots?.webmcp}
          />
        )}

        {activePrompt !== null && (
          <div className="space-y-2">
            {copyFallbackMessage && (
              <>
                <pre
                  ref={promptPreRef}
                  data-testid="agent-wizard-prompt-fallback-pre"
                  className={
                    classNames?.promptPreview ??
                    'max-h-36 overflow-auto rounded-lg border border-current/15 bg-zinc-900 p-2.5 text-[11px] leading-relaxed text-zinc-100 select-all'
                  }
                >
                  {activePrompt}
                </pre>
                <p
                  role="status"
                  data-testid="agent-wizard-copy-fallback"
                  className="text-xs text-amber-700 dark:text-amber-400"
                >
                  {copyFallbackMessage}
                </p>
              </>
            )}

            <button
              type="button"
              data-testid={testIds?.copyPromptBtn ?? 'agent-wizard-copy-prompt-btn'}
              onClick={() =>
                void handleCopyPrompt(selectedChannel as Exclude<AgentChannelId, 'webmcp'>)
              }
              className={
                classNames?.secondaryButton ??
                'inline-flex w-full items-center justify-center rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold transition hover:bg-current/10'
              }
            >
              {copiedChannel === selectedChannel
                ? labels.common.copiedPromptBtn
                : labels.common.copyPromptBtn}
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Self-Test Section */}
      {actions.some((a) => a.samplePayload !== undefined) && (
        <div
          className={
            classNames?.selfTestBox ?? 'rounded-xl border border-current/15 p-3 text-xs'
          }
        >
          <button
            type="button"
            aria-expanded={isSelfTestExpanded}
            data-testid={testIds?.selfTestToggle ?? 'agent-wizard-self-test-toggle'}
            onClick={() => setIsSelfTestExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between font-semibold"
          >
            <span>{labels.common.selfTestSectionTitle}</span>
            <span aria-hidden="true">{isSelfTestExpanded ? '▾' : '▸'}</span>
          </button>

          {isSelfTestExpanded && (
            <div className="mt-2 space-y-2">
              <p className="opacity-80">{labels.common.selfTestSectionDesc}</p>
              <button
                type="button"
                data-testid={testIds?.selfTestBtn ?? 'agent-wizard-self-test-btn'}
                onClick={() => void handleRunSelfTest()}
                className={
                  classNames?.secondaryButton ??
                  'inline-flex items-center justify-center rounded-lg border border-current/25 px-3 py-1.5 text-xs font-semibold transition hover:bg-current/10'
                }
              >
                ⚡ {labels.common.selfTestRunBtn}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Gated On-Device Debug Diagnostics Drawer (Zero overhead when off) */}
      {showDiagnostics && isDiagnosticsEnabled && (
        <DiagnosticsDrawer
          labels={labels}
          boxClassName={classNames?.selfTestBox}
          secondaryButtonClassName={classNames?.secondaryButton}
        />
      )}
    </div>
  );
}

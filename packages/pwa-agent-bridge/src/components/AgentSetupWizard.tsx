import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAgentBridge } from '../react.js';
import type { AgentBridgeLabels, AgentChannelId } from '../types.js';

export interface AgentSetupWizardClassNames {
  root?: string;
  header?: string;
  title?: string;
  subtitle?: string;
  tabList?: string;
  tab?: string;
  tabActive?: string;
  panel?: string;
  primaryButton?: string;
  secondaryButton?: string;
  promptPreview?: string;
  selfTestBox?: string;
}

export interface AgentSetupWizardProps {
  labels?: Partial<AgentBridgeLabels>;
  classNames?: AgentSetupWizardClassNames;
  defaultSelfTestExpanded?: boolean;
  onSampleTriggered?: () => void;
  testIds?: {
    root?: string;
    iosShortcutLink?: string;
    copyPromptBtn?: string;
    clipboardToggle?: string;
    selfTestToggle?: string;
    selfTestBtn?: string;
  };
}

export function sanitizeIosShortcutUrl(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'shortcuts:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function AgentSetupWizard({
  labels: propLabels,
  classNames,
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
    isClipboardBridgeEnabled,
    setClipboardBridgeEnabled,
    runSampleAction,
    getChannelPrompt,
  } = useAgentBridge();

  const labels: AgentBridgeLabels = { ...ctxLabels, ...propLabels };
  const safeShortcutUrl = useMemo(
    () => sanitizeIosShortcutUrl(iosShortcutUrl),
    [iosShortcutUrl]
  );

  const [selectedChannel, setSelectedChannel] = useState<AgentChannelId>(
    () => orderedChannels[0] ?? 'chatgpt_claude'
  );
  const [copiedChannel, setCopiedChannel] = useState<AgentChannelId | null>(null);
  const [isSelfTestExpanded, setIsSelfTestExpanded] = useState(defaultSelfTestExpanded);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const getChannelTitle = (id: AgentChannelId): string => {
    switch (id) {
      case 'apple_shortcuts':
        return labels.channelAppleTitle;
      case 'gemini':
        return labels.channelGeminiTitle;
      case 'chatgpt_claude':
        return labels.channelChatTitle;
      case 'webmcp':
        return labels.channelWebMcpTitle;
    }
  };

  const getChannelDesc = (id: AgentChannelId): string => {
    switch (id) {
      case 'apple_shortcuts':
        return labels.channelAppleDesc;
      case 'gemini':
        return labels.channelGeminiDesc;
      case 'chatgpt_claude':
        return labels.channelChatDesc;
      case 'webmcp':
        return labels.channelWebMcpDesc;
    }
  };

  const handleCopyPrompt = async (channel: Exclude<AgentChannelId, 'webmcp'>) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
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
    } catch {
      // Ignore clipboard write rejection
    }
  };

  const handleRunSelfTest = async () => {
    const ran = await runSampleAction();
    if (ran) {
      onSampleTriggered?.();
    }
  };

  const activePrompt =
    selectedChannel === 'webmcp' ? null : getChannelPrompt(selectedChannel);

  return (
    <div
      data-testid={testIds?.root ?? 'agent-setup-wizard'}
      className={classNames?.root ?? 'space-y-4 text-sm'}
    >
      <div className={classNames?.header ?? 'space-y-1'}>
        <h3 className={classNames?.title ?? 'text-base font-semibold'}>{labels.wizardTitle}</h3>
        <p className={classNames?.subtitle ?? 'text-xs opacity-80'}>{labels.wizardSubtitle}</p>
      </div>

      {/* OS-Ordered Channel Selector */}
      <div
        role="tablist"
        aria-label={labels.wizardTitle}
        className={classNames?.tabList ?? 'grid grid-cols-2 gap-2'}
      >
        {orderedChannels.map((ch, idx) => {
          const isSelected = ch === selectedChannel;
          return (
            <button
              key={ch}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`agent-wizard-tab-${ch}`}
              onClick={() => setSelectedChannel(ch)}
              className={
                isSelected
                  ? (classNames?.tabActive ??
                    'flex flex-col items-start gap-0.5 rounded-lg border border-sky-500 bg-sky-500/15 p-2.5 text-left font-medium')
                  : (classNames?.tab ??
                    'flex flex-col items-start gap-0.5 rounded-lg border border-current/15 p-2.5 text-left opacity-80 transition hover:opacity-100')
              }
            >
              {idx === 0 && (
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-400">
                  {labels.recommendedBadge}
                </span>
              )}
              <span className="text-xs font-semibold">{getChannelTitle(ch)}</span>
            </button>
          );
        })}
      </div>

      {/* Active Channel Panel */}
      <div
        role="tabpanel"
        className={
          classNames?.panel ??
          'space-y-3 rounded-xl border border-current/15 bg-current/[0.03] p-3.5'
        }
      >
        <p className="text-xs opacity-85">{getChannelDesc(selectedChannel)}</p>

        {selectedChannel === 'apple_shortcuts' && (
          <div className="space-y-3">
            {platform.kind === 'ios-browser' && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-300">
                {labels.iosInstallPwaNotice}
              </div>
            )}

            {safeShortcutUrl && (
              <a
                href={safeShortcutUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={testIds?.iosShortcutLink ?? 'agent-wizard-ios-shortcut-link'}
                className={
                  classNames?.primaryButton ??
                  'inline-flex w-full items-center justify-center rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400'
                }
              >
                {labels.iosInstallShortcutBtn}
              </a>
            )}

            <div className="space-y-1 text-xs opacity-90">
              <div className="font-semibold">{labels.iosManualStepsTitle}</div>
              <p>{labels.iosStep1}</p>
              <p>{labels.iosStep2}</p>
              <p>{labels.iosStep3}</p>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-current/15 p-2.5">
              <input
                type="checkbox"
                data-testid={testIds?.clipboardToggle ?? 'agent-wizard-clipboard-toggle'}
                checked={isClipboardBridgeEnabled}
                onChange={(e) => setClipboardBridgeEnabled(e.target.checked)}
                className="mt-0.5"
              />
              <span className="space-y-0.5 text-xs">
                <span className="block font-semibold">{labels.iosClipboardToggleLabel}</span>
                <span className="block opacity-75">{labels.iosClipboardToggleHint}</span>
              </span>
            </label>
          </div>
        )}

        {selectedChannel === 'gemini' && (
          <div className="space-y-1 text-xs opacity-90">
            <div className="font-semibold">{labels.androidHowItWorksTitle}</div>
            <p>{labels.androidStep1}</p>
            <p>{labels.androidStep2}</p>
          </div>
        )}

        {selectedChannel === 'chatgpt_claude' && (
          <div className="space-y-1 text-xs opacity-90">
            <div className="font-semibold">{labels.chatHowItWorksTitle}</div>
            <p>{labels.chatStep1}</p>
            <p>{labels.chatStep2}</p>
          </div>
        )}

        {selectedChannel === 'webmcp' && (
          <div className="space-y-2 text-xs">
            {platform.supportsWebMcp ? (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/20 px-2.5 py-1 font-semibold text-emerald-400">
                ✓ {labels.webMcpActiveBadge}
              </div>
            ) : (
              <p className="opacity-80">{labels.webMcpInactiveHint}</p>
            )}
            <div>
              <div className="mb-1 font-semibold">{labels.registeredActionsLabel}:</div>
              <ul className="list-inside list-disc space-y-0.5 opacity-85">
                {actions.map((a) => (
                  <li key={a.name}>
                    <code>{a.name}</code> — {a.title}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {activePrompt !== null && (
          <div className="space-y-2">
            <pre
              className={
                classNames?.promptPreview ??
                'max-h-36 overflow-auto rounded-lg border border-current/15 bg-black/30 p-2.5 text-[11px] leading-relaxed'
              }
            >
              {activePrompt}
            </pre>
            <button
              type="button"
              data-testid={testIds?.copyPromptBtn ?? 'agent-wizard-copy-prompt-btn'}
              onClick={() => void handleCopyPrompt(selectedChannel as Exclude<AgentChannelId, 'webmcp'>)}
              className={
                classNames?.secondaryButton ??
                'inline-flex w-full items-center justify-center rounded-lg border border-current/25 px-3 py-2 text-xs font-semibold transition hover:bg-current/10'
              }
            >
              {copiedChannel === selectedChannel ? labels.copiedPromptBtn : labels.copyPromptBtn}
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
            <span>{labels.selfTestSectionTitle}</span>
            <span aria-hidden="true">{isSelfTestExpanded ? '▾' : '▸'}</span>
          </button>

          {isSelfTestExpanded && (
            <div className="mt-2 space-y-2">
              <p className="opacity-80">{labels.selfTestSectionDesc}</p>
              <button
                type="button"
                data-testid={testIds?.selfTestBtn ?? 'agent-wizard-self-test-btn'}
                onClick={() => void handleRunSelfTest()}
                className={
                  classNames?.secondaryButton ??
                  'inline-flex items-center justify-center rounded-lg border border-current/25 px-3 py-1.5 text-xs font-semibold transition hover:bg-current/10'
                }
              >
                ⚡ {labels.selfTestRunBtn}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

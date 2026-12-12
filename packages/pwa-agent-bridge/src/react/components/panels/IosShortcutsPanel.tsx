import React from 'react';
import { getIosCapabilities } from '../../../platforms/ios/ios-adapter.js';
import type { AgentBridgeLabels } from '../../../types/i18n.js';
import type {
  AgentPlatformInfo,
  SanitizedIosShortcutPreset,
} from '../../../types/platform.js';

export interface IosShortcutsPanelProps {
  labels: AgentBridgeLabels;
  platform: AgentPlatformInfo;
  shortcuts: readonly SanitizedIosShortcutPreset[];
  isClipboardBridgeEnabled: boolean;
  onToggleClipboardBridge: (enabled: boolean) => void;
  primaryButtonClassName?: string;
  shortcutLinkTestId?: string;
  clipboardToggleTestId?: string;
  footerSlot?: React.ReactNode;
}

export function IosShortcutsPanel({
  labels,
  platform,
  shortcuts,
  isClipboardBridgeEnabled,
  onToggleClipboardBridge,
  primaryButtonClassName,
  shortcutLinkTestId,
  clipboardToggleTestId,
  footerSlot,
}: IosShortcutsPanelProps) {
  const iosCaps = getIosCapabilities(platform);

  return (
    <div className="space-y-3">
      {iosCaps.shouldRecommendHomeScreenInstall && (
        <div
          data-testid="agent-ios-install-notice"
          className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-300"
        >
          {labels.ios.installPwaNotice}
        </div>
      )}

      {shortcuts.length > 0 && (
        <div className="space-y-2">
          {shortcuts.map((shortcut, index) => (
            <div
              key={shortcut.id}
              data-testid={`agent-ios-shortcut-card-${shortcut.id}`}
              className="space-y-1.5 rounded-lg border border-current/15 p-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{shortcut.title}</span>
              </div>
              {shortcut.description && <p className="opacity-80">{shortcut.description}</p>}
              {shortcut.siriPhraseHint && (
                <p className="text-[11px] opacity-75">
                  {labels.ios.siriPhrasePrefix} <code>"{shortcut.siriPhraseHint}"</code>
                </p>
              )}
              <a
                href={shortcut.sanitizedUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={
                  index === 0
                    ? (shortcutLinkTestId ?? 'agent-wizard-ios-shortcut-link')
                    : `agent-wizard-ios-shortcut-link-${shortcut.id}`
                }
                className={
                  primaryButtonClassName ??
                  'inline-flex w-full items-center justify-center rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400'
                }
              >
                {shortcuts.length > 1 ? shortcut.title : labels.ios.installShortcutBtn}
              </a>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1 text-xs opacity-90">
        <div className="font-semibold">{labels.ios.manualStepsTitle}</div>
        <p>{labels.ios.step1}</p>
        <p>{labels.ios.step2}</p>
        <p>{labels.ios.step3}</p>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-current/15 p-2.5">
        <input
          type="checkbox"
          data-testid={clipboardToggleTestId ?? 'agent-wizard-clipboard-toggle'}
          checked={isClipboardBridgeEnabled}
          onChange={(e) => onToggleClipboardBridge(e.target.checked)}
          className="mt-0.5"
        />
        <span className="space-y-0.5 text-xs">
          <span className="block font-semibold">{labels.ios.clipboardToggleLabel}</span>
          <span className="block opacity-75">{labels.ios.clipboardToggleHint}</span>
        </span>
      </label>

      {footerSlot}
    </div>
  );
}

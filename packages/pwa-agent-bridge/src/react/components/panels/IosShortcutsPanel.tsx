import React from 'react';
import { getIosCapabilities } from '../../../platforms/ios/ios-adapter.js';
import type { AgentBridgeLabels } from '../../../types/i18n.js';
import type { AgentPlatformInfo } from '../../../types/platform.js';

export interface IosShortcutsPanelProps {
  labels: AgentBridgeLabels;
  platform: AgentPlatformInfo;
  iosShortcutUrl: string | null;
  primaryButtonClassName?: string;
  shortcutLinkTestId?: string;
  footerSlot?: React.ReactNode;
}

export function IosShortcutsPanel({
  labels,
  platform,
  iosShortcutUrl,
  primaryButtonClassName,
  shortcutLinkTestId,
  footerSlot,
}: IosShortcutsPanelProps) {
  const iosCaps = getIosCapabilities(platform);

  return (
    <div className="space-y-3">
      {iosCaps.shouldRecommendHomeScreenInstall && (
        <div
          data-testid="agent-ios-install-notice"
          className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300"
        >
          {labels.ios.installPwaNotice}
        </div>
      )}

      {iosShortcutUrl ? (
        <div className="space-y-2">
          <p data-testid="agent-ios-shortcut-ready-desc" className="text-xs opacity-85">
            {labels.ios.shortcutReadyDesc}
          </p>
          <a
            href={iosShortcutUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={shortcutLinkTestId ?? 'agent-wizard-ios-shortcut-link'}
            className={
              primaryButtonClassName ??
              'inline-flex w-full items-center justify-center rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400'
            }
          >
            {labels.ios.installShortcutBtn}
          </a>
        </div>
      ) : (
        <div className="space-y-1 text-xs opacity-90" data-testid="agent-ios-manual-steps">
          <div className="font-semibold">{labels.ios.manualStepsTitle}</div>
          <p>{labels.ios.step1}</p>
          <p>{labels.ios.step2}</p>
          <p>{labels.ios.step3}</p>
        </div>
      )}

      {footerSlot}
    </div>
  );
}

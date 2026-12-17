import React from 'react';
import { getAndroidCapabilities } from '../../../platforms/android/android-adapter.js';
import type { AgentBridgeLabels } from '../../../types/i18n.js';
import type { AgentPlatformInfo } from '../../../types/platform.js';

export interface AndroidGeminiPanelProps {
  labels: AgentBridgeLabels;
  platform: AgentPlatformInfo;
  footerSlot?: React.ReactNode;
}

export function AndroidGeminiPanel({ labels, platform, footerSlot }: AndroidGeminiPanelProps) {
  const androidCaps = getAndroidCapabilities(platform);

  return (
    <div className="space-y-3 text-xs">
      {androidCaps.shouldRecommendWebApkInstall && (
        <div
          data-testid="agent-android-install-notice"
          className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-300"
        >
          {labels.android.installWebApkNotice}
        </div>
      )}

      <div className="space-y-1 opacity-90">
        <div className="font-semibold">{labels.android.howItWorksTitle}</div>
        <p>{labels.android.step1}</p>
        <p>{labels.android.step2}</p>
      </div>

      {footerSlot}
    </div>
  );
}

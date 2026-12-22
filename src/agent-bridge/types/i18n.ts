export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown> ? DeepPartial<T[K]> : T[K];
};

export interface AgentBridgeLabels {
  common: {
    wizardTitle: string;
    wizardSubtitle: string;
    channelSelectorLabel: string;
    pasteToggleLabel: string;
    pasteToggleDesc: string;
    recommendedBadge: string;
    copyPromptBtn: string;
    copiedPromptBtn: string;
    copyFailedFallbackHint: string;
    selfTestSectionTitle: string;
    selfTestSectionDesc: string;
    selfTestRunBtn: string;
    dismissLabel: string;
  };
  channels: {
    appleTitle: string;
    appleDesc: string;
    geminiTitle: string;
    geminiDesc: string;
    chatTitle: string;
    chatDesc: string;
    webMcpTitle: string;
    webMcpDesc: string;
  };
  ios: {
    installPwaNotice: string;
    shortcutReadyDesc: string;
    installShortcutBtn: string;
    manualStepsTitle: string;
    step1: string;
    step2: string;
    step3: string;
  };
  android: {
    installWebApkNotice: string;
    howItWorksTitle: string;
    step1: string;
    step2: string;
  };
  chat: {
    howItWorksTitle: string;
    step1: string;
    step2: string;
  };
  webmcp: {
    activeBadge: string;
    inactiveHint: string;
    registeredActionsLabel: string;
  };
  paste: {
    buttonLabel: string;
    appliedFeedback: string;
    emptyFeedback: string;
    invalidFeedback: string;
    deniedFeedback: string;
    unavailableFeedback: string;
    replayedFeedback: string;
  };
  banner: {
    handoffTitle: string;
    handoffAction: string;
    detailsToggle: string;
  };
  errors: {
    appMismatch: string;
    unknownAction: string;
    schemaInvalid: string;
    malformedCommand: string;
    replayedCommand: string;
    executionFailed: string;
    payloadTooLarge: string;
  };
  diagnostics: {
    drawerTitle: string;
    emptyState: string;
    copyReportBtn: string;
    copiedReportBtn: string;
    clearBtn: string;
    platformLabel: string;
  };
}

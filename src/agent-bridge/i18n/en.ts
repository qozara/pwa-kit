import type { AgentBridgeLabels } from '../types/i18n.js';

export const AGENT_BRIDGE_EN: AgentBridgeLabels = {
  common: {
    wizardTitle: 'External AI Agents & Shortcuts',
    wizardSubtitle:
      'Trigger local-first actions from your preferred AI assistant or OS workflow without sending your database to external servers.',
    channelSelectorLabel: 'AI Assistant / Platform',
    pasteToggleLabel: 'Show AI Paste button in header',
    pasteToggleDesc:
      'Keep a quick clipboard button in the main header to import AI commands with one tap.',
    recommendedBadge: 'Recommended for your device',
    copyPromptBtn: 'Copy AI Instructions',
    copiedPromptBtn: 'Copied to Clipboard!',
    copyFailedFallbackHint:
      'Clipboard write was blocked. The instructions text has been selected—copy it manually.',
    selfTestSectionTitle: 'Verify Integration (Self-Test)',
    selfTestSectionDesc:
      'Simulate an incoming structured AI command right now to preview the local review sheet.',
    selfTestRunBtn: 'Try Sample Action',
    dismissLabel: 'Dismiss',
  },
  channels: {
    appleTitle: 'Apple Intelligence & Siri Shortcuts',
    appleDesc:
      'Run on-device Apple Intelligence on iOS / macOS and hand off structured actions privately into your installed app.',
    geminiTitle: 'Google Gemini',
    geminiDesc:
      'Create a Gemini Gem or ask Gemini on Android, then tap the Action Link or Share directly into your installed app.',
    chatTitle: 'ChatGPT & Claude',
    chatDesc:
      'Paste the skill instructions into a Custom GPT or Claude Project to extract actions from text, voice, or photos.',
    webMcpTitle: 'Browser AI (WebMCP)',
    webMcpDesc:
      'Exposes local structured tools via document.modelContext to built-in 2026 browser AI assistants.',
  },
  ios: {
    installPwaNotice:
      'Tip: On iPhone/iPad, tap Share -> Add to Home Screen first so your local database persists in standalone mode.',
    shortcutReadyDesc:
      'Install the signed Apple Shortcut below. Because iOS blocks background clipboard reads without a tap, tap "Paste AI Command" once when this app opens (or set iOS Settings -> Apps -> Paste from Other Apps -> Allow to skip the iOS paste prompt).',
    installShortcutBtn: 'Install Signed Apple Shortcut',
    manualStepsTitle: 'Apple Shortcut Setup (3 Quick Steps)',
    step1:
      '1. Copy the Apple Intelligence prompt below and add "Ask for Input" + "Use Model" in the Shortcuts app.',
    step2:
      '2. Add "Copy to Clipboard" (passing Model Output) followed by "Open URLs" (e.g. webapp://... for this Home Screen app or https://.../#qozara_cmd= for 0-tap Safari).',
    step3:
      '3. When the Home Screen app opens, tap "Paste AI Command" once to open the review sheet (enable iOS Settings -> Paste from Other Apps -> Allow to skip system prompts).',
  },
  android: {
    installWebApkNotice:
      'Tip: Install this app from your browser menu first so it appears inside Android Share -> More when sharing from Gemini.',
    howItWorksTitle: 'How to Use with Google Gemini on Android',
    step1:
      '1. Copy the Gemini instructions below and paste them into a Gemini Gem (or start a chat).',
    step2:
      '2. Tap the generated Action Link or tap Android Share -> select this app from the Share Sheet.',
  },
  chat: {
    howItWorksTitle: 'How to Use with ChatGPT or Claude',
    step1:
      '1. Copy the Skill Prompt below into a ChatGPT Custom GPT, Project, or Claude Project instructions.',
    step2:
      '2. Chat or upload a photo/receipt, then tap the Action Link, Share to this app (Android), or Copy & Paste (iOS).',
  },
  webmcp: {
    activeBadge: 'WebMCP Active in This Browser',
    inactiveHint:
      'Your current browser has not exposed document.modelContext yet. Tools will activate automatically in WebMCP-enabled browsers.',
    registeredActionsLabel: 'Registered Local Actions',
  },
  paste: {
    buttonLabel: 'Paste AI Command',
    appliedFeedback: 'Command ready for review',
    emptyFeedback: 'Clipboard is empty.',
    invalidFeedback: 'No valid AI command found on clipboard.',
    deniedFeedback: 'Clipboard access was declined.',
    unavailableFeedback: 'Clipboard read is unavailable in this browser context.',
    replayedFeedback: 'This AI command was already imported.',
  },
  banner: {
    handoffTitle: 'AI Shortcut command ready on clipboard',
    handoffAction: 'Review Command',
    detailsToggle: 'Technical details',
  },
  errors: {
    appMismatch: 'This AI command was created for "{targetApp}", not "{appName}".',
    unknownAction: 'Unsupported AI action "{action}" for {appName}.',
    schemaInvalid: 'The AI command did not match the expected fields for {appName}.',
    malformedCommand: 'Could not read that AI command payload because its format was invalid.',
    replayedCommand: 'This AI command was already processed.',
    executionFailed: 'Something went wrong while opening the AI command draft.',
    payloadTooLarge: 'The incoming AI command exceeded the maximum supported size.',
  },
  diagnostics: {
    drawerTitle: 'Diagnostics & Recent Activity (Debug)',
    emptyState: 'No bridge events recorded in this session yet.',
    copyReportBtn: 'Copy Diagnostic JSON',
    copiedReportBtn: 'Copied Diagnostic JSON!',
    clearBtn: 'Clear',
    platformLabel: 'Detected platform',
  },
};

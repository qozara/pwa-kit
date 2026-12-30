// Headless Core
export { encodeBase64Url, decodeBase64Url } from './core/base64url.js';
export type { Base64DecodeResult } from './core/base64url.js';

export {
  MAX_SCHEMA_DEPTH,
  isPlainObject,
  containsForbiddenKeys,
  canonicalizeKey,
  normalizePayloadKeys,
  validateActionPayload,
} from './core/schema-validator.js';
export type { PayloadValidationResult } from './core/schema-validator.js';

export {
  MAX_AGENT_ENVELOPE_CHARS,
  AGENT_HASH_PARAM,
  AGENT_CLIPBOARD_PREFIX,
  normalizeCurlyDoubleQuotes,
  encodeAgentUrlHash,
  encodeClipboardEnvelope,
  parseEnvelopeCandidate,
  extractAgentEnvelope,
} from './core/extractor.js';
export type {
  ExtractEnvelopeFailureReason,
  ExtractEnvelopeFailure,
  ExtractEnvelopeResult,
} from './core/extractor.js';

export {
  DEFAULT_REPLAY_MAX_ENTRIES,
  DEFAULT_REPLAY_TTL_MS,
  AgentReplayStore,
} from './core/replay-store.js';
export { DeferredCommandQueue, getDeferredQueueStorageKey } from './core/deferred-queue.js';
export type { StoredDeferredItem } from './core/deferred-queue.js';

export { AgentCommandDispatcher } from './core/dispatcher.js';
export type { AgentCommandDispatcherConfig } from './core/dispatcher.js';

export { defineAgentAction } from './core/define-action.js';

// Diagnostics & Errors
export {
  AgentBridgeError,
  summarizePayloadStructure,
  extractErrorMessage,
} from './diagnostics/errors.js';
export type { AgentBridgeErrorOptions } from './diagnostics/errors.js';

export {
  DEFAULT_DIAGNOSTICS_MAX_ENTRIES,
  AgentDiagnosticsCollector,
} from './diagnostics/logger.js';
export type {
  AgentDiagnosticsCollectorOptions,
  EmitDiagnosticParams,
} from './diagnostics/logger.js';

// Platform Adapters & Prompt Builders
export { detectAgentPlatform, getOrderedAgentChannels } from './platforms/detect.js';
export { buildAgentChannelPrompt } from './platforms/prompts.js';
export type { BuildAgentPromptConfig } from './platforms/prompts.js';

export {
  getIosCapabilities,
  inspectIosShortcutUrl,
  sanitizeIosShortcutUrl,
} from './platforms/ios/ios-adapter.js';
export type { IosCapabilities, InspectIosShortcutResult } from './platforms/ios/ios-adapter.js';

export { readClipboardTextSafely, clearClipboardBestEffort } from './platforms/ios/ios-clipboard.js';
export type {
  ClipboardReadAttemptResult,
  ClipboardReadOptions,
} from './platforms/ios/ios-clipboard.js';
export { buildIosShortcutsPrompt } from './platforms/ios/ios-prompt.js';

export { getAndroidCapabilities } from './platforms/android/android-adapter.js';
export type { AndroidCapabilities } from './platforms/android/android-adapter.js';
export { scrubUrlIngress } from './core/url-ingress.js';
export {
  DEFAULT_ANDROID_SHARE_PARAMS,
  extractAndroidShareText,
} from './platforms/android/android-share.js';
export type { AndroidShareParamNames } from './platforms/android/android-share.js';
export { buildAndroidGeminiPrompt } from './platforms/android/gemini-prompt.js';

export { buildChatAssistantsPrompt } from './platforms/chat-assistants/chat-prompt.js';
export { isWebMcpSupported, registerWebMcpTools } from './platforms/webmcp/webmcp-adapter.js';

// Structured Locales
export {
  AGENT_BRIDGE_EN,
  AGENT_BRIDGE_ES,
  AGENT_BRIDGE_LOCALES,
  mergeAgentBridgeLabels,
} from './i18n/index.js';

// React Integration & UI Components
export { AgentBridgeProvider } from './react/AgentBridgeProvider.js';
export type {
  AgentIngressBannerState,
  AgentBridgeContextValue,
  AgentBridgeProviderProps,
} from './react/AgentBridgeProvider.js';

export {
  useAgentBridge,
  useOptionalAgentBridge,
  useAgentDiagnostics,
} from './react/hooks.js';

export { AgentSetupWizard } from './react/components/AgentSetupWizard.js';
export type {
  AgentSetupWizardClassNames,
  AgentSetupWizardProps,
} from './react/components/AgentSetupWizard.js';

export { AgentIngressBanner } from './react/components/AgentIngressBanner.js';
export type {
  AgentIngressBannerClassNames,
  AgentIngressBannerProps,
} from './react/components/AgentIngressBanner.js';

export { AgentPasteButton } from './react/components/AgentPasteButton.js';
export type {
  AgentPasteButtonClassNames,
  AgentPasteButtonProps,
} from './react/components/AgentPasteButton.js';

// Types
export type {
  JsonSchemaPrimitiveType,
  JsonSchemaNode,
  QozaraAgentEnvelope,
  AgentIngressSource,
  AgentExecutionHelpers,
  AgentActionDescriptor,
  AgentPromptOptions,
  AgentDispatchResult,
} from './types/protocol.js';

export type {
  AgentChannelId,
  AgentPlatformKind,
  AgentPlatformInfo,
  ClipboardImportResult,
} from './types/platform.js';

export type {
  AgentErrorCode,
  AgentDiagnosticEventCode,
  AgentDiagnosticLevel,
  AgentDiagnosticDetailValue,
  AgentDiagnosticEvent,
  AgentBridgeLogger,
} from './types/diagnostics.js';

export type { DeepPartial, AgentBridgeLabels } from './types/i18n.js';

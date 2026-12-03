export {
  MAX_AGENT_ENVELOPE_CHARS,
  AGENT_HASH_PARAM,
  AGENT_CLIPBOARD_PREFIX,
  DEFAULT_REPLAY_MAX_ENTRIES,
  encodeBase64Url,
  decodeBase64Url,
  encodeAgentUrlHash,
  encodeClipboardEnvelope,
  extractAgentEnvelope,
  validateActionPayload,
  AgentReplayStore,
} from './protocol.js';
export type {
  ExtractEnvelopeFailureReason,
  ExtractEnvelopeResult,
  PayloadValidationResult,
} from './protocol.js';

export { buildAgentChannelPrompt } from './prompts.js';
export type { BuildAgentPromptConfig } from './prompts.js';

export { detectAgentPlatform, getOrderedAgentChannels } from './platform.js';
export { isWebMcpSupported, registerWebMcpTools } from './webmcp.js';

export {
  AGENT_BRIDGE_EN,
  AGENT_BRIDGE_ES,
  AGENT_BRIDGE_LOCALES,
} from './i18n.js';

export {
  AgentBridgeProvider,
  useAgentBridge,
  useOptionalAgentBridge,
} from './react.js';
export type {
  AgentBridgeContextValue,
  AgentBridgeProviderProps,
} from './react.js';

export { AgentSetupWizard, sanitizeIosShortcutUrl } from './components/AgentSetupWizard.js';
export type {
  AgentSetupWizardClassNames,
  AgentSetupWizardProps,
} from './components/AgentSetupWizard.js';

export { AgentPasteButton } from './components/AgentPasteButton.js';
export type {
  AgentPasteButtonClassNames,
  AgentPasteButtonProps,
} from './components/AgentPasteButton.js';

export { AgentHandoffBanner } from './components/AgentHandoffBanner.js';
export type {
  AgentHandoffBannerClassNames,
  AgentHandoffBannerProps,
} from './components/AgentHandoffBanner.js';

export type {
  JsonSchemaPrimitiveType,
  JsonSchemaNode,
  QozaraAgentEnvelope,
  AgentIngressSource,
  AgentExecutionHelpers,
  AgentActionDescriptor,
  AgentChannelId,
  AgentPlatformKind,
  AgentPlatformInfo,
  ClipboardImportResult,
  AgentBridgeLabels,
} from './types.js';

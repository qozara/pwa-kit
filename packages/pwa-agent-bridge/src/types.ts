export type JsonSchemaPrimitiveType = 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array';

export interface JsonSchemaNode {
  type: JsonSchemaPrimitiveType;
  description?: string;
  required?: readonly string[];
  properties?: Record<string, JsonSchemaNode>;
  items?: JsonSchemaNode;
  enum?: readonly (string | number | boolean)[];
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  additionalProperties?: boolean | JsonSchemaNode;
}

export interface QozaraAgentEnvelope<TPayload = Record<string, unknown>> {
  v: 1;
  appId: string;
  cmdId: string;
  ts?: number;
  action: string;
  payload: TPayload;
}

export type AgentIngressSource =
  | 'url_hash'
  | 'share_target'
  | 'clipboard'
  | 'webmcp'
  | 'self_test';

export interface AgentExecutionHelpers {
  source: AgentIngressSource;
  cmdId: string;
  envelope: QozaraAgentEnvelope;
  /**
   * Defers consumption of this command into sessionStorage so host apps can
   * redirect through login or prompt for missing context (e.g. target group)
   * and replay it via `flushDeferredEnvelopes()` without losing data.
   */
  defer: () => void;
}

export interface AgentActionDescriptor<TPayload = Record<string, unknown>> {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchemaNode;
  samplePayload?: TPayload;
  execute: (payload: TPayload, helpers: AgentExecutionHelpers) => void | Promise<void>;
}

export type AgentChannelId = 'apple_shortcuts' | 'gemini' | 'chatgpt_claude' | 'webmcp';

export type AgentPlatformKind =
  | 'ios-standalone'
  | 'ios-browser'
  | 'android-standalone'
  | 'android-browser'
  | 'macos'
  | 'desktop';

export interface AgentPlatformInfo {
  kind: AgentPlatformKind;
  isStandalone: boolean;
  isIos: boolean;
  isAndroid: boolean;
  supportsWebMcp: boolean;
}

export type ClipboardImportResult =
  | { status: 'executed'; action: string; cmdId: string }
  | { status: 'deferred'; action: string; cmdId: string }
  | { status: 'replayed'; cmdId: string }
  | { status: 'empty' }
  | { status: 'invalid'; reason: string }
  | { status: 'permission_denied' };

export interface AgentBridgeLabels {
  wizardTitle: string;
  wizardSubtitle: string;
  recommendedBadge: string;
  channelAppleTitle: string;
  channelAppleDesc: string;
  channelGeminiTitle: string;
  channelGeminiDesc: string;
  channelChatTitle: string;
  channelChatDesc: string;
  channelWebMcpTitle: string;
  channelWebMcpDesc: string;
  iosInstallPwaNotice: string;
  iosInstallShortcutBtn: string;
  iosManualStepsTitle: string;
  iosStep1: string;
  iosStep2: string;
  iosStep3: string;
  iosClipboardToggleLabel: string;
  iosClipboardToggleHint: string;
  androidHowItWorksTitle: string;
  androidStep1: string;
  androidStep2: string;
  chatHowItWorksTitle: string;
  chatStep1: string;
  chatStep2: string;
  webMcpActiveBadge: string;
  webMcpInactiveHint: string;
  registeredActionsLabel: string;
  copyPromptBtn: string;
  copiedPromptBtn: string;
  selfTestSectionTitle: string;
  selfTestSectionDesc: string;
  selfTestRunBtn: string;
  pasteButtonLabel: string;
  pasteEmptyFeedback: string;
  pasteInvalidFeedback: string;
  pasteDeniedFeedback: string;
  pasteReplayedFeedback: string;
  handoffBannerTitle: string;
  handoffBannerAction: string;
  dismissLabel: string;
}

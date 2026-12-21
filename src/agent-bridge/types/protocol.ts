import type { AgentChannelId } from './platform.js';
import type { AgentErrorCode } from './diagnostics.js';

export type JsonSchemaPrimitiveType =
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'object'
  | 'array';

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
   * Defers consumption of this command into sessionStorage (with in-memory fallback)
   * so host apps can redirect through login or prompt for missing context
   * and replay it via `flushDeferredEnvelopes()` without losing data.
   */
  defer: (reason?: string) => void;
}

export interface AgentActionDescriptor<TPayload = Record<string, unknown>> {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchemaNode;
  samplePayload?: TPayload;
  /** Optional channel-specific hints appended to generated prompts for this action. */
  channelHints?: Partial<Record<AgentChannelId, string>>;
  execute: (payload: TPayload, helpers: AgentExecutionHelpers) => void | Promise<void>;
}

export interface AgentPromptOptions {
  /** App-level domain rules appended to all generated AI prompts (e.g., default units or currency). */
  domainRules?: readonly string[];
  /** Extra instructions appended only to specific channels. */
  perChannelHints?: Partial<Record<Exclude<AgentChannelId, 'webmcp'>, readonly string[]>>;
}

export type AgentDispatchResult =
  | { status: 'executed'; action: string; cmdId: string; source: AgentIngressSource }
  | { status: 'deferred'; action: string; cmdId: string; source: AgentIngressSource; reason?: string }
  | { status: 'replayed'; action: string; cmdId: string; source: AgentIngressSource }
  | {
      status: 'invalid';
      code: AgentErrorCode;
      message: string;
      source: AgentIngressSource;
      action?: string;
      cmdId?: string;
      targetAppId?: string;
      validationErrors?: readonly string[];
    };

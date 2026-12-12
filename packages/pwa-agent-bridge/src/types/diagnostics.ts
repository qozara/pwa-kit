import type { AgentIngressSource } from './protocol.js';

export type AgentErrorCode =
  | 'EMPTY_INPUT'
  | 'PAYLOAD_TOO_LARGE'
  | 'ENVELOPE_NOT_FOUND'
  | 'MALFORMED_BASE64'
  | 'MALFORMED_URI_ENCODING'
  | 'INVALID_JSON_SYNTAX'
  | 'INVALID_ENVELOPE'
  | 'PROTOTYPE_POLLUTION_BLOCKED'
  | 'APP_ID_MISMATCH'
  | 'UNKNOWN_ACTION'
  | 'SCHEMA_VALIDATION_FAILED'
  | 'COMMAND_REPLAYED'
  | 'ACTION_EXECUTION_FAILED'
  | 'CLIPBOARD_UNAVAILABLE'
  | 'CLIPBOARD_PERMISSION_DENIED'
  | 'CLIPBOARD_READ_FAILED'
  | 'CLIPBOARD_WRITE_FAILED'
  | 'STORAGE_FALLBACK_ACTIVE'
  | 'WEBMCP_REGISTRATION_FAILED'
  | 'WEBMCP_CLEANUP_FAILED'
  | 'UNSAFE_SHORTCUT_URL';

export type AgentDiagnosticEventCode =
  | AgentErrorCode
  | 'COMMAND_EXECUTED'
  | 'COMMAND_DEFERRED'
  | 'DEFERRED_FLUSHED'
  | 'WEBMCP_REGISTERED';

export type AgentDiagnosticLevel = 'info' | 'warn' | 'error';

export type AgentDiagnosticDetailValue = string | number | boolean | readonly string[];

export interface AgentDiagnosticEvent {
  id: string;
  ts: number;
  level: AgentDiagnosticLevel;
  code: AgentDiagnosticEventCode;
  source?: AgentIngressSource;
  message: string;
  details?: Record<string, AgentDiagnosticDetailValue>;
}

export type AgentBridgeLogger = (event: AgentDiagnosticEvent, cause?: unknown) => void;

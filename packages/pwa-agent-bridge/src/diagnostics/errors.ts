import type { AgentDiagnosticDetailValue, AgentErrorCode } from '../types/diagnostics.js';
import type { AgentIngressSource } from '../types/protocol.js';

export interface AgentBridgeErrorOptions {
  code: AgentErrorCode;
  message: string;
  source?: AgentIngressSource;
  details?: Record<string, AgentDiagnosticDetailValue>;
  cause?: unknown;
}

export class AgentBridgeError extends Error {
  readonly code: AgentErrorCode;
  readonly source?: AgentIngressSource;
  readonly details?: Record<string, AgentDiagnosticDetailValue>;
  override readonly cause?: unknown;

  constructor(options: AgentBridgeErrorOptions) {
    super(options.message);
    this.name = 'AgentBridgeError';
    this.code = options.code;
    this.source = options.source;
    this.details = options.details;
    this.cause = options.cause;
  }
}

/**
 * Extracts only structural keys and primitive type tags from a payload object so
 * diagnostic logs never expose sensitive user text (notes, meal descriptions, expenses).
 */
export function summarizePayloadStructure(payload: unknown): readonly string[] {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return [typeof payload];
  }
  return Object.keys(payload)
    .slice(0, 12)
    .map((key) => {
      const val = (payload as Record<string, unknown>)[key];
      if (Array.isArray(val)) return `${key}:array(${val.length})`;
      if (val === null) return `${key}:null`;
      return `${key}:${typeof val}`;
    });
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  if (typeof err === 'string' && err.trim()) {
    return err.trim();
  }
  return fallback;
}

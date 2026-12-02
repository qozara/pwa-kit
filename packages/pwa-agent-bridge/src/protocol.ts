import type { JsonSchemaNode, QozaraAgentEnvelope } from './types.js';

export const MAX_AGENT_ENVELOPE_CHARS = 16_384;
export const AGENT_HASH_PARAM = 'qozara_cmd';
export const AGENT_CLIPBOARD_PREFIX = 'qozara-cmd:v1:';
export const DEFAULT_REPLAY_MAX_ENTRIES = 50;

export type ExtractEnvelopeFailureReason =
  | 'empty'
  | 'payload_too_large'
  | 'not_found'
  | 'malformed_encoding'
  | 'invalid_envelope'
  | 'app_mismatch';

export type ExtractEnvelopeResult =
  | { ok: true; envelope: QozaraAgentEnvelope }
  | { ok: false; reason: ExtractEnvelopeFailureReason };

export function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeBase64Url(encoded: string): string | null {
  try {
    const normalized = encoded.trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!normalized || /[^A-Za-z0-9+/=]/.test(normalized)) {
      return null;
    }
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function encodeAgentUrlHash(envelope: QozaraAgentEnvelope): string {
  const json = JSON.stringify(envelope);
  return `#${AGENT_HASH_PARAM}=${encodeBase64Url(json)}`;
}

export function encodeClipboardEnvelope(envelope: QozaraAgentEnvelope): string {
  return `${AGENT_CLIPBOARD_PREFIX}${JSON.stringify(envelope)}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseEnvelopeCandidate(
  parsed: unknown,
  expectedAppId?: string
): ExtractEnvelopeResult {
  if (!isPlainObject(parsed)) {
    return { ok: false, reason: 'invalid_envelope' };
  }
  const v = parsed.v;
  const appId = typeof parsed.appId === 'string' ? parsed.appId.trim() : '';
  const cmdId = typeof parsed.cmdId === 'string' ? parsed.cmdId.trim() : '';
  const action = typeof parsed.action === 'string' ? parsed.action.trim() : '';
  const payload = parsed.payload;

  if (v !== 1 || !appId || !cmdId || !action || !isPlainObject(payload)) {
    return { ok: false, reason: 'invalid_envelope' };
  }

  if (expectedAppId && appId !== expectedAppId) {
    return { ok: false, reason: 'app_mismatch' };
  }

  const envelope: QozaraAgentEnvelope = {
    v: 1,
    appId,
    cmdId,
    action,
    payload,
    ...(typeof parsed.ts === 'number' && Number.isFinite(parsed.ts) ? { ts: parsed.ts } : {}),
  };

  return { ok: true, envelope };
}

function tryParseJsonEnvelope(
  jsonText: string,
  expectedAppId?: string
): ExtractEnvelopeResult | null {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    return parseEnvelopeCandidate(parsed, expectedAppId);
  } catch {
    return null;
  }
}

/**
 * Extracts a `QozaraAgentEnvelope` from:
 * 1. `#qozara_cmd=<base64url>` or URLs containing `#qozara_cmd=<base64url>`
 * 2. `qozara-cmd:v1:{...}` raw JSON or `qozara-cmd:v1:<base64url>` clipboard strings
 * 3. Markdown ```json ... ``` blocks inside conversational share payloads
 * 4. Direct raw JSON strings matching the v1 envelope contract
 */
export function extractAgentEnvelope(
  rawInput: string,
  expectedAppId?: string
): ExtractEnvelopeResult {
  if (typeof rawInput !== 'string') {
    return { ok: false, reason: 'empty' };
  }
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty' };
  }
  if (trimmed.length > MAX_AGENT_ENVELOPE_CHARS) {
    return { ok: false, reason: 'payload_too_large' };
  }

  // 1. Check #qozara_cmd=<token> or ?qozara_cmd=<token> anywhere in the string
  const hashMatch = trimmed.match(/(?:[#?&])qozara_cmd=([A-Za-z0-9\-_%]+)/);
  if (hashMatch?.[1]) {
    let rawToken = hashMatch[1];
    try {
      rawToken = decodeURIComponent(rawToken);
    } catch {
      // Keep raw token if not URI-encoded
    }
    if (rawToken.startsWith('{')) {
      const direct = tryParseJsonEnvelope(rawToken, expectedAppId);
      if (direct) return direct;
    }
    const decoded = decodeBase64Url(rawToken);
    if (!decoded) {
      return { ok: false, reason: 'malformed_encoding' };
    }
    const result = tryParseJsonEnvelope(decoded, expectedAppId);
    return result ?? { ok: false, reason: 'malformed_encoding' };
  }

  // 2. Check qozara-cmd:v1: armor prefix (supports either raw JSON object or base64url)
  const prefixIndex = trimmed.indexOf(AGENT_CLIPBOARD_PREFIX);
  if (prefixIndex !== -1) {
    const afterPrefix = trimmed.slice(prefixIndex + AGENT_CLIPBOARD_PREFIX.length).trim();
    if (afterPrefix.startsWith('{')) {
      // Extract balanced JSON object in case trailing conversational text follows
      const balanced = extractFirstBalancedJsonObject(afterPrefix);
      if (balanced) {
        const res = tryParseJsonEnvelope(balanced, expectedAppId);
        if (res) return res;
      }
      return { ok: false, reason: 'malformed_encoding' };
    }
    const tokenMatch = afterPrefix.match(/^([A-Za-z0-9\-_=]+)/);
    if (tokenMatch?.[1]) {
      const decoded = decodeBase64Url(tokenMatch[1]);
      if (decoded) {
        const res = tryParseJsonEnvelope(decoded, expectedAppId);
        if (res) return res;
      }
    }
    return { ok: false, reason: 'malformed_encoding' };
  }

  // 3. Check Markdown fenced code blocks (```json ... ``` or ``` ... ```)
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let fenceMatch: RegExpExecArray | null = fenceRegex.exec(trimmed);
  while (fenceMatch !== null) {
    const candidateText = fenceMatch[1].trim();
    if (candidateText.startsWith(AGENT_CLIPBOARD_PREFIX)) {
      const inner = extractAgentEnvelope(candidateText, expectedAppId);
      if (inner.ok || inner.reason === 'app_mismatch') return inner;
    } else if (candidateText.startsWith('{')) {
      const res = tryParseJsonEnvelope(candidateText, expectedAppId);
      if (res && (res.ok || res.reason === 'app_mismatch')) return res;
    }
    fenceMatch = fenceRegex.exec(trimmed);
  }

  // 4. Direct raw JSON fallback
  if (trimmed.startsWith('{')) {
    const balanced = extractFirstBalancedJsonObject(trimmed);
    if (balanced) {
      const res = tryParseJsonEnvelope(balanced, expectedAppId);
      if (res) return res;
    }
  }

  return { ok: false, reason: 'not_found' };
}

function extractFirstBalancedJsonObject(text: string): string | null {
  let depth = 0;
  let inString = false;
  let escapeNext = false;
  let startIndex = -1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escapeNext = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === '{') {
      if (depth === 0) startIndex = i;
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0 && startIndex !== -1) {
        return text.slice(startIndex, i + 1);
      }
    }
  }
  return null;
}

export interface PayloadValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateActionPayload(
  schema: JsonSchemaNode,
  value: unknown,
  path = 'payload'
): PayloadValidationResult {
  const errors: string[] = [];
  validateNode(schema, value, path, errors);
  return { valid: errors.length === 0, errors };
}

function validateNode(
  schema: JsonSchemaNode,
  value: unknown,
  path: string,
  errors: string[]
): void {
  if (schema.enum && !schema.enum.includes(value as string | number | boolean)) {
    errors.push(`${path} must be one of [${schema.enum.join(', ')}]`);
    return;
  }

  switch (schema.type) {
    case 'object': {
      if (!isPlainObject(value)) {
        errors.push(`${path} must be an object`);
        return;
      }
      if (schema.required) {
        for (const reqKey of schema.required) {
          if (!(reqKey in value) || value[reqKey] === undefined || value[reqKey] === null) {
            errors.push(`${path}.${reqKey} is required`);
          }
        }
      }
      if (schema.properties) {
        for (const [propKey, propSchema] of Object.entries(schema.properties)) {
          if (propKey in value && value[propKey] !== undefined && value[propKey] !== null) {
            validateNode(propSchema, value[propKey], `${path}.${propKey}`, errors);
          }
        }
      }
      if (
        schema.additionalProperties &&
        typeof schema.additionalProperties === 'object'
      ) {
        const knownKeys = new Set(Object.keys(schema.properties ?? {}));
        for (const [k, v] of Object.entries(value)) {
          if (!knownKeys.has(k) && v !== undefined) {
            validateNode(schema.additionalProperties, v, `${path}.${k}`, errors);
          }
        }
      }
      break;
    }
    case 'array': {
      if (!Array.isArray(value)) {
        errors.push(`${path} must be an array`);
        return;
      }
      if (schema.minItems !== undefined && value.length < schema.minItems) {
        errors.push(`${path} must contain at least ${schema.minItems} item(s)`);
      }
      if (schema.maxItems !== undefined && value.length > schema.maxItems) {
        errors.push(`${path} must contain at most ${schema.maxItems} item(s)`);
      }
      if (schema.items) {
        for (let i = 0; i < value.length; i += 1) {
          validateNode(schema.items, value[i], `${path}[${i}]`, errors);
        }
      }
      break;
    }
    case 'string': {
      if (typeof value !== 'string') {
        errors.push(`${path} must be a string`);
        return;
      }
      if (schema.minLength !== undefined && value.trim().length < schema.minLength) {
        errors.push(`${path} must be at least ${schema.minLength} character(s)`);
      }
      if (schema.maxLength !== undefined && value.length > schema.maxLength) {
        errors.push(`${path} must be at most ${schema.maxLength} character(s)`);
      }
      break;
    }
    case 'number':
    case 'integer': {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        errors.push(`${path} must be a valid number`);
        return;
      }
      if (schema.type === 'integer' && !Number.isInteger(value)) {
        errors.push(`${path} must be an integer`);
      }
      if (schema.minimum !== undefined && value < schema.minimum) {
        errors.push(`${path} must be >= ${schema.minimum}`);
      }
      if (schema.maximum !== undefined && value > schema.maximum) {
        errors.push(`${path} must be <= ${schema.maximum}`);
      }
      break;
    }
    case 'boolean': {
      if (typeof value !== 'boolean') {
        errors.push(`${path} must be a boolean`);
      }
      break;
    }
  }
}

export class AgentReplayStore {
  private readonly storageKey: string;
  private readonly maxEntries: number;

  constructor(storageKey = 'qozara_agent_consumed_cmds_v1', maxEntries = DEFAULT_REPLAY_MAX_ENTRIES) {
    this.storageKey = storageKey;
    this.maxEntries = Math.max(1, maxEntries);
  }

  private readList(): string[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  private writeList(ids: string[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(ids));
    } catch {
      // Ignore storage quota errors
    }
  }

  hasConsumed(cmdId: string): boolean {
    const trimmed = cmdId.trim();
    if (!trimmed) return false;
    return this.readList().includes(trimmed);
  }

  markConsumed(cmdId: string): void {
    const trimmed = cmdId.trim();
    if (!trimmed) return;
    const existing = this.readList().filter((id) => id !== trimmed);
    existing.push(trimmed);
    const bounded =
      existing.length > this.maxEntries
        ? existing.slice(existing.length - this.maxEntries)
        : existing;
    this.writeList(bounded);
  }
}

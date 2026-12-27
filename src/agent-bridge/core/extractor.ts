import { extractErrorMessage } from '../diagnostics/errors.js';
import type { AgentErrorCode } from '../types/diagnostics.js';
import type { QozaraAgentEnvelope } from '../types/protocol.js';
import { decodeBase64Url, encodeBase64Url } from './base64url.js';
import { containsForbiddenKeys, isPlainObject } from './schema-validator.js';

export const MAX_AGENT_ENVELOPE_CHARS = 16_384;
export const AGENT_HASH_PARAM = 'qozara_cmd';
export const AGENT_CLIPBOARD_PREFIX = 'qozara-cmd:v1:';

export type ExtractEnvelopeFailureReason =
  | 'empty'
  | 'payload_too_large'
  | 'not_found'
  | 'malformed_encoding'
  | 'invalid_envelope'
  | 'app_mismatch';

export interface ExtractEnvelopeFailure {
  ok: false;
  reason: ExtractEnvelopeFailureReason;
  code: AgentErrorCode;
  message: string;
  targetAppId?: string;
  cause?: unknown;
}

export type ExtractEnvelopeResult =
  | { ok: true; envelope: QozaraAgentEnvelope }
  | ExtractEnvelopeFailure;

const CURLY_DOUBLE_QUOTES_RE = /[\u201C\u201D\u201E\u201F\u2033\u2036]/g;
const MISSING_KEY_QUOTE_RE = /([{,]\s*)([A-Za-z_][A-Za-z0-9_-]*)"(\s*:)/g;
const UNQUOTED_KEY_RE = /([{,]\s*)([A-Za-z_][A-Za-z0-9_-]*)(\s*:)/g;
const TRAILING_COMMA_RE = /,(\s*[}\]])/g;

export function normalizeCurlyDoubleQuotes(text: string): string {
  return text.replace(CURLY_DOUBLE_QUOTES_RE, '"');
}

/**
 * Best-effort fallback repair for minor JSON typos commonly emitted by local/mobile LLMs
 * (smart curly quotes, missing opening quote on object keys like `unit":"g"`, unquoted
 * object keys, and trailing commas). Invoked only when strict `JSON.parse()` fails.
 */
export function repairCommonLlmJsonTypos(text: string): string {
  return normalizeCurlyDoubleQuotes(text)
    .replace(MISSING_KEY_QUOTE_RE, '$1"$2"$3')
    .replace(UNQUOTED_KEY_RE, '$1"$2"$3')
    .replace(TRAILING_COMMA_RE, '$1');
}

function fnv1a32Hex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function encodeAgentUrlHash(envelope: QozaraAgentEnvelope): string {
  const json = JSON.stringify(envelope);
  return `#${AGENT_HASH_PARAM}=${encodeBase64Url(json)}`;
}

export function encodeClipboardEnvelope(envelope: QozaraAgentEnvelope): string {
  return `${AGENT_CLIPBOARD_PREFIX}${JSON.stringify(envelope)}`;
}

export function parseEnvelopeCandidate(
  parsed: unknown,
  expectedAppId?: string
): ExtractEnvelopeResult {
  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      reason: 'invalid_envelope',
      code: 'INVALID_ENVELOPE',
      message: 'Envelope root must be a plain JSON object',
    };
  }
  if (containsForbiddenKeys(parsed)) {
    return {
      ok: false,
      reason: 'invalid_envelope',
      code: 'PROTOTYPE_POLLUTION_BLOCKED',
      message: 'Envelope contains forbidden prototype keys or exceeds maximum nesting depth',
    };
  }

  const v = Object.hasOwn(parsed, 'v') ? parsed.v : undefined;
  const rawAppId =
    Object.hasOwn(parsed, 'appId') && typeof parsed.appId === 'string'
      ? parsed.appId.trim()
      : '';
  const appId = rawAppId || expectedAppId || '';
  let rawCmdId = '';
  if (Object.hasOwn(parsed, 'cmdId')) {
    if (typeof parsed.cmdId === 'string') {
      rawCmdId = parsed.cmdId.trim();
    } else if (typeof parsed.cmdId === 'number' && Number.isFinite(parsed.cmdId)) {
      rawCmdId = String(parsed.cmdId);
    }
  }
  const action =
    Object.hasOwn(parsed, 'action') && typeof parsed.action === 'string'
      ? parsed.action.trim()
      : '';
  let payload: unknown = Object.hasOwn(parsed, 'payload') ? parsed.payload : undefined;

  // Recover gracefully when smaller/local LLMs emit action parameters flat at envelope root
  // instead of nesting them under "payload": {...}.
  if (payload === undefined) {
    const metadataKeys = new Set(['v', 'appId', 'cmdId', 'ts', 'action', 'payload']);
    const synthesized: Record<string, unknown> = {};
    let hasSynthesizedKey = false;
    for (const key of Object.keys(parsed)) {
      if (!metadataKeys.has(key) && parsed[key] !== undefined) {
        synthesized[key] = parsed[key];
        hasSynthesizedKey = true;
      }
    }
    if (hasSynthesizedKey) {
      payload = synthesized;
    }
  }

  if (
    (v !== undefined && v !== 1 && v !== '1') ||
    !appId ||
    !action ||
    !isPlainObject(payload)
  ) {
    return {
      ok: false,
      reason: 'invalid_envelope',
      code: 'INVALID_ENVELOPE',
      message:
        'Envelope must include action, a plain object payload, and matching appId (optional v: 1)',
    };
  }

  if (rawAppId && expectedAppId && rawAppId !== expectedAppId) {
    return {
      ok: false,
      reason: 'app_mismatch',
      code: 'APP_ID_MISMATCH',
      message: `Command targets app "${rawAppId}", expected "${expectedAppId}"`,
      targetAppId: rawAppId,
    };
  }

  const cmdId =
    rawCmdId || `auto-${fnv1a32Hex(JSON.stringify({ appId, action, payload }))}`;

  const envelope: QozaraAgentEnvelope = {
    v: 1,
    appId,
    cmdId,
    action,
    payload,
    ...(Object.hasOwn(parsed, 'ts') && typeof parsed.ts === 'number' && Number.isFinite(parsed.ts)
      ? { ts: parsed.ts }
      : {}),
  };

  return { ok: true, envelope };
}

function tryParseJsonEnvelope(
  jsonText: string,
  expectedAppId?: string
): ExtractEnvelopeResult {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    return parseEnvelopeCandidate(parsed, expectedAppId);
  } catch (err) {
    const repaired = repairCommonLlmJsonTypos(jsonText);
    if (repaired !== jsonText) {
      try {
        const normalized: unknown = JSON.parse(repaired);
        return parseEnvelopeCandidate(normalized, expectedAppId);
      } catch {
        // Fall through to original parse error reporting
      }
    }
    return {
      ok: false,
      reason: 'malformed_encoding',
      code: 'INVALID_JSON_SYNTAX',
      message: `JSON syntax error: ${extractErrorMessage(err, 'unable to parse JSON')}`,
      cause: err,
    };
  }
}

/**
 * Extracts a `QozaraAgentEnvelope` from:
 * 1. `#qozara_cmd=<base64url | encodeURIComponent(JSON)>` or Markdown/plain URLs containing it
 * 2. `qozara-cmd:v1:{...}` raw JSON or `qozara-cmd:v1:<base64url>` clipboard strings
 * 3. Markdown ```json ... ``` blocks inside conversational share payloads
 * 4. Direct raw JSON strings matching the v1 envelope contract
 */
export function extractAgentEnvelope(
  rawInput: string,
  expectedAppId?: string
): ExtractEnvelopeResult {
  if (typeof rawInput !== 'string') {
    return {
      ok: false,
      reason: 'empty',
      code: 'EMPTY_INPUT',
      message: 'Input is empty or not a string',
    };
  }
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: 'empty',
      code: 'EMPTY_INPUT',
      message: 'Input string is empty',
    };
  }
  if (trimmed.length > MAX_AGENT_ENVELOPE_CHARS) {
    return {
      ok: false,
      reason: 'payload_too_large',
      code: 'PAYLOAD_TOO_LARGE',
      message: `Input length (${trimmed.length}) exceeds max ${MAX_AGENT_ENVELOPE_CHARS} characters`,
    };
  }

  let lastFailure: ExtractEnvelopeFailure | null = null;

  // 1. Check #qozara_cmd=<token> or ?qozara_cmd=<token> (supports both base64url and encodeURIComponent JSON)
  const hashRegex = /(?:[#?&])qozara_cmd=([^\s&#]+)/g;
  let hashMatch: RegExpExecArray | null = hashRegex.exec(trimmed);
  while (hashMatch !== null) {
    const captured = hashMatch[1];
    let decodedToken = captured;
    let uriError: unknown = null;

    try {
      decodedToken = decodeURIComponent(captured);
    } catch (err) {
      uriError = err;
      const withoutParen = captured.replace(/\)+$/g, '');
      try {
        decodedToken = decodeURIComponent(withoutParen);
        uriError = null;
      } catch (retryErr) {
        uriError = retryErr;
      }
    }

    if (uriError) {
      lastFailure = {
        ok: false,
        reason: 'malformed_encoding',
        code: 'MALFORMED_URI_ENCODING',
        message: `Malformed URL encoding in #qozara_cmd: ${extractErrorMessage(uriError, 'invalid URI sequence')}`,
        cause: uriError,
      };
    } else if (decodedToken.startsWith('{')) {
      const balanced =
        extractFirstBalancedJsonObject(decodedToken) ??
        extractFirstBalancedJsonObject(repairCommonLlmJsonTypos(decodedToken));
      if (balanced) {
        const direct = tryParseJsonEnvelope(balanced, expectedAppId);
        if (direct.ok || direct.reason === 'app_mismatch') return direct;
        lastFailure = direct;
      } else {
        lastFailure = {
          ok: false,
          reason: 'malformed_encoding',
          code: 'INVALID_JSON_SYNTAX',
          message: 'JSON payload inside #qozara_cmd has unbalanced braces or appears truncated',
        };
      }
    } else {
      const cleanBase64 = decodedToken.replace(/[^A-Za-z0-9\-_=]+$/g, '');
      const decodedB64 = decodeBase64Url(cleanBase64);
      if (decodedB64.ok) {
        const res = tryParseJsonEnvelope(decodedB64.text, expectedAppId);
        if (res.ok || res.reason === 'app_mismatch') return res;
        lastFailure = res;
      } else {
        lastFailure = {
          ok: false,
          reason: 'malformed_encoding',
          code: decodedB64.code,
          message: decodedB64.message,
          cause: decodedB64.cause,
        };
      }
    }
    hashMatch = hashRegex.exec(trimmed);
  }

  // 2. Check qozara-cmd:v1: armor prefix (case-insensitive; supports raw JSON object or base64url)
  const prefixIndex = trimmed.toLowerCase().indexOf(AGENT_CLIPBOARD_PREFIX);
  if (prefixIndex !== -1) {
    const afterPrefix = trimmed.slice(prefixIndex + AGENT_CLIPBOARD_PREFIX.length).trim();
    if (afterPrefix.startsWith('{')) {
      const balanced =
        extractFirstBalancedJsonObject(afterPrefix) ??
        extractFirstBalancedJsonObject(repairCommonLlmJsonTypos(afterPrefix));
      if (balanced) {
        const res = tryParseJsonEnvelope(balanced, expectedAppId);
        if (res.ok || res.reason === 'app_mismatch') return res;
        return res;
      }
      return {
        ok: false,
        reason: 'malformed_encoding',
        code: 'INVALID_JSON_SYNTAX',
        message: 'Clipboard command JSON after prefix has unbalanced braces or appears truncated',
      };
    }
    const tokenMatch = afterPrefix.match(/^([A-Za-z0-9\-_=]+)/);
    if (tokenMatch?.[1]) {
      const decoded = decodeBase64Url(tokenMatch[1]);
      if (decoded.ok) {
        return tryParseJsonEnvelope(decoded.text, expectedAppId);
      }
      return {
        ok: false,
        reason: 'malformed_encoding',
        code: decoded.code,
        message: decoded.message,
        cause: decoded.cause,
      };
    }
    return {
      ok: false,
      reason: 'malformed_encoding',
      code: 'MALFORMED_BASE64',
      message: 'Clipboard prefix was present without valid JSON or Base64URL payload',
    };
  }

  // 3. Linear scan of Markdown fenced code blocks (``` ... ```) without regex backtracking
  let searchPos = 0;
  while (searchPos < trimmed.length) {
    const openIdx = trimmed.indexOf('```', searchPos);
    if (openIdx === -1) break;
    const newlineIdx = trimmed.indexOf('\n', openIdx + 3);
    const closeIdx = trimmed.indexOf('```', openIdx + 3);
    if (closeIdx === -1) break;

    const contentStart = newlineIdx !== -1 && newlineIdx < closeIdx ? newlineIdx + 1 : openIdx + 3;
    const candidateText = trimmed.slice(contentStart, closeIdx).trim();
    if (candidateText.toLowerCase().startsWith(AGENT_CLIPBOARD_PREFIX)) {
      const inner = extractAgentEnvelope(candidateText, expectedAppId);
      if (inner.ok || inner.reason === 'app_mismatch') return inner;
      lastFailure = inner;
    } else if (candidateText.startsWith('{')) {
      const balanced = extractFirstBalancedJsonObject(candidateText);
      const res = tryParseJsonEnvelope(balanced ?? candidateText, expectedAppId);
      if (res.ok || res.reason === 'app_mismatch') return res;
      lastFailure = res;
    }
    searchPos = closeIdx + 3;
  }

  // 4. Direct raw JSON fallback (also finds embedded JSON objects inside surrounding LLM prose)
  let bracePos = trimmed.indexOf('{');
  let braceAttempts = 0;
  while (bracePos !== -1 && braceAttempts < 8) {
    braceAttempts += 1;
    const slice = trimmed.slice(bracePos);
    const balanced =
      extractFirstBalancedJsonObject(slice) ??
      extractFirstBalancedJsonObject(repairCommonLlmJsonTypos(slice));
    if (balanced) {
      const res = tryParseJsonEnvelope(balanced, expectedAppId);
      if (res.ok || res.reason === 'app_mismatch') return res;
      const looksLikeQozaraSnippet =
        bracePos === 0 ||
        /["\u201C\u201D](?:action|appId|payload|cmdId)["\u201C\u201D]/.test(balanced);
      if (looksLikeQozaraSnippet) {
        lastFailure = res;
      }
      bracePos = trimmed.indexOf('{', bracePos + balanced.length);
    } else {
      if (bracePos === 0 && !lastFailure) {
        lastFailure = {
          ok: false,
          reason: 'malformed_encoding',
          code: 'INVALID_JSON_SYNTAX',
          message: 'Raw JSON object has unbalanced braces or appears truncated',
        };
      }
      bracePos = trimmed.indexOf('{', bracePos + 1);
    }
  }

  return (
    lastFailure ?? {
      ok: false,
      reason: 'not_found',
      code: 'ENVELOPE_NOT_FOUND',
      message: 'No Qozara agent command envelope found in input',
    }
  );
}

function extractFirstBalancedJsonObject(text: string): string | null {
  const normalized = normalizeCurlyDoubleQuotes(text);
  let depth = 0;
  let inString = false;
  let escapeNext = false;
  let startIndex = -1;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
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
        return normalized.slice(startIndex, i + 1);
      }
    }
  }
  return null;
}

import { extractErrorMessage } from '../diagnostics/errors.js';

export type Base64DecodeResult =
  | { ok: true; text: string }
  | { ok: false; code: 'MALFORMED_BASE64'; message: string; cause?: unknown };

export function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeBase64Url(encoded: string): Base64DecodeResult {
  const normalized = encoded.trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!normalized || /[^A-Za-z0-9+/=]/.test(normalized)) {
    return {
      ok: false,
      code: 'MALFORMED_BASE64',
      message: 'Input is not a valid Base64URL character sequence',
    };
  }
  try {
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return {
      ok: true,
      text: new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    };
  } catch (err) {
    return {
      ok: false,
      code: 'MALFORMED_BASE64',
      message: `Failed to decode Base64URL UTF-8 bytes: ${extractErrorMessage(err, 'invalid encoding')}`,
      cause: err,
    };
  }
}

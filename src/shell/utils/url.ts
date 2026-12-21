/**
 * Returns the URL string only if it uses an explicitly allowed safe scheme
 * (`https:`, `http:`, or `mailto:`). Returns `undefined` for `javascript:`,
 * `data:`, malformed URLs, or empty values.
 */
export function sanitizeExternalUrl(
  rawUrl: string | undefined | null,
  allowedProtocols: readonly string[] = ['https:', 'http:', 'mailto:'],
): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return undefined;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return undefined;
  }
  const normalizedAllowed = allowedProtocols.map((p) => p.toLowerCase());
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) {
      return undefined;
    }
    if (normalizedAllowed.includes(parsed.protocol.toLowerCase())) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

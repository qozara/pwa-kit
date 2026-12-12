import { extractErrorMessage } from '../diagnostics/errors.js';
import type { AgentDiagnosticsCollector } from '../diagnostics/logger.js';

export function scrubUrlIngress(
  options: { clearHash?: boolean; clearParams?: string[] },
  diagnostics?: AgentDiagnosticsCollector
): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  let changed = false;

  if (options.clearHash && url.hash) {
    url.hash = '';
    changed = true;
  }
  if (options.clearParams) {
    for (const param of options.clearParams) {
      if (url.searchParams.has(param)) {
        url.searchParams.delete(param);
        changed = true;
      }
    }
  }

  if (changed) {
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    try {
      window.history.replaceState(window.history.state, document.title, nextUrl);
    } catch (err) {
      diagnostics?.emit({
        level: 'warn',
        code: 'STORAGE_FALLBACK_ACTIVE',
        message: `Failed to scrub URL ingress parameters via history.replaceState: ${extractErrorMessage(err, 'history API blocked')}`,
        cause: err,
      });
    }
  }
}

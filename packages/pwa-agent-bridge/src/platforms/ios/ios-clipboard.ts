import { extractErrorMessage } from '../../diagnostics/errors.js';
import type { AgentDiagnosticsCollector } from '../../diagnostics/logger.js';

export type ClipboardReadAttemptResult =
  | { status: 'ok'; text: string }
  | { status: 'empty' }
  | { status: 'permission_denied'; message: string }
  | { status: 'unavailable'; message: string }
  | { status: 'read_failed'; message: string };

export interface ClipboardReadOptions {
  skipConsole?: boolean;
  isIosAutoRead?: boolean;
}

export async function readClipboardTextSafely(
  diagnostics?: AgentDiagnosticsCollector,
  options: ClipboardReadOptions = {}
): Promise<ClipboardReadAttemptResult> {
  if (typeof navigator === 'undefined' || typeof navigator.clipboard?.readText !== 'function') {
    const message = 'Clipboard readText API is unavailable in this browser context';
    diagnostics?.emit({
      level: 'warn',
      code: 'CLIPBOARD_UNAVAILABLE',
      source: 'clipboard',
      message,
      skipConsole: options.skipConsole,
    });
    return { status: 'unavailable', message };
  }

  try {
    const rawText = await navigator.clipboard.readText();
    if (!rawText || !rawText.trim()) {
      return { status: 'empty' };
    }
    return { status: 'ok', text: rawText };
  } catch (err) {
    const errName =
      err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
    const rawMsg =
      err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : '';
    const message = rawMsg.trim() || extractErrorMessage(err, 'Clipboard read failed');
    const isPermissionError =
      errName === 'NotAllowedError' ||
      errName === 'SecurityError' ||
      /permission|denied|not allowed/i.test(message);

    if (isPermissionError) {
      const diagMessage = options.isIosAutoRead
        ? `iOS WebKit blocked automatic background clipboard read (${message}). Tap "Paste AI Command" to import.`
        : message;
      diagnostics?.emit({
        level: 'warn',
        code: 'CLIPBOARD_PERMISSION_DENIED',
        source: 'clipboard',
        message: diagMessage,
        cause: err,
        skipConsole: options.skipConsole,
      });
      return { status: 'permission_denied', message };
    }

    diagnostics?.emit({
      level: 'error',
      code: 'CLIPBOARD_READ_FAILED',
      source: 'clipboard',
      message,
      cause: err,
      skipConsole: options.skipConsole,
    });
    return { status: 'read_failed', message };
  }
}

export async function clearClipboardBestEffort(
  diagnostics?: AgentDiagnosticsCollector
): Promise<boolean> {
  if (typeof navigator === 'undefined' || typeof navigator.clipboard?.writeText !== 'function') {
    return false;
  }
  try {
    await navigator.clipboard.writeText('');
    return true;
  } catch (err) {
    diagnostics?.emit({
      level: 'warn',
      code: 'CLIPBOARD_WRITE_FAILED',
      source: 'clipboard',
      message: `Failed to clear consumed command from clipboard: ${extractErrorMessage(err, 'write rejected')}`,
      cause: err,
    });
    return false;
  }
}

import { extractErrorMessage } from '../diagnostics/errors.js';
import type { AgentDiagnosticsCollector } from '../diagnostics/logger.js';

export const DEFAULT_REPLAY_MAX_ENTRIES = 50;

export class AgentReplayStore {
  private readonly storageKey: string;
  private readonly maxEntries: number;
  private readonly diagnostics?: AgentDiagnosticsCollector;
  private memoryFallback: string[] = [];
  private usingMemoryFallback = false;

  constructor(
    storageKey = 'qozara_agent_consumed_cmds_v1',
    maxEntries = DEFAULT_REPLAY_MAX_ENTRIES,
    diagnostics?: AgentDiagnosticsCollector
  ) {
    this.storageKey = storageKey;
    this.maxEntries = Math.max(1, maxEntries);
    this.diagnostics = diagnostics;
  }

  isUsingMemoryFallback(): boolean {
    return this.usingMemoryFallback;
  }

  private activateFallback(operation: 'read' | 'write', err: unknown): void {
    const wasActive = this.usingMemoryFallback;
    this.usingMemoryFallback = true;
    if (!wasActive) {
      this.diagnostics?.emit({
        level: 'warn',
        code: 'STORAGE_FALLBACK_ACTIVE',
        message: `localStorage ${operation} failed for replay store; using in-memory fallback`,
        details: {
          storage: 'localStorage',
          key: this.storageKey,
          reason: extractErrorMessage(err, 'storage_unavailable'),
        },
        cause: err,
      });
    }
  }

  private readList(): string[] {
    if (this.usingMemoryFallback || typeof localStorage === 'undefined') {
      return this.memoryFallback;
    }
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      const valid = Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string')
        : [];
      this.memoryFallback = valid;
      return valid;
    } catch (err) {
      this.activateFallback('read', err);
      return this.memoryFallback;
    }
  }

  private writeList(ids: string[]): void {
    this.memoryFallback = ids;
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(ids));
    } catch (err) {
      this.activateFallback('write', err);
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

import { extractErrorMessage } from '../diagnostics/errors.js';
import type { AgentDiagnosticsCollector } from '../diagnostics/logger.js';

export const DEFAULT_REPLAY_MAX_ENTRIES = 50;
export const DEFAULT_REPLAY_TTL_MS = 5 * 60 * 1000;

interface StoredReplayEntry {
  id: string;
  ts: number;
}

export class AgentReplayStore {
  private readonly storageKey: string;
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly diagnostics?: AgentDiagnosticsCollector;
  private memoryFallback: StoredReplayEntry[] = [];
  private usingMemoryFallback = false;

  constructor(
    storageKey = 'qozara_agent_consumed_cmds_v1',
    maxEntries = DEFAULT_REPLAY_MAX_ENTRIES,
    diagnostics?: AgentDiagnosticsCollector,
    ttlMs = DEFAULT_REPLAY_TTL_MS
  ) {
    this.storageKey = storageKey;
    this.maxEntries = Math.max(1, maxEntries);
    this.ttlMs = Math.max(0, ttlMs);
    this.diagnostics = diagnostics;
  }

  isUsingMemoryFallback(): boolean {
    return this.usingMemoryFallback;
  }

  private getStorage(): Storage | null {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage;
    }
    return null;
  }

  private activateFallback(operation: 'read' | 'write', err: unknown): void {
    const wasActive = this.usingMemoryFallback;
    this.usingMemoryFallback = true;
    if (!wasActive) {
      this.diagnostics?.emit({
        level: 'warn',
        code: 'STORAGE_FALLBACK_ACTIVE',
        message: `sessionStorage ${operation} failed for replay store; using in-memory fallback`,
        details: {
          storage: 'sessionStorage',
          key: this.storageKey,
          reason: extractErrorMessage(err, 'storage_unavailable'),
        },
        cause: err,
      });
    }
  }

  private pruneExpired(entries: StoredReplayEntry[], now: number): StoredReplayEntry[] {
    if (this.ttlMs <= 0) return entries;
    return entries.filter((entry) => now - entry.ts < this.ttlMs);
  }

  private readList(now = Date.now()): StoredReplayEntry[] {
    const storage = this.getStorage();
    if (this.usingMemoryFallback || !storage) {
      this.memoryFallback = this.pruneExpired(this.memoryFallback, now);
      return this.memoryFallback;
    }
    try {
      const raw = storage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const normalized: StoredReplayEntry[] = [];
      for (const item of parsed) {
        if (typeof item === 'string' && item.trim()) {
          normalized.push({ id: item.trim(), ts: now });
        } else if (
          item &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).id === 'string' &&
          typeof (item as Record<string, unknown>).ts === 'number' &&
          Number.isFinite((item as Record<string, unknown>).ts)
        ) {
          normalized.push({
            id: ((item as Record<string, unknown>).id as string).trim(),
            ts: (item as Record<string, unknown>).ts as number,
          });
        }
      }
      const active = this.pruneExpired(normalized, now);
      this.memoryFallback = active;
      return active;
    } catch (err) {
      this.activateFallback('read', err);
      this.memoryFallback = this.pruneExpired(this.memoryFallback, now);
      return this.memoryFallback;
    }
  }

  private writeList(entries: StoredReplayEntry[]): void {
    this.memoryFallback = entries;
    const storage = this.getStorage();
    if (!storage) {
      return;
    }
    try {
      storage.setItem(this.storageKey, JSON.stringify(entries));
    } catch (err) {
      this.activateFallback('write', err);
    }
  }

  hasConsumed(cmdId: string, now = Date.now()): boolean {
    const trimmed = cmdId.trim();
    if (!trimmed) return false;
    return this.readList(now).some((entry) => entry.id === trimmed);
  }

  markConsumed(cmdId: string, now = Date.now()): void {
    const trimmed = cmdId.trim();
    if (!trimmed) return;
    const existing = this.readList(now).filter((entry) => entry.id !== trimmed);
    existing.push({ id: trimmed, ts: now });
    const bounded =
      existing.length > this.maxEntries
        ? existing.slice(existing.length - this.maxEntries)
        : existing;
    this.writeList(bounded);
  }
}

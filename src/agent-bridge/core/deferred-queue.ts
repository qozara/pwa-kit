import { extractErrorMessage } from '../diagnostics/errors.js';
import type { AgentDiagnosticsCollector } from '../diagnostics/logger.js';
import type { AgentIngressSource, QozaraAgentEnvelope } from '../types/protocol.js';
import { parseEnvelopeCandidate } from './extractor.js';
import { isPlainObject } from './schema-validator.js';

export interface StoredDeferredItem {
  envelope: QozaraAgentEnvelope;
  source: AgentIngressSource;
  reason?: string;
}

const VALID_SOURCES = new Set<AgentIngressSource>([
  'url_hash',
  'share_target',
  'clipboard',
  'webmcp',
  'self_test',
]);

export function getDeferredQueueStorageKey(appId: string): string {
  return `qozara_agent_deferred_queue_${appId}`;
}

export class DeferredCommandQueue {
  private readonly appId: string;
  private readonly storageKey: string;
  private readonly diagnostics?: AgentDiagnosticsCollector;
  private memoryFallback: StoredDeferredItem[] = [];
  private usingMemoryFallback = false;

  constructor(appId: string, diagnostics?: AgentDiagnosticsCollector) {
    this.appId = appId;
    this.storageKey = getDeferredQueueStorageKey(appId);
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
        message: `sessionStorage ${operation} failed for deferred queue; keeping commands in memory`,
        details: {
          storage: 'sessionStorage',
          key: this.storageKey,
          reason: extractErrorMessage(err, 'storage_unavailable'),
        },
        cause: err,
      });
    }
  }

  readAll(): StoredDeferredItem[] {
    if (this.usingMemoryFallback || typeof sessionStorage === 'undefined') {
      return [...this.memoryFallback];
    }
    try {
      const raw = sessionStorage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      const validItems: StoredDeferredItem[] = [];
      for (const item of parsed) {
        if (!isPlainObject(item)) continue;
        const source = item.source as AgentIngressSource;
        if (!VALID_SOURCES.has(source)) continue;
        const envCheck = parseEnvelopeCandidate(item.envelope, this.appId);
        if (envCheck.ok) {
          validItems.push({
            envelope: envCheck.envelope,
            source,
            ...(typeof item.reason === 'string' && item.reason ? { reason: item.reason } : {}),
          });
        }
      }
      this.memoryFallback = validItems;
      return validItems;
    } catch (err) {
      this.activateFallback('read', err);
      return [...this.memoryFallback];
    }
  }

  writeAll(items: StoredDeferredItem[]): void {
    this.memoryFallback = [...items];
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    try {
      if (items.length === 0) {
        sessionStorage.removeItem(this.storageKey);
      } else {
        sessionStorage.setItem(this.storageKey, JSON.stringify(items));
      }
    } catch (err) {
      this.activateFallback('write', err);
    }
  }

  enqueue(item: StoredDeferredItem): void {
    const existing = this.readAll().filter((x) => x.envelope.cmdId !== item.envelope.cmdId);
    existing.push(item);
    this.writeAll(existing);
  }

  clear(): void {
    this.writeAll([]);
  }

  size(): number {
    return this.readAll().length;
  }
}

import { extractErrorMessage, summarizePayloadStructure } from '../diagnostics/errors.js';
import type { AgentDiagnosticsCollector } from '../diagnostics/logger.js';
import type {
  AgentActionDescriptor,
  AgentDispatchResult,
  AgentIngressSource,
  QozaraAgentEnvelope,
} from '../types/protocol.js';
import { DeferredCommandQueue, type StoredDeferredItem } from './deferred-queue.js';
import { extractAgentEnvelope } from './extractor.js';
import { AgentReplayStore } from './replay-store.js';
import {
  canonicalizeKey,
  isPlainObject,
  normalizePayloadKeys,
  validateActionPayload,
} from './schema-validator.js';

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    const entries = keys
      .filter((k) => value[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function fnv1a32Hex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function computeReplayKey(
  envelope: Pick<QozaraAgentEnvelope, 'cmdId' | 'action' | 'payload'>,
  contextKey?: string
): string {
  const fingerprint = fnv1a32Hex(
    canonicalJson({ action: envelope.action, payload: envelope.payload })
  );
  const scopePrefix = contextKey?.trim() ? `${contextKey.trim()}:` : '';
  return `${scopePrefix}${envelope.cmdId}:${fingerprint}`;
}

export interface AgentCommandDispatcherConfig {
  appId: string;
  actions: readonly AgentActionDescriptor[];
  isReady?: boolean;
  /** Optional host context scope (e.g. active group ID) so switching contexts allows re-running the same command. */
  contextKey?: string;
  diagnostics?: AgentDiagnosticsCollector;
  replayStore?: AgentReplayStore;
  deferredQueue?: DeferredCommandQueue;
}

export class AgentCommandDispatcher {
  private readonly appId: string;
  private actions: readonly AgentActionDescriptor[];
  private isReady: boolean;
  private contextKey?: string;
  private readonly diagnostics?: AgentDiagnosticsCollector;
  private readonly replayStore: AgentReplayStore;
  private readonly deferredQueue: DeferredCommandQueue;
  private readonly inFlightCmdIds = new Set<string>();
  private inFlightFlush: Promise<AgentDispatchResult[]> | null = null;

  constructor(config: AgentCommandDispatcherConfig) {
    this.appId = config.appId;
    this.actions = config.actions;
    this.isReady = config.isReady ?? true;
    this.contextKey = config.contextKey;
    this.diagnostics = config.diagnostics;
    this.replayStore =
      config.replayStore ??
      new AgentReplayStore(`qozara_agent_consumed_${config.appId}_v1`, 50, config.diagnostics);
    this.deferredQueue =
      config.deferredQueue ?? new DeferredCommandQueue(config.appId, config.diagnostics);
  }

  setActions(actions: readonly AgentActionDescriptor[]): void {
    this.actions = actions;
  }

  setReady(ready: boolean): void {
    this.isReady = ready;
  }

  setContextKey(contextKey?: string): void {
    this.contextKey = contextKey;
  }

  hasDeferred(): boolean {
    return this.deferredQueue.size() > 0;
  }

  getStorageFallbackStatus(): { replayFallback: boolean; deferredFallback: boolean } {
    return {
      replayFallback: this.replayStore.isUsingMemoryFallback(),
      deferredFallback: this.deferredQueue.isUsingMemoryFallback(),
    };
  }

  async dispatchRawInput(
    rawInput: string,
    source: AgentIngressSource,
    skipReplayCheck = false
  ): Promise<AgentDispatchResult> {
    const extracted = extractAgentEnvelope(rawInput, this.appId);
    if (!extracted.ok) {
      this.diagnostics?.emit({
        level: extracted.reason === 'empty' ? 'info' : 'warn',
        code: extracted.code,
        source,
        message: extracted.message,
        details: {
          reason: extracted.reason,
          ...(extracted.targetAppId ? { targetAppId: extracted.targetAppId } : {}),
        },
        cause: extracted.cause,
      });
      return {
        status: 'invalid',
        code: extracted.code,
        message: extracted.message,
        source,
        ...(extracted.targetAppId ? { targetAppId: extracted.targetAppId } : {}),
      };
    }

    return this.dispatchEnvelope(extracted.envelope, source, skipReplayCheck);
  }

  async dispatchEnvelope(
    envelope: QozaraAgentEnvelope,
    source: AgentIngressSource,
    skipReplayCheck = false
  ): Promise<AgentDispatchResult> {
    if (envelope.appId !== this.appId) {
      const message = `Command targets app "${envelope.appId}", expected "${this.appId}"`;
      this.diagnostics?.emit({
        level: 'warn',
        code: 'APP_ID_MISMATCH',
        source,
        message,
        details: {
          targetAppId: envelope.appId,
          expectedAppId: this.appId,
          cmdId: envelope.cmdId,
        },
      });
      return {
        status: 'invalid',
        code: 'APP_ID_MISMATCH',
        message,
        source,
        action: envelope.action,
        cmdId: envelope.cmdId,
        targetAppId: envelope.appId,
      };
    }

    const requestedActionCanon = canonicalizeKey(envelope.action);
    const actionDesc =
      this.actions.find((a) => a.name === envelope.action) ??
      this.actions.find((a) => canonicalizeKey(a.name) === requestedActionCanon);
    if (!actionDesc) {
      const message = `Unknown action "${envelope.action}"`;
      this.diagnostics?.emit({
        level: 'warn',
        code: 'UNKNOWN_ACTION',
        source,
        message,
        details: {
          cmdId: envelope.cmdId,
          action: envelope.action,
          registeredActions: this.actions.map((a) => a.name),
        },
      });
      return {
        status: 'invalid',
        code: 'UNKNOWN_ACTION',
        message,
        source,
        action: envelope.action,
        cmdId: envelope.cmdId,
      };
    }

    const normalizedPayload = normalizePayloadKeys(envelope.payload, actionDesc.inputSchema);
    const validation = validateActionPayload(actionDesc.inputSchema, normalizedPayload);
    if (!validation.valid) {
      const message = validation.errors.join('; ');
      this.diagnostics?.emit({
        level: 'warn',
        code: 'SCHEMA_VALIDATION_FAILED',
        source,
        message,
        details: {
          cmdId: envelope.cmdId,
          action: actionDesc.name,
          validationErrors: validation.errors,
          payloadShape: summarizePayloadStructure(normalizedPayload),
        },
      });
      return {
        status: 'invalid',
        code: 'SCHEMA_VALIDATION_FAILED',
        message,
        source,
        action: actionDesc.name,
        cmdId: envelope.cmdId,
        validationErrors: validation.errors,
      };
    }

    const normalizedEnvelope: QozaraAgentEnvelope =
      actionDesc.name === envelope.action && normalizedPayload === envelope.payload
        ? envelope
        : {
            ...envelope,
            action: actionDesc.name,
            payload: normalizedPayload as Record<string, unknown>,
          };

    const replayKey = computeReplayKey(normalizedEnvelope, this.contextKey);

    // Always block concurrent in-flight execution of the same command; bypass passive replay store when skipReplayCheck is set (e.g. explicit manual Paste)
    if (
      this.inFlightCmdIds.has(replayKey) ||
      (!skipReplayCheck && this.replayStore.hasConsumed(replayKey))
    ) {
      this.diagnostics?.emit({
        level: 'warn',
        code: 'COMMAND_REPLAYED',
        source,
        message: `Ignored duplicate command "${normalizedEnvelope.cmdId}"`,
        details: { cmdId: normalizedEnvelope.cmdId, action: normalizedEnvelope.action },
      });
      return {
        status: 'replayed',
        action: normalizedEnvelope.action,
        cmdId: normalizedEnvelope.cmdId,
        source,
      };
    }

    // Declarative readiness deferral so host actions never duplicate boilerplate checks
    if (!this.isReady && source !== 'self_test') {
      this.deferredQueue.enqueue({ envelope: normalizedEnvelope, source, reason: 'bridge_not_ready' });
      this.diagnostics?.emit({
        level: 'info',
        code: 'COMMAND_DEFERRED',
        source,
        message: `Deferred action "${normalizedEnvelope.action}" until bridge is ready`,
        details: { cmdId: normalizedEnvelope.cmdId, action: normalizedEnvelope.action, reason: 'bridge_not_ready' },
      });
      return {
        status: 'deferred',
        action: normalizedEnvelope.action,
        cmdId: normalizedEnvelope.cmdId,
        source,
        reason: 'bridge_not_ready',
      };
    }

    this.inFlightCmdIds.add(replayKey);
    let wasDeferred = false;
    let deferReason: string | undefined;

    try {
      await actionDesc.execute(normalizedEnvelope.payload, {
        source,
        cmdId: normalizedEnvelope.cmdId,
        envelope: normalizedEnvelope,
        defer: (reason?: string) => {
          wasDeferred = true;
          deferReason = reason;
        },
      });
    } catch (err) {
      const message = extractErrorMessage(err, 'Action execution failed');
      this.diagnostics?.emit({
        level: 'error',
        code: 'ACTION_EXECUTION_FAILED',
        source,
        message,
        details: {
          cmdId: normalizedEnvelope.cmdId,
          action: normalizedEnvelope.action,
          payloadShape: summarizePayloadStructure(normalizedEnvelope.payload),
        },
        cause: err,
      });
      return {
        status: 'invalid',
        code: 'ACTION_EXECUTION_FAILED',
        message,
        source,
        action: normalizedEnvelope.action,
        cmdId: normalizedEnvelope.cmdId,
      };
    } finally {
      this.inFlightCmdIds.delete(replayKey);
    }

    if (wasDeferred) {
      this.deferredQueue.enqueue({ envelope: normalizedEnvelope, source, reason: deferReason });
      this.diagnostics?.emit({
        level: 'info',
        code: 'COMMAND_DEFERRED',
        source,
        message: `Action "${normalizedEnvelope.action}" requested deferral`,
        details: {
          cmdId: normalizedEnvelope.cmdId,
          action: normalizedEnvelope.action,
          ...(deferReason ? { reason: deferReason } : {}),
        },
      });
      return {
        status: 'deferred',
        action: normalizedEnvelope.action,
        cmdId: normalizedEnvelope.cmdId,
        source,
        ...(deferReason ? { reason: deferReason } : {}),
      };
    }

    if (!skipReplayCheck) {
      this.replayStore.markConsumed(replayKey);
    }

    if (this.diagnostics?.shouldEmit('info')) {
      this.diagnostics.emit({
        level: 'info',
        code: 'COMMAND_EXECUTED',
        source,
        message: `Executed action "${normalizedEnvelope.action}"`,
        details: {
          cmdId: normalizedEnvelope.cmdId,
          action: normalizedEnvelope.action,
          payloadShape: summarizePayloadStructure(normalizedEnvelope.payload),
        },
      });
    }

    return {
      status: 'executed',
      action: normalizedEnvelope.action,
      cmdId: normalizedEnvelope.cmdId,
      source,
    };
  }

  async flushDeferredResults(): Promise<AgentDispatchResult[]> {
    if (!this.isReady) {
      return [];
    }
    if (this.inFlightFlush) {
      return this.inFlightFlush;
    }

    const run = async (): Promise<AgentDispatchResult[]> => {
      const snapshot = this.deferredQueue.readAll();
      if (snapshot.length === 0) {
        return [];
      }

      this.deferredQueue.clear();
      const results: AgentDispatchResult[] = [];
      let executedCount = 0;
      const retained: StoredDeferredItem[] = [];

      for (const item of snapshot) {
        const res = await this.dispatchEnvelope(item.envelope, item.source);
        results.push(res);
        if (res.status === 'executed') {
          executedCount += 1;
        } else if (res.status === 'invalid' && res.code === 'ACTION_EXECUTION_FAILED') {
          // Retain valid command whose handler threw transiently
          retained.push(item);
        }
      }

      if (retained.length > 0) {
        const newlyDeferred = this.deferredQueue.readAll();
        const merged = [...retained];
        for (const next of newlyDeferred) {
          const nextKey = computeReplayKey(next.envelope, this.contextKey);
          if (!merged.some((m) => computeReplayKey(m.envelope, this.contextKey) === nextKey)) {
            merged.push(next);
          }
        }
        this.deferredQueue.writeAll(merged);
      }

      if (executedCount > 0 && this.diagnostics?.shouldEmit('info')) {
        this.diagnostics.emit({
          level: 'info',
          code: 'DEFERRED_FLUSHED',
          message: `Flushed ${executedCount} deferred command(s)`,
          details: { count: executedCount },
        });
      }

      return results;
    };

    this.inFlightFlush = run().finally(() => {
      this.inFlightFlush = null;
    });
    return this.inFlightFlush;
  }

  async flushDeferred(): Promise<number> {
    const results = await this.flushDeferredResults();
    return results.filter((r) => r.status === 'executed').length;
  }
}

/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  AgentCommandDispatcher,
  AgentDiagnosticsCollector,
  AgentReplayStore,
  DeferredCommandQueue,
  defineAgentAction,
  encodeClipboardEnvelope,
} from '@qozara/pwa-agent-bridge';

describe('@qozara/pwa-agent-bridge core dispatcher, replay store, and deferred queue', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defers declaratively when isReady=false, flushes when ready, and deduplicates replay cmdIds', async () => {
    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      useConsoleFallback: false,
    });
    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions = [
      defineAgentAction<{ items: Array<{ title: string }> }>({
        name: 'add_tasks',
        title: 'Add Tasks',
        description: 'Queue tasks',
        inputSchema: {
          type: 'object',
          required: ['items'],
          additionalProperties: false,
          properties: {
            items: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                required: ['title'],
                additionalProperties: false,
                properties: { title: { type: 'string', minLength: 1 } },
              },
            },
          },
        },
        execute: executeSpy,
      }),
    ];

    const dispatcher = new AgentCommandDispatcher({
      appId: 'quodo',
      actions,
      isReady: false,
      diagnostics: collector,
    });

    const raw = encodeClipboardEnvelope({
      v: 1,
      appId: 'quodo',
      cmdId: 'disp-1',
      action: 'add_tasks',
      payload: { items: [{ title: 'Hydrate RxDB first' }] },
    });

    const deferredRes = await dispatcher.dispatchRawInput(raw, 'url_hash');
    expect(deferredRes).toEqual({
      status: 'deferred',
      action: 'add_tasks',
      cmdId: 'disp-1',
      source: 'url_hash',
      reason: 'bridge_not_ready',
    });
    expect(executeSpy).not.toHaveBeenCalled();
    expect(dispatcher.hasDeferred()).toBe(true);

    dispatcher.setReady(true);
    const flushedCount = await dispatcher.flushDeferred();
    expect(flushedCount).toBe(1);
    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(dispatcher.hasDeferred()).toBe(false);

    // Replaying the same cmdId must be blocked
    const replayRes = await dispatcher.dispatchRawInput(raw, 'clipboard');
    expect(replayRes).toEqual({
      status: 'replayed',
      action: 'add_tasks',
      cmdId: 'disp-1',
      source: 'clipboard',
    });
    expect(executeSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back to in-memory storage cleanly without data loss when Web Storage throws QuotaExceeded', async () => {
    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      useConsoleFallback: false,
    });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    // Seed pre-existing stale entries in storage BEFORE QuotaExceeded hits
    vi.restoreAllMocks();
    localStorage.setItem('test_replay_mem', JSON.stringify(['old-consumed-id']));
    sessionStorage.setItem(
      'qozara_agent_deferred_queue_quodo',
      JSON.stringify([
        {
          envelope: {
            v: 1,
            appId: 'quodo',
            cmdId: 'old-deferred-id',
            action: 'add_tasks',
            payload: { items: [{ title: 'Old item' }] },
          },
          source: 'url_hash',
        },
      ])
    );

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    const replayStore = new AgentReplayStore('test_replay_mem', 3, collector);
    replayStore.markConsumed('m1');
    replayStore.markConsumed('m2');
    expect(replayStore.isUsingMemoryFallback()).toBe(true);
    expect(replayStore.hasConsumed('m1')).toBe(true);
    expect(replayStore.hasConsumed('m2')).toBe(true);

    const queue = new DeferredCommandQueue('quodo', collector);
    queue.enqueue({
      envelope: {
        v: 1,
        appId: 'quodo',
        cmdId: 'q-mem-1',
        action: 'add_tasks',
        payload: { items: [{ title: 'Keep me in memory' }] },
      },
      source: 'share_target',
      reason: 'awaiting_login',
    });
    expect(queue.isUsingMemoryFallback()).toBe(true);
    expect(queue.readAll().map((i) => i.envelope.cmdId)).toEqual([
      'old-deferred-id',
      'q-mem-1',
    ]);

    const warnings = collector.getEvents().filter((e) => e.code === 'STORAGE_FALLBACK_ACTIVE');
    expect(warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('serializes concurrent flushDeferredResults calls without double execution', async () => {
    const executeSpy = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });
    const actions = [
      defineAgentAction({
        name: 'add_tasks',
        title: 'Add',
        description: 'Add',
        inputSchema: { type: 'object', properties: {} },
        execute: executeSpy,
      }),
    ];
    const dispatcher = new AgentCommandDispatcher({ appId: 'quodo', actions, isReady: false });
    await dispatcher.dispatchEnvelope(
      { v: 1, appId: 'quodo', cmdId: 'conc-1', action: 'add_tasks', payload: {} },
      'url_hash'
    );
    dispatcher.setReady(true);

    const [r1, r2] = await Promise.all([
      dispatcher.flushDeferredResults(),
      dispatcher.flushDeferredResults(),
    ]);
    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(r1).toHaveLength(1);
    expect(r2).toHaveLength(1);
  });

  it('captures thrown action errors in diagnostics instead of swallowing them', async () => {
    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      useConsoleFallback: false,
    });
    const actions = [
      defineAgentAction({
        name: 'failing_action',
        title: 'Fail',
        description: 'Throws',
        inputSchema: { type: 'object', properties: {} },
        execute: async () => {
          throw new Error('RxDB write conflict');
        },
      }),
    ];

    const dispatcher = new AgentCommandDispatcher({
      appId: 'quodo',
      actions,
      diagnostics: collector,
    });

    const res = await dispatcher.dispatchEnvelope(
      {
        v: 1,
        appId: 'quodo',
        cmdId: 'fail-1',
        action: 'failing_action',
        payload: {},
      },
      'clipboard'
    );

    expect(res).toMatchObject({
      status: 'invalid',
      code: 'ACTION_EXECUTION_FAILED',
      message: 'RxDB write conflict',
    });

    const errEvents = collector.getEvents().filter((e) => e.code === 'ACTION_EXECUTION_FAILED');
    expect(errEvents).toHaveLength(1);
    expect(errEvents[0].message).toBe('RxDB write conflict');
  });
});

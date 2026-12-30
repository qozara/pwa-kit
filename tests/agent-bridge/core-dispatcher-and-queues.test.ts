/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  AgentCommandDispatcher,
  AgentDiagnosticsCollector,
  AgentReplayStore,
  DeferredCommandQueue,
  buildAndroidGeminiPrompt,
  buildChatAssistantsPrompt,
  buildIosShortcutsPrompt,
  defineAgentAction,
  encodeClipboardEnvelope,
} from '@qozara/pwa-kit/agent-bridge';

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
      logToConsole: false,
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
      logToConsole: false,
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
      logToConsole: false,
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

  it('allows distinct commands that reuse a static LLM placeholder cmdId while still blocking identical replays', async () => {
    const executedExpenses: unknown[] = [];
    const executedSettlements: unknown[] = [];
    const actions = [
      defineAgentAction({
        name: 'add_expense',
        title: 'Add Expense',
        description: 'Add expense',
        inputSchema: {
          type: 'object',
          required: ['description', 'amount'],
          properties: {
            description: { type: 'string' },
            amount: { type: 'number' },
            category: { type: 'string', enum: ['food_dining', 'other'] },
          },
        },
        execute: (payload) => {
          executedExpenses.push(payload);
        },
      }),
      defineAgentAction({
        name: 'add_settlement',
        title: 'Add Settlement',
        description: 'Add settlement',
        inputSchema: {
          type: 'object',
          properties: {
            settleFullBalance: { type: 'boolean' },
          },
        },
        execute: (payload) => {
          executedSettlements.push(payload);
        },
      }),
    ];

    const dispatcher = new AgentCommandDispatcher({ appId: 'quozen', actions });

    const cmd1 =
      'qozara-cmd:v1:{"v":1,"appId":"quozen","cmdId":"a1b2c3d4e5f6","action":"addexpense","payload":{"description":"Pago de restaurante","amount":400,"category":"fooddining"}}';
    const cmd2 =
      'qozara-cmd:v1:{"v":1,"appId":"quozen","cmdId":"a1b2c3d4e5f6","action":"add_settlement","payload":{"settleFullBalance":true}}';
    const cmd1ReorderedExact =
      'qozara-cmd:v1:{"v":1,"appId":"quozen","cmdId":"a1b2c3d4e5f6","action":"add_expense","payload":{"category":"food_dining","amount":400,"description":"Pago de restaurante"}}';

    const res1 = await dispatcher.dispatchRawInput(cmd1, 'clipboard');
    expect(res1.status).toBe('executed');
    expect(executedExpenses).toEqual([
      { description: 'Pago de restaurante', amount: 400, category: 'food_dining' },
    ]);

    // Different command with the same placeholder cmdId must NOT be blocked
    const res2 = await dispatcher.dispatchRawInput(cmd2, 'clipboard');
    expect(res2.status).toBe('executed');
    expect(executedSettlements).toEqual([{ settleFullBalance: true }]);

    // Exact replay (even with canonicalized action/enum & different key order) IS blocked
    const resReplay = await dispatcher.dispatchRawInput(cmd1ReorderedExact, 'clipboard');
    expect(resReplay.status).toBe('replayed');
    expect(executedExpenses).toHaveLength(1);
  });

  it('omits static cmdId instructions from LLM prompts and emits examples for every action with samplePayload', () => {
    const actions = [
      defineAgentAction({
        name: 'add_expense',
        title: 'Add Expense',
        description: 'Draft an expense',
        inputSchema: { type: 'object', properties: { amount: { type: 'number' } } },
        samplePayload: { amount: 25 },
        execute: () => {},
      }),
      defineAgentAction({
        name: 'add_settlement',
        title: 'Add Settlement',
        description: 'Draft a settlement',
        inputSchema: { type: 'object', properties: { settleFullBalance: { type: 'boolean' } } },
        samplePayload: { settleFullBalance: true },
        execute: () => {},
      }),
    ];

    for (const prompt of [
      buildIosShortcutsPrompt({ appId: 'quozen', appName: 'Quozen', actions }),
      buildChatAssistantsPrompt({ appId: 'quozen', appName: 'Quozen', actions }),
      buildAndroidGeminiPrompt({ appId: 'quozen', appName: 'Quozen', actions }),
    ]) {
      expect(prompt).not.toContain('"cmdId"');
      expect(prompt).toContain('"action":"add_expense"');
      expect(prompt).toContain('"action":"add_settlement"');
    }
  });

  it('allows re-executing identical commands when contextKey changes, on explicit skipReplayCheck, or after TTL expiry', async () => {
    const calls: string[] = [];
    const actions = [
      defineAgentAction({
        name: 'add_settlement',
        title: 'Settle',
        description: 'Settle full balance',
        inputSchema: {
          type: 'object',
          properties: { settleFullBalance: { type: 'boolean' } },
        },
        execute: () => {
          calls.push('settled');
        },
      }),
    ];

    const dispatcher = new AgentCommandDispatcher({
      appId: 'quozen',
      actions,
      contextKey: 'group-a',
    });

    const raw =
      'qozara-cmd:v1:{"v":1,"appId":"quozen","action":"add_settlement","payload":{"settleFullBalance":true}}';

    // First run in group-a succeeds
    expect((await dispatcher.dispatchRawInput(raw, 'clipboard')).status).toBe('executed');
    // Passive replay in same group-a is suppressed
    expect((await dispatcher.dispatchRawInput(raw, 'clipboard')).status).toBe('replayed');
    // Explicit manual paste (skipReplayCheck = true) still executes in group-a
    expect((await dispatcher.dispatchRawInput(raw, 'clipboard', true)).status).toBe('executed');
    // Switching contextKey to group-b allows passive execution again
    dispatcher.setContextKey('group-b');
    expect((await dispatcher.dispatchRawInput(raw, 'clipboard')).status).toBe('executed');
    expect(calls).toHaveLength(3);

    // TTL expiry check on AgentReplayStore
    const ttlStore = new AgentReplayStore('test_ttl_store', 10, undefined, 1_000);
    ttlStore.markConsumed('k1', 10_000);
    expect(ttlStore.hasConsumed('k1', 10_500)).toBe(true);
    expect(ttlStore.hasConsumed('k1', 11_001)).toBe(false);
  });
});

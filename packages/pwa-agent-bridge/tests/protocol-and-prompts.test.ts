/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  encodeAgentUrlHash,
  encodeClipboardEnvelope,
  extractAgentEnvelope,
  validateActionPayload,
  AgentReplayStore,
  buildAgentChannelPrompt,
  type AgentActionDescriptor,
  type QozaraAgentEnvelope,
} from '@qozara/pwa-agent-bridge';

const SAMPLE_ACTIONS: AgentActionDescriptor[] = [
  {
    name: 'add_tasks',
    title: 'Add Tasks',
    description: 'Create one or more tasks in Quodo.',
    inputSchema: {
      type: 'object',
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['title'],
            properties: {
              title: { type: 'string', minLength: 1 },
              priority: { type: 'string', enum: ['low', 'medium', 'high'] },
              dueDate: { type: 'string', description: 'YYYY-MM-DD' },
              listName: { type: 'string' },
            },
          },
        },
      },
    },
    samplePayload: {
      items: [{ title: 'Review canary metrics', priority: 'high', listName: 'Work' }],
    },
    execute: async () => {},
  },
];

describe('@qozara/pwa-agent-bridge protocol, validation, replay LRU, and prompt generation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('round-trips UTF-8 payloads cleanly via #qozara_cmd base64url hash', () => {
    const envelope: QozaraAgentEnvelope = {
      v: 1,
      appId: 'quodo',
      cmdId: 'cmd-utf8-1',
      action: 'add_tasks',
      payload: {
        items: [{ title: 'Comprar café orgánico & leche', priority: 'medium', listName: 'Compras' }],
      },
    };

    const hash = encodeAgentUrlHash(envelope);
    expect(hash.startsWith('#qozara_cmd=')).toBe(true);

    const parsed = extractAgentEnvelope(hash, 'quodo');
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.envelope).toEqual(envelope);
    }
  });

  it('extracts envelopes from qozara-cmd:v1:{...} raw JSON, base64url armor, and conversational share text', () => {
    const envelope: QozaraAgentEnvelope = {
      v: 1,
      appId: 'quodo',
      cmdId: 'cmd-clip-2',
      action: 'add_tasks',
      payload: {
        items: [{ title: 'Send tax docs' }],
      },
    };

    // 1. Raw JSON clipboard armor (preferred for LLM generation)
    const rawClip = encodeClipboardEnvelope(envelope);
    expect(rawClip.startsWith('qozara-cmd:v1:{')).toBe(true);
    const fromRawClip = extractAgentEnvelope(rawClip, 'quodo');
    expect(fromRawClip.ok).toBe(true);

    // 2. Conversational share text with fenced JSON from Gemini / ChatGPT
    const sharedChatResponse = `Sure! Here are your tasks ready for Quodo:\n\`\`\`json\n${JSON.stringify(envelope, null, 2)}\n\`\`\`\nTap Share -> Quodo to import.`;
    const fromFenced = extractAgentEnvelope(sharedChatResponse, 'quodo');
    expect(fromFenced.ok).toBe(true);
    if (fromFenced.ok) {
      expect(fromFenced.envelope.cmdId).toBe('cmd-clip-2');
    }

    // 3. Conversational share text containing an Action Link
    const linkShare = `Open in Quodo: https://app.quodo.qozara.org/${encodeAgentUrlHash(envelope)}`;
    const fromLink = extractAgentEnvelope(linkShare, 'quodo');
    expect(fromLink.ok).toBe(true);
    if (fromLink.ok) {
      expect(fromLink.envelope.cmdId).toBe('cmd-clip-2');
    }
  });

  it('rejects oversized inputs, wrong appId, and invalid JSON schema payloads', () => {
    const huge = 'qozara-cmd:v1:' + 'a'.repeat(20_000);
    const tooLarge = extractAgentEnvelope(huge, 'quodo');
    expect(tooLarge).toEqual({ ok: false, reason: 'payload_too_large' });

    const wrongApp = extractAgentEnvelope(
      encodeClipboardEnvelope({
        v: 1,
        appId: 'quozen',
        cmdId: 'cmd-wrong',
        action: 'add_tasks',
        payload: { items: [{ title: 'Test' }] },
      }),
      'quodo'
    );
    expect(wrongApp).toEqual({ ok: false, reason: 'app_mismatch' });

    const invalidEnum = validateActionPayload(SAMPLE_ACTIONS[0].inputSchema, {
      items: [{ title: 'Task', priority: 'urgent-invalid' }],
    });
    expect(invalidEnum.valid).toBe(false);

    const emptyItems = validateActionPayload(SAMPLE_ACTIONS[0].inputSchema, {
      items: [],
    });
    expect(emptyItems.valid).toBe(false);

    const validPayload = validateActionPayload(SAMPLE_ACTIONS[0].inputSchema, {
      items: [{ title: 'Valid task', priority: 'high' }],
    });
    expect(validPayload.valid).toBe(true);
  });

  it('deduplicates replayed cmdIds with bounded LRU persistence', () => {
    const store = new AgentReplayStore('test_replay_key', 3);
    expect(store.hasConsumed('c1')).toBe(false);

    store.markConsumed('c1');
    store.markConsumed('c2');
    store.markConsumed('c3');
    expect(store.hasConsumed('c1')).toBe(true);

    // Adding 4th item evicts oldest (c1)
    store.markConsumed('c4');
    expect(store.hasConsumed('c1')).toBe(false);
    expect(store.hasConsumed('c4')).toBe(true);
  });

  it('generates app-specific runtime prompts in memory without hardcoding host apps', () => {
    const applePrompt = buildAgentChannelPrompt('apple_shortcuts', {
      appId: 'quodo',
      appName: 'Quodo',
      appUrl: 'https://app.quodo.qozara.org',
      actions: SAMPLE_ACTIONS,
    });
    expect(applePrompt).toContain('qozara-cmd:v1:');
    expect(applePrompt).toContain('"appId": "quodo"');
    expect(applePrompt).toContain('add_tasks');

    const chatPrompt = buildAgentChannelPrompt('chatgpt_claude', {
      appId: 'quodo',
      appName: 'Quodo',
      appUrl: 'https://app.quodo.qozara.org',
      actions: SAMPLE_ACTIONS,
    });
    expect(chatPrompt).toContain('https://app.quodo.qozara.org');
    expect(chatPrompt).toContain('qozara-cmd:v1:');
  });
});

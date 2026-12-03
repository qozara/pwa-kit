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
  sanitizeIosShortcutUrl,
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
      additionalProperties: false,
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['title'],
            additionalProperties: false,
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

  it('round-trips UTF-8 payloads cleanly via #qozara_cmd base64url hash and encodeURIComponent JSON with floats/punctuation', () => {
    const envelope: QozaraAgentEnvelope = {
      v: 1,
      appId: 'quodo',
      cmdId: 'cmd-utf8-1',
      action: 'add_tasks',
      payload: {
        items: [
          {
            title: "Comprar café (orgánico) & pagar $12.50!",
            priority: 'medium',
            listName: 'Compras',
          },
        ],
      },
    };

    const hash = encodeAgentUrlHash(envelope);
    expect(hash.startsWith('#qozara_cmd=')).toBe(true);
    const parsed = extractAgentEnvelope(hash, 'quodo');
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.envelope).toEqual(envelope);
    }

    // LLM-generated encodeURIComponent(JSON) wrapped inside a Markdown Action Link
    const uriEncodedJson = encodeURIComponent(JSON.stringify(envelope));
    const markdownActionLink = `[⚡ Review in Quodo](https://app.quodo.qozara.org/#qozara_cmd=${uriEncodedJson})`;
    const parsedFromUriJson = extractAgentEnvelope(markdownActionLink, 'quodo');
    expect(parsedFromUriJson.ok).toBe(true);
    if (parsedFromUriJson.ok) {
      expect(parsedFromUriJson.envelope).toEqual(envelope);
    }

    // Fallback when a conversational share has a corrupted #qozara_cmd link PLUS a valid qozara-cmd:v1:{...} block
    const brokenLinkWithValidBlock = `[Broken](https://app.quodo.qozara.org/#qozara_cmd=%%%corrupt%%%)\n\n${encodeClipboardEnvelope(envelope)}`;
    const fallbackParsed = extractAgentEnvelope(brokenLinkWithValidBlock, 'quodo');
    expect(fallbackParsed.ok).toBe(true);
    if (fallbackParsed.ok) {
      expect(fallbackParsed.envelope.cmdId).toBe('cmd-utf8-1');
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

    const rawClip = encodeClipboardEnvelope(envelope);
    expect(rawClip.startsWith('qozara-cmd:v1:{')).toBe(true);
    const fromRawClip = extractAgentEnvelope(rawClip, 'quodo');
    expect(fromRawClip.ok).toBe(true);

    const sharedChatResponse = `Sure! Here are your tasks ready for Quodo:\n\`\`\`json\n${JSON.stringify(envelope, null, 2)}\n\`\`\`\nTap Share -> Quodo to import.`;
    const fromFenced = extractAgentEnvelope(sharedChatResponse, 'quodo');
    expect(fromFenced.ok).toBe(true);
    if (fromFenced.ok) {
      expect(fromFenced.envelope.cmdId).toBe('cmd-clip-2');
    }

    const linkShare = `Open in Quodo: https://app.quodo.qozara.org/${encodeAgentUrlHash(envelope)}`;
    const fromLink = extractAgentEnvelope(linkShare, 'quodo');
    expect(fromLink.ok).toBe(true);
    if (fromLink.ok) {
      expect(fromLink.envelope.cmdId).toBe('cmd-clip-2');
    }
  });

  it('rejects oversized inputs, wrong appId, prototype pollution, additionalProperties: false violations, and unsafe URLs', () => {
    const huge = 'qozara-cmd:v1:' + 'a'.repeat(20_000);
    expect(extractAgentEnvelope(huge, 'quodo')).toEqual({
      ok: false,
      reason: 'payload_too_large',
    });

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

    // Prototype pollution attempts in raw JSON must be rejected
    const protoAttempt =
      'qozara-cmd:v1:{"v":1,"appId":"quodo","cmdId":"p1","action":"add_tasks","payload":{"__proto__": {"polluted": true}, "items":[{"title":"X"}]}}';
    expect(extractAgentEnvelope(protoAttempt, 'quodo')).toEqual({
      ok: false,
      reason: 'invalid_envelope',
    });

    // Prototype chain lookup check (`toString` exists on Object.prototype, NOT own property)
    const protoSchemaProps: Record<string, { type: 'string' }> = Object.assign(
      Object.create(null),
      { toString: { type: 'string' as const } }
    );
    const missingOwnRequired = validateActionPayload(
      {
        type: 'object',
        required: ['toString'],
        properties: protoSchemaProps,
      },
      {}
    );
    expect(missingOwnRequired.valid).toBe(false);

    // additionalProperties: false enforcement
    const extraProp = validateActionPayload(SAMPLE_ACTIONS[0].inputSchema, {
      items: [{ title: 'Task', injectedField: 'evil' }],
    });
    expect(extraProp.valid).toBe(false);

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

    // URL scheme allowlist for iosShortcutUrl
    expect(sanitizeIosShortcutUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeIosShortcutUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeIosShortcutUrl('http://insecure.example.com/s')).toBeNull();
    expect(sanitizeIosShortcutUrl('https://www.icloud.com/shortcuts/123')).toBe(
      'https://www.icloud.com/shortcuts/123'
    );
  });

  it('deduplicates replayed cmdIds with bounded LRU persistence', () => {
    const store = new AgentReplayStore('test_replay_key', 3);
    expect(store.hasConsumed('c1')).toBe(false);

    store.markConsumed('c1');
    store.markConsumed('c2');
    store.markConsumed('c3');
    expect(store.hasConsumed('c1')).toBe(true);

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

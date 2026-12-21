import { describe, it, expect } from 'vitest';
import {
  encodeAgentUrlHash,
  encodeClipboardEnvelope,
  extractAgentEnvelope,
  validateActionPayload,
  type JsonSchemaNode,
  type QozaraAgentEnvelope,
} from '@qozara/pwa-kit/agent-bridge';

const TASK_SCHEMA: JsonSchemaNode = {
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
};

describe('@qozara/pwa-agent-bridge core extractor & schema validator', () => {
  it('round-trips UTF-8 payloads via #qozara_cmd base64url, URI-encoded JSON, qozara-cmd:v1:, and markdown fences', () => {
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

    const uriEncodedJson = encodeURIComponent(JSON.stringify(envelope));
    const markdownLink = `[⚡ Review in Quodo](https://app.quodo.qozara.org/#qozara_cmd=${uriEncodedJson})`;
    const parsedUri = extractAgentEnvelope(markdownLink, 'quodo');
    expect(parsedUri.ok).toBe(true);
    if (parsedUri.ok) {
      expect(parsedUri.envelope).toEqual(envelope);
    }

    const brokenLinkWithBlock = `[Broken](https://app.quodo.qozara.org/#qozara_cmd=%%%corrupt%%%)\n\n${encodeClipboardEnvelope(envelope)}`;
    const fallback = extractAgentEnvelope(brokenLinkWithBlock, 'quodo');
    expect(fallback.ok).toBe(true);
    if (fallback.ok) {
      expect(fallback.envelope.cmdId).toBe('cmd-utf8-1');
    }

    const fenced = `Here is your JSON:\n\`\`\`json\n${JSON.stringify(envelope, null, 2)}\n\`\`\``;
    const fromFence = extractAgentEnvelope(fenced, 'quodo');
    expect(fromFence.ok).toBe(true);
  });

  it('surfaces typed error codes, targetAppId mismatches, JSON syntax causes, and prototype guards', () => {
    expect(extractAgentEnvelope('   ', 'quodo')).toMatchObject({
      ok: false,
      reason: 'empty',
      code: 'EMPTY_INPUT',
    });

    const huge = 'qozara-cmd:v1:' + 'a'.repeat(20_000);
    expect(extractAgentEnvelope(huge, 'quodo')).toMatchObject({
      ok: false,
      reason: 'payload_too_large',
      code: 'PAYLOAD_TOO_LARGE',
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
    expect(wrongApp).toMatchObject({
      ok: false,
      reason: 'app_mismatch',
      code: 'APP_ID_MISMATCH',
      targetAppId: 'quozen',
    });

    const badJson = extractAgentEnvelope('qozara-cmd:v1:{"v":1,"appId":"quodo","broken":}', 'quodo');
    expect(badJson).toMatchObject({
      ok: false,
      reason: 'malformed_encoding',
      code: 'INVALID_JSON_SYNTAX',
    });

    const protoAttempt =
      'qozara-cmd:v1:{"v":1,"appId":"quodo","cmdId":"p1","action":"add_tasks","payload":{"__proto__":{"polluted":true},"items":[{"title":"X"}]}}';
    expect(extractAgentEnvelope(protoAttempt, 'quodo')).toMatchObject({
      ok: false,
      reason: 'invalid_envelope',
      code: 'PROTOTYPE_POLLUTION_BLOCKED',
    });

    // User content string literally mentioning "prototype": must NOT be falsely rejected
    const benignText = encodeClipboardEnvelope({
      v: 1,
      appId: 'quodo',
      cmdId: 'benign-1',
      action: 'add_tasks',
      payload: { items: [{ title: 'Review "prototype": v2 architecture' }] },
    });
    expect(extractAgentEnvelope(benignText, 'quodo')).toMatchObject({
      ok: true,
      envelope: { cmdId: 'benign-1' },
    });
  });

  it('enforces Object.hasOwn, additionalProperties: false, enums, and bounds', () => {
    const protoProps: Record<string, { type: 'string' }> = Object.assign(Object.create(null), {
      toString: { type: 'string' as const },
    });
    expect(
      validateActionPayload(
        { type: 'object', required: ['toString'], properties: protoProps },
        {}
      ).valid
    ).toBe(false);

    expect(
      validateActionPayload(TASK_SCHEMA, {
        items: [{ title: 'Task', injectedField: 'evil' }],
      }).valid
    ).toBe(false);

    expect(
      validateActionPayload(TASK_SCHEMA, {
        items: [{ title: 'Task', priority: 'urgent' }],
      }).valid
    ).toBe(false);

    expect(validateActionPayload(TASK_SCHEMA, { items: [] }).valid).toBe(false);

    expect(
      validateActionPayload(TASK_SCHEMA, {
        items: [{ title: 'Valid task', priority: 'high' }],
      }).valid
    ).toBe(true);
  });

  it('normalizes iOS/macOS smart curly quotes, prose-wrapped JSON, case-insensitive prefix, and omitted v/cmdId', () => {
    // 1. Smart curly quotes from iOS Notes / Shortcuts + omitted v and cmdId
    const smartQuoted =
      'Here is your command: {\u201Caction\u201D:\u201Cadd_tasks\u201D,\u201Cpayload\u201D:{\u201Citems\u201D:[{\u201Ctitle\u201D:\u201CBuy espresso\u201D}]}} Done!';
    const parsedSmart = extractAgentEnvelope(smartQuoted, 'quodo');
    expect(parsedSmart.ok).toBe(true);
    if (parsedSmart.ok) {
      expect(parsedSmart.envelope.appId).toBe('quodo');
      expect(parsedSmart.envelope.cmdId.startsWith('auto-')).toBe(true);
      expect(parsedSmart.envelope.action).toBe('add_tasks');
    }

    // 2. Case-insensitive clipboard prefix
    const upperPrefix =
      'QOZARA-CMD:V1:{"appId":"quodo","cmdId":42,"action":"add_tasks","payload":{"items":[{"title":"Upper"}]}}';
    const parsedUpper = extractAgentEnvelope(upperPrefix, 'quodo');
    expect(parsedUpper.ok).toBe(true);
    if (parsedUpper.ok) {
      expect(parsedUpper.envelope.cmdId).toBe('42');
    }

    // 3. Normal prose with single placeholder braces still yields ENVELOPE_NOT_FOUND
    expect(extractAgentEnvelope('Hello {name}, remember to hydrate', 'quodo')).toMatchObject({
      ok: false,
      code: 'ENVELOPE_NOT_FOUND',
    });
  });
});

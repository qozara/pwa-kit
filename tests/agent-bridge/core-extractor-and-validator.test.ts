import { describe, it, expect } from 'vitest';
import {
  AgentCommandDispatcher,
  defineAgentAction,
  encodeAgentUrlHash,
  encodeClipboardEnvelope,
  extractAgentEnvelope,
  normalizePayloadKeys,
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

  it('recovers flattened envelopes and normalizes stripped underscores in action names and payload keys', async () => {
    const MEAL_SCHEMA: JsonSchemaNode = {
      type: 'object',
      required: ['items'],
      additionalProperties: false,
      properties: {
        mealType: { type: 'string' },
        date: { type: 'string', maxLength: 10 },
        items: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['name', 'calories'],
            additionalProperties: false,
            properties: {
              name: { type: 'string' },
              quantity: { type: 'number' },
              unit: { type: 'string' },
              calories: { type: 'number' },
              protein_g: { type: 'number' },
              carbs_g: { type: 'number' },
              fat_g: { type: 'number' },
            },
          },
        },
      },
    };

    const raw =
      'qozara-cmd:v1:{"v":1,"appId":"quomida","cmdId":"a6f84b8e-7d5c-4f29-9b2a-3f7f9c3d2a98","action":"logmeal","date":"2026-12-22","items":[{"name":"Milanesas","quantity":1000,"unit":"g","calories":500,"proteing":30,"carbsg":20,"fatg":25},{"name":"Puré","quantity":500,"unit":"g","calories":350,"proteing":5,"carbsg":70,"fatg":2},{"name":"Papas fritas","quantity":500,"unit":"g","calories":400,"proteing":3,"carbsg":80,"fatg":35}]}';

    const extracted = extractAgentEnvelope(raw, 'quomida');
    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;
    expect(extracted.envelope.action).toBe('logmeal');
    expect(extracted.envelope.payload.date).toBe('2026-12-22');

    const normalized = normalizePayloadKeys(extracted.envelope.payload, MEAL_SCHEMA);
    expect(validateActionPayload(MEAL_SCHEMA, normalized).valid).toBe(true);

    let executedPayload: Record<string, unknown> | null = null;
    const dispatcher = new AgentCommandDispatcher({
      appId: 'quomida',
      actions: [
        defineAgentAction({
          name: 'log_meal',
          title: 'Log Meal',
          description: 'Log meal items',
          inputSchema: MEAL_SCHEMA,
          execute: (payload) => {
            executedPayload = payload;
          },
        }),
      ],
    });

    const result = await dispatcher.dispatchRawInput(raw, 'clipboard');
    expect(result.status).toBe('executed');
    expect(result.action).toBe('log_meal');
    expect(executedPayload).toEqual({
      date: '2026-12-22',
      items: [
        { name: 'Milanesas', quantity: 1000, unit: 'g', calories: 500, protein_g: 30, carbs_g: 20, fat_g: 25 },
        { name: 'Puré', quantity: 500, unit: 'g', calories: 350, protein_g: 5, carbs_g: 70, fat_g: 2 },
        { name: 'Papas fritas', quantity: 500, unit: 'g', calories: 400, protein_g: 3, carbs_g: 80, fat_g: 35 },
      ],
    });
  });

  it('repairs missing opening quote on object keys, unquoted keys, trailing commas, and normalizes underscore-stripped enums', async () => {
    const QUOMIDA_MEAL_SCHEMA: JsonSchemaNode = {
      type: 'object',
      required: ['items'],
      additionalProperties: false,
      properties: {
        mealType: {
          type: 'string',
          enum: ['meal_breakfast', 'meal_lunch', 'meal_dinner', 'meal_snack'],
        },
        date: { type: 'string', maxLength: 10 },
        items: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['foodQuery'],
            additionalProperties: false,
            properties: {
              foodQuery: { type: 'string', minLength: 1 },
              quantity: { type: 'number' },
              unit: { type: 'string' },
            },
          },
        },
      },
    };

    // Exact clipboard payload observed in UAT: missing opening quote on unit":"g" + mealdinner + logmeal
    const uatRaw =
      'qozara-cmd:v1:{"v":1,"appId":"quomida","cmdId":"a1b2c3d4e5f6","action":"logmeal","payload":{"mealType":"mealdinner","date":"2026-12-27","items":[{"foodQuery":"salchicha","quantity":100,unit":"g"}]}}';

    const extracted = extractAgentEnvelope(uatRaw, 'quomida');
    expect(extracted.ok).toBe(true);

    let executedPayload: Record<string, unknown> | null = null;
    const dispatcher = new AgentCommandDispatcher({
      appId: 'quomida',
      actions: [
        defineAgentAction({
          name: 'log_meal',
          title: 'Log Meal',
          description: 'Log meal items',
          inputSchema: QUOMIDA_MEAL_SCHEMA,
          execute: (payload) => {
            executedPayload = payload;
          },
        }),
      ],
    });

    const res = await dispatcher.dispatchRawInput(uatRaw, 'clipboard');
    expect(res.status).toBe('executed');
    expect(res.action).toBe('log_meal');
    expect(executedPayload).toEqual({
      mealType: 'meal_dinner',
      date: '2026-12-27',
      items: [{ foodQuery: 'salchicha', quantity: 100, unit: 'g' }],
    });

    // Unquoted keys + trailing commas
    const unquotedRaw =
      'qozara-cmd:v1:{appId:"quomida",cmdId:"unq-1",action:"logmeal",payload:{mealType:"mealbreakfast",items:[{foodQuery:"pan",quantity:2,unit:"slice",},],},}';
    const unquotedRes = await dispatcher.dispatchRawInput(unquotedRaw, 'clipboard');
    expect(unquotedRes.status).toBe('executed');
    expect(executedPayload).toEqual({
      mealType: 'meal_breakfast',
      items: [{ foodQuery: 'pan', quantity: 2, unit: 'slice' }],
    });

    // Genuinely corrupt JSON still fails cleanly with INVALID_JSON_SYNTAX
    const corrupt = extractAgentEnvelope('qozara-cmd:v1:{"action":"log_meal", broken', 'quomida');
    expect(corrupt).toMatchObject({
      ok: false,
      code: 'INVALID_JSON_SYNTAX',
    });
  });
});

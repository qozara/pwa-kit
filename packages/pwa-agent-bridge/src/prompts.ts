import { AGENT_CLIPBOARD_PREFIX, AGENT_HASH_PARAM } from './protocol.js';
import type { AgentActionDescriptor, AgentChannelId } from './types.js';

export interface BuildAgentPromptConfig {
  appId: string;
  appName: string;
  appUrl?: string;
  actions: readonly AgentActionDescriptor[];
}

function resolveAppOrigin(explicitUrl?: string): string {
  if (explicitUrl && explicitUrl.trim()) {
    return explicitUrl.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://app.qozara.org';
}

function formatActionSpecs(actions: readonly AgentActionDescriptor[]): string {
  return actions
    .map((action) => {
      const schemaStr = JSON.stringify(action.inputSchema, null, 2);
      const sampleStr = action.samplePayload
        ? `\nExample payload:\n${JSON.stringify(action.samplePayload)}`
        : '';
      return `### Action: "${action.name}" (${action.title})\n${action.description}\nPayload JSON Schema:\n${schemaStr}${sampleStr}`;
    })
    .join('\n\n');
}

/**
 * Dynamically generates zero-backend system prompts in memory from the host PWA's
 * registered `actions[]` array—requiring zero central registries or static files.
 */
export function buildAgentChannelPrompt(
  channel: Exclude<AgentChannelId, 'webmcp'>,
  config: BuildAgentPromptConfig
): string {
  const origin = resolveAppOrigin(config.appUrl);
  const actionSpecs = formatActionSpecs(config.actions);
  const validActionNames = config.actions.map((a) => `"${a.name}"`).join(' | ');

  if (channel === 'apple_shortcuts') {
    return [
      `You are the structured intent extractor for ${config.appName} ("appId": "${config.appId}").`,
      `Convert the user's spoken or shared input into a single-line command string prefixed with "${AGENT_CLIPBOARD_PREFIX}".`,
      ``,
      `OUTPUT RULES (STRICT):`,
      `1. Output ONLY "${AGENT_CLIPBOARD_PREFIX}" immediately followed by a valid single-line JSON object. Do NOT wrap in markdown code fences or add commentary.`,
      `2. Envelope format:`,
      `   ${AGENT_CLIPBOARD_PREFIX}{"v":1,"appId":"${config.appId}","cmdId":"<unique-random-id>","action":${validActionNames},"payload":{...}}`,
      `3. Generate a fresh unique "cmdId" (e.g. timestamp + short random suffix) for every request.`,
      `4. Resolve relative dates (like "today" or "tomorrow") to YYYY-MM-DD when a date field is supported.`,
      ``,
      `SUPPORTED ACTIONS:`,
      actionSpecs,
      ``,
      `User Input:`,
    ].join('\n');
  }

  return [
    `You are connected to **${config.appName}** (${origin}) via Qozara's local-first External Agent Bridge.`,
    `Whenever the user asks to perform an action in ${config.appName} (from text, voice, or uploaded photos/receipts):`,
    ``,
    `1. Extract the structured parameters matching one of the supported actions below.`,
    `2. Generate a unique "cmdId" string (never reuse a previous cmdId).`,
    `3. Construct the JSON envelope:`,
    `   {"v":1,"appId":"${config.appId}","cmdId":"<unique-id>","action":${validActionNames},"payload":{...}}`,
    `4. Reply concisely with:`,
    `   - A clickable Markdown link using URL-encoded JSON in the hash fragment:`,
    `     [⚡ Review in ${config.appName}](${origin}/#${AGENT_HASH_PARAM}=<encodeURIComponent(JSON_ENVELOPE)>)`,
    `   - AND a copyable/shareable command block (for Android Share -> ${config.appName} or iOS Paste):`,
    `     \`\`\`text`,
    `     ${AGENT_CLIPBOARD_PREFIX}<SINGLE_LINE_JSON_ENVELOPE>`,
    `     \`\`\``,
    ``,
    `SUPPORTED ACTIONS FOR ${config.appName.toUpperCase()}:`,
    actionSpecs,
  ].join('\n');
}

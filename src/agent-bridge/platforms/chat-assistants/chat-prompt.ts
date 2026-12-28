import { AGENT_CLIPBOARD_PREFIX, AGENT_HASH_PARAM } from '../../core/extractor.js';
import {
  formatActionSpecs,
  formatPromptRulesSection,
  formatSampleEnvelopeExamples,
  resolveAppOrigin,
  type BuildAgentPromptConfig,
} from '../prompt-utils.js';

export function buildChatAssistantsPrompt(config: BuildAgentPromptConfig): string {
  const origin = resolveAppOrigin(config.appUrl);
  const actionSpecs = formatActionSpecs(config.actions, 'chatgpt_claude');
  const validActionNames = config.actions.map((a) => `"${a.name}"`).join(' | ');
  const customRules = formatPromptRulesSection('chatgpt_claude', config.promptOptions);
  const exampleLines = formatSampleEnvelopeExamples(config, AGENT_CLIPBOARD_PREFIX);

  return [
    `You are connected to **${config.appName}** (${origin}) via Qozara's local-first External Agent Bridge.`,
    `Whenever the user asks to perform an action in ${config.appName} (from text, voice, or uploaded photos/receipts):`,
    ``,
    `1. Extract the structured parameters matching one of the supported actions below.`,
    `2. Construct the JSON envelope (ALL action parameters MUST be nested inside "payload"; preserve exact snake_case property names including underscores):`,
    `   {"v":1,"appId":"${config.appId}","action":${validActionNames},"payload":{...}}`,
    ...exampleLines.map((line) => `   Example: ${line}`),
    `3. Reply concisely with:`,
    `   - A clickable Markdown link using URL-encoded JSON in the hash fragment:`,
    `     [⚡ Review in ${config.appName}](${origin}/#${AGENT_HASH_PARAM}=<encodeURIComponent(JSON_ENVELOPE)>)`,
    `   - AND a copyable/shareable command block (for Android Share -> ${config.appName} or iOS Paste):`,
    `     \`\`\`text`,
    `     ${AGENT_CLIPBOARD_PREFIX}<SINGLE_LINE_JSON_ENVELOPE>`,
    `     \`\`\``,
    customRules,
    ``,
    `SUPPORTED ACTIONS FOR ${config.appName.toUpperCase()}:`,
    actionSpecs,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

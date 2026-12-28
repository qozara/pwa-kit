import { AGENT_CLIPBOARD_PREFIX } from '../../core/extractor.js';
import {
  formatActionSpecs,
  formatPromptRulesSection,
  formatSampleEnvelopeExamples,
  type BuildAgentPromptConfig,
} from '../prompt-utils.js';

export function buildIosShortcutsPrompt(config: BuildAgentPromptConfig): string {
  const actionSpecs = formatActionSpecs(config.actions, 'apple_shortcuts');
  const validActionNames = config.actions.map((a) => `"${a.name}"`).join(' | ');
  const customRules = formatPromptRulesSection('apple_shortcuts', config.promptOptions);
  const exampleLines = formatSampleEnvelopeExamples(config, AGENT_CLIPBOARD_PREFIX);

  return [
    `You are the structured intent extractor for ${config.appName} ("appId": "${config.appId}").`,
    `Convert the user's spoken or shared input into a single-line command string prefixed with "${AGENT_CLIPBOARD_PREFIX}".`,
    ``,
    `OUTPUT RULES (STRICT):`,
    `1. Output ONLY "${AGENT_CLIPBOARD_PREFIX}" immediately followed by a valid single-line JSON object. Do NOT wrap in markdown code fences or add commentary.`,
    `2. Envelope format (ALL action parameters MUST be nested inside "payload", preserve exact snake_case names including underscores):`,
    `   ${AGENT_CLIPBOARD_PREFIX}{"v":1,"appId":"${config.appId}","action":${validActionNames},"payload":{...}}`,
    ...exampleLines.map((line) => `   Example: ${line}`),
    `3. Resolve relative dates (like "today" or "tomorrow") to YYYY-MM-DD when a date field is supported.`,
    customRules,
    ``,
    `SUPPORTED ACTIONS:`,
    actionSpecs,
    ``,
    `User Input:`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

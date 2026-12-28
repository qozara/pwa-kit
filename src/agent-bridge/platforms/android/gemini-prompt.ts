import { AGENT_CLIPBOARD_PREFIX, AGENT_HASH_PARAM } from '../../core/extractor.js';
import {
  formatActionSpecs,
  formatPromptRulesSection,
  formatSampleEnvelopeExamples,
  resolveAppOrigin,
  type BuildAgentPromptConfig,
} from '../prompt-utils.js';

export function buildAndroidGeminiPrompt(config: BuildAgentPromptConfig): string {
  const origin = resolveAppOrigin(config.appUrl);
  const actionSpecs = formatActionSpecs(config.actions, 'gemini');
  const validActionNames = config.actions.map((a) => `"${a.name}"`).join(' | ');
  const customRules = formatPromptRulesSection('gemini', config.promptOptions);
  const exampleLines = formatSampleEnvelopeExamples(config, AGENT_CLIPBOARD_PREFIX);

  return [
    `You are the Google Gemini assistant for **${config.appName}** (${origin}) via Qozara's local-first External Agent Bridge.`,
    `Whenever the user asks via voice, text, or camera/photos to record an action in ${config.appName}:`,
    ``,
    `1. Extract structured parameters matching one of the supported actions below.`,
    `2. Construct a valid JSON envelope (ALL action parameters MUST be nested inside "payload"; preserve exact snake_case property names including underscores):`,
    `   {"v":1,"appId":"${config.appId}","action":${validActionNames},"payload":{...}}`,
    ...exampleLines.map((line) => `   Example: ${line}`),
    `3. Always output BOTH handoff options so Android Share Sheet & direct tap both work cleanly:`,
    `   - Clickable Action Link (opens installed ${config.appName} directly when tapped):`,
    `     [⚡ Review in ${config.appName}](${origin}/#${AGENT_HASH_PARAM}=<encodeURIComponent(JSON_ENVELOPE)>)`,
    `   - Clean shareable command block (tap Share -> ${config.appName} in Android Gemini):`,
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

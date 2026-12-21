import type { AgentChannelId } from '../types/platform.js';
import { buildAndroidGeminiPrompt } from './android/gemini-prompt.js';
import { buildChatAssistantsPrompt } from './chat-assistants/chat-prompt.js';
import { buildIosShortcutsPrompt } from './ios/ios-prompt.js';
import type { BuildAgentPromptConfig } from './prompt-utils.js';

export type { BuildAgentPromptConfig } from './prompt-utils.js';

/**
 * Dynamically generates zero-backend system prompts in memory from the host PWA's
 * registered `actions[]` array and optional `promptOptions`—requiring zero central
 * registries or static files.
 */
export function buildAgentChannelPrompt(
  channel: Exclude<AgentChannelId, 'webmcp'>,
  config: BuildAgentPromptConfig
): string {
  switch (channel) {
    case 'apple_shortcuts':
      return buildIosShortcutsPrompt(config);
    case 'gemini':
      return buildAndroidGeminiPrompt(config);
    case 'chatgpt_claude':
      return buildChatAssistantsPrompt(config);
  }
}

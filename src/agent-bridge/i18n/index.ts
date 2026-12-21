import type { AgentBridgeLabels, DeepPartial } from '../types/i18n.js';
import { AGENT_BRIDGE_EN } from './en.js';
import { AGENT_BRIDGE_ES } from './es.js';

export { AGENT_BRIDGE_EN, AGENT_BRIDGE_ES };

export const AGENT_BRIDGE_LOCALES: Record<'en' | 'es', AgentBridgeLabels> = {
  en: AGENT_BRIDGE_EN,
  es: AGENT_BRIDGE_ES,
};

function mergeSection<T extends Record<string, string>>(base: T, override?: Partial<T>): T {
  if (!override) return base;
  const merged = { ...base };
  for (const key of Object.keys(override) as Array<keyof T>) {
    const val = override[key];
    if (val !== undefined) {
      merged[key] = val;
    }
  }
  return merged;
}

export function mergeAgentBridgeLabels(
  base: AgentBridgeLabels,
  overrides?: DeepPartial<AgentBridgeLabels>
): AgentBridgeLabels {
  if (!overrides) {
    return base;
  }
  return {
    common: mergeSection(base.common, overrides.common),
    channels: mergeSection(base.channels, overrides.channels),
    ios: mergeSection(base.ios, overrides.ios),
    android: mergeSection(base.android, overrides.android),
    chat: mergeSection(base.chat, overrides.chat),
    webmcp: mergeSection(base.webmcp, overrides.webmcp),
    paste: mergeSection(base.paste, overrides.paste),
    banner: mergeSection(base.banner, overrides.banner),
    errors: mergeSection(base.errors, overrides.errors),
    diagnostics: mergeSection(base.diagnostics, overrides.diagnostics),
  };
}

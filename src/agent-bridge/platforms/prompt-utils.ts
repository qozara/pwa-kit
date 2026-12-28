import type { AgentDiagnosticEvent } from '../types/diagnostics.js';
import type { AgentActionDescriptor, AgentPromptOptions } from '../types/protocol.js';
import type { AgentChannelId } from '../types/platform.js';

export interface BuildAgentPromptConfig {
  appId: string;
  appName: string;
  appUrl?: string;
  actions: readonly AgentActionDescriptor[];
  promptOptions?: AgentPromptOptions;
}

export function resolveAppOrigin(explicitUrl?: string): string {
  if (explicitUrl && explicitUrl.trim()) {
    return explicitUrl.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://app.qozara.org';
}

export function formatActionSpecs(
  actions: readonly AgentActionDescriptor[],
  channel?: AgentChannelId
): string {
  return actions
    .map((action) => {
      const schemaStr = JSON.stringify(action.inputSchema, null, 2);
      const sampleStr = action.samplePayload
        ? `\nExample payload:\n${JSON.stringify(action.samplePayload)}`
        : '';
      const hintStr =
        channel && action.channelHints?.[channel]
          ? `\nChannel Hint: ${action.channelHints[channel]}`
          : '';
      return `### Action: "${action.name}" (${action.title})\n${action.description}\nPayload JSON Schema:\n${schemaStr}${sampleStr}${hintStr}`;
    })
    .join('\n\n');
}

export function formatSampleEnvelopeExamples(
  config: BuildAgentPromptConfig,
  prefix = 'qozara-cmd:v1:'
): string[] {
  return config.actions
    .filter((a) => a.samplePayload !== undefined)
    .map((action) => {
      const sampleEnvelope = {
        v: 1,
        appId: config.appId,
        action: action.name,
        payload: action.samplePayload,
      };
      return `${prefix}${JSON.stringify(sampleEnvelope)}`;
    });
}

export function formatSampleEnvelopeExample(
  config: BuildAgentPromptConfig,
  prefix = 'qozara-cmd:v1:'
): string {
  return formatSampleEnvelopeExamples(config, prefix)[0] ?? '';
}

export function formatPromptRulesSection(
  channel: Exclude<AgentChannelId, 'webmcp'>,
  options?: AgentPromptOptions
): string {
  const rules: string[] = [];
  if (options?.domainRules) {
    rules.push(...options.domainRules.map((r) => r.trim()).filter(Boolean));
  }
  const channelHints = options?.perChannelHints?.[channel];
  if (channelHints) {
    rules.push(...channelHints.map((r) => r.trim()).filter(Boolean));
  }
  if (rules.length === 0) {
    return '';
  }
  return `\nAPP-SPECIFIC RULES:\n${rules.map((r) => `- ${r}`).join('\n')}`;
}

export type DiagnosticsEmitterLike = {
  emit: (params: {
    level: AgentDiagnosticEvent['level'];
    code: AgentDiagnosticEvent['code'];
    message: string;
    source?: AgentDiagnosticEvent['source'];
    details?: AgentDiagnosticEvent['details'];
    cause?: unknown;
  }) => void;
};

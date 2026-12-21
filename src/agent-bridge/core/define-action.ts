import type { AgentActionDescriptor } from '../types/protocol.js';

/**
 * Type-safe helper preserving strict generic payload inference on `samplePayload`
 * and `execute`, while widening the returned descriptor so heterogeneous actions
 * compose cleanly in `actions: AgentActionDescriptor[]`.
 */
export function defineAgentAction<TPayload = Record<string, unknown>>(
  descriptor: AgentActionDescriptor<TPayload>
): AgentActionDescriptor {
  return descriptor as unknown as AgentActionDescriptor;
}

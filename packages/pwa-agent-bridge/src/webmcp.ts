import type { AgentActionDescriptor, JsonSchemaNode } from './types.js';

interface WebMcpToolRegistration {
  name: string;
  description: string;
  inputSchema: JsonSchemaNode;
  execute: (args: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
}

interface ModelContextContainer {
  registerTool?: (tool: WebMcpToolRegistration) => unknown;
  unregisterTool?: (name: string) => unknown;
}

function getModelContext(): ModelContextContainer | null {
  if (typeof document !== 'undefined') {
    const docCtx = (document as unknown as { modelContext?: ModelContextContainer }).modelContext;
    if (docCtx && typeof docCtx.registerTool === 'function') {
      return docCtx;
    }
  }
  if (typeof navigator !== 'undefined') {
    const navCtx = (navigator as unknown as { modelContext?: ModelContextContainer }).modelContext;
    if (navCtx && typeof navCtx.registerTool === 'function') {
      return navCtx;
    }
  }
  return null;
}

export function isWebMcpSupported(): boolean {
  return getModelContext() !== null;
}

export function registerWebMcpTools(
  actions: readonly AgentActionDescriptor[],
  onInvoke: (actionName: string, payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>
): () => void {
  const ctx = getModelContext();
  if (!ctx || typeof ctx.registerTool !== 'function') {
    return () => {};
  }

  const registeredNames: string[] = [];
  for (const action of actions) {
    try {
      ctx.registerTool({
        name: action.name,
        description: action.description,
        inputSchema: action.inputSchema,
        execute: async (args) => onInvoke(action.name, args),
      });
      registeredNames.push(action.name);
    } catch {
      // Ignore duplicate or unsupported registration errors in experimental browsers
    }
  }

  return () => {
    if (typeof ctx.unregisterTool === 'function') {
      for (const name of registeredNames) {
        try {
          ctx.unregisterTool(name);
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  };
}

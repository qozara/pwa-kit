import { extractErrorMessage } from '../../diagnostics/errors.js';
import type { AgentDiagnosticsCollector } from '../../diagnostics/logger.js';
import type { AgentActionDescriptor, JsonSchemaNode } from '../../types/protocol.js';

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
  onInvoke: (
    actionName: string,
    payload: Record<string, unknown>
  ) => Promise<{ ok: boolean; error?: string }>,
  diagnostics?: AgentDiagnosticsCollector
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
    } catch (err) {
      diagnostics?.emit({
        level: 'warn',
        code: 'WEBMCP_REGISTRATION_FAILED',
        source: 'webmcp',
        message: `Failed to register WebMCP tool "${action.name}": ${extractErrorMessage(err, 'registration error')}`,
        details: { action: action.name },
        cause: err,
      });
    }
  }

  if (registeredNames.length > 0) {
    diagnostics?.emit({
      level: 'info',
      code: 'WEBMCP_REGISTERED',
      source: 'webmcp',
      message: `Registered ${registeredNames.length} WebMCP tool(s)`,
      details: { tools: registeredNames },
    });
  }

  return () => {
    if (typeof ctx.unregisterTool === 'function') {
      for (const name of registeredNames) {
        try {
          ctx.unregisterTool(name);
        } catch (err) {
          diagnostics?.emit({
            level: 'warn',
            code: 'WEBMCP_CLEANUP_FAILED',
            source: 'webmcp',
            message: `Failed to unregister WebMCP tool "${name}": ${extractErrorMessage(err, 'cleanup error')}`,
            details: { action: name },
            cause: err,
          });
        }
      }
    }
  };
}

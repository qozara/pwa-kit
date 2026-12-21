import { useCallback, useContext, useSyncExternalStore } from 'react';
import type { AgentDiagnosticEvent } from '../types/diagnostics.js';
import { AgentBridgeContext, type AgentBridgeContextValue } from './AgentBridgeProvider.js';

const EMPTY_EVENTS: readonly AgentDiagnosticEvent[] = [];
const NOOP_SUBSCRIBE = () => () => {};
const RETURN_EMPTY = () => EMPTY_EVENTS;

export function useAgentBridge(): AgentBridgeContextValue {
  const ctx = useContext(AgentBridgeContext);
  if (!ctx) {
    throw new Error('useAgentBridge must be used within an <AgentBridgeProvider />');
  }
  return ctx;
}

export function useOptionalAgentBridge(): AgentBridgeContextValue | null {
  return useContext(AgentBridgeContext);
}

/**
 * Subscribes to diagnostic ring-buffer events ONLY when `active` is true (e.g., while
 * `<DiagnosticsDrawer />` is expanded), ensuring zero React re-renders otherwise.
 */
export function useAgentDiagnostics(active = true): readonly AgentDiagnosticEvent[] {
  const { diagnostics, isDiagnosticsEnabled } = useAgentBridge();
  const shouldSubscribe = active && isDiagnosticsEnabled;

  const subscribe = useCallback(
    (listener: () => void) => {
      if (!shouldSubscribe) return NOOP_SUBSCRIBE();
      return diagnostics.subscribe(listener);
    },
    [diagnostics, shouldSubscribe]
  );

  const getSnapshot = useCallback(() => {
    if (!shouldSubscribe) return EMPTY_EVENTS;
    return diagnostics.getEvents();
  }, [diagnostics, shouldSubscribe]);

  return useSyncExternalStore(subscribe, getSnapshot, RETURN_EMPTY);
}

/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import {
  AGENT_BRIDGE_LOCALES,
  AgentBridgeProvider,
  AgentIngressBanner,
  AgentPasteButton,
  AgentSetupWizard,
  defineAgentAction,
  encodeAgentUrlHash,
  encodeClipboardEnvelope,
  useAgentBridge,
  type AgentActionDescriptor,
} from '@qozara/pwa-agent-bridge';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe('@qozara/pwa-agent-bridge v2 React provider, panels, diagnostics gate, and banners', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    delete (document as unknown as Record<string, unknown>).modelContext;
  });

  it('maintains 100% EN/ES nested dictionary parity', () => {
    const enKeys = collectLeafKeys(AGENT_BRIDGE_LOCALES.en as unknown as Record<string, unknown>);
    const esKeys = collectLeafKeys(AGENT_BRIDGE_LOCALES.es as unknown as Record<string, unknown>);
    expect(esKeys).toEqual(enKeys);
  });

  it('auto-flushes deferred commands declaratively when isReady flips from false to true', async () => {
    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions: AgentActionDescriptor[] = [
      defineAgentAction({
        name: 'add_expense',
        title: 'Add Expense',
        description: 'Record group expense',
        inputSchema: {
          type: 'object',
          required: ['amount', 'description'],
          properties: {
            amount: { type: 'number' },
            description: { type: 'string' },
          },
        },
        execute: executeSpy,
      }),
    ];

    const hash = encodeAgentUrlHash({
      v: 1,
      appId: 'quozen',
      cmdId: 'auto-flush-1',
      action: 'add_expense',
      payload: { amount: 42, description: 'Taxi' },
    });
    window.history.replaceState({}, '', `/${hash}`);

    function ReadyProbe() {
      const { hasDeferredEnvelope } = useAgentBridge();
      return <span data-testid="deferred-flag">{String(hasDeferredEnvelope)}</span>;
    }

    const { rerender } = render(
      <AgentBridgeProvider appId="quozen" appName="Quozen" actions={actions} isReady={false}>
        <ReadyProbe />
      </AgentBridgeProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('deferred-flag').textContent).toBe('true');
    });
    expect(executeSpy).not.toHaveBeenCalled();

    // Flip isReady to true — provider must flush automatically with zero custom flusher component
    rerender(
      <AgentBridgeProvider appId="quozen" appName="Quozen" actions={actions} isReady={true}>
        <ReadyProbe />
      </AgentBridgeProvider>
    );

    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledWith(
        { amount: 42, description: 'Taxi' },
        expect.objectContaining({ source: 'url_hash', cmdId: 'auto-flush-1' })
      );
    });
    expect(screen.getByTestId('deferred-flag').textContent).toBe('false');
  });

  it('surfaces visible AgentIngressBanner error details for wrong appId and malformed ingress', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const actions: AgentActionDescriptor[] = [];

    const wrongHash = encodeAgentUrlHash({
      v: 1,
      appId: 'quozen',
      cmdId: 'wrong-app-1',
      action: 'add_expense',
      payload: { amount: 10 },
    });
    window.history.replaceState({}, '', `/${wrongHash}`);

    render(
      <AgentBridgeProvider appId="quodo" appName="Quodo" actions={actions}>
        <AgentIngressBanner />
      </AgentBridgeProvider>
    );

    const banner = await screen.findByTestId('agent-ingress-banner');
    expect(banner.getAttribute('data-banner-kind')).toBe('error');
    expect(screen.getByTestId('agent-ingress-banner-message').textContent).toContain('quozen');
    expect(screen.getByTestId('agent-ingress-banner-message').textContent).toContain('Quodo');
    expect(warnSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('agent-ingress-banner-details-toggle'));
    expect(screen.getByTestId('agent-ingress-banner-details').textContent).toContain('quozen');

    fireEvent.click(screen.getByTestId('agent-ingress-banner-dismiss-btn'));
    expect(screen.queryByTestId('agent-ingress-banner')).toBeNull();
  });

  it('handles iOS handoff banner, multiple iOS shortcuts, Android install hint, clipboard fallback, and gated DiagnosticsDrawer', async () => {
    const clipboardContents = encodeClipboardEnvelope({
      v: 1,
      appId: 'quodo',
      cmdId: 'clip-ios-1',
      action: 'complete_task',
      payload: { taskQuery: 'Buy milk' },
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        readText: vi.fn(async () => clipboardContents),
        writeText: vi.fn().mockRejectedValue(new Error('Clipboard blocked in WebView')),
      },
    });
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15',
    });

    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions: AgentActionDescriptor[] = [
      defineAgentAction({
        name: 'complete_task',
        title: 'Complete Task',
        description: 'Complete matching task',
        inputSchema: {
          type: 'object',
          required: ['taskQuery'],
          properties: { taskQuery: { type: 'string' } },
        },
        samplePayload: { taskQuery: 'Sample task' },
        execute: executeSpy,
      }),
    ];

    window.history.replaceState({}, '', '/?qozara_handoff=1');
    localStorage.setItem('qozara_agent_clipboard_enabled_quodo', 'true');

    // First render with diagnostics OFF -> DiagnosticsDrawer must NOT render
    const { rerender } = render(
      <AgentBridgeProvider
        appId="quodo"
        appName="Quodo"
        actions={actions}
        iosShortcuts={[
          {
            id: 'quick-add',
            title: 'Quodo Quick Add',
            url: 'https://www.icloud.com/shortcuts/11111111111111111111111111111111',
            siriPhraseHint: 'Hey Siri, add task in Quodo',
          },
          {
            id: 'complete-task',
            title: 'Quodo Complete',
            url: 'https://www.icloud.com/shortcuts/22222222222222222222222222222222',
          },
        ]}
        enableDiagnostics={false}
      >
        <AgentIngressBanner />
        <AgentPasteButton />
        <AgentSetupWizard showDiagnostics={true} defaultSelfTestExpanded />
      </AgentBridgeProvider>
    );

    expect(screen.queryByTestId('agent-wizard-diagnostics')).toBeNull();
    expect(screen.getByTestId('agent-ios-install-notice')).toBeDefined();
    expect(screen.getByTestId('agent-ios-shortcut-card-quick-add')).toBeDefined();
    expect(screen.getByTestId('agent-ios-shortcut-card-complete-task')).toBeDefined();

    // Clicking Copy AI Instructions when clipboard write fails shows visible fallback hint
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fireEvent.click(screen.getByTestId('agent-wizard-copy-prompt-btn'));
    const fallback = await screen.findByTestId('agent-wizard-copy-fallback');
    expect(fallback).toBeDefined();
    expect(warnSpy).toHaveBeenCalled();

    // Now enable diagnostics and verify events populate inside DiagnosticsDrawer when expanded
    rerender(
      <AgentBridgeProvider
        appId="quodo"
        appName="Quodo"
        actions={actions}
        enableDiagnostics={true}
      >
        <AgentIngressBanner />
        <AgentPasteButton />
        <AgentSetupWizard showDiagnostics={true} defaultSelfTestExpanded />
      </AgentBridgeProvider>
    );

    // Review handoff command via banner
    fireEvent.click(screen.getByTestId('agent-handoff-paste-btn'));
    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByTestId('agent-wizard-diagnostics-toggle'));
    const evtList = await screen.findByTestId('agent-wizard-diagnostics-events');
    expect(evtList.textContent).toContain('COMMAND_EXECUTED');

    fireEvent.click(screen.getByTestId('agent-wizard-diagnostics-clear-btn'));
    expect(screen.getByTestId('agent-wizard-diagnostics-empty')).toBeDefined();
  });

  it('logs unsafe iosShortcuts post-render when DiagnosticsDrawer is expanded and surfaces deferred flush errors', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const onDispatchResult = vi.fn();
    const actions: AgentActionDescriptor[] = [
      defineAgentAction({
        name: 'add_tasks',
        title: 'Add Tasks',
        description: 'Add tasks',
        inputSchema: { type: 'object', properties: {} },
        execute: async () => {
          throw new Error('Deferred handler failed');
        },
      }),
    ];

    const hash = encodeAgentUrlHash({
      v: 1,
      appId: 'quodo',
      cmdId: 'defer-fail-1',
      action: 'add_tasks',
      payload: {},
    });
    window.history.replaceState({}, '', `/${hash}`);

    const { rerender } = render(
      <AgentBridgeProvider
        appId="quodo"
        appName="Quodo"
        actions={actions}
        isReady={false}
        enableDiagnostics={true}
        iosShortcuts={[
          { id: 'unsafe-one', title: 'Bad', url: 'javascript:alert(1)' },
        ]}
        onDispatchResult={onDispatchResult}
      >
        <AgentIngressBanner />
        <AgentSetupWizard showDiagnostics={true} />
      </AgentBridgeProvider>
    );

    fireEvent.click(screen.getByTestId('agent-wizard-diagnostics-toggle'));
    const diagList = await screen.findByTestId('agent-wizard-diagnostics-events');
    expect(diagList.textContent).toContain('UNSAFE_SHORTCUT_URL');

    rerender(
      <AgentBridgeProvider
        appId="quodo"
        appName="Quodo"
        actions={actions}
        isReady={true}
        enableDiagnostics={true}
        iosShortcuts={[
          { id: 'unsafe-one', title: 'Bad', url: 'javascript:alert(1)' },
        ]}
        onDispatchResult={onDispatchResult}
      >
        <AgentIngressBanner />
        <AgentSetupWizard showDiagnostics={true} />
      </AgentBridgeProvider>
    );

    const errBanner = await screen.findByTestId('agent-ingress-banner');
    expect(errBanner.getAttribute('data-banner-kind')).toBe('error');
    expect(onDispatchResult).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'invalid', code: 'ACTION_EXECUTION_FAILED' })
    );
  });
});

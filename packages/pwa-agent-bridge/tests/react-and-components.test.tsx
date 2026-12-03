/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import {
  AgentBridgeProvider,
  useAgentBridge,
  AgentSetupWizard,
  AgentPasteButton,
  AgentHandoffBanner,
  encodeAgentUrlHash,
  encodeClipboardEnvelope,
  AGENT_BRIDGE_LOCALES,
  type AgentActionDescriptor,
} from '@qozara/pwa-agent-bridge';

describe('@qozara/pwa-agent-bridge React provider, iOS clipboard safety, WebMCP, and Setup Wizard', () => {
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

  it('ingests #qozara_cmd hash and Android ?qozara_share_text on mount, scrubs URL, and prevents replay', async () => {
    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions: AgentActionDescriptor[] = [
      {
        name: 'log_weight',
        title: 'Log Weight',
        description: 'Record body weight',
        inputSchema: {
          type: 'object',
          required: ['weight'],
          properties: { weight: { type: 'number', minimum: 20 } },
        },
        samplePayload: { weight: 75.2 },
        execute: executeSpy,
      },
    ];

    const hash = encodeAgentUrlHash({
      v: 1,
      appId: 'quomida',
      cmdId: 'hash-101',
      action: 'log_weight',
      payload: { weight: 74.8 },
    });
    window.history.replaceState({}, '', `/${hash}`);

    const { unmount } = render(
      <AgentBridgeProvider appId="quomida" appName="Quomida" actions={actions}>
        <div>Host App</div>
      </AgentBridgeProvider>
    );

    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(1);
    });
    expect(executeSpy).toHaveBeenCalledWith(
      { weight: 74.8 },
      expect.objectContaining({ source: 'url_hash', cmdId: 'hash-101' })
    );
    expect(window.location.hash).toBe('');

    unmount();

    // Re-mounting with same cmdId must be blocked by replay store
    window.history.replaceState({}, '', `/${hash}`);
    const secondRender = render(
      <AgentBridgeProvider appId="quomida" appName="Quomida" actions={actions}>
        <div>Host App</div>
      </AgentBridgeProvider>
    );
    await new Promise((r) => setTimeout(r, 25));
    expect(executeSpy).toHaveBeenCalledTimes(1);
    secondRender.unmount();

    // Android share_target ?qozara_share_text=...
    const sharePayload = encodeURIComponent(
      `Here is your weight entry:\n\`\`\`json\n${JSON.stringify({
        v: 1,
        appId: 'quomida',
        cmdId: 'share-102',
        action: 'log_weight',
        payload: { weight: 75.5 },
      })}\n\`\`\``
    );
    window.history.replaceState({}, '', `/?qozara_share_text=${sharePayload}`);

    render(
      <AgentBridgeProvider appId="quomida" appName="Quomida" actions={actions}>
        <div>Host App</div>
      </AgentBridgeProvider>
    );

    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(2);
    });
    expect(executeSpy).toHaveBeenLastCalledWith(
      { weight: 75.5 },
      expect.objectContaining({ source: 'share_target', cmdId: 'share-102' })
    );
    expect(window.location.search).toBe('');
  });

  it('supports deferEnvelope across unauthenticated/missing-context redirects and flushes when ready', async () => {
    let isReady = false;
    const finalExecute = vi.fn();

    function TestConsumer({ actions }: { actions: AgentActionDescriptor[] }) {
      const { flushDeferredEnvelopes, hasDeferredEnvelope } = useAgentBridge();
      return (
        <div>
          <span data-testid="deferred-flag">{String(hasDeferredEnvelope)}</span>
          <button
            data-testid="btn-ready"
            onClick={() => {
              isReady = true;
              void flushDeferredEnvelopes();
            }}
          >
            Mark Ready
          </button>
          <span>{actions.length}</span>
        </div>
      );
    }

    const actions: AgentActionDescriptor[] = [
      {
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
        execute: async (payload, helpers) => {
          if (!isReady) {
            helpers.defer();
            return;
          }
          finalExecute(payload);
        },
      },
    ];

    const hash = encodeAgentUrlHash({
      v: 1,
      appId: 'quozen',
      cmdId: 'defer-202',
      action: 'add_expense',
      payload: { amount: 42, description: 'Taxi' },
    });
    window.history.replaceState({}, '', `/${hash}`);

    render(
      <AgentBridgeProvider appId="quozen" appName="Quozen" actions={actions}>
        <TestConsumer actions={actions} />
      </AgentBridgeProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('deferred-flag').textContent).toBe('true');
    });
    expect(finalExecute).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('btn-ready'));

    await waitFor(() => {
      expect(finalExecute).toHaveBeenCalledWith({ amount: 42, description: 'Taxi' });
    });
    expect(screen.getByTestId('deferred-flag').textContent).toBe('false');
  });

  it('never reads navigator.clipboard automatically on mount or visibilitychange, guards concurrent clicks, and surfaces paste feedback', async () => {
    let clipboardContents = encodeClipboardEnvelope({
      v: 1,
      appId: 'quodo',
      cmdId: 'clip-303',
      action: 'complete_task',
      payload: { taskQuery: 'Buy milk' },
    });
    const readTextSpy = vi.fn(async () => clipboardContents);
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: readTextSpy, writeText: writeTextSpy },
    });

    const executeSpy = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    const actions: AgentActionDescriptor[] = [
      {
        name: 'complete_task',
        title: 'Complete Task',
        description: 'Mark task done',
        inputSchema: {
          type: 'object',
          required: ['taskQuery'],
          properties: { taskQuery: { type: 'string' } },
        },
        execute: executeSpy,
      },
    ];

    localStorage.setItem('qozara_agent_clipboard_enabled_quodo', 'true');
    window.history.replaceState({}, '', '/?qozara_handoff=1');

    render(
      <AgentBridgeProvider appId="quodo" appName="Quodo" actions={actions}>
        <AgentHandoffBanner />
        <AgentPasteButton />
      </AgentBridgeProvider>
    );

    document.dispatchEvent(new Event('visibilitychange'));
    expect(readTextSpy).not.toHaveBeenCalled();

    // Rapid double-click on banner button must only execute once
    expect(window.location.search).toBe('');
    const bannerBtn = screen.getByTestId('agent-handoff-paste-btn');
    fireEvent.click(bannerBtn);
    fireEvent.click(bannerBtn);

    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(1);
    });
    expect(executeSpy).toHaveBeenCalledWith(
      { taskQuery: 'Buy milk' },
      expect.objectContaining({ source: 'clipboard', cmdId: 'clip-303' })
    );

    // Clicking AgentPasteButton with non-command clipboard text surfaces invalid feedback
    clipboardContents = 'regular user clipboard note';
    fireEvent.click(screen.getByTestId('agent-paste-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('agent-paste-btn-feedback').textContent).toBe(
        AGENT_BRIDGE_LOCALES.en.pasteInvalidFeedback
      );
    });
  });

  it('registers & unregisters WebMCP tools, blocks unsafe iosShortcutUrl schemes, and runs Setup Wizard Try Sample Action', async () => {
    const registeredTools: Array<{ name: string; execute: (args: Record<string, unknown>) => Promise<unknown> }> = [];
    const unregisterSpy = vi.fn();
    (document as unknown as Record<string, unknown>).modelContext = {
      registerTool: vi.fn((tool) => {
        registeredTools.push(tool);
      }),
      unregisterTool: unregisterSpy,
    };

    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15',
    });

    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions: AgentActionDescriptor[] = [
      {
        name: 'add_tasks',
        title: 'Add Tasks',
        description: 'Add tasks to Quodo',
        inputSchema: {
          type: 'object',
          required: ['items'],
          properties: { items: { type: 'array', minItems: 1 } },
        },
        samplePayload: { items: [{ title: 'Sample task from wizard' }] },
        execute: executeSpy,
      },
    ];

    // First verify javascript: URL is blocked
    const unsafeRender = render(
      <AgentBridgeProvider
        appId="quodo"
        appName="Quodo"
        actions={actions}
        iosShortcutUrl="javascript:alert(1)"
      >
        <AgentSetupWizard labels={AGENT_BRIDGE_LOCALES.es} />
      </AgentBridgeProvider>
    );
    expect(screen.queryByTestId('agent-wizard-ios-shortcut-link')).toBeNull();
    unsafeRender.unmount();
    expect(unregisterSpy).toHaveBeenCalledWith('add_tasks');

    // Now render with valid https:// iCloud Shortcut URL
    render(
      <AgentBridgeProvider
        appId="quodo"
        appName="Quodo"
        actions={actions}
        iosShortcutUrl="https://www.icloud.com/shortcuts/00000000000040008000000000000000"
      >
        <AgentSetupWizard labels={AGENT_BRIDGE_LOCALES.es} defaultSelfTestExpanded />
      </AgentBridgeProvider>
    );

    await registeredTools[registeredTools.length - 1].execute({
      items: [{ title: 'From WebMCP' }],
    });
    expect(executeSpy).toHaveBeenCalledWith(
      { items: [{ title: 'From WebMCP' }] },
      expect.objectContaining({ source: 'webmcp' })
    );

    const shortcutLink = screen.getByTestId('agent-wizard-ios-shortcut-link') as HTMLAnchorElement;
    expect(shortcutLink.href).toContain('icloud.com/shortcuts/');

    fireEvent.click(screen.getByTestId('agent-wizard-self-test-btn'));
    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledWith(
        { items: [{ title: 'Sample task from wizard' }] },
        expect.objectContaining({ source: 'self_test' })
      );
    });
  });
});

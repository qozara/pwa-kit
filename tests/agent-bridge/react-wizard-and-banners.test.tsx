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
} from '@qozara/pwa-kit/agent-bridge';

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

describe('@qozara/pwa-agent-bridge v3 React provider, panels, diagnostics gate, and banners', () => {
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

  it('automatically reads clipboard JSON on mount, renders single iOS shortcut UX without manual steps/prompt, and gates DiagnosticsDrawer', async () => {
    const clipboardContents = encodeClipboardEnvelope({
      v: 1,
      appId: 'quodo',
      cmdId: 'clip-ios-1',
      action: 'complete_task',
      payload: { taskQuery: 'Buy milk' },
    });
    const readTextMock = vi.fn(async () => clipboardContents);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        readText: readTextMock,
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

    // First render with diagnostics OFF -> DiagnosticsDrawer must NOT render; clipboard auto-read executes
    const { rerender } = render(
      <AgentBridgeProvider
        appId="quodo"
        appName="Quodo"
        actions={actions}
        iosShortcutUrl="https://www.icloud.com/shortcuts/11111111111111111111111111111111"
        enableDiagnostics={false}
      >
        <AgentIngressBanner />
        <AgentSetupWizard showDiagnostics={true} defaultSelfTestExpanded />
      </AgentBridgeProvider>
    );

    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId('agent-wizard-diagnostics')).toBeNull();
    expect(screen.getByTestId('agent-ios-install-notice')).toBeDefined();
    expect(screen.getByTestId('agent-ios-shortcut-ready-desc')).toBeDefined();
    expect(
      screen.getByTestId('agent-wizard-ios-shortcut-link').getAttribute('href')
    ).toBe('https://www.icloud.com/shortcuts/11111111111111111111111111111111');
    // Signed Shortcut URL hides manual steps and raw prompt copy block
    expect(screen.queryByTestId('agent-ios-manual-steps')).toBeNull();
    expect(screen.queryByTestId('agent-wizard-copy-prompt-btn')).toBeNull();

    // Without iosShortcutUrl, fallback manual steps and Copy Prompt are visible
    rerender(
      <AgentBridgeProvider
        appId="quodo"
        appName="Quodo"
        actions={actions}
        enableDiagnostics={true}
      >
        <AgentIngressBanner />
        <AgentSetupWizard showDiagnostics={true} defaultSelfTestExpanded />
      </AgentBridgeProvider>
    );

    expect(screen.getByTestId('agent-ios-manual-steps')).toBeDefined();
    // AI prompt preview <pre> is hidden by default on all AI tabs until clipboard copy fails
    expect(screen.queryByTestId('agent-wizard-prompt-fallback-pre')).toBeNull();
    expect(document.querySelector('pre')).toBeNull();

    fireEvent.change(screen.getByTestId('agent-wizard-channel-select'), {
      target: { value: 'gemini' },
    });
    expect(screen.getByTestId('agent-wizard-copy-prompt-btn')).toBeDefined();
    expect(document.querySelector('pre')).toBeNull();

    fireEvent.change(screen.getByTestId('agent-wizard-channel-select'), {
      target: { value: 'chatgpt_claude' },
    });
    expect(screen.getByTestId('agent-wizard-copy-prompt-btn')).toBeDefined();
    expect(document.querySelector('pre')).toBeNull();

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fireEvent.click(screen.getByTestId('agent-wizard-copy-prompt-btn'));
    const fallback = await screen.findByTestId('agent-wizard-copy-fallback');
    expect(fallback).toBeDefined();
    expect(screen.getByTestId('agent-wizard-prompt-fallback-pre')).toBeDefined();
    expect(warnSpy).toHaveBeenCalled();

    // Run Self-Test while enableDiagnostics=true to populate COMMAND_EXECUTED in diagnostics drawer
    fireEvent.click(screen.getByTestId('agent-wizard-self-test-btn'));
    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(2);
    });

    fireEvent.click(screen.getByTestId('agent-wizard-diagnostics-toggle'));
    const evtList = await screen.findByTestId('agent-wizard-diagnostics-events');
    expect(evtList.textContent).toContain('COMMAND_EXECUTED');

    fireEvent.click(screen.getByTestId('agent-wizard-diagnostics-clear-btn'));
    expect(screen.getByTestId('agent-wizard-diagnostics-empty')).toBeDefined();
  });

  it('ignores plain and non-Qozara JSON clipboard text on focus/visibilitychange, respects debounce & autoReadClipboard=false, and logs wrong-app clipboard payload silently without UI banner', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let clipboardText = '{"name":"unrelated-json","count":42}';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        readText: vi.fn(async () => clipboardText),
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions: AgentActionDescriptor[] = [
      defineAgentAction({
        name: 'add_tasks',
        title: 'Add Tasks',
        description: 'Add tasks',
        inputSchema: { type: 'object', properties: {} },
        execute: executeSpy,
      }),
    ];

    render(
      <AgentBridgeProvider appId="quodo" appName="Quodo" actions={actions} enableDiagnostics={true}>
        <AgentIngressBanner />
        <AgentSetupWizard showDiagnostics={true} />
      </AgentBridgeProvider>
    );

    await waitFor(() => {
      expect(navigator.clipboard.readText).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId('agent-ingress-banner')).toBeNull();
    expect(executeSpy).not.toHaveBeenCalled();

    // Rapid focus within 400ms debounce is skipped
    fireEvent(window, new Event('focus'));
    expect(navigator.clipboard.readText).toHaveBeenCalledTimes(1);

    // Advance past 400ms debounce; plain text via visibilitychange=hidden stays ignored, visible reads
    await new Promise((r) => setTimeout(r, 420));
    clipboardText = 'Just normal user copied text';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });
    fireEvent(document, new Event('visibilitychange'));
    expect(navigator.clipboard.readText).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(() => {
      expect(navigator.clipboard.readText).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByTestId('agent-ingress-banner')).toBeNull();

    // Advance past 400ms auto-read debounce and simulate focus with wrong-app Qozara envelope
    await new Promise((r) => setTimeout(r, 420));
    clipboardText = JSON.stringify({
      v: 1,
      appId: 'quozen',
      cmdId: 'wrong-app-clip',
      action: 'add_tasks',
      payload: {},
    });
    fireEvent(window, new Event('focus'));

    await waitFor(() => {
      expect(warnSpy).toHaveBeenCalled();
    });
    // No intrusive UI error banner for clipboard content; recorded cleanly in console + diagnostics
    expect(screen.queryByTestId('agent-ingress-banner')).toBeNull();
    fireEvent.click(screen.getByTestId('agent-wizard-diagnostics-toggle'));
    const diagEvents = await screen.findByTestId('agent-wizard-diagnostics-events');
    expect(diagEvents.textContent).toContain('APP_ID_MISMATCH');

    cleanup();
    (navigator.clipboard.readText as ReturnType<typeof vi.fn>).mockClear();
    render(
      <AgentBridgeProvider appId="quodo" appName="Quodo" actions={actions} autoReadClipboard={false}>
        <AgentIngressBanner />
      </AgentBridgeProvider>
    );
    fireEvent(window, new Event('focus'));
    expect(navigator.clipboard.readText).not.toHaveBeenCalled();
  });

  it('logs unsafe iosShortcutUrl post-render when DiagnosticsDrawer is expanded and surfaces deferred flush errors', async () => {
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
        iosShortcutUrl="javascript:alert(1)"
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
        iosShortcutUrl="javascript:alert(1)"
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

  it('recovers immediately when focus follows permission denial, records ENVELOPE_NOT_FOUND in DiagnosticsDrawer, and supports manual AgentPasteButton', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const listeners = new Set<() => void>();
    const permStatus = {
      state: 'prompt',
      addEventListener: (_evt: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_evt: string, cb: () => void) => listeners.delete(cb),
    };
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: vi.fn().mockResolvedValue(permStatus) },
    });

    let readMode: 'deny' | 'prose' | 'command' = 'deny';
    const commandPayload = JSON.stringify({
      action: 'add_tasks',
      payload: { items: [{ title: 'Allowed after prompt' }] },
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        readText: vi.fn(async () => {
          if (readMode === 'deny') {
            throw new DOMException('Document is not focused', 'NotAllowedError');
          }
          if (readMode === 'prose') {
            return 'plain copied note without command';
          }
          return commandPayload;
        }),
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions: AgentActionDescriptor[] = [
      defineAgentAction({
        name: 'add_tasks',
        title: 'Add Tasks',
        description: 'Add tasks',
        inputSchema: { type: 'object', properties: {} },
        execute: executeSpy,
      }),
    ];

    render(
      <AgentBridgeProvider appId="quodo" appName="Quodo" actions={actions} enableDiagnostics={true}>
        <AgentIngressBanner />
        <AgentPasteButton alwaysShow />
        <AgentSetupWizard showDiagnostics={true} />
      </AgentBridgeProvider>
    );

    // Mount attempt denied -> immediate focus recovery (< 400ms!) succeeds without debounce block
    await waitFor(() => {
      expect(navigator.clipboard.readText).toHaveBeenCalledTimes(1);
    });
    readMode = 'prose';
    fireEvent(window, new Event('focus'));
    await waitFor(() => {
      expect(navigator.clipboard.readText).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByTestId('agent-ingress-banner')).toBeNull();

    // Verify ENVELOPE_NOT_FOUND was logged to DiagnosticsDrawer
    fireEvent.click(screen.getByTestId('agent-wizard-diagnostics-toggle'));
    const diagList = await screen.findByTestId('agent-wizard-diagnostics-events');
    expect(diagList.textContent).toContain('ENVELOPE_NOT_FOUND');

    // Manual AgentPasteButton click triggers readText immediately even within 400ms cooldown
    readMode = 'command';
    fireEvent.click(screen.getByTestId('agent-paste-btn'));
    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(1);
    });
    const pasteFeedback = await screen.findByTestId('agent-paste-feedback');
    expect(pasteFeedback.textContent).toContain('Command ready for review');

    // Permissions API 'granted' event also triggers automatic read on fresh command
    const secondCmd = JSON.stringify({
      cmdId: 'perm-granted-2',
      action: 'add_tasks',
      payload: { items: [{ title: 'Permission granted auto' }] },
    });
    (navigator.clipboard.readText as ReturnType<typeof vi.fn>).mockResolvedValueOnce(secondCmd);
    permStatus.state = 'granted';
    await new Promise((r) => setTimeout(r, 420));
    listeners.forEach((cb) => cb());
    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('ingests ?qozara_cmd= query parameter and scrubs URL cleanly', async () => {
    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions: AgentActionDescriptor[] = [
      defineAgentAction({
        name: 'add_tasks',
        title: 'Add Tasks',
        description: 'Add tasks',
        inputSchema: { type: 'object', properties: {} },
        execute: executeSpy,
      }),
    ];

    const hash = encodeAgentUrlHash({
      v: 1,
      appId: 'quodo',
      cmdId: 'query-cmd-1',
      action: 'add_tasks',
      payload: { items: [{ title: 'From search query' }] },
    }).replace('#', '?');
    window.history.replaceState({}, '', `/${hash}`);

    render(
      <AgentBridgeProvider appId="quodo" appName="Quodo" actions={actions} autoReadClipboard={false}>
        <AgentIngressBanner />
      </AgentBridgeProvider>
    );

    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(1);
    });
    expect(window.location.search).not.toContain('qozara_cmd=');
  });

  it('records iOS WebKit permission blocks across pageshow resume in DiagnosticsDrawer without blocking concurrent AgentPasteButton taps', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15',
    });

    const pendingAuto: { resolve: ((val: string) => void) | null } = { resolve: null };
    let callCount = 0;
    const validCmd = JSON.stringify({
      cmdId: 'ios-manual-override-1',
      action: 'add_tasks',
      payload: { items: [{ title: 'Tapped on iPhone' }] },
    });

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        readText: vi.fn(() => {
          callCount += 1;
          if (callCount <= 2) {
            return Promise.reject(new DOMException('The request is not allowed', 'NotAllowedError'));
          }
          if (callCount === 3) {
            return new Promise<string>((resolve) => {
              pendingAuto.resolve = resolve;
            });
          }
          return Promise.resolve(validCmd);
        }),
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    const executeSpy = vi.fn().mockResolvedValue(undefined);
    const actions: AgentActionDescriptor[] = [
      defineAgentAction({
        name: 'add_tasks',
        title: 'Add Tasks',
        description: 'Add tasks',
        inputSchema: { type: 'object', properties: {} },
        execute: executeSpy,
      }),
    ];

    render(
      <AgentBridgeProvider appId="quodo" appName="Quodo" actions={actions} enableDiagnostics={true}>
        <AgentPasteButton alwaysShow />
        <AgentSetupWizard showDiagnostics={true} />
      </AgentBridgeProvider>
    );

    // Call 1 (mount) -> denied (logs once to console)
    await waitFor(() => {
      expect(callCount).toBe(1);
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);

    // Call 2 (iOS WebClip resume via pageshow) -> still logs to DiagnosticsDrawer while skipping repeat console warn
    fireEvent(window, new Event('pageshow'));
    await waitFor(() => {
      expect(callCount).toBe(2);
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('agent-wizard-diagnostics-toggle'));
    const diagList = await screen.findByTestId('agent-wizard-diagnostics-events');
    expect(diagList.textContent).toContain('iOS WebKit blocked automatic background clipboard read');

    // Call 3 (hanging focus auto-read) must NOT block Call 4 (manual AgentPasteButton user-gesture tap)
    fireEvent(window, new Event('focus'));
    await waitFor(() => {
      expect(callCount).toBe(3);
    });
    fireEvent.click(screen.getByTestId('agent-paste-btn'));
    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledTimes(1);
    });

    // Clean up hanging auto-read promise cleanly
    pendingAuto.resolve?.('');
  });

  it('hides AgentPasteButton by default and toggles visibility persisted in localStorage via AgentSetupWizard', () => {
    const actions: AgentActionDescriptor[] = [
      defineAgentAction({
        name: 'add_task',
        title: 'Add Task',
        description: 'Add a task',
        inputSchema: { type: 'object', properties: { title: { type: 'string' } } },
        execute: vi.fn(),
      }),
    ];

    const { unmount } = render(
      <AgentBridgeProvider appId="toggle-test" appName="Toggle Test" actions={actions}>
        <AgentPasteButton />
        <AgentSetupWizard />
      </AgentBridgeProvider>
    );

    expect(screen.queryByTestId('agent-paste-btn')).toBeNull();
    const toggle = screen.getByTestId('agent-paste-button-toggle');
    expect(toggle.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('agent-paste-btn')).toBeDefined();
    expect(localStorage.getItem('qozara_agent_paste_btn_toggle-test_v1')).toBe('true');

    unmount();
    render(
      <AgentBridgeProvider appId="toggle-test" appName="Toggle Test" actions={actions}>
        <AgentPasteButton />
        <AgentSetupWizard />
      </AgentBridgeProvider>
    );

    expect(screen.getByTestId('agent-paste-btn')).toBeDefined();
  });
});

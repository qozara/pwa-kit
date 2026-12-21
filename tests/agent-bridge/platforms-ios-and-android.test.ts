/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  AgentDiagnosticsCollector,
  buildAgentChannelPrompt,
  clearClipboardBestEffort,
  detectAgentPlatform,
  getAndroidCapabilities,
  getIosCapabilities,
  getOrderedAgentChannels,
  inspectIosShortcutUrl,
  readClipboardTextSafely,
  registerWebMcpTools,
  sanitizeIosShortcutUrl,
  type AgentActionDescriptor,
} from '@qozara/pwa-kit/agent-bridge';

const SAMPLE_ACTIONS: AgentActionDescriptor[] = [
  {
    name: 'log_meal',
    title: 'Log Meal',
    description: 'Log nutrition intake.',
    inputSchema: {
      type: 'object',
      required: ['items'],
      additionalProperties: false,
      properties: {
        items: { type: 'array', minItems: 1 },
      },
    },
    channelHints: {
      apple_shortcuts: 'Keep spoken portions brief for Siri output.',
      gemini: 'Convert colloquial household units to grams.',
    },
    samplePayload: { items: [{ name: 'Apple', grams: 150 }] },
    execute: async () => {},
  },
];

describe('@qozara/pwa-agent-bridge isolated iOS, Android, prompt, and WebMCP adapters', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (document as unknown as Record<string, unknown>).modelContext;
  });

  it('orders channels and capabilities cleanly across iOS Safari, iOS WebClip, and Android Browser/WebAPK', () => {
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15',
    });
    const iosBrowser = detectAgentPlatform();
    expect(iosBrowser.kind).toBe('ios-browser');
    expect(getIosCapabilities(iosBrowser).shouldRecommendHomeScreenInstall).toBe(true);
    expect(getOrderedAgentChannels(iosBrowser)[0]).toBe('apple_shortcuts');

    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 Chrome/142.0.0.0 Mobile',
    });
    const androidBrowser = detectAgentPlatform();
    expect(androidBrowser.kind).toBe('android-browser');
    expect(getAndroidCapabilities(androidBrowser).shouldRecommendWebApkInstall).toBe(true);
    expect(getOrderedAgentChannels(androidBrowser)[0]).toBe('gemini');
  });

  it('validates a single iOS Shortcut URL and logs UNSAFE_SHORTCUT_URL warnings', () => {
    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      logToConsole: false,
    });

    expect(sanitizeIosShortcutUrl('javascript:alert(1)', collector)).toBeNull();
    expect(sanitizeIosShortcutUrl('http://insecure.example.com/s', collector)).toBeNull();
    expect(inspectIosShortcutUrl('data:text/html,<script>alert(1)</script>')).toEqual({
      validUrl: null,
      rejectedReason: 'unsupported_protocol',
      protocol: 'data:',
    });
    expect(inspectIosShortcutUrl('not a valid url')).toEqual({
      validUrl: null,
      rejectedReason: 'malformed_url',
    });
    expect(inspectIosShortcutUrl('   ')).toEqual({ validUrl: null });
    expect(
      inspectIosShortcutUrl('https://www.icloud.com/shortcuts/abc123')
    ).toEqual({ validUrl: 'https://www.icloud.com/shortcuts/abc123' });
    expect(inspectIosShortcutUrl('shortcuts://run-shortcut?name=Quodo')).toEqual({
      validUrl: 'shortcuts://run-shortcut?name=Quodo',
    });
    expect(collector.getEvents().some((e) => e.code === 'UNSAFE_SHORTCUT_URL')).toBe(true);
  });

  it('classifies clipboard DOMExceptions and logs clear failures instead of swallowing', async () => {
    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      logToConsole: false,
    });

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        readText: vi.fn().mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError')),
        writeText: vi.fn().mockRejectedValue(new Error('Write blocked')),
      },
    });

    const denied = await readClipboardTextSafely(collector);
    expect(denied.status).toBe('permission_denied');

    const cleared = await clearClipboardBestEffort(collector);
    expect(cleared).toBe(false);
    expect(collector.getEvents().map((e) => e.code)).toEqual([
      'CLIPBOARD_PERMISSION_DENIED',
      'CLIPBOARD_WRITE_FAILED',
    ]);
  });

  it('generates dedicated Apple Shortcuts, Android Gemini, and ChatGPT/Claude prompts with domainRules', () => {
    const promptConfig = {
      appId: 'quomida',
      appName: 'Quomida',
      appUrl: 'https://app.quomida.qozara.org',
      actions: SAMPLE_ACTIONS,
      promptOptions: {
        domainRules: ['Default food units to grams (g) when unspecified.'],
        perChannelHints: {
          gemini: ['Respond cleanly so Android Share to Quomida finds the command immediately.'],
        },
      },
    };

    const iosPrompt = buildAgentChannelPrompt('apple_shortcuts', promptConfig);
    expect(iosPrompt).toContain('Default food units to grams (g)');
    expect(iosPrompt).toContain('Keep spoken portions brief for Siri output.');
    expect(iosPrompt).not.toContain('Android Share to Quomida');

    const geminiPrompt = buildAgentChannelPrompt('gemini', promptConfig);
    expect(geminiPrompt).toContain('Google Gemini assistant');
    expect(geminiPrompt).toContain('Convert colloquial household units to grams.');
    expect(geminiPrompt).toContain('Android Share to Quomida');

    const chatPrompt = buildAgentChannelPrompt('chatgpt_claude', promptConfig);
    expect(chatPrompt).toContain('https://app.quomida.qozara.org');
    expect(chatPrompt).toContain('Default food units to grams (g)');
    expect(chatPrompt).not.toContain('Android Share to Quomida');
  });

  it('logs WebMCP registration & cleanup errors cleanly', () => {
    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      logToConsole: false,
    });
    (document as unknown as Record<string, unknown>).modelContext = {
      registerTool: vi.fn(() => {
        throw new Error('Duplicate tool');
      }),
      unregisterTool: vi.fn(),
    };

    const cleanup = registerWebMcpTools(
      SAMPLE_ACTIONS,
      async () => ({ ok: true }),
      collector
    );
    cleanup();
    expect(collector.getEvents().some((e) => e.code === 'WEBMCP_REGISTRATION_FAILED')).toBe(true);
  });
});

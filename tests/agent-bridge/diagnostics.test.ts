import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  AgentBridgeError,
  AgentDiagnosticsCollector,
  summarizePayloadStructure,
  type AgentDiagnosticEvent,
} from '@qozara/pwa-kit/agent-bridge';

describe('@qozara/pwa-agent-bridge diagnostics & zero-overhead logging', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('skips ring-buffer allocation and info console noise when captureHistory is false (default)', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const collector = new AgentDiagnosticsCollector();

    expect(collector.isCapturingHistory()).toBe(false);

    collector.emit({
      level: 'info',
      code: 'COMMAND_EXECUTED',
      source: 'url_hash',
      message: 'Executed action',
    });

    expect(collector.getEvents()).toHaveLength(0);
    expect(warnSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();

    // Real warnings and errors are NEVER swallowed even with captureHistory=false
    collector.emit({
      level: 'warn',
      code: 'SCHEMA_VALIDATION_FAILED',
      source: 'share_target',
      message: 'Invalid payload field',
    });
    collector.emit({
      level: 'error',
      code: 'ACTION_EXECUTION_FAILED',
      source: 'clipboard',
      message: 'Handler crashed',
      cause: new Error('Boom'),
    });

    expect(collector.getEvents()).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('always logs warn and error to console even when captureHistory is false and a custom logger is attached', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const customEvents: AgentDiagnosticEvent[] = [];

    const collector = new AgentDiagnosticsCollector({
      captureHistory: false,
      logger: (evt) => {
        customEvents.push(evt);
      },
    });

    collector.emit({
      level: 'info',
      code: 'COMMAND_EXECUTED',
      message: 'Info stays silent in console',
    });
    collector.emit({
      level: 'warn',
      code: 'UNSAFE_SHORTCUT_URL',
      message: 'Warn reaches console',
    });
    collector.emit({
      level: 'error',
      code: 'ACTION_EXECUTION_FAILED',
      message: 'Error reaches console',
    });

    expect(collector.getEvents()).toHaveLength(0);
    expect(customEvents).toHaveLength(3);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);

    // Explicitly disabling logToConsole suppresses console.warn / console.error
    const silentCollector = new AgentDiagnosticsCollector({
      captureHistory: false,
      logToConsole: false,
    });
    silentCollector.emit({ level: 'warn', code: 'UNSAFE_SHORTCUT_URL', message: 'Suppressed warn' });
    silentCollector.emit({
      level: 'error',
      code: 'ACTION_EXECUTION_FAILED',
      message: 'Suppressed error',
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('captures bounded ring-buffer events, notifies subscribers, and redacts payload values', () => {
    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      maxEntries: 3,
      logToConsole: false,
    });
    const listener = vi.fn();
    const unsub = collector.subscribe(listener);

    for (let i = 1; i <= 5; i += 1) {
      collector.emit({
        level: 'info',
        code: 'COMMAND_EXECUTED',
        message: `Event ${i}`,
      });
    }

    const events = collector.getEvents();
    expect(events).toHaveLength(3);
    expect(events.map((e) => e.message)).toEqual(['Event 3', 'Event 4', 'Event 5']);
    expect(listener).toHaveBeenCalledTimes(5);

    collector.clear();
    expect(collector.getEvents()).toHaveLength(0);
    unsub();

    // Turning off captureHistory clears existing buffer and skips capturing subsequent events
    collector.emit({ level: 'info', code: 'COMMAND_EXECUTED', message: 'Before disable' });
    expect(collector.getEvents()).toHaveLength(1);
    collector.setCaptureHistory(false);
    expect(collector.getEvents()).toHaveLength(0);
    collector.emit({ level: 'info', code: 'COMMAND_EXECUTED', message: 'While disabled' });
    expect(collector.getEvents()).toHaveLength(0);
    collector.setCaptureHistory(true);
    collector.emit({ level: 'info', code: 'COMMAND_EXECUTED', message: 'Buffered' });
    expect(collector.getEvents()).toHaveLength(1);
    collector.setCaptureHistory(false);
    expect(collector.getEvents()).toHaveLength(0);

    // Payload shape helper never leaks raw user string values
    const shape = summarizePayloadStructure({
      title: 'Private medical appointment',
      amount: 120.5,
      items: [{ name: 'Secret item' }, { name: 'Secret 2' }],
      meta: null,
    });
    expect(shape).toEqual(['title:string', 'amount:number', 'items:array(2)', 'meta:null']);
    expect(shape.join(',')).not.toContain('Private');
    expect(shape.join(',')).not.toContain('Secret');
  });

  it('guards custom logger exceptions and exposes structured AgentBridgeError instances', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const events: AgentDiagnosticEvent[] = [];

    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      logger: (evt) => {
        events.push(evt);
        throw new Error('Telemetry sink offline');
      },
    });

    collector.emit({
      level: 'error',
      code: 'CLIPBOARD_READ_FAILED',
      source: 'clipboard',
      message: 'Failed to read clipboard',
    });

    expect(events).toHaveLength(1);
    expect(errorSpy).toHaveBeenCalledTimes(2);

    const err = new AgentBridgeError({
      code: 'APP_ID_MISMATCH',
      source: 'url_hash',
      message: 'Wrong target app',
      details: { targetAppId: 'quozen' },
    });
    expect(err.name).toBe('AgentBridgeError');
    expect(err.code).toBe('APP_ID_MISMATCH');
    expect(err.source).toBe('url_hash');
  });

  it('records events with skipConsole=true inside ring buffer without repeating console warnings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const collector = new AgentDiagnosticsCollector({
      captureHistory: true,
      logToConsole: true,
    });

    collector.emit({
      level: 'warn',
      code: 'CLIPBOARD_PERMISSION_DENIED',
      source: 'clipboard',
      message: 'First warning hits console',
    });
    collector.emit({
      level: 'warn',
      code: 'CLIPBOARD_PERMISSION_DENIED',
      source: 'clipboard',
      message: 'Subsequent resume skips console but stays in buffer',
      skipConsole: true,
    });

    expect(collector.getEvents()).toHaveLength(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});

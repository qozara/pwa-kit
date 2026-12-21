import type {
  AgentBridgeLogger,
  AgentDiagnosticDetailValue,
  AgentDiagnosticEvent,
  AgentDiagnosticEventCode,
  AgentDiagnosticLevel,
} from '../types/diagnostics.js';
import type { AgentIngressSource } from '../types/protocol.js';

export const DEFAULT_DIAGNOSTICS_MAX_ENTRIES = 25;

export interface AgentDiagnosticsCollectorOptions {
  /**
   * When false (default), skips ring-buffer allocations and subscriber notifications
   * so production apps incur zero memory or React render overhead.
   * Warnings and errors are still forwarded to `logger` / `console` so exceptions are never swallowed.
   */
  captureHistory?: boolean;
  maxEntries?: number;
  logger?: AgentBridgeLogger;
  logToConsole?: boolean;
}

export interface EmitDiagnosticParams {
  level: AgentDiagnosticLevel;
  code: AgentDiagnosticEventCode;
  message: string;
  source?: AgentIngressSource;
  details?: Record<string, AgentDiagnosticDetailValue>;
  cause?: unknown;
  skipConsole?: boolean;
}

export class AgentDiagnosticsCollector {
  private captureHistory: boolean;
  private readonly maxEntries: number;
  private logger?: AgentBridgeLogger;
  private readonly logToConsole: boolean;
  private buffer: AgentDiagnosticEvent[] = [];
  private seq = 0;
  private readonly listeners = new Set<() => void>();

  constructor(options: AgentDiagnosticsCollectorOptions = {}) {
    this.captureHistory = Boolean(options.captureHistory);
    this.maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_DIAGNOSTICS_MAX_ENTRIES);
    this.logger = options.logger;
    this.logToConsole = options.logToConsole ?? true;
  }

  setCaptureHistory(enabled: boolean): void {
    this.captureHistory = enabled;
    if (!enabled && this.buffer.length > 0) {
      this.buffer = [];
      this.notifyListeners();
    }
  }

  isCapturingHistory(): boolean {
    return this.captureHistory;
  }

  setLogger(logger?: AgentBridgeLogger): void {
    this.logger = logger;
  }

  shouldEmit(level: AgentDiagnosticLevel, skipConsole = false): boolean {
    return (
      this.captureHistory ||
      Boolean(this.logger) ||
      (!skipConsole && this.logToConsole && (level === 'warn' || level === 'error'))
    );
  }

  emit(params: EmitDiagnosticParams): void {
    if (!this.shouldEmit(params.level, params.skipConsole)) {
      return;
    }

    this.seq += 1;
    const event: AgentDiagnosticEvent = {
      id: `evt-${this.seq}`,
      ts: Date.now(),
      level: params.level,
      code: params.code,
      ...(params.source ? { source: params.source } : {}),
      message: params.message,
      ...(params.details ? { details: params.details } : {}),
    };

    if (this.captureHistory) {
      this.buffer =
        this.buffer.length >= this.maxEntries
          ? [...this.buffer.slice(this.buffer.length - this.maxEntries + 1), event]
          : [...this.buffer, event];
      this.notifyListeners();
    }

    if (this.logger) {
      try {
        this.logger(event, params.cause);
      } catch (loggerErr) {
        if (!params.skipConsole && this.logToConsole && typeof console !== 'undefined') {
          console.error('[qozara:agent-bridge] Custom logger threw an exception:', loggerErr);
        }
      }
    }

    if (!params.skipConsole && this.logToConsole && typeof console !== 'undefined') {
      if (event.level === 'error') {
        console.error(
          '[qozara:agent-bridge] [%s] %s',
          event.code,
          event.message,
          event.details ?? '',
          params.cause ?? ''
        );
      } else if (event.level === 'warn') {
        console.warn(
          '[qozara:agent-bridge] [%s] %s',
          event.code,
          event.message,
          event.details ?? '',
          params.cause ?? ''
        );
      }
    }
  }

  getEvents(): readonly AgentDiagnosticEvent[] {
    return this.buffer;
  }

  clear(): void {
    if (this.buffer.length === 0) return;
    this.buffer = [];
    this.notifyListeners();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

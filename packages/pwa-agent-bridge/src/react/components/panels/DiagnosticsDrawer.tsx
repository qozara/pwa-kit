import React, { useEffect, useRef, useState } from 'react';
import { extractErrorMessage } from '../../../diagnostics/errors.js';
import type { AgentBridgeLabels } from '../../../types/i18n.js';
import { useAgentBridge, useAgentDiagnostics } from '../../hooks.js';

export interface DiagnosticsDrawerProps {
  labels: AgentBridgeLabels;
  boxClassName?: string;
  secondaryButtonClassName?: string;
  testIdPrefix?: string;
}

export function DiagnosticsDrawer({
  labels,
  boxClassName,
  secondaryButtonClassName,
  testIdPrefix = 'agent-wizard-diagnostics',
}: DiagnosticsDrawerProps) {
  const { appId, platform, isReady, hasDeferredEnvelope, diagnostics, isDiagnosticsEnabled } =
    useAgentBridge();
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  // Only subscribe to external store while drawer is actually expanded
  const events = useAgentDiagnostics(isExpanded);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!isDiagnosticsEnabled) {
    return null;
  }

  const handleCopyReport = async () => {
    setCopyError(null);
    const report = JSON.stringify(
      {
        appId,
        platform,
        isReady,
        hasDeferredEnvelope,
        generatedAt: new Date().toISOString(),
        events,
      },
      null,
      2
    );

    if (typeof navigator === 'undefined' || typeof navigator.clipboard?.writeText !== 'function') {
      diagnostics.emit({
        level: 'warn',
        code: 'CLIPBOARD_WRITE_FAILED',
        message: 'Clipboard writeText unavailable when copying diagnostics report',
      });
      setCopyError(labels.common.copyFailedFallbackHint);
      return;
    }

    try {
      await navigator.clipboard.writeText(report);
      if (!isMountedRef.current) return;
      setCopiedReport(true);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedReport(false);
        }
      }, 2000);
    } catch (err) {
      diagnostics.emit({
        level: 'warn',
        code: 'CLIPBOARD_WRITE_FAILED',
        message: `Failed to copy diagnostics report: ${extractErrorMessage(err, 'clipboard rejected')}`,
        cause: err,
      });
      if (isMountedRef.current) {
        setCopyError(labels.common.copyFailedFallbackHint);
      }
    }
  };

  return (
    <div
      data-testid={testIdPrefix}
      className={boxClassName ?? 'rounded-xl border border-current/15 p-3 text-xs'}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        data-testid={`${testIdPrefix}-toggle`}
        onClick={() => setIsExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between font-semibold"
      >
        <span>{labels.diagnostics.drawerTitle}</span>
        <span aria-hidden="true">{isExpanded ? '▾' : '▸'}</span>
      </button>

      {isExpanded && (
        <div className="mt-2.5 space-y-2">
          <div className="rounded-lg border border-current/15 bg-current/[0.04] p-2 text-[11px] opacity-85">
            <div>
              {labels.diagnostics.platformLabel}: <code>{platform.kind}</code> | standalone:{' '}
              <code>{String(platform.isStandalone)}</code> | webmcp:{' '}
              <code>{String(platform.supportsWebMcp)}</code> | ready: <code>{String(isReady)}</code>
            </div>
          </div>

          {events.length === 0 ? (
            <p className="opacity-75" data-testid={`${testIdPrefix}-empty`}>
              {labels.diagnostics.emptyState}
            </p>
          ) : (
            <ul
              data-testid={`${testIdPrefix}-events`}
              className="max-h-40 space-y-1 overflow-auto rounded-lg border border-current/15 bg-current/[0.04] p-2 text-[11px]"
            >
              {events
                .slice()
                .reverse()
                .map((evt) => (
                  <li key={evt.id} className="border-b border-current/10 pb-1 last:border-b-0">
                    <span className="font-semibold">
                      [{evt.level.toUpperCase()}] {evt.code}
                    </span>{' '}
                    {evt.source ? <span>({evt.source}) </span> : null}
                    <span className="opacity-85">{evt.message}</span>
                  </li>
                ))}
            </ul>
          )}

          {copyError && <p className="text-[11px] text-amber-700 dark:text-amber-400">{copyError}</p>}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid={`${testIdPrefix}-copy-btn`}
              onClick={() => void handleCopyReport()}
              className={
                secondaryButtonClassName ??
                'inline-flex items-center justify-center rounded-lg border border-current/25 px-2.5 py-1 text-xs font-semibold transition hover:bg-current/10'
              }
            >
              {copiedReport ? labels.diagnostics.copiedReportBtn : labels.diagnostics.copyReportBtn}
            </button>
            <button
              type="button"
              data-testid={`${testIdPrefix}-clear-btn`}
              onClick={() => diagnostics.clear()}
              className={
                secondaryButtonClassName ??
                'inline-flex items-center justify-center rounded-lg border border-current/25 px-2.5 py-1 text-xs font-semibold transition hover:bg-current/10'
              }
            >
              {labels.diagnostics.clearBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

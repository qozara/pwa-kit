import React, { useState } from 'react';
import { useAgentBridge } from '../hooks.js';

export interface AgentIngressBannerClassNames {
  container?: string;
  errorContainer?: string;
  title?: string;
  actionButton?: string;
  dismissButton?: string;
}

export interface AgentIngressBannerProps {
  classNames?: AgentIngressBannerClassNames;
  testId?: string;
}

export function AgentIngressBanner({
  classNames,
  testId = 'agent-ingress-banner',
}: AgentIngressBannerProps) {
  const { activeBanner, dismissBanner, pasteFromClipboard, labels } = useAgentBridge();
  const [prevBanner, setPrevBanner] = useState(activeBanner);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  if (activeBanner !== prevBanner) {
    setPrevBanner(activeBanner);
    setHandoffError(null);
    setShowDetails(false);
  }

  if (!activeBanner) {
    return null;
  }

  const handleReviewHandoff = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setHandoffError(null);
    try {
      const res = await pasteFromClipboard();
      if (res.status === 'empty') {
        setHandoffError(labels.paste.emptyFeedback);
      } else if (res.status === 'invalid') {
        setHandoffError(res.validationErrors?.[0] ?? res.message ?? labels.paste.invalidFeedback);
      } else if (res.status === 'permission_denied') {
        setHandoffError(labels.paste.deniedFeedback);
      } else if (res.status === 'unavailable') {
        setHandoffError(labels.paste.unavailableFeedback);
      } else if (res.status === 'replayed') {
        setHandoffError(labels.paste.replayedFeedback);
      }
    } finally {
      setIsBusy(false);
    }
  };

  if (activeBanner.kind !== 'handoff') {
    const isWarning = activeBanner.kind === 'warning';
    return (
      <div
        role="alert"
        data-testid={testId}
        data-banner-kind={activeBanner.kind}
        className={
          classNames?.errorContainer ??
          (isWarning
            ? 'flex flex-col gap-1 border-b border-amber-500/35 bg-amber-500/15 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200'
            : 'flex flex-col gap-1 border-b border-rose-500/35 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-800 dark:text-rose-200')
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className={classNames?.title ?? 'font-medium'} data-testid={`${testId}-message`}>
            {activeBanner.message}
          </div>
          <div className="flex items-center gap-2">
            {activeBanner.details && activeBanner.details.length > 0 && (
              <button
                type="button"
                data-testid={`${testId}-details-toggle`}
                onClick={() => setShowDetails((prev) => !prev)}
                className="rounded-md border border-current/25 px-2 py-0.5 text-xs font-medium opacity-85 hover:opacity-100"
              >
                {labels.banner.detailsToggle}
              </button>
            )}
            <button
              type="button"
              data-testid={`${testId}-dismiss-btn`}
              onClick={() => {
                setShowDetails(false);
                dismissBanner();
              }}
              aria-label={labels.common.dismissLabel}
              className={
                classNames?.dismissButton ??
                'rounded-md px-2 py-1 text-xs opacity-75 transition hover:opacity-100'
              }
            >
              ✕
            </button>
          </div>
        </div>
        {showDetails && activeBanner.details && (
          <ul
            data-testid={`${testId}-details`}
            className="list-inside list-disc text-xs opacity-85"
          >
            {activeBanner.details.map((detail, idx) => (
              <li key={idx}>{detail}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={labels.banner.handoffTitle}
      data-testid={testId}
      data-banner-kind="handoff"
      className={
        classNames?.container ??
        'flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2.5 text-sm'
      }
    >
      <div className={classNames?.title ?? 'font-medium'} data-testid={`${testId}-message`}>
        ✨ {handoffError ?? labels.banner.handoffTitle}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isBusy}
          data-testid="agent-handoff-paste-btn"
          onClick={() => void handleReviewHandoff()}
          className={
            classNames?.actionButton ??
            'rounded-md bg-amber-500 px-3 py-1 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50'
          }
        >
          {labels.banner.handoffAction}
        </button>
        <button
          type="button"
          disabled={isBusy}
          data-testid={`${testId}-dismiss-btn`}
          onClick={dismissBanner}
          aria-label={labels.common.dismissLabel}
          className={
            classNames?.dismissButton ??
            'rounded-md px-2 py-1 text-xs opacity-75 transition hover:opacity-100 disabled:opacity-50'
          }
        >
          ✕
        </button>
      </div>
    </div>
  );
}

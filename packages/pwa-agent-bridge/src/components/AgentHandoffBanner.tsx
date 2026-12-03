import React, { useState } from 'react';
import { useAgentBridge } from '../react.js';

export interface AgentHandoffBannerClassNames {
  container?: string;
  title?: string;
  actionButton?: string;
  dismissButton?: string;
}

export interface AgentHandoffBannerProps {
  classNames?: AgentHandoffBannerClassNames;
  testId?: string;
}

export function AgentHandoffBanner({
  classNames,
  testId = 'agent-handoff-banner',
}: AgentHandoffBannerProps) {
  const {
    isHandoffBannerVisible,
    dismissHandoffBanner,
    pasteFromClipboard,
    labels,
  } = useAgentBridge();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  if (!isHandoffBannerVisible) {
    return null;
  }

  const handleReview = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await pasteFromClipboard();
      if (res.status === 'empty') {
        setErrorMsg(labels.pasteEmptyFeedback);
      } else if (res.status === 'invalid') {
        setErrorMsg(labels.pasteInvalidFeedback);
      } else if (res.status === 'permission_denied') {
        setErrorMsg(labels.pasteDeniedFeedback);
      } else if (res.status === 'replayed') {
        setErrorMsg(labels.pasteReplayedFeedback);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      role="region"
      aria-label={labels.handoffBannerTitle}
      data-testid={testId}
      className={
        classNames?.container ??
        'flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2.5 text-sm'
      }
    >
      <div className={classNames?.title ?? 'font-medium'}>
        ✨ {errorMsg ?? labels.handoffBannerTitle}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isBusy}
          data-testid="agent-handoff-paste-btn"
          onClick={() => void handleReview()}
          className={
            classNames?.actionButton ??
            'rounded-md bg-amber-500 px-3 py-1 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50'
          }
        >
          {labels.handoffBannerAction}
        </button>
        <button
          type="button"
          disabled={isBusy}
          data-testid="agent-handoff-dismiss-btn"
          onClick={dismissHandoffBanner}
          aria-label={labels.dismissLabel}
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

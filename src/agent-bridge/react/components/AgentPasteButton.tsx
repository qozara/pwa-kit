import React, { useEffect, useRef, useState } from 'react';
import { useAgentBridge } from '../hooks.js';

export interface AgentPasteButtonClassNames {
  wrapper?: string;
  button?: string;
  feedback?: string;
}

export interface AgentPasteButtonProps {
  label?: string;
  /** Override user visibility setting and always render the button. Defaults to false. */
  alwaysShow?: boolean;
  classNames?: AgentPasteButtonClassNames;
  testId?: string;
}

export function AgentPasteButton({
  label,
  alwaysShow = false,
  classNames,
  testId = 'agent-paste-btn',
}: AgentPasteButtonProps) {
  const { pasteFromClipboard, isPasteButtonEnabled, labels } = useAgentBridge();
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const showTransientFeedback = (message: string) => {
    if (!isMountedRef.current) return;
    setFeedback(message);
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setFeedback(null);
      }
    }, 2800);
  };

  const handleClick = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setFeedback(null);
    try {
      const res = await pasteFromClipboard();
      if (!isMountedRef.current) return;

      if (res.status === 'executed' || res.status === 'deferred') {
        showTransientFeedback(labels.paste.appliedFeedback);
      } else if (res.status === 'empty') {
        showTransientFeedback(labels.paste.emptyFeedback);
      } else if (res.status === 'permission_denied') {
        showTransientFeedback(labels.paste.deniedFeedback);
      } else if (res.status === 'unavailable') {
        showTransientFeedback(labels.paste.unavailableFeedback);
      } else if (res.status === 'replayed') {
        showTransientFeedback(labels.paste.replayedFeedback);
      } else if (res.status === 'invalid') {
        showTransientFeedback(labels.paste.invalidFeedback);
      }
    } finally {
      if (isMountedRef.current) {
        setIsBusy(false);
      }
    }
  };

  if (!alwaysShow && !isPasteButtonEnabled) {
    return null;
  }

  if (!alwaysShow && !isPasteButtonEnabled) {
    return null;
  }

  return (
    <div className={classNames?.wrapper ?? 'relative inline-flex items-center'}>
      <button
        type="button"
        disabled={isBusy}
        data-testid={testId}
        onClick={() => void handleClick()}
        aria-label={label ?? labels.paste.buttonLabel}
        title={label ?? labels.paste.buttonLabel}
        className={
          classNames?.button ??
          'inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
        }
      >
        <span aria-hidden="true">📋</span>
        <span>{label ?? labels.paste.buttonLabel}</span>
      </button>

      {feedback && (
        <span
          role="status"
          data-testid="agent-paste-feedback"
          className={
            classNames?.feedback ??
            'absolute top-full right-0 z-40 mt-1.5 w-max max-w-xs rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
          }
        >
          {feedback}
        </span>
      )}
    </div>
  );
}

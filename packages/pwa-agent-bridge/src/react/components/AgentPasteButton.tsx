import React, { useState } from 'react';
import type { ClipboardImportResult } from '../../types/platform.js';
import { useAgentBridge } from '../hooks.js';

export interface AgentPasteButtonClassNames {
  wrapper?: string;
  button?: string;
  feedback?: string;
}

export type AgentPasteButtonVisibility = 'opt-in' | 'ios-only' | 'always';

export interface AgentPasteButtonProps {
  /** Controls visibility policy. Defaults to `'opt-in'` (shown when user enables clipboard bridge). */
  visibility?: AgentPasteButtonVisibility;
  label?: string;
  icon?: React.ReactNode;
  classNames?: AgentPasteButtonClassNames;
  testId?: string;
  onResult?: (result: ClipboardImportResult) => void;
}

export function AgentPasteButton({
  visibility = 'opt-in',
  label,
  icon,
  classNames,
  testId = 'agent-paste-btn',
  onResult,
}: AgentPasteButtonProps) {
  const { isClipboardBridgeEnabled, platform, pasteFromClipboard, labels } = useAgentBridge();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const shouldShow =
    visibility === 'always' ||
    (visibility === 'ios-only' ? platform.isIos && isClipboardBridgeEnabled : isClipboardBridgeEnabled);

  if (!shouldShow) {
    return null;
  }

  const handleClick = async () => {
    setIsBusy(true);
    setFeedback(null);
    try {
      const result = await pasteFromClipboard();
      onResult?.(result);
      if (result.status === 'empty') {
        setFeedback(labels.paste.emptyFeedback);
      } else if (result.status === 'invalid') {
        setFeedback(result.validationErrors?.[0] ?? labels.paste.invalidFeedback);
      } else if (result.status === 'permission_denied') {
        setFeedback(labels.paste.deniedFeedback);
      } else if (result.status === 'unavailable') {
        setFeedback(labels.paste.unavailableFeedback);
      } else if (result.status === 'replayed') {
        setFeedback(labels.paste.replayedFeedback);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className={classNames?.wrapper ?? 'inline-flex flex-col items-end gap-1'}>
      <button
        type="button"
        data-testid={testId}
        disabled={isBusy}
        onClick={() => void handleClick()}
        aria-label={label ?? labels.paste.buttonLabel}
        title={label ?? labels.paste.buttonLabel}
        className={
          classNames?.button ??
          'inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-400 transition hover:bg-amber-500/20 disabled:opacity-50'
        }
      >
        <span aria-hidden="true">{icon ?? '✨'}</span>
        <span>{label ?? labels.paste.buttonLabel}</span>
      </button>
      {feedback && (
        <span
          role="status"
          data-testid={`${testId}-feedback`}
          className={classNames?.feedback ?? 'text-xs text-amber-400'}
        >
          {feedback}
        </span>
      )}
    </div>
  );
}

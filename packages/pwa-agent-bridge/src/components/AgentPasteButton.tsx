import React, { useState } from 'react';
import { useAgentBridge } from '../react.js';
import type { ClipboardImportResult } from '../types.js';

export interface AgentPasteButtonClassNames {
  wrapper?: string;
  button?: string;
  feedback?: string;
}

export interface AgentPasteButtonProps {
  /** When true, renders even if `isClipboardBridgeEnabled` is false. Defaults to false. */
  alwaysVisible?: boolean;
  label?: string;
  icon?: React.ReactNode;
  classNames?: AgentPasteButtonClassNames;
  testId?: string;
  onResult?: (result: ClipboardImportResult) => void;
}

export function AgentPasteButton({
  alwaysVisible = false,
  label,
  icon,
  classNames,
  testId = 'agent-paste-btn',
  onResult,
}: AgentPasteButtonProps) {
  const { isClipboardBridgeEnabled, pasteFromClipboard, labels } = useAgentBridge();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  if (!alwaysVisible && !isClipboardBridgeEnabled) {
    return null;
  }

  const handleClick = async () => {
    setIsBusy(true);
    setFeedback(null);
    try {
      const result = await pasteFromClipboard();
      onResult?.(result);
      if (result.status === 'empty') {
        setFeedback(labels.pasteEmptyFeedback);
      } else if (result.status === 'invalid') {
        setFeedback(labels.pasteInvalidFeedback);
      } else if (result.status === 'permission_denied') {
        setFeedback(labels.pasteDeniedFeedback);
      } else if (result.status === 'replayed') {
        setFeedback(labels.pasteReplayedFeedback);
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
        aria-label={label ?? labels.pasteButtonLabel}
        title={label ?? labels.pasteButtonLabel}
        className={
          classNames?.button ??
          'inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-400 transition hover:bg-amber-500/20 disabled:opacity-50'
        }
      >
        <span aria-hidden="true">{icon ?? '✨'}</span>
        <span>{label ?? labels.pasteButtonLabel}</span>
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

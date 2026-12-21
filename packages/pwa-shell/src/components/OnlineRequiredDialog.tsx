import { useId, useRef } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type IconSlot, renderIconSlot, type SlotClassNames } from '../types.js';
import { useOverlayEscapeAndFocus } from '../utils/overlayStack.js';

export type OnlineRequiredDialogClassNames = SlotClassNames<
  'backdrop' | 'dialog' | 'title' | 'description' | 'okButton'
>;

export interface OnlineRequiredDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  icon?: IconSlot;
  labels?: Partial<PwaShellLabels['onlineRequired']>;
  classNames?: OnlineRequiredDialogClassNames;
  testId?: string;
}

export function OnlineRequiredDialog({
  isOpen,
  onClose,
  title,
  description,
  icon,
  labels,
  classNames,
  testId = 'qzs-online-required-dialog',
}: OnlineRequiredDialogProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useOverlayEscapeAndFocus({
    isOpen,
    containerRef: dialogRef,
    onClose,
    trapFocus: true,
  });

  if (!isOpen) {
    return null;
  }

  const copy = { ...PWA_SHELL_EN.onlineRequired, ...labels };

  return (
    <div
      data-testid={`${testId}-backdrop`}
      className={joinClassNames('qzs-dialog-backdrop', classNames?.backdrop)}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-testid={testId}
        className={joinClassNames('qzs-dialog', classNames?.dialog)}
      >
        <div className="qzs-section-heading">
          {icon ? <span aria-hidden="true">{renderIconSlot(icon)}</span> : null}
          <h2 id={titleId} className={joinClassNames('qzs-dialog-title', classNames?.title)}>
            {title ?? copy.title}
          </h2>
        </div>
        <p id={descId} className={joinClassNames('qzs-dialog-desc', classNames?.description)}>
          {description ?? copy.description}
        </p>
        <div className="qzs-dialog-actions">
          <button
            type="button"
            data-testid={`${testId}-ok`}
            onClick={onClose}
            className={joinClassNames('qzs-btn qzs-btn-primary', classNames?.okButton)}
          >
            {copy.okButton}
          </button>
        </div>
      </div>
    </div>
  );
}

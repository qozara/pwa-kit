import { useId, useRef } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type SlotClassNames } from '../types.js';
import { useOverlayEscapeAndFocus } from '../utils/overlayStack.js';
import type { PwaSchemaErrorStatus } from './types.js';

export type SchemaRemediationModalClassNames = SlotClassNames<
  'backdrop' | 'dialog' | 'title' | 'description' | 'primaryButton' | 'dismissButton'
>;

export interface SchemaRemediationModalProps {
  status: PwaSchemaErrorStatus | null;
  onRepair?: () => void;
  onUpgrade?: () => void;
  onDismiss: () => void;
  isBusy?: boolean;
  labels?: Partial<PwaShellLabels['schemaRemediation']>;
  classNames?: SchemaRemediationModalClassNames;
  testId?: string;
}

export function SchemaRemediationModal({
  status,
  onRepair,
  onUpgrade,
  onDismiss,
  isBusy = false,
  labels,
  classNames,
  testId = 'qzs-schema-remediation-modal',
}: SchemaRemediationModalProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useOverlayEscapeAndFocus({
    isOpen: Boolean(status),
    containerRef: dialogRef,
    onClose: onDismiss,
    canEscape: !isBusy,
    trapFocus: true,
  });

  if (!status) {
    return null;
  }

  const copy = { ...PWA_SHELL_EN.schemaRemediation, ...labels };

  const contentMap: Record<PwaSchemaErrorStatus, { title: string; description: string }> = {
    corrupted: {
      title: copy.corruptedTitle,
      description: copy.corruptedDescription,
    },
    upgrade_required: {
      title: copy.upgradeTitle,
      description: copy.upgradeDescription,
    },
    unmanaged: {
      title: copy.unmanagedTitle,
      description: copy.unmanagedDescription,
    },
    foreign_app: {
      title: copy.foreignAppTitle,
      description: copy.foreignAppDescription,
    },
  };

  const { title, description } = contentMap[status];

  return (
    <div
      data-testid={`${testId}-backdrop`}
      className={joinClassNames('qzs-dialog-backdrop', classNames?.backdrop)}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-testid={testId}
        data-status={status}
        className={joinClassNames('qzs-dialog', classNames?.dialog)}
      >
        <h2 id={titleId} className={joinClassNames('qzs-dialog-title', classNames?.title)}>
          {title}
        </h2>
        <p id={descId} className={joinClassNames('qzs-dialog-desc', classNames?.description)}>
          {description}
        </p>
        <div className="qzs-dialog-actions">
          <button
            type="button"
            disabled={isBusy}
            data-testid={`${testId}-dismiss`}
            onClick={onDismiss}
            className={joinClassNames('qzs-btn', classNames?.dismissButton)}
          >
            {copy.dismissButton}
          </button>
          {status === 'corrupted' && onRepair ? (
            <button
              type="button"
              disabled={isBusy}
              data-testid={`${testId}-repair`}
              onClick={onRepair}
              className={joinClassNames('qzs-btn qzs-btn-primary', classNames?.primaryButton)}
            >
              {copy.repairButton}
            </button>
          ) : null}
          {status === 'upgrade_required' && onUpgrade ? (
            <button
              type="button"
              disabled={isBusy}
              data-testid={`${testId}-upgrade`}
              onClick={onUpgrade}
              className={joinClassNames('qzs-btn qzs-btn-primary', classNames?.primaryButton)}
            >
              {copy.upgradeButton}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type SlotClassNames } from '../types.js';

export type DatabaseRecoveryScreenClassNames = SlotClassNames<
  'root' | 'card' | 'title' | 'description' | 'errorBox' | 'backupButton' | 'resetButton'
>;

export interface DatabaseRecoveryScreenProps {
  errorMessage?: string;
  backupData?: unknown;
  backupFilename?: string;
  onResetDatabase: () => Promise<void> | void;
  labels?: Partial<PwaShellLabels['recovery']>;
  classNames?: DatabaseRecoveryScreenClassNames;
  testId?: string;
}

export function DatabaseRecoveryScreen({
  errorMessage,
  backupData,
  backupFilename = 'qozara-backup.json',
  onResetDatabase,
  labels,
  classNames,
  testId = 'qzs-db-recovery',
}: DatabaseRecoveryScreenProps) {
  const copy = { ...PWA_SHELL_EN.recovery, ...labels };
  const [isResetting, setIsResetting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleDownloadBackup = () => {
    if (
      backupData === undefined ||
      typeof Blob === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return;
    }
    let serialized: string | undefined;
    try {
      serialized = JSON.stringify(backupData, null, 2);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to serialize backup data.');
      return;
    }
    if (serialized === undefined) {
      setActionError('Unable to serialize backup data.');
      return;
    }
    setActionError(null);
    const blob = new Blob([serialized], { type: 'application/json' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = backupFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => {
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(objectUrl);
      }
    }, 1000);
  };

  const handleReset = async () => {
    setIsResetting(true);
    setActionError(null);
    try {
      await onResetDatabase();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Failed to reset database.');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div
      role="alert"
      data-testid={testId}
      className={joinClassNames('qzs-recovery', classNames?.root)}
    >
      <div className={joinClassNames('qzs-recovery-card', classNames?.card)}>
        <h1 className={joinClassNames('qzs-dialog-title', classNames?.title)}>{copy.title}</h1>
        <p className={joinClassNames('qzs-dialog-desc', classNames?.description)}>
          {copy.description}
        </p>
        {errorMessage ? (
          <div className={joinClassNames('qzs-error-box', classNames?.errorBox)}>
            {errorMessage}
          </div>
        ) : null}
        {actionError ? (
          <div
            data-testid={`${testId}-action-error`}
            className={joinClassNames('qzs-error-box', classNames?.errorBox)}
          >
            {actionError}
          </div>
        ) : null}
        <div className="qzs-dialog-actions" style={{ flexWrap: 'wrap' }}>
          {backupData !== undefined ? (
            <button
              type="button"
              data-testid={`${testId}-download-backup`}
              onClick={handleDownloadBackup}
              className={joinClassNames('qzs-btn', classNames?.backupButton)}
            >
              {copy.downloadBackup}
            </button>
          ) : null}
          <button
            type="button"
            disabled={isResetting}
            data-testid={`${testId}-reset`}
            onClick={() => void handleReset()}
            className={joinClassNames('qzs-btn qzs-btn-danger', classNames?.resetButton)}
          >
            {isResetting ? copy.resetting : copy.resetDatabase}
          </button>
        </div>
      </div>
    </div>
  );
}

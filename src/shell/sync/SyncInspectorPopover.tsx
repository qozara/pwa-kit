import { useId, useRef, type ReactNode } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type SlotClassNames } from '../types.js';
import { useOverlayEscapeAndFocus } from '../utils/overlayStack.js';
import { DiagnosticRow } from './DiagnosticRow.js';
import { SyncGlyph } from './SyncGlyph.js';
import { SyncTimestamp } from './SyncTimestamp.js';
import type { PwaUxSyncState } from './types.js';

export type SyncInspectorPopoverClassNames = SlotClassNames<
  'root' | 'header' | 'title' | 'subtitle' | 'rows' | 'footer' | 'button'
>;

export interface SyncInspectorPopoverProps {
  isOpen: boolean;
  onClose: (restoreFocus?: boolean) => void;
  state: PwaUxSyncState;
  isOnline: boolean;
  locale?: string;
  providerName?: string;
  accountEmail?: string | null;
  providerDiagnosticDetail?: string;
  lastSyncedAt?: Date | number | string | null;
  onForceSync?: () => void;
  onReconnect?: () => void;
  onOpenStorageSettings?: () => void;
  onRepair?: () => void;
  onUpgrade?: () => void;
  extraRows?: ReactNode;
  labels?: Partial<PwaShellLabels['sync']>;
  classNames?: SyncInspectorPopoverClassNames;
  testId?: string;
}

export function SyncInspectorPopover({
  isOpen,
  onClose,
  state,
  isOnline,
  locale,
  providerName,
  accountEmail,
  providerDiagnosticDetail,
  lastSyncedAt,
  onForceSync,
  onReconnect,
  onOpenStorageSettings,
  onRepair,
  onUpgrade,
  extraRows,
  labels,
  classNames,
  testId = 'qzs-sync-inspector',
}: SyncInspectorPopoverProps) {
  const titleId = useId();
  const descId = useId();
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useOverlayEscapeAndFocus({
    isOpen,
    containerRef: popoverRef,
    onClose: () => onClose(true),
    trapFocus: false,
    restoreFocus: false,
  });

  if (!isOpen) {
    return null;
  }

  const copy: PwaShellLabels['sync'] = {
    ...PWA_SHELL_EN.sync,
    ...labels,
    states: { ...PWA_SHELL_EN.sync.states, ...labels?.states },
    subtitles: { ...PWA_SHELL_EN.sync.subtitles, ...labels?.subtitles },
  };

  const hasAuthOrError = state === 'error' || state === 'auth_failed';
  const isProviderConnected = state !== 'local';
  const providerRowState: PwaUxSyncState = !isProviderConnected
    ? 'local'
    : hasAuthOrError
      ? 'auth_failed'
      : isOnline
        ? 'synced'
        : 'offline';

  return (
    <div
      ref={popoverRef}
      id={testId}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-testid={testId}
      className={joinClassNames('qzs-popover', classNames?.root)}
    >
      <div className={joinClassNames('qzs-popover-header', classNames?.header)}>
        <div className="qzs-diag-left">
          <SyncGlyph state={state} size={18} />
          <div>
            <h3 id={titleId} className={joinClassNames('qzs-popover-title', classNames?.title)}>
              {copy.states[state]}
            </h3>
            <p id={descId} className={joinClassNames('qzs-popover-subtitle', classNames?.subtitle)}>
              {copy.subtitles[state]}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onClose(true)}
          aria-label={copy.closeInspector}
          className="qzs-btn qzs-btn-ghost qzs-btn-sm qzs-popover-close"
        >
          ×
        </button>
      </div>

      <div className={joinClassNames('qzs-popover-rows', classNames?.rows)}>
        <DiagnosticRow
          state={isOnline ? 'synced' : 'offline'}
          label={copy.internetRowLabel}
          detail={isOnline ? copy.onlineLabel : copy.offlineLabel}
        />
        <DiagnosticRow
          state={providerRowState}
          label={providerName ?? copy.providerRowLabel}
          detail={
            providerDiagnosticDetail ??
            (isProviderConnected
              ? accountEmail || copy.connectedLabel
              : copy.disconnectedLabel)
          }
        />
        <DiagnosticRow
          state={lastSyncedAt ? 'synced' : 'local'}
          label={copy.lastSyncRowLabel}
          detail={<SyncTimestamp timestamp={lastSyncedAt} locale={locale} labels={copy} />}
        />
        {extraRows}

        {hasAuthOrError && onReconnect ? (
          <div className="qzs-warning-box">
            <button
              type="button"
              data-testid={`${testId}-reconnect`}
              onClick={onReconnect}
              className={joinClassNames('qzs-btn qzs-btn-primary qzs-btn-sm', classNames?.button)}
            >
              {copy.reconnect}
            </button>
          </div>
        ) : null}
      </div>

      <div className={joinClassNames('qzs-popover-footer', classNames?.footer)}>
        {onRepair ? (
          <button
            type="button"
            data-testid={`${testId}-repair`}
            onClick={onRepair}
            className={joinClassNames('qzs-btn qzs-btn-sm', classNames?.button)}
          >
            {copy.repairAction}
          </button>
        ) : null}
        {onUpgrade ? (
          <button
            type="button"
            data-testid={`${testId}-upgrade`}
            onClick={onUpgrade}
            className={joinClassNames('qzs-btn qzs-btn-sm', classNames?.button)}
          >
            {copy.upgradeAction}
          </button>
        ) : null}
        {onForceSync ? (
          <button
            type="button"
            data-testid={`${testId}-force-sync`}
            disabled={!isOnline || state === 'syncing' || !isProviderConnected}
            onClick={onForceSync}
            className={joinClassNames('qzs-btn qzs-btn-primary qzs-btn-sm', classNames?.button)}
          >
            {state === 'syncing' ? copy.syncing : copy.forceSyncNow}
          </button>
        ) : null}
        {onOpenStorageSettings ? (
          <button
            type="button"
            data-testid={`${testId}-storage-settings`}
            onClick={() => {
              onClose(false);
              onOpenStorageSettings();
            }}
            className={joinClassNames('qzs-btn qzs-btn-sm', classNames?.button)}
          >
            {copy.storageSettings}
          </button>
        ) : null}
      </div>
    </div>
  );
}

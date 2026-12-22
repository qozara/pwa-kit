import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type SlotClassNames } from '../types.js';
import { SyncGlyph } from './SyncGlyph.js';
import {
  SyncInspectorPopover,
  type SyncInspectorPopoverClassNames,
} from './SyncInspectorPopover.js';
import type { PwaUxSyncState } from './types.js';

export type SyncStatusBadgeClassNames = SlotClassNames<'wrapper' | 'trigger' | 'label'> & {
  popover?: SyncInspectorPopoverClassNames;
};

export interface SyncStatusBadgeProps {
  state: PwaUxSyncState;
  isOnline: boolean;
  locale?: string;
  /** Hide completely when in `'local'` mode (e.g., Quozen). */
  hideWhenLocal?: boolean;
  /** Show text label beside the icon. Defaults to `false` (compact circular badge). */
  showLabel?: boolean;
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
  classNames?: SyncStatusBadgeClassNames;
  testId?: string;
}

export function SyncStatusBadge({
  state,
  isOnline,
  locale,
  hideWhenLocal = false,
  showLabel = false,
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
  testId = 'qzs-sync-badge',
}: SyncStatusBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const closePopover = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        closePopover(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen, closePopover]);

  if (hideWhenLocal && state === 'local') {
    return null;
  }

  const copy: PwaShellLabels['sync'] = {
    ...PWA_SHELL_EN.sync,
    ...labels,
    states: { ...PWA_SHELL_EN.sync.states, ...labels?.states },
    subtitles: { ...PWA_SHELL_EN.sync.subtitles, ...labels?.subtitles },
  };

  const hasAlert = state === 'error' || state === 'auth_failed' || state === 'waiting';
  const isOk = state === 'idle' || state === 'synced';

  return (
    <div
      ref={wrapperRef}
      className={joinClassNames('qzs-sync-wrapper', classNames?.wrapper)}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${testId}-inspector` : undefined}
        aria-haspopup="dialog"
        aria-label={`${copy.triggerAriaLabel}: ${copy.states[state]}`}
        data-testid={testId}
        data-sync-state={state}
        onClick={() => setIsOpen((prev) => !prev)}
        className={joinClassNames(
          'qzs-sync-trigger',
          hasAlert && 'qzs-sync-trigger-error',
          isOk && 'qzs-sync-trigger-ok',
          classNames?.trigger,
        )}
      >
        <SyncGlyph state={state} size={20} />
        {showLabel ? (
          <span className={classNames?.label}>{copy.states[state]}</span>
        ) : null}
        {hasAlert ? <span aria-hidden="true" className="qzs-sync-dot-alert" /> : null}
      </button>

      <span role="status" aria-live="polite" className="qzs-sr-only">
        {`${copy.triggerAriaLabel}: ${copy.states[state]}`}
      </span>

      <SyncInspectorPopover
        isOpen={isOpen}
        onClose={(restoreFocus = true) => closePopover(restoreFocus)}
        state={state}
        isOnline={isOnline}
        locale={locale}
        providerName={providerName}
        accountEmail={accountEmail}
        providerDiagnosticDetail={providerDiagnosticDetail}
        lastSyncedAt={lastSyncedAt}
        onForceSync={onForceSync}
        onReconnect={onReconnect}
        onOpenStorageSettings={onOpenStorageSettings}
        onRepair={onRepair}
        onUpgrade={onUpgrade}
        extraRows={extraRows}
        labels={labels}
        classNames={classNames?.popover}
        testId={`${testId}-inspector`}
      />
    </div>
  );
}

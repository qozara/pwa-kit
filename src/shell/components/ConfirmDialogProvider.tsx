import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type SlotClassNames } from '../types.js';
import { useOverlayEscapeAndFocus } from '../utils/overlayStack.js';

export type ConfirmDialogVariant = 'danger' | 'warning' | 'info' | 'success';

export interface ConfirmDialogOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmDialogVariant;
}

export interface AlertDialogOptions {
  title: string;
  description: string;
  okLabel?: string;
  variant?: ConfirmDialogVariant;
}

export interface ConfirmDialogContextValue {
  confirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  alert: (options: AlertDialogOptions) => Promise<void>;
}

interface ActiveDialogState {
  mode: 'confirm' | 'alert';
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  variant: ConfirmDialogVariant;
  resolve: (result: boolean) => void;
}

const ConfirmDialogContext = createContext<ConfirmDialogContextValue | null>(null);

export type ConfirmDialogClassNames = SlotClassNames<
  'backdrop' | 'dialog' | 'title' | 'description' | 'confirmButton' | 'cancelButton'
>;

export interface ConfirmDialogProviderProps {
  children: ReactNode;
  labels?: Partial<Pick<PwaShellLabels['common'], 'confirm' | 'cancel' | 'ok'>>;
  classNames?: ConfirmDialogClassNames;
}

export function ConfirmDialogProvider({
  children,
  labels,
  classNames,
}: ConfirmDialogProviderProps) {
  const copy = { ...PWA_SHELL_EN.common, ...labels };
  const [active, setActive] = useState<ActiveDialogState | null>(null);
  const activeRef = useRef<ActiveDialogState | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const acceptBtnRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    return () => {
      if (activeRef.current) {
        activeRef.current.resolve(false);
        activeRef.current = null;
      }
    };
  }, []);

  const closeWith = useCallback((result: boolean) => {
    const current = activeRef.current;
    if (!current) return;
    activeRef.current = null;
    setActive(null);
    current.resolve(result);
  }, []);

  useOverlayEscapeAndFocus({
    isOpen: Boolean(active),
    containerRef: dialogRef,
    onClose: () => closeWith(false),
    trapFocus: true,
    initialFocusRef: active?.mode === 'confirm' && active.variant === 'danger' ? cancelBtnRef : acceptBtnRef,
  });

  const confirm = useCallback(
    (options: ConfirmDialogOptions): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        if (activeRef.current) {
          activeRef.current.resolve(false);
        }
        const next: ActiveDialogState = {
          mode: 'confirm',
          title: options.title,
          description: options.description,
          confirmLabel: options.confirmLabel ?? copy.confirm,
          cancelLabel: options.cancelLabel ?? copy.cancel,
          variant: options.variant ?? 'info',
          resolve,
        };
        activeRef.current = next;
        setActive(next);
      }),
    [copy.cancel, copy.confirm],
  );

  const alert = useCallback(
    (options: AlertDialogOptions): Promise<void> =>
      new Promise<void>((resolve) => {
        if (activeRef.current) {
          activeRef.current.resolve(false);
        }
        const next: ActiveDialogState = {
          mode: 'alert',
          title: options.title,
          description: options.description,
          confirmLabel: options.okLabel ?? copy.ok,
          cancelLabel: copy.cancel,
          variant: options.variant ?? 'info',
          resolve: () => resolve(),
        };
        activeRef.current = next;
        setActive(next);
      }),
    [copy.cancel, copy.ok],
  );

  const contextValue = useMemo<ConfirmDialogContextValue>(
    () => ({ confirm, alert }),
    [confirm, alert],
  );

  return (
    <ConfirmDialogContext.Provider value={contextValue}>
      {children}
      {active ? (
        <div
          data-testid="qzs-confirm-backdrop"
          className={joinClassNames('qzs-dialog-backdrop', classNames?.backdrop)}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeWith(false);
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
            data-testid="qzs-confirm-dialog"
            data-variant={active.variant}
            className={joinClassNames('qzs-dialog', classNames?.dialog)}
          >
            <h2 id={titleId} className={joinClassNames('qzs-dialog-title', classNames?.title)}>
              {active.title}
            </h2>
            <p id={descId} className={joinClassNames('qzs-dialog-desc', classNames?.description)}>
              {active.description}
            </p>
            <div className="qzs-dialog-actions">
              {active.mode === 'confirm' ? (
                <button
                  ref={cancelBtnRef}
                  type="button"
                  data-testid="qzs-confirm-cancel"
                  onClick={() => closeWith(false)}
                  className={joinClassNames('qzs-btn', classNames?.cancelButton)}
                >
                  {active.cancelLabel}
                </button>
              ) : null}
              <button
                ref={acceptBtnRef}
                type="button"
                data-testid="qzs-confirm-accept"
                onClick={() => closeWith(true)}
                className={joinClassNames(
                  'qzs-btn',
                  active.variant === 'danger' ? 'qzs-btn-danger' : 'qzs-btn-primary',
                  classNames?.confirmButton,
                )}
              >
                {active.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ConfirmDialogContext.Provider>
  );
}

export function useConfirmDialog(): ConfirmDialogContextValue {
  const ctx = useContext(ConfirmDialogContext);
  if (!ctx) {
    throw new Error('useConfirmDialog must be used inside a <ConfirmDialogProvider>');
  }
  return ctx;
}

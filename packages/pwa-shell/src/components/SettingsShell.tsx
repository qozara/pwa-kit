import { useId, useRef, type ReactNode } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, renderIconSlot, type IconSlot, type SlotClassNames } from '../types.js';
import { useOverlayEscapeAndFocus } from '../utils/overlayStack.js';

export type SettingsShellVariant = 'modal' | 'drawer' | 'page';

export type SettingsShellClassNames = SlotClassNames<
  'backdrop' | 'root' | 'header' | 'title' | 'subtitle' | 'closeButton' | 'body'
>;

export interface SettingsShellProps {
  variant?: SettingsShellVariant;
  /** Required for `modal` and `drawer`; ignored when `variant="page"`. */
  isOpen?: boolean;
  onClose?: () => void;
  title: string;
  subtitle?: string;
  headerExtra?: ReactNode;
  closeIcon?: IconSlot;
  backIcon?: IconSlot;
  labels?: Partial<Pick<PwaShellLabels['common'], 'close' | 'back'>>;
  classNames?: SettingsShellClassNames;
  testId?: string;
  children: ReactNode;
}

export function SettingsShell({
  variant = 'modal',
  isOpen = true,
  onClose,
  title,
  subtitle,
  headerExtra,
  closeIcon,
  backIcon,
  labels,
  classNames,
  testId = 'qzs-settings-shell',
  children,
}: SettingsShellProps) {
  const titleId = useId();
  const shellRef = useRef<HTMLDivElement | null>(null);
  const isOverlay = variant === 'modal' || variant === 'drawer';

  useOverlayEscapeAndFocus({
    isOpen: isOverlay && isOpen,
    containerRef: shellRef,
    onClose,
    trapFocus: isOverlay,
  });

  if (isOverlay && !isOpen) {
    return null;
  }

  const closeLabel =
    variant === 'drawer'
      ? (labels?.back ?? PWA_SHELL_EN.common.back)
      : (labels?.close ?? PWA_SHELL_EN.common.close);

  const shellContent = (
    <div
      ref={shellRef}
      tabIndex={isOverlay ? -1 : undefined}
      data-testid={testId}
      data-variant={variant}
      role={isOverlay ? 'dialog' : 'region'}
      aria-modal={isOverlay ? true : undefined}
      aria-labelledby={titleId}
      className={joinClassNames(
        'qzs-shell',
        variant === 'modal' && 'qzs-shell-modal',
        variant === 'drawer' && 'qzs-shell-drawer',
        variant === 'page' && 'qzs-shell-page',
        classNames?.root,
      )}
    >
      <header className={joinClassNames('qzs-shell-header', classNames?.header)}>
        <div className="qzs-shell-header-left">
          {variant === 'drawer' && onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              data-testid={`${testId}-close`}
              className={joinClassNames('qzs-icon-btn', classNames?.closeButton)}
            >
              {renderIconSlot(backIcon, <span aria-hidden="true">←</span>)}
            </button>
          ) : null}
          <div>
            <h2 id={titleId} className={joinClassNames('qzs-shell-title', classNames?.title)}>
              {title}
            </h2>
            {subtitle ? (
              <p className={joinClassNames('qzs-shell-subtitle', classNames?.subtitle)}>
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>
        <div className="qzs-actions">
          {headerExtra}
          {variant === 'modal' && onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              data-testid={`${testId}-close`}
              className={joinClassNames('qzs-icon-btn', classNames?.closeButton)}
            >
              {renderIconSlot(closeIcon, <span aria-hidden="true">×</span>)}
            </button>
          ) : null}
        </div>
      </header>
      <div className={joinClassNames('qzs-shell-body', classNames?.body)}>{children}</div>
    </div>
  );

  if (!isOverlay) {
    return shellContent;
  }

  return (
    <div
      data-testid={`${testId}-backdrop`}
      className={joinClassNames(
        'qzs-shell-backdrop',
        variant === 'modal' ? 'qzs-shell-backdrop-modal' : 'qzs-shell-backdrop-drawer',
        classNames?.backdrop,
      )}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      {shellContent}
    </div>
  );
}

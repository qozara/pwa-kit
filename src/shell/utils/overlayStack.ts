import { useEffect, useRef, type RefObject } from 'react';

const overlayStack: symbol[] = [];

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export interface UseOverlayEscapeAndFocusOptions {
  isOpen: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onClose?: () => void;
  /** Return `false` to temporarily block Escape (e.g., busy state). */
  canEscape?: boolean;
  /** Trap Tab / Shift+Tab inside `containerRef` (for `aria-modal="true"` dialogs). */
  trapFocus?: boolean;
  /** Optional element to focus immediately when the overlay opens. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Restore focus to the previously focused element on close. Defaults to `true`. */
  restoreFocus?: boolean;
}

export function useOverlayEscapeAndFocus({
  isOpen,
  containerRef,
  onClose,
  canEscape = true,
  trapFocus = true,
  initialFocusRef,
  restoreFocus = true,
}: UseOverlayEscapeAndFocusOptions): void {
  const tokenRef = useRef<symbol | null>(null);
  const onCloseRef = useRef(onClose);
  const canEscapeRef = useRef(canEscape);
  const restoreFocusRef = useRef(restoreFocus);
  const shouldRestoreRef = useRef(true);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    canEscapeRef.current = canEscape;
  }, [canEscape]);

  useEffect(() => {
    restoreFocusRef.current = restoreFocus;
    shouldRestoreRef.current = restoreFocus;
  }, [restoreFocus]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const token = Symbol('qzs-overlay');
    tokenRef.current = token;
    overlayStack.push(token);

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (trapFocus) {
      const target =
        initialFocusRef?.current ??
        containerRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ??
        containerRef.current;
      target?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const isTopmost = overlayStack[overlayStack.length - 1] === token;
      if (!isTopmost) {
        return;
      }

      if (event.key === 'Escape') {
        if (!canEscapeRef.current || !onCloseRef.current) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (trapFocus && event.key === 'Tab' && containerRef.current) {
        const focusables = Array.from(
          containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !containerRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !containerRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      const idx = overlayStack.indexOf(token);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
      }
      if (tokenRef.current === token) {
        tokenRef.current = null;
      }
      if (restoreFocusRef.current && shouldRestoreRef.current && previouslyFocused) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, trapFocus, containerRef, initialFocusRef]);
}

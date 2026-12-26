import { type RefObject, useEffect, useRef } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open dialogs, topmost last. Only the topmost one reacts to the keyboard. */
const openDialogs: symbol[] = [];

export function isDialogOpen(): boolean {
  return openDialogs.length > 0;
}

interface DialogOptions {
  open: boolean;
  /** Called on Escape. Leave out for a dialog that needs an explicit choice. */
  onClose?: () => void;
  /** Menus and popovers close on Escape but let Tab move on. */
  trapFocus?: boolean;
}

/**
 * Keyboard behavior for a dialog or menu: focus moves in when it opens, Tab stays inside,
 * Escape closes it, and focus returns to the control that opened it.
 * Mark a field with data-autofocus to start there. React's autoFocus runs too early for this.
 */
export function useDialog<T extends HTMLElement>({
  open,
  onClose,
  trapFocus = true,
}: DialogOptions): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const id = Symbol('dialog');
    if (trapFocus) openDialogs.push(id);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const container = ref.current;
    if (container && !container.contains(document.activeElement)) {
      const target =
        container.querySelector<HTMLElement>('[data-autofocus]') ??
        container.querySelector<HTMLElement>(FOCUSABLE);
      target?.focus({ preventScroll: true });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const isTopmost = trapFocus ? openDialogs[openDialogs.length - 1] === id : !isDialogOpen();
      if (!isTopmost) return;
      if (e.key === 'Escape' && onCloseRef.current) {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !trapFocus || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      const outside = !ref.current.contains(active);
      if (e.shiftKey && (outside || active === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (outside || active === last)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const index = openDialogs.indexOf(id);
      if (index >= 0) openDialogs.splice(index, 1);
      // Leave focus alone when the person has already moved on to something else.
      const active = document.activeElement;
      const focusIsLost = !active || active === document.body || container?.contains(active);
      if (focusIsLost && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open, trapFocus]);

  return ref;
}

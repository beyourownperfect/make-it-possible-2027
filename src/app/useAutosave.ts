import { useCallback, useEffect, useRef } from 'react';

interface AutosaveOptions<T> {
  value: T;
  save: (value: T) => Promise<void>;
  /** Stays false until saved data has been read, so defaults never overwrite it. */
  enabled: boolean;
  delayMs?: number;
  /** Keeps the value synchronously when the page closes before a save can finish. */
  onPageClose?: (value: T) => void;
  onSaved?: () => void;
  onError?: () => void;
}

export interface Autosave<T> {
  /** Tells autosave that this value is already in storage. */
  markSaved: (value: T) => void;
  hasUnsavedChanges: () => boolean;
}

/**
 * Saves a value shortly after it changes, and at once when the page is hidden or closed,
 * so that a last-second edit is not lost.
 */
export function useAutosave<T>({
  value,
  save,
  enabled,
  delayMs = 300,
  onPageClose,
  onSaved,
  onError,
}: AutosaveOptions<T>): Autosave<T> {
  const savedRef = useRef<T | undefined>(undefined);
  const savingRef = useRef(false);
  const latest = useRef({ value, save, enabled, onPageClose, onSaved, onError });
  useEffect(() => {
    latest.current = { value, save, enabled, onPageClose, onSaved, onError };
  });

  const flush = useCallback(() => {
    const cur = latest.current;
    if (!cur.enabled || savedRef.current === cur.value) return;
    savedRef.current = cur.value;
    savingRef.current = true;
    cur.save(cur.value).then(
      () => {
        savingRef.current = false;
        latest.current.onSaved?.();
      },
      () => {
        savingRef.current = false;
        // Leave it unsaved so that the next change or page close tries again.
        savedRef.current = undefined;
        latest.current.onError?.();
      },
    );
  }, []);

  useEffect(() => {
    if (!enabled || savedRef.current === value) return;
    const timer = window.setTimeout(flush, delayMs);
    return () => window.clearTimeout(timer);
  }, [value, enabled, delayMs, flush]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    const onPageHide = () => {
      const { value: current, enabled: canSave, onPageClose: keep } = latest.current;
      if (canSave && (savingRef.current || savedRef.current !== current)) keep?.(current);
      flush();
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flush]);

  const markSaved = useCallback((saved: T) => {
    savedRef.current = saved;
  }, []);
  const hasUnsavedChanges = useCallback(
    () => latest.current.enabled && savedRef.current !== latest.current.value,
    [],
  );
  return { markSaved, hasUnsavedChanges };
}

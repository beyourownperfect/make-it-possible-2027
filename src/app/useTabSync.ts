import { useCallback, useEffect, useRef } from 'react';

const CHANNEL = 'mip2027:saved';

/**
 * Keeps two open tabs from overwriting each other: when one tab saves, the others
 * re-read storage, right away if they are visible or else when they are next looked at.
 */
export function useTabSync(onSavedElsewhere: () => void): () => void {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const callbackRef = useRef(onSavedElsewhere);
  useEffect(() => {
    callbackRef.current = onSavedElsewhere;
  });

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(CHANNEL);
    channelRef.current = channel;
    let stale = false;
    const refresh = () => {
      if (!stale || document.visibilityState === 'hidden') return;
      stale = false;
      callbackRef.current();
    };
    channel.onmessage = () => {
      stale = true;
      refresh();
    };
    document.addEventListener('visibilitychange', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      channel.close();
      channelRef.current = null;
    };
  }, []);

  return useCallback(() => channelRef.current?.postMessage('saved'), []);
}

/** Keeps a copy of the site itself on this device, so that it opens without a connection. */
export function enableOffline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    void (async () => {
      try {
        await navigator.serviceWorker.register('./sw.js');
        const { active } = await navigator.serviceWorker.ready;
        await document.fonts.ready;
        const urls = performance.getEntriesByType('resource').map((entry) => entry.name);
        active?.postMessage({ type: 'keep-fonts', urls });
      } catch {
        // Private windows and some browsers refuse. The site still works online.
      }
    })();
  });
}

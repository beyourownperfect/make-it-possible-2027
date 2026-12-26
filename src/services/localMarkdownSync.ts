// Optional direct-to-disk Markdown auto-sync using the Chromium File System Access API.
// Chrome & Edge support silent updates once the user picks a file; Firefox/Safari/mobile
// gracefully fall back to one-click Copy / Download inside Archive.

export interface LocalMarkdownHandle {
  name: string;
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
  queryPermission?: (opts: { mode: 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts: { mode: 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

type WindowWithPicker = Window & {
  showSaveFilePicker?: (opts?: {
    suggestedName?: string;
    types?: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<LocalMarkdownHandle>;
};

export function isFileSyncSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as WindowWithPicker).showSaveFilePicker === 'function';
}

export async function pickAndLinkMarkdownFile(
  initialContent: string,
): Promise<LocalMarkdownHandle | null> {
  if (!isFileSyncSupported()) return null;
  try {
    const picker = (window as WindowWithPicker).showSaveFilePicker;
    if (!picker) return null;
    const handle = await picker({
      suggestedName: 'YEAR_LOG_2027.md',
      types: [{ description: 'Markdown document', accept: { 'text/markdown': ['.md'] } }],
    });
    const writable = await handle.createWritable();
    await writable.write(initialContent);
    await writable.close();
    return handle;
  } catch {
    return null;
  }
}

/** Must run from a click: the browser only shows its permission prompt then. */
export async function reconnectMarkdownFile(handle: LocalMarkdownHandle): Promise<boolean> {
  try {
    return (await handle.requestPermission?.({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
}

export async function writeMarkdownToHandle(
  handle: LocalMarkdownHandle,
  content: string,
): Promise<{ ok: boolean; needsPermission: boolean }> {
  try {
    if (handle.queryPermission) {
      const perm = await handle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        return { ok: false, needsPermission: true };
      }
    }
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    return { ok: true, needsPermission: false };
  } catch {
    return { ok: false, needsPermission: true };
  }
}

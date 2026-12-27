// IndexedDB persistence keeping JSON board metadata & binary image Blobs cleanly separated.

import { get, set } from 'idb-keyval';
import {
  type ActivityEvent,
  ActivityEventSchema,
  type BoardSnapshot,
  type BoardState,
  createStarterBoard,
} from '../domain/board';
import { repairBoard, repairSnapshot } from '../domain/repair';
import { EMPTY_SAFEKEEPING, type Safekeeping } from '../domain/safekeeping';
import type { LocalMarkdownHandle } from './localMarkdownSync';

const BOARD_KEY = 'mip2027:board:v1';
const SNAPSHOTS_KEY = 'mip2027:snapshots:v1';
const ACTIVITY_KEY = 'mip2027:activity:v1';
const MEDIA_PREFIX = 'mip2027:media:';

/** An untouched copy of saved data that had to be repaired, kept so nothing is ever lost for good. */
const RESCUE_KEY = 'mip2027:board:rescue';
/** The last edits of a closing page. IndexedDB may drop a write at that moment; localStorage does not. */
const CLOSING_KEY = 'mip2027:board:closing';
const MD_HANDLE_KEY = 'mip2027:markdown-handle';
const SAFEKEEPING_KEY = 'mip2027:safekeeping';

export type BoardLoadStatus =
  /** Loaded as saved, or a first visit. */
  | 'ok'
  /** Some fields had to be fixed. The original is kept under the rescue key. */
  | 'repaired'
  /** Storage could not be read, so nothing may be written over it. */
  | 'unavailable';

export interface BoardLoadResult {
  board: BoardState;
  status: BoardLoadStatus;
}

export async function loadBoardState(): Promise<BoardLoadResult> {
  let raw: unknown;
  try {
    raw = await get(BOARD_KEY);
    const closing = readClosingBoard();
    if (closing && closing.updatedAt > savedAt(raw)) {
      await set(BOARD_KEY, closing);
      raw = closing;
    }
    clearClosingBoard();
  } catch {
    return { board: createStarterBoard(), status: 'unavailable' };
  }
  if (raw === undefined || raw === null) return { board: createStarterBoard(), status: 'ok' };

  const result = repairBoard(raw);
  if (result && !result.repaired) return { board: result.board, status: 'ok' };
  try {
    await set(RESCUE_KEY, { savedAt: new Date().toISOString(), board: raw });
  } catch {
    // Without a rescue copy, do not let autosave replace the only original.
    return { board: result?.board ?? createStarterBoard(), status: 'unavailable' };
  }
  return { board: result?.board ?? createStarterBoard(), status: 'repaired' };
}

/** Rejects when the browser refuses the write, for example because storage is full. */
export async function saveBoardState(board: BoardState): Promise<void> {
  await set(BOARD_KEY, board);
  clearClosingBoard();
}

/** Synchronous, for the moment the page closes. The next load picks it up. */
export function stashClosingBoard(board: BoardState): void {
  try {
    localStorage.setItem(CLOSING_KEY, JSON.stringify(board));
  } catch {
    // The regular save is still on its way
  }
}

function readClosingBoard(): { updatedAt: string } | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CLOSING_KEY) ?? 'null');
    return savedAt(parsed) ? (parsed as { updatedAt: string }) : null;
  } catch {
    return null;
  }
}

function clearClosingBoard(): void {
  try {
    localStorage.removeItem(CLOSING_KEY);
  } catch {
    // Nothing to clear
  }
}

function savedAt(raw: unknown): string {
  const value = (raw as { updatedAt?: unknown } | null | undefined)?.updatedAt;
  return typeof value === 'string' ? value : '';
}

export async function loadSnapshots(): Promise<BoardSnapshot[]> {
  try {
    const raw = await get(SNAPSHOTS_KEY);
    if (!Array.isArray(raw)) return [];
    return raw.map(repairSnapshot).filter((snap): snap is BoardSnapshot => snap !== null);
  } catch {
    return [];
  }
}

/** Rejects when the browser refuses the write. */
export async function saveSnapshots(snapshots: BoardSnapshot[]): Promise<void> {
  await set(SNAPSHOTS_KEY, snapshots);
}

export async function loadActivityLog(): Promise<ActivityEvent[]> {
  try {
    const raw = await get(ACTIVITY_KEY);
    if (!Array.isArray(raw)) return [];
    const out: ActivityEvent[] = [];
    for (const item of raw) {
      const parsed = ActivityEventSchema.safeParse(item);
      if (parsed.success) out.push(parsed.data);
    }
    return out;
  } catch {
    return [];
  }
}

/** Rejects when the browser refuses the write. */
export async function saveActivityLog(events: ActivityEvent[]): Promise<void> {
  await set(ACTIVITY_KEY, events);
}

export async function loadMarkdownHandle(): Promise<LocalMarkdownHandle | null> {
  try {
    return (await get<LocalMarkdownHandle>(MD_HANDLE_KEY)) ?? null;
  } catch {
    return null;
  }
}

export async function saveMarkdownHandle(handle: LocalMarkdownHandle): Promise<void> {
  try {
    await set(MD_HANDLE_KEY, handle);
  } catch {
    // The link still works for this visit.
  }
}

export async function isStoragePersisted(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted?.()) ?? false;
  } catch {
    return false;
  }
}

/** Asks the browser not to clear this site's data on its own. Resolves to its answer. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await isStoragePersisted()) || ((await navigator.storage?.persist?.()) ?? false);
  } catch {
    return false;
  }
}

export async function loadSafekeeping(): Promise<Safekeeping> {
  try {
    const saved = await get<Partial<Safekeeping>>(SAFEKEEPING_KEY);
    return { ...EMPTY_SAFEKEEPING, ...saved };
  } catch {
    return EMPTY_SAFEKEEPING;
  }
}

export async function saveSafekeeping(record: Safekeeping): Promise<void> {
  try {
    await set(SAFEKEEPING_KEY, record);
  } catch {
    // Only the timing of the backup suggestion is lost
  }
}

/** Every photo the board and its snapshots still use. */
export function collectMediaIds(board: BoardState, snapshots: BoardSnapshot[] = []): Set<string> {
  const ids = new Set<string>();
  for (const b of [board, ...snapshots.map((s) => s.board)]) {
    for (const tile of [...b.bingo.tiles, ...b.bingo.parkedTiles]) {
      if (tile.mediaId) ids.add(tile.mediaId);
    }
    for (const item of b.items) {
      // Photos from the old wall still belong in a backup
      const mediaId = (item as { mediaId?: unknown } | null)?.mediaId;
      if (typeof mediaId === 'string' && mediaId) ids.add(mediaId);
    }
  }
  return ids;
}

export async function putMediaBlob(mediaId: string, blob: Blob): Promise<void> {
  await set(`${MEDIA_PREFIX}${mediaId}`, blob);
}

export async function getMediaBlob(mediaId: string): Promise<Blob | null> {
  try {
    const val = await get(`${MEDIA_PREFIX}${mediaId}`);
    return val instanceof Blob ? val : null;
  } catch {
    return null;
  }
}

export async function loadMediaEntries(
  mediaIds: Iterable<string>,
): Promise<Array<{ id: string; blob: Blob }>> {
  const entries = await Promise.all(
    [...mediaIds].map(async (id) => ({ id, blob: await getMediaBlob(id) })),
  );
  return entries.filter((e): e is { id: string; blob: Blob } => e.blob !== null);
}

export async function getStorageEstimate(): Promise<{ usedMB: number; quotaMB: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    const used = est.usage ?? 0;
    const quota = est.quota ?? 0;
    if (!quota) return null;
    return {
      usedMB: Number((used / (1024 * 1024)).toFixed(2)),
      quotaMB: Math.round(quota / (1024 * 1024)),
    };
  } catch {
    return null;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not encode media.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Read failed'));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob | null> {
  if (!dataUrl.startsWith('data:image/')) return null;
  if (dataUrl.startsWith('data:image/svg')) return null;
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) return null;
    return blob;
  } catch {
    return null;
  }
}

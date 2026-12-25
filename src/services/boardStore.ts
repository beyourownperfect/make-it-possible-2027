// IndexedDB persistence keeping JSON board metadata & binary image Blobs cleanly separated.

import { del, get, keys, set } from 'idb-keyval';
import {
  type ActivityEvent,
  ActivityEventSchema,
  type BoardSnapshot,
  type BoardState,
  BoardStateSchema,
  SnapshotSchema,
  createStarterBoard,
} from '../domain/board';

const BOARD_KEY = 'mip2027:board:v1';
const SNAPSHOTS_KEY = 'mip2027:snapshots:v1';
const ACTIVITY_KEY = 'mip2027:activity:v1';
const MEDIA_PREFIX = 'mip2027:media:';

const LEGACY_SURFACE_MAP: Record<string, string> = {
  emerald: 'newsprint',
  cork: 'butter',
  linen: 'riso-mint',
  midnight: 'night',
};

export async function loadBoardState(): Promise<BoardState> {
  try {
    const raw = await get(BOARD_KEY);
    if (!raw) return createStarterBoard();
    if (typeof raw === 'object' && raw !== null && 'surface' in raw) {
      const s = (raw as { surface?: unknown }).surface;
      if (typeof s === 'string' && LEGACY_SURFACE_MAP[s]) {
        (raw as { surface: string }).surface = LEGACY_SURFACE_MAP[s];
      }
    }
    const parsed = BoardStateSchema.safeParse(raw);
    return parsed.success ? parsed.data : createStarterBoard();
  } catch {
    return createStarterBoard();
  }
}

export async function saveBoardState(board: BoardState): Promise<void> {
  try {
    const next: BoardState = { ...board, updatedAt: new Date().toISOString() };
    await set(BOARD_KEY, next);
  } catch {
    // Gracefully skip persistence when IndexedDB is unavailable (e.g. strict private mode / jsdom)
  }
}

export async function loadSnapshots(): Promise<BoardSnapshot[]> {
  try {
    const raw = await get(SNAPSHOTS_KEY);
    if (!Array.isArray(raw)) return [];
    const valid: BoardSnapshot[] = [];
    for (const item of raw) {
      const parsed = SnapshotSchema.safeParse(item);
      if (parsed.success) valid.push(parsed.data);
    }
    return valid;
  } catch {
    return [];
  }
}

export async function saveSnapshots(snapshots: BoardSnapshot[]): Promise<void> {
  try {
    await set(SNAPSHOTS_KEY, snapshots);
  } catch {
    // Skip safely if IndexedDB is unavailable
  }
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

export async function saveActivityLog(events: ActivityEvent[]): Promise<void> {
  try {
    await set(ACTIVITY_KEY, events);
  } catch {
    // Skip safely if IndexedDB is unavailable
  }
}

export async function clearActivityLog(): Promise<void> {
  try {
    await del(ACTIVITY_KEY);
  } catch {
    // Skip safely
  }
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

export async function deleteMediaBlob(mediaId: string): Promise<void> {
  await del(`${MEDIA_PREFIX}${mediaId}`);
}

export async function listMediaEntries(): Promise<Array<{ id: string; blob: Blob }>> {
  const allKeys = await keys();
  const out: Array<{ id: string; blob: Blob }> = [];
  for (const k of allKeys) {
    if (typeof k === 'string' && k.startsWith(MEDIA_PREFIX)) {
      const blob = await get(k);
      if (blob instanceof Blob) {
        out.push({ id: k.slice(MEDIA_PREFIX.length), blob });
      }
    }
  }
  return out;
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

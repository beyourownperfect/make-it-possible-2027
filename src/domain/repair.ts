// Salvages saved data that no longer matches the schema, so that one bad field
// (an over-long title, an unknown color) can never cost someone their whole board.

import type { ZodIssue } from 'zod';
import {
  type BoardSnapshot,
  type BoardState,
  BoardStateSchema,
  SnapshotSchema,
  createStarterBoard,
} from './board';
import { fitTilesToSize } from './bingo';

type Path = Array<string | number>;
type Container = Record<string | number, unknown>;

const MAX_PASSES = 40;

/** Earlier color editions. Only light and dark are left. */
const LEGACY_SURFACE_MAP: Record<string, string> = {
  emerald: 'newsprint',
  cork: 'newsprint',
  linen: 'newsprint',
  midnight: 'night',
  butter: 'newsprint',
  'riso-mint': 'newsprint',
};

function isContainer(value: unknown): value is Container {
  return typeof value === 'object' && value !== null;
}

function getAt(root: unknown, path: Path): unknown {
  let cur: unknown = root;
  for (const key of path) {
    if (!isContainer(cur)) return undefined;
    cur = cur[key];
  }
  return cur;
}

/** Fixes a value that has the right type but is too long, too big, or too small. */
function fitToLimits(value: unknown, issue: ZodIssue): unknown {
  if (issue.code === 'too_big') {
    const max = Number(issue.maximum);
    if (typeof value === 'string' || Array.isArray(value)) return value.slice(0, max);
    if (typeof value === 'number') return max;
  }
  if (issue.code === 'too_small') {
    if (typeof value === 'string') return 'Untitled';
    if (typeof value === 'number') return Number(issue.minimum);
  }
  return undefined;
}

/** Removes the closest list entry around a value that cannot be fixed. */
function dropNearestListEntry(root: unknown, path: Path): boolean {
  for (let i = path.length - 1; i >= 0; i--) {
    const parent = getAt(root, path.slice(0, i));
    const key = path[i];
    if (Array.isArray(parent) && typeof key === 'number') {
      parent.splice(key, 1);
      return true;
    }
  }
  return false;
}

export interface RepairResult {
  board: BoardState;
  /** True when anything had to be changed to make the data valid. */
  repaired: boolean;
}

export function repairBoard(raw: unknown): RepairResult | null {
  if (!isContainer(raw) || Array.isArray(raw)) return null;

  const draft = structuredClone(raw) as Container;
  if (typeof draft.surface === 'string' && LEGACY_SURFACE_MAP[draft.surface]) {
    draft.surface = LEGACY_SURFACE_MAP[draft.surface];
  }

  const starter = createStarterBoard() as unknown as Container;
  const clearedPaths = new Set<string>();
  let repaired = false;

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const parsed = BoardStateSchema.safeParse(draft);
    if (parsed.success) {
      const bingo = fitTilesToSize(parsed.data.bingo);
      return {
        board: bingo === parsed.data.bingo ? parsed.data : { ...parsed.data, bingo },
        repaired: repaired || bingo !== parsed.data.bingo,
      };
    }
    repaired = true;

    // Work from the end so that removing a list entry does not shift the ones still to fix.
    for (const issue of [...parsed.error.issues].reverse()) {
      const path = issue.path;
      const key = path[path.length - 1];
      const parent = getAt(draft, path.slice(0, -1));
      if (key === undefined || !isContainer(parent)) continue;

      const fitted = fitToLimits(parent[key], issue);
      if (fitted !== undefined) {
        parent[key] = fitted;
        continue;
      }

      const pathId = path.join('.');
      if (!clearedPaths.has(pathId) && !Array.isArray(parent)) {
        // First try leaving the field out: many fields have a default.
        clearedPaths.add(pathId);
        delete parent[key];
        continue;
      }
      if (dropNearestListEntry(draft, path)) continue;
      const topKey = path[0]!;
      draft[topKey] = starter[topKey];
    }
  }
  return null;
}

/** Keeps every snapshot that can be read, instead of dropping one for a single bad field. */
export function repairSnapshot(raw: unknown): BoardSnapshot | null {
  const direct = SnapshotSchema.safeParse(raw);
  if (direct.success) return direct.data;
  if (!isContainer(raw)) return null;
  const board = repairBoard(raw.board);
  if (!board) return null;
  const label = typeof raw.label === 'string' ? raw.label.slice(0, 60).trim() : '';
  const parsed = SnapshotSchema.safeParse({ ...raw, label: label || 'Snapshot', board: board.board });
  return parsed.success ? parsed.data : null;
}

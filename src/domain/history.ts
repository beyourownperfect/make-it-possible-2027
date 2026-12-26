// Undo / redo history for the board, kept as one pure reducer so that every edit
// builds on the latest board and rapid edits (typing, dragging) undo as one step.

import type { BoardState } from './board';

const MAX_STEPS = 50;
const COALESCE_WINDOW_MS = 1500;

interface HistoryEntry {
  board: BoardState;
  /** The step replaced the whole board (restore or import), letter and edition included. */
  wholeBoard: boolean;
}

export interface BoardHistory {
  past: HistoryEntry[];
  present: BoardState;
  future: HistoryEntry[];
  lastEdit: { key: string; at: number } | null;
}

export interface EditOptions {
  /** Record an undo step. */
  undoable?: boolean;
  /** Edits in a row with the same key become one undo step. */
  coalesceKey?: string;
  wholeBoard?: boolean;
}

export type HistoryAction =
  | { type: 'edit'; update: (prev: BoardState) => BoardState; options: EditOptions; at: number }
  | { type: 'undo'; at: number }
  | { type: 'redo'; at: number }
  | { type: 'load'; board: BoardState };

export function createHistory(board: BoardState): BoardHistory {
  return { past: [], present: board, future: [], lastEdit: null };
}

/** Undoing a goal must never take back the time capsule letter or the chosen edition. */
function travelTo(entry: HistoryEntry, current: BoardState, at: number): BoardState {
  const updatedAt = new Date(at).toISOString();
  if (entry.wholeBoard) return { ...entry.board, updatedAt };
  return {
    ...entry.board,
    timeCapsule: current.timeCapsule,
    surface: current.surface,
    updatedAt,
  };
}

export function historyReducer(state: BoardHistory, action: HistoryAction): BoardHistory {
  switch (action.type) {
    case 'load':
      return createHistory(action.board);

    case 'edit': {
      const { undoable = false, coalesceKey, wholeBoard = false } = action.options;
      const updated = action.update(state.present);
      if (updated === state.present) return state;
      const present = { ...updated, updatedAt: new Date(action.at).toISOString() };
      if (!undoable) return { ...state, present, lastEdit: null };

      const continues =
        coalesceKey !== undefined &&
        state.lastEdit?.key === coalesceKey &&
        action.at - state.lastEdit.at <= COALESCE_WINDOW_MS;
      return {
        past: continues
          ? state.past
          : [...state.past, { board: state.present, wholeBoard }].slice(-MAX_STEPS),
        present,
        future: [],
        lastEdit: coalesceKey === undefined ? null : { key: coalesceKey, at: action.at },
      };
    }

    case 'undo': {
      const entry = state.past[state.past.length - 1];
      if (!entry) return state;
      return {
        past: state.past.slice(0, -1),
        present: travelTo(entry, state.present, action.at),
        future: [{ board: state.present, wholeBoard: entry.wholeBoard }, ...state.future],
        lastEdit: null,
      };
    }

    case 'redo': {
      const entry = state.future[0];
      if (!entry) return state;
      return {
        past: [...state.past, { board: state.present, wholeBoard: entry.wholeBoard }],
        present: travelTo(entry, state.present, action.at),
        future: state.future.slice(1),
        lastEdit: null,
      };
    }
  }
}

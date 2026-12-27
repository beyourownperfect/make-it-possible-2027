import 'fake-indexeddb/auto';
import { clear, get, set } from 'idb-keyval';
import { beforeEach, describe, expect, it } from 'vitest';
import { createStarterBoard } from '../../domain/board';
import {
  collectMediaIds,
  loadBoardState,
  loadSnapshots,
  saveBoardState,
  stashClosingBoard,
} from '../boardStore';

const BOARD_KEY = 'mip2027:board:v1';
const RESCUE_KEY = 'mip2027:board:rescue';

describe('boardStore', () => {
  beforeEach(() => clear());

  it('opens the starter board on a first visit', async () => {
    const { board, status } = await loadBoardState();
    expect(status).toBe('ok');
    expect(board.bingo.tiles).toHaveLength(9);
  });

  it('reads back what it saved', async () => {
    const board = createStarterBoard();
    board.bingo.title = 'Mine';
    await saveBoardState(board);
    expect(await loadBoardState()).toEqual({ board, status: 'ok' });
  });

  it('picks up edits from a page that closed mid-save, but never older ones', async () => {
    const saved = { ...createStarterBoard(), title: 'Saved', updatedAt: '2027-02-01T10:00:00.000Z' };
    await saveBoardState(saved);
    stashClosingBoard({ ...saved, title: 'Newer', updatedAt: '2027-02-01T10:00:01.000Z' });
    expect((await loadBoardState()).board.title).toBe('Newer');
    stashClosingBoard({ ...saved, title: 'Older' });
    expect((await loadBoardState()).board.title).toBe('Newer');
  });

  it('repairs damaged data and keeps the original', async () => {
    const raw = createStarterBoard();
    raw.bingo.title = 'Mine '.repeat(40);
    await set(BOARD_KEY, raw);
    const { board, status } = await loadBoardState();
    expect(status).toBe('repaired');
    expect(board.bingo.title.startsWith('Mine Mine')).toBe(true);
    expect((await get(RESCUE_KEY)).board.bingo.title).toBe(raw.bingo.title);
  });

  it('keeps readable snapshots next to unreadable ones', async () => {
    const good = {
      id: 's1',
      label: 'Spring',
      season: 'Spring',
      createdAt: '2027-04-01T00:00:00.000Z',
      itemCount: 9,
      stampedBingoCount: 0,
      board: createStarterBoard(),
    };
    await set('mip2027:snapshots:v1', [good, 'junk']);
    expect((await loadSnapshots()).map((s) => s.id)).toEqual(['s1']);
  });

  it('finds photos on the board, parked goals, and snapshots', () => {
    const board = createStarterBoard();
    board.bingo.tiles[0]!.mediaId = 'on-board';
    board.bingo.parkedTiles = [{ ...board.bingo.tiles[1]!, mediaId: 'parked' }];
    const old = createStarterBoard();
    old.bingo.tiles[3]!.mediaId = 'in-snapshot';
    old.items = [{ kind: 'polaroid', mediaId: 'on-old-wall' }, { kind: 'quote' }, null];
    const ids = collectMediaIds(board, [
      { id: 's', label: 's', season: 'Winter', createdAt: '', itemCount: 0, stampedBingoCount: 0, board: old },
    ]);
    expect([...ids].sort()).toEqual(['in-snapshot', 'on-board', 'on-old-wall', 'parked']);
  });
});

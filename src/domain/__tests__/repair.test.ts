import { describe, expect, it } from 'vitest';
import { type BoardState, TEXT_LIMITS, createStarterBoard } from '../board';
import savedByV1 from './board-v1.0.fixture.json';
import { repairBoard, repairSnapshot } from '../repair';

function damaged(change: (board: Record<string, any>) => void): unknown { // eslint-disable-line @typescript-eslint/no-explicit-any
  const board = structuredClone(createStarterBoard()) as BoardState;
  board.bingo.title = 'My real board';
  change(board);
  return board;
}

describe('repairBoard', () => {
  it('returns healthy data unchanged', () => {
    const board = createStarterBoard();
    expect(repairBoard(board)).toEqual({ board, repaired: false });
  });

  it('reads a board saved before parked goals existed', () => {
    const raw = damaged((b) => delete b.bingo.parkedTiles);
    const result = repairBoard(raw);
    expect(result?.repaired).toBe(false);
    expect(result?.board.bingo.title).toBe('My real board');
    expect(result?.board.bingo.parkedTiles).toEqual([]);
  });

  it('shortens over-long text and keeps everything else', () => {
    const result = repairBoard(
      damaged((b) => {
        b.bingo.tiles[2].label = 'x'.repeat(200);
        b.timeCapsule.body = 'y'.repeat(9000);
      }),
    );
    expect(result?.repaired).toBe(true);
    expect(result?.board.bingo.title).toBe('My real board');
    expect(result?.board.bingo.tiles[2]?.label).toHaveLength(TEXT_LIMITS.goalLabel);
    expect(result?.board.timeCapsule.body).toHaveLength(TEXT_LIMITS.capsuleBody);
  });

  it('keeps a habit whose title was cleared', () => {
    const result = repairBoard(damaged((b) => (b.weeklyHabits[0].title = '')));
    expect(result?.board.weeklyHabits).toHaveLength(3);
    expect(result?.board.bingo.title).toBe('My real board');
  });

  it('drops only the entries that cannot be read', () => {
    const result = repairBoard(
      damaged((b) => {
        b.weeklyHabits[1] = null;
        b.weeklyReflections['2027-W01'] = 42;
        b.weeklyReflections['2027-W02'] = { focus: 'Rest', win: '' };
        b.surface = 'plaid';
      }),
    );
    expect(result?.board.weeklyHabits.map((h) => h.id)).toEqual(['habit_tea', 'habit_make']);
    expect(Object.keys(result?.board.weeklyReflections ?? {})).toEqual(['2027-W02']);
    expect(result?.board.surface).toBe('newsprint');
    expect(result?.board.bingo.title).toBe('My real board');
  });

  it('translates edition names from early versions', () => {
    expect(repairBoard(damaged((b) => (b.surface = 'midnight')))?.board.surface).toBe('night');
  });

  it('opens a board from version 1.0 with everything in it, as a light board', () => {
    const result = repairBoard(savedByV1);
    expect(savedByV1.surface).toBe('butter');
    expect(savedByV1.items.length).toBeGreaterThan(0);
    expect(result).toEqual({ board: { ...savedByV1, surface: 'newsprint' }, repaired: false });
  });

  it('gives up only when there is no board at all', () => {
    expect(repairBoard('nope')).toBeNull();
    expect(repairBoard([])).toBeNull();
  });

  it('keeps a snapshot with an over-long name', () => {
    const snap = repairSnapshot({
      id: 's1',
      label: 'n'.repeat(90),
      season: 'Spring',
      createdAt: '2027-04-01T00:00:00.000Z',
      itemCount: 9,
      stampedBingoCount: 0,
      board: damaged(() => {}),
    });
    expect(snap?.label).toHaveLength(TEXT_LIMITS.snapshotLabel);
    expect(snap?.board.bingo.title).toBe('My real board');
  });
});

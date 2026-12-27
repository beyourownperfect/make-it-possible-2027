import { afterEach, describe, expect, it } from 'vitest';
import {
  BoardStateSchema,
  createStarterBingo,
  createStarterBoard,
  getIsoWeekKey,
  shiftWeekKey,
} from '../board';
import savedByV1 from './board-v1.0.fixture.json';
import { repairBoard } from '../repair';
import { clearDemoGoals, getBingoWinningLines, isReviewSeason, nextGoalIdea, resizeBingoCard } from '../bingo';
import { framePhoto } from '../poster';
import { validateImageBytes } from '../imageValidation';
import { appendActivityEvent, generateYearLogMarkdown } from '../yearLog';

describe('Make it POSSIBLE! domain logic', () => {
  it('validates starter board (3×3 Vision Board + empty Mind Map) against BoardStateSchema', () => {
    const starter = createStarterBoard();
    const parsed = BoardStateSchema.safeParse(starter);
    expect(parsed.success).toBe(true);
    expect(starter.bingo.size).toBe(3);
    expect(starter.bingo.title).toBe('2027 Vision Board');
    expect(starter.mindMap.nodes).toHaveLength(1);
    expect(starter.mindMap.nodes[0]?.text).toBe('Vision Board 2027');
  });

  it('detects winning lines and preserves wordIds + completionJournal on resize', () => {
    const card = createStarterBingo(3);
    const tagged = {
      ...card,
      tiles: card.tiles.map((t, i) =>
        i === 0
          ? {
              ...t,
              wordIds: ['word_health'],
              completionJournal: {
                prompt: 'How did it feel?',
                entry: 'Calm and proud.',
                completedAt: '2027-03-01T10:00:00.000Z',
              },
              stamped: true,
            }
          : i <= 2
            ? { ...t, stamped: true }
            : t,
      ),
    };
    const lines = getBingoWinningLines(tagged);
    expect(lines.some((l) => l.kind === 'row' && l.indices.join(',') === '0,1,2')).toBe(true);

    const grown = resizeBingoCard(tagged, 4);
    expect(grown.size).toBe(4);
    expect(grown.tiles).toHaveLength(16);
    expect(grown.tiles[0]?.wordIds).toEqual(['word_health']);
    expect(grown.tiles[0]?.completionJournal?.entry).toBe('Calm and proud.');
  });

  it('generates YEAR_LOG_2027.md with links/journals and hides sealed Time Capsule body', () => {
    const board = createStarterBoard();
    board.mindMap.nodes.push(
      { id: 'w1', kind: 'category', text: 'Health', x: 100, y: 100, scale: 1.4, color: '#46a87e', parentId: 'mm_root' },
      { id: 'n1', kind: 'note', text: 'Walk after dinner', x: 200, y: 200, scale: 1, color: '#46a87e', parentId: 'w1' },
    );
    board.mindMap.edges.push({ id: 'e1', fromId: 'mm_root', toId: 'w1', color: '#46a87e' });
    board.bingo.tiles[0] = {
      ...board.bingo.tiles[0]!,
      wordIds: ['w1'],
      status: 'done',
      stamped: true,
      completionJournal: {
        prompt: 'What surprised you?',
        entry: 'I enjoyed slow mornings way more than I expected.',
        completedAt: '2027-05-12T08:00:00.000Z',
      },
    };
    board.timeCapsule = {
      ...board.timeCapsule,
      sealed: true,
      body: 'SUPER_SECRET_CAPSULE_TEXT',
      unlockDate: '2027-12-31',
    };

    let events = appendActivityEvent([], 'mind-map', 'Added word Health');
    events = appendActivityEvent(events, 'weekly', 'Checked off Walk (1/4)', 'hab:1');
    events = appendActivityEvent(events, 'weekly', 'Checked off Walk (2/4)', 'hab:1');
    expect(events).toHaveLength(2); // Coalesced duplicate dedupeKey!

    const md = generateYearLogMarkdown(board, events);
    expect(md).toContain('**Health**');
    expect(md).toContain('Walk after dinner');
    expect(md).toContain('#Health');
    expect(md).toContain('I enjoyed slow mornings way more than I expected.');
    expect(md).toContain('`Vision Board 2027` → `Health`');
    expect(md).toContain('Checked off Walk (2/4)');
    // Privacy guarantee: NEVER leaks sealed Time Capsule body!
    expect(md).not.toContain('SUPER_SECRET_CAPSULE_TEXT');
  });

  it('checks image magic bytes strictly', () => {
    expect(validateImageBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).ok).toBe(true);
    expect(validateImageBytes(new Uint8Array([0x3c, 0x73, 0x76, 0x67])).ok).toBe(false);
  });

  it('parks goals that do not fit a smaller grid and brings them back', () => {
    const big = createStarterBingo(4);
    big.tiles[12] = { ...big.tiles[12]!, label: 'Run a marathon', mediaId: 'img_run' };
    const small = resizeBingoCard(big, 3);
    expect(small.tiles).toHaveLength(9);
    expect(small.parkedTiles).toHaveLength(7);
    expect(BoardStateSchema.shape.bingo.safeParse(small).success).toBe(true);

    const back = resizeBingoCard(small, 4);
    expect(back.tiles[12]).toMatchObject({ label: 'Run a marathon', mediaId: 'img_run' });
    expect(back.parkedTiles).toHaveLength(0);
    expect(resizeBingoCard(small, 5).tiles[12]?.label).toBe('Run a marathon');
  });

  it('frames poster photos like the goal cards', () => {
    const box = { width: 100, height: 100 };
    expect(framePhoto({ width: 400, height: 200 }, box, { posX: 50, posY: 50, zoom: 1 })).toEqual({
      x: -50,
      y: 0,
      width: 200,
      height: 100,
    });
    // Framed to the left edge, a zoom grows away from that edge
    expect(framePhoto({ width: 400, height: 200 }, box, { posX: 0, posY: 0, zoom: 2 })).toEqual({
      x: 0,
      y: 0,
      width: 400,
      height: 200,
    });
  });
});

describe('goal helpers', () => {
  it('shows the year-end review from December 1 of the board year', () => {
    expect(isReviewSeason(2027, new Date(2026, 11, 27))).toBe(false);
    expect(isReviewSeason(2027, new Date(2027, 10, 30, 23, 59))).toBe(false);
    expect(isReviewSeason(2027, new Date(2027, 11, 1))).toBe(true);
    expect(isReviewSeason(2027, new Date(2028, 0, 9))).toBe(true);
  });

  it('never suggests an idea that is already on the board', () => {
    const card = createStarterBingo(3);
    const first = nextGoalIdea(card);
    card.tiles[0]!.label = first;
    const second = nextGoalIdea(card);
    expect(second).not.toBe(first);
    expect(nextGoalIdea(card, second)).not.toBe(second);
  });
});

describe('clearDemoGoals', () => {
  const saved = () => repairBoard(savedByV1)!.board;
  const labels = (b: ReturnType<typeof saved>) => b.bingo.tiles.map((t) => t.label);

  it('blanks untouched sample goals and nothing else on the board', () => {
    const before = saved();
    const after = clearDemoGoals(before);
    expect(labels(after)).toEqual(['Make and Publish 1 Own Song', '', '', '', '', '', '', '', '']);
    const restored = after.bingo.tiles.map((t, i) => ({ ...t, label: labels(before)[i] }));
    expect({ ...after, bingo: { ...after.bingo, tiles: restored } }).toEqual({
      ...before,
      demoGoalsCleared: true,
    });
  });

  it('keeps a sample goal that someone made their own', () => {
    const board = saved();
    const t = board.bingo.tiles;
    Object.assign(t[1]!, { mediaId: 'img' });
    Object.assign(t[2]!, { backNote: 'With mum' });
    Object.assign(t[3]!, { wordIds: ['w1'] });
    Object.assign(t[4]!, { completionJournal: { prompt: 'p', entry: 'Done!', completedAt: '' } });
    Object.assign(t[5]!, { status: 'done', stamped: true });
    Object.assign(t[6]!, { stamped: true });
    Object.assign(t[7]!, { status: 'missed' });
    Object.assign(t[8]!, { label: 'Learn a song or craft skill!' });
    expect(clearDemoGoals(board)).toEqual({ ...board, demoGoalsCleared: true });
  });

  it('clears parked goals and fillers, and never an idea picked afterwards', () => {
    const board = saved();
    board.bingo = resizeBingoCard(board.bingo, 4);
    board.bingo.tiles[15]!.label = 'Add a 2027 goal';
    board.bingo = resizeBingoCard(board.bingo, 3);
    const cleared = clearDemoGoals(board);
    expect(cleared.bingo.parkedTiles[6]!.label).toBe('');
    cleared.bingo.tiles[1]!.label = nextGoalIdea(cleared.bingo, 'Read 12 books that move me');
    expect(cleared.bingo.tiles[1]!.label).toBe('Take a slow weekend trip');
    expect(clearDemoGoals(cleared)).toBe(cleared);
  });
});

describe('week navigation', () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = originalTz;
  });

  it.each(['America/Los_Angeles', 'UTC', 'Asia/Kolkata', 'Pacific/Auckland'])(
    'moves one week at a time in %s',
    (tz) => {
      process.env.TZ = tz;
      expect(shiftWeekKey('2027-W10', 1)).toBe('2027-W11');
      expect(shiftWeekKey('2027-W10', -1)).toBe('2027-W09');
      expect(shiftWeekKey('2026-W53', 1)).toBe('2027-W01');
      expect(getIsoWeekKey(new Date(2027, 0, 4))).toBe('2027-W01');
    },
  );
});

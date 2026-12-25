import { describe, expect, it } from 'vitest';
import {
  BoardStateSchema,
  createStarterBingo,
  createStarterBoard,
  isSafeHttpUrl,
} from '../board';
import { getBingoWinningLines, resizeBingoCard } from '../bingo';
import { computeTwinePath, getItemPinAnchor } from '../twine';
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

  it('allows only safe http/https quote URLs', () => {
    expect(isSafeHttpUrl('https://example.com/essay')).toBe(true);
    expect(isSafeHttpUrl('http://example.com')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,hi')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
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

  it('computes sagging catenary path and checks image magic bytes strictly', () => {
    const starter = createStarterBoard();
    const res = computeTwinePath(
      getItemPinAnchor(starter.items[0]!),
      getItemPinAnchor(starter.items[1]!),
    );
    expect(res.d.startsWith('M ')).toBe(true);
    expect(validateImageBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).ok).toBe(true);
    expect(validateImageBytes(new Uint8Array([0x3c, 0x73, 0x76, 0x67])).ok).toBe(false);
  });
});

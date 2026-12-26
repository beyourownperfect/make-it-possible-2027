import { describe, expect, it } from 'vitest';
import { type BoardState, createStarterBoard } from '../board';
import { type BoardHistory, type EditOptions, createHistory, historyReducer } from '../history';

const setTitle = (title: string) => (b: BoardState) => ({ ...b, bingo: { ...b.bingo, title } });

function edit(
  state: BoardHistory,
  update: (b: BoardState) => BoardState,
  options: EditOptions = { undoable: true },
  at = 0,
): BoardHistory {
  return historyReducer(state, { type: 'edit', update, options, at });
}

describe('historyReducer', () => {
  it('undoes and redoes', () => {
    let h = edit(createHistory(createStarterBoard()), setTitle('A'));
    h = edit(h, setTitle('B'));
    h = historyReducer(h, { type: 'undo', at: 1 });
    expect(h.present.bingo.title).toBe('A');
    h = historyReducer(h, { type: 'redo', at: 2 });
    expect(h.present.bingo.title).toBe('B');
    expect(h.future).toHaveLength(0);
  });

  it('treats typing as one step until there is a pause', () => {
    const options = { undoable: true, coalesceKey: 'title' };
    let h = createHistory(createStarterBoard());
    h = edit(h, setTitle('H'), options, 1000);
    h = edit(h, setTitle('He'), options, 1200);
    h = edit(h, setTitle('Hey'), options, 1400);
    expect(h.past).toHaveLength(1);
    h = edit(h, setTitle('Hey you'), options, 9000);
    expect(h.past).toHaveLength(2);
    h = historyReducer(h, { type: 'undo', at: 9100 });
    expect(h.present.bingo.title).toBe('Hey');
  });

  it('never takes back the letter or the edition when undoing a goal', () => {
    let h = edit(createHistory(createStarterBoard()), setTitle('A'));
    h = edit(h, (b) => ({ ...b, surface: 'night', timeCapsule: { ...b.timeCapsule, body: 'Dear me' } }), {});
    h = historyReducer(h, { type: 'undo', at: 1 });
    expect(h.present.bingo.title).toBe('2027 Vision Board');
    expect(h.present.timeCapsule.body).toBe('Dear me');
    expect(h.present.surface).toBe('night');
  });

  it('brings back the whole board, letter included, after a restore', () => {
    let h = createHistory(createStarterBoard());
    h = edit(h, (b) => ({ ...b, timeCapsule: { ...b.timeCapsule, body: 'Dear me' } }), {});
    h = edit(h, () => createStarterBoard(), { undoable: true, wholeBoard: true });
    expect(h.present.timeCapsule.body).toBe('');
    h = historyReducer(h, { type: 'undo', at: 1 });
    expect(h.present.timeCapsule.body).toBe('Dear me');
    h = historyReducer(h, { type: 'redo', at: 2 });
    expect(h.present.timeCapsule.body).toBe('');
  });
});

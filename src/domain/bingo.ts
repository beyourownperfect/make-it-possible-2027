import { type BingoCard, type BingoStatus, type BingoTile, GOAL_IDEAS, createBlankTile } from './board';

export interface BingoLine {
  indices: number[];
  kind: 'row' | 'col' | 'diag';
}

export function getTileStatus(tile: BingoTile): BingoStatus {
  if (tile.status) return tile.status;
  return tile.stamped ? 'done' : 'pending';
}

/** Nothing written, pictured, or decided yet. */
export function isBlankTile(tile: BingoTile): boolean {
  return (
    !tile.label.trim() &&
    !tile.mediaId &&
    !tile.backNote.trim() &&
    !tile.completionJournal?.entry.trim() &&
    getTileStatus(tile) === 'pending'
  );
}

export function goalName(tile: BingoTile | undefined): string {
  return tile?.label.trim() || 'Untitled goal';
}

/** The next idea that is not on the board yet, going round the list from the given one. */
export function nextGoalIdea(card: BingoCard, after = ''): string {
  const used = new Set([...card.tiles, ...card.parkedTiles].map((t) => t.label.trim()));
  const start = GOAL_IDEAS.indexOf(after) + 1;
  const inOrder = [...GOAL_IDEAS.slice(start), ...GOAL_IDEAS.slice(0, start)];
  return inOrder.find((idea) => !used.has(idea)) ?? inOrder[0]!;
}

/** The review belongs to the end of the board's own year. */
export function isReviewSeason(year: number, today: Date): boolean {
  return today >= new Date(year, 11, 1);
}

export function getBingoWinningLines(card: BingoCard): BingoLine[] {
  const n = card.size;
  const range = Array.from({ length: n }, (_, i) => i);
  const candidates: BingoLine[] = [
    ...range.map((r): BingoLine => ({ kind: 'row', indices: range.map((c) => r * n + c) })),
    ...range.map((c): BingoLine => ({ kind: 'col', indices: range.map((r) => r * n + c) })),
    { kind: 'diag', indices: range.map((i) => i * n + i) },
    { kind: 'diag', indices: range.map((i) => i * n + (n - 1 - i)) },
  ];
  return candidates.filter((line) =>
    line.indices.every((i) => {
      const tile = card.tiles[i];
      return tile !== undefined && getTileStatus(tile) === 'done';
    }),
  );
}

export function countStampedTiles(tiles: BingoTile[]): number {
  return tiles.reduce((acc, t) => acc + (getTileStatus(t) === 'done' ? 1 : 0), 0);
}

export function countMissedTiles(tiles: BingoTile[]): number {
  return tiles.reduce((acc, t) => acc + (getTileStatus(t) === 'missed' ? 1 : 0), 0);
}

/**
 * Changes the grid size without losing goals: the ones that no longer fit are parked
 * on the card and take their places again when the grid grows.
 */
export function resizeBingoCard(card: BingoCard, nextSize: 3 | 4 | 5): BingoCard {
  const total = nextSize * nextSize;
  const available = [...card.tiles, ...card.parkedTiles];
  const tiles: BingoTile[] = Array.from({ length: total }, (_, i) => {
    const existing = available[i];
    if (existing) return { ...existing, id: `bingo_${nextSize}_${i}` };
    return createBlankTile(nextSize, i);
  });
  const parkedTiles = available
    .slice(total)
    .map((tile, i) => ({ ...tile, id: `parked_${total + i}` }));
  return { ...card, size: nextSize, tiles, parkedTiles };
}

/** Returns the same card when the number of goals already matches the grid size. */
export function fitTilesToSize(card: BingoCard): BingoCard {
  return card.tiles.length === card.size * card.size ? card : resizeBingoCard(card, card.size);
}

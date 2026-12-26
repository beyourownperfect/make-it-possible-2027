import type { BingoCard, BingoStatus, BingoTile } from './board';

export interface BingoLine {
  indices: number[];
  kind: 'row' | 'col' | 'diag';
}

export function getTileStatus(tile: BingoTile): BingoStatus {
  if (tile.status) return tile.status;
  return tile.stamped ? 'done' : 'pending';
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
  const centerIdx = nextSize % 2 === 1 ? Math.floor(total / 2) : -1;
  const available = [...card.tiles, ...card.parkedTiles];
  const tiles: BingoTile[] = Array.from({ length: total }, (_, i) => {
    const existing = available[i];
    if (existing) return { ...existing, id: `bingo_${nextSize}_${i}` };
    return {
      id: `bingo_${nextSize}_${i}`,
      label: i === centerIdx ? '2027 Anchor Goal' : 'Add a 2027 goal',
      mediaId: null,
      mediaPosX: 50,
      mediaPosY: 50,
      mediaZoom: 1,
      backNote: '',
      wordIds: [],
      completionJournal: null,
      stamped: false,
      stampedAt: null,
      stampRotation: ((i * 7) % 15) - 7,
      stampStyle: i % 3 === 0 ? 'wax' : 'ink',
      isFree: false,
    };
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

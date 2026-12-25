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
  const lines: BingoLine[] = [];

  // Rows
  for (let r = 0; r < n; r++) {
    const idxs = Array.from({ length: n }, (_, c) => r * n + c);
    if (idxs.every((i) => {
      const t = card.tiles[i];
      return t ? getTileStatus(t) === 'done' : false;
    })) {
      lines.push({ indices: idxs, kind: 'row' });
    }
  }

  // Columns
  for (let c = 0; c < n; c++) {
    const idxs = Array.from({ length: n }, (_, r) => r * n + c);
    if (idxs.every((i) => {
      const t = card.tiles[i];
      return t ? getTileStatus(t) === 'done' : false;
    })) {
      lines.push({ indices: idxs, kind: 'col' });
    }
  }

  // Main diagonal
  const d1 = Array.from({ length: n }, (_, i) => i * n + i);
  if (d1.every((i) => {
    const t = card.tiles[i];
    return t ? getTileStatus(t) === 'done' : false;
  })) {
    lines.push({ indices: d1, kind: 'diag' });
  }

  // Anti-diagonal
  const d2 = Array.from({ length: n }, (_, i) => i * n + (n - 1 - i));
  if (d2.every((i) => {
    const t = card.tiles[i];
    return t ? getTileStatus(t) === 'done' : false;
  })) {
    lines.push({ indices: d2, kind: 'diag' });
  }

  return lines;
}

export function countStampedTiles(tiles: BingoTile[]): number {
  return tiles.reduce((acc, t) => acc + (getTileStatus(t) === 'done' ? 1 : 0), 0);
}

export function countMissedTiles(tiles: BingoTile[]): number {
  return tiles.reduce((acc, t) => acc + (getTileStatus(t) === 'missed' ? 1 : 0), 0);
}

export function resizeBingoCard(card: BingoCard, nextSize: 3 | 4 | 5): BingoCard {
  const total = nextSize * nextSize;
  const centerIdx = nextSize % 2 === 1 ? Math.floor(total / 2) : -1;
  const tiles: BingoTile[] = Array.from({ length: total }, (_, i) => {
    const existing = card.tiles[i];
    if (existing) {
      return {
        ...existing,
        id: `bingo_${nextSize}_${i}`,
        wordIds: existing.wordIds ?? [],
        completionJournal: existing.completionJournal ?? null,
      };
    }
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
  return { ...card, size: nextSize, tiles };
}

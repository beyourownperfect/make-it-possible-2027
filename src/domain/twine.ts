// Mini Metro × Editorial Zine connector geometry — smooth rounded-curve transit paths + station dots.

import type { BoardItem } from './board';

export interface AnchorPoint {
  x: number;
  y: number;
}

export function getItemPinAnchor(item: BoardItem): AnchorPoint {
  return {
    x: item.x + item.width * 0.5,
    y: item.y + 12,
  };
}

export function computeTwinePath(from: AnchorPoint, to: AnchorPoint): {
  d: string;
  midX: number;
  midY: number;
  length: number;
} {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  // Crisp horizontal S-curve inspired by Mini Metro transit maps with gentle organic sag
  const midX = (from.x + to.x) * 0.5;
  const c1x = from.x + dx * 0.48;
  const c2x = to.x - dx * 0.48;
  const sag = Math.min(28, Math.max(8, length * 0.05));
  const midY = (from.y + to.y) * 0.5 + sag;
  return {
    d: `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${c1x.toFixed(1)} ${(from.y + sag * 0.6).toFixed(1)}, ${c2x.toFixed(1)} ${(to.y + sag * 0.6).toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`,
    midX,
    midY,
    length,
  };
}

export const TWINE_COLORS: Record<'crimson' | 'gold' | 'linen' | 'pine', string> = {
  crimson: '#f05a3e', // Coral Vermilion
  gold: '#2d63e2',    // Electric Cobalt
  linen: '#ffd166',   // Butter Marigold
  pine: '#46a87e',    // Print-Shop Mint
};

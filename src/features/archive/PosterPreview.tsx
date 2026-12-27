// A small sketch of the poster: the chosen paper shape, the board's grid, and each goal's state.

import type { BingoCard } from '../../domain/board';
import { getTileStatus } from '../../domain/bingo';
import { POSTER_SIZES, type PosterFormat } from '../../domain/poster';

interface PosterPreviewProps {
  bingo: BingoCard;
  format: PosterFormat;
}

export function PosterPreview({ bingo, format }: PosterPreviewProps) {
  const paper = POSTER_SIZES[format];

  return (
    <div
      aria-hidden="true"
      className="flex-1 min-h-[176px] mb-4 rounded-xl bg-well border-2 border-line-soft p-3 flex items-center justify-center"
    >
      <div
        className="h-[152px] bg-[#231942] shadow-hard-3 ring-1 ring-line p-2 flex flex-col"
        style={{ aspectRatio: `${paper.w300} / ${paper.h300}` }}
      >
        <p className="font-editorial font-bold text-[8px] leading-none text-[#faf6ed] text-center truncate pt-0.5 pb-1.5 shrink-0">
          {bingo.title}
        </p>
        <div className="flex-1 min-h-0 bg-[#f8f6f0] p-1.5 flex items-center">
          <div
            className="w-full grid gap-[3px]"
            style={{ gridTemplateColumns: `repeat(${bingo.size}, minmax(0, 1fr))` }}
          >
            {bingo.tiles.map((tile) => (
              <span
                key={tile.id}
                className={`aspect-square rounded-[2px] border border-[#231942] ${
                  getTileStatus(tile) === 'done'
                    ? 'bg-[#46a87e]'
                    : tile.mediaId
                      ? 'bg-[#55a6e0]'
                      : 'bg-white'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

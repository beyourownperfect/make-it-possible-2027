// Mini Metro × Editorial Zine connector lines — crisp vector color lines with station dots
// and elastic pluck spring wobble + length-scaled pitched marimba/kalimba Foley!

import { useState } from 'react';
import { motion } from 'motion/react';
import type { BoardItem, Twine } from '../../domain/board';
import { TWINE_COLORS, computeTwinePath, getItemPinAnchor } from '../../domain/twine';
import { playScissorsSnip, playTwinePluck } from '../../audio/foley';

interface TwineLayerProps {
  items: BoardItem[];
  twines: Twine[];
  boardWidth: number;
  boardHeight: number;
  connectMode: boolean;
  onDeleteTwine: (id: string) => void;
}

export function TwineLayer({
  items,
  twines,
  boardWidth,
  boardHeight,
  connectMode,
  onDeleteTwine,
}: TwineLayerProps) {
  const [pluckedId, setPluckedId] = useState<string | null>(null);
  const byId = new Map(items.map((i) => [i.id, i]));

  const handlePluck = (twine: Twine, length: number, midX: number) => {
    playTwinePluck(length, midX / boardWidth);
    setPluckedId(twine.id);
    window.setTimeout(() => {
      setPluckedId((cur) => (cur === twine.id ? null : cur));
    }, 340);
  };

  return (
    <svg
      width={boardWidth}
      height={boardHeight}
      viewBox={`0 0 ${boardWidth} ${boardHeight}`}
      className="absolute inset-0 z-10 pointer-events-none overflow-visible"
      aria-label="Connector lines"
    >
      {twines.map((twine) => {
        const a = byId.get(twine.fromId);
        const b = byId.get(twine.toId);
        if (!a || !b) return null;

        const from = getItemPinAnchor(a);
        const to = getItemPinAnchor(b);
        const { d, midX, midY, length } = computeTwinePath(from, to);
        const stroke = TWINE_COLORS[twine.color];
        const isPlucked = pluckedId === twine.id;

        return (
          <g key={twine.id}>
            {/* Wide invisible pluck target */}
            <path
              d={d}
              fill="none"
              stroke="transparent"
              strokeWidth={18}
              className="pointer-events-auto cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                if (connectMode) {
                  playScissorsSnip(midX / boardWidth);
                  onDeleteTwine(twine.id);
                } else {
                  handlePluck(twine, length, midX);
                }
              }}
              onPointerEnter={() => {
                if (!connectMode) handlePluck(twine, length, midX);
              }}
            />

            {/* Crisp Mini Metro vector line */}
            <motion.path
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={4}
              strokeLinecap="round"
              animate={
                isPlucked
                  ? { translateY: [0, 5, -3.5, 2, 0] }
                  : { translateY: 0 }
              }
              transition={{ duration: 0.32, ease: 'easeOut' }}
            />

            {/* Station dot endpoints */}
            <circle cx={from.x} cy={from.y} r={5.5} fill="#FFFFFF" stroke="#231942" strokeWidth={2.2} />
            <circle cx={to.x} cy={to.y} r={5.5} fill={stroke} stroke="#231942" strokeWidth={2.2} />

            {/* Cut badge in Connect mode */}
            {connectMode && (
              <g
                className="pointer-events-auto cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  playScissorsSnip(midX / boardWidth);
                  onDeleteTwine(twine.id);
                }}
              >
                <circle cx={midX} cy={midY} r={14} fill="#FFFFFF" stroke="#231942" strokeWidth={2.2} />
                <text
                  x={midX}
                  y={midY + 4.5}
                  textAnchor="middle"
                  fontSize="14"
                  fill="#f05a3e"
                  fontWeight="800"
                >
                  ×
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

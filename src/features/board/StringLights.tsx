// Responsive full-width indie-zine string lights draped visibly across Bingo, Weekly, and Arrival!
// Stretches edge-to-edge at any screen size with glowing risograph bulbs when switched on.

import { motion } from 'motion/react';

const BULB_COLORS = ['#ffd166', '#f05a3e', '#55a6e0', '#46a87e', '#f5b8d0'];

interface StringLightsProps {
  on: boolean;
  isNight: boolean;
  width?: number;
}

export function StringLights({ on, isNight }: StringLightsProps) {
  const vbWidth = 1200;
  const count = 19;
  const span = vbWidth - 64;
  const bulbs = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const x = 32 + t * span;
    const swag = Math.sin(t * Math.PI * 3);
    const y = 10 + Math.abs(swag) * 24;
    const color = BULB_COLORS[i % BULB_COLORS.length] ?? '#ffd166';
    return { x, y, color, i };
  });

  const wirePath = bulbs
    .map((b, idx) =>
      idx === 0 ? `M ${b.x.toFixed(1)} ${b.y.toFixed(1)}` : `L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
    )
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${vbWidth} 66`}
      preserveAspectRatio="xMidYMin meet"
      className="pointer-events-none w-full h-[54px] sm:h-[64px] block overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <filter id="bulb-glow" x="-140%" y="-140%" width="380%" height="380%">
          <feGaussianBlur stdDeviation={isNight ? '9' : '5'} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Draped ink cord */}
      <path
        d={wirePath}
        fill="none"
        stroke={isNight ? '#ffd166' : '#231942'}
        strokeOpacity={isNight ? 0.55 : 0.85}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {bulbs.map((b) => (
        <g key={b.i}>
          {/* Socket cap */}
          <rect
            x={b.x - 4}
            y={b.y - 1.5}
            width={8}
            height={6.5}
            rx={2}
            fill={isNight ? '#e8dff5' : '#231942'}
          />

          {/* Warm halo when switched on */}
          {on && (
            <motion.circle
              cx={b.x}
              cy={b.y + 12}
              r={isNight ? 24 : 17}
              fill={b.color}
              opacity={isNight ? 0.34 : 0.28}
              animate={{ opacity: isNight ? [0.24, 0.44, 0.24] : [0.2, 0.34, 0.2] }}
              transition={{
                duration: 2.6 + (b.i % 4) * 0.45,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: (b.i % 5) * 0.24,
              }}
            />
          )}

          {/* Bulb globe */}
          <circle
            cx={b.x}
            cy={b.y + 12}
            r={8}
            fill={on ? b.color : isNight ? '#342d52' : '#e6e1d6'}
            stroke="#231942"
            strokeWidth={2.2}
            filter={on ? 'url(#bulb-glow)' : undefined}
          />
          {on && (
            <circle cx={b.x - 2.3} cy={b.y + 9.5} r={2.3} fill="#ffffff" opacity={0.9} />
          )}
        </g>
      ))}
    </svg>
  );
}

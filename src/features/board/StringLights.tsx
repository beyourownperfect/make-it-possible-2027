// String lights draped edge to edge across Vision Board, Weekly, and Arrival.
// The garland is drawn at its real pixel width, so bulbs keep their size and
// phones simply get fewer of them. Bulbs come on one after another.

import { memo, useEffect, useId, useRef, useState } from 'react';

const BULB_COLORS = ['#ffd166', '#f05a3e', '#55a6e0', '#46a87e', '#f5b8d0'];
const HEIGHT = 66;
const SAG = 26;

interface StringLightsProps {
  on: boolean;
  isNight: boolean;
}

// Memoized: the lights would otherwise re-render on every key press and drag
export const StringLights = memo(function StringLights({ on, isNight }: StringLightsProps) {
  const ref = useRef<SVGSVGElement | null>(null);
  const uid = useId().replace(/\W/g, '');
  const [width, setWidth] = useState(1000);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      // clientWidth ignores the mind map's zoom transform
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const swags = Math.max(1, Math.round(width / 330));
  const swagW = width / swags;
  const perSwag = Math.max(4, Math.round(swagW / 58));
  const count = swags * perSwag;

  const bulbs = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / perSwag;
    const u = t % 1;
    return {
      i,
      x: t * swagW,
      y: 5 + 4 * SAG * u * (1 - u),
      colorIdx: i % BULB_COLORS.length,
    };
  });

  // Quadratic curves trace the same parabola the bulbs hang from
  const wirePath = Array.from({ length: swags }, (_, s) => {
    const x0 = s * swagW;
    return `${s === 0 ? 'M 0 5 ' : ''}Q ${(x0 + swagW / 2).toFixed(1)} ${5 + 2 * SAG} ${(x0 + swagW).toFixed(1)} 5`;
  }).join(' ');

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${width} ${HEIGHT}`}
      preserveAspectRatio="none"
      className="pointer-events-none w-full h-[66px] block overflow-visible"
      aria-hidden="true"
    >
      <defs>
        {BULB_COLORS.map((c, i) => (
          <radialGradient key={c} id={`${uid}-glow-${i}`}>
            <stop offset="0%" stopColor={c} stopOpacity={isNight ? 0.75 : 0.6} />
            <stop offset="45%" stopColor={c} stopOpacity={isNight ? 0.28 : 0.22} />
            <stop offset="100%" stopColor={c} stopOpacity={0} />
          </radialGradient>
        ))}
      </defs>

      <path
        d={wirePath}
        fill="none"
        stroke={isNight ? '#ffd166' : '#231942'}
        strokeOpacity={isNight ? 0.5 : 0.85}
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {bulbs.map((b) => {
        const color = BULB_COLORS[b.colorIdx] ?? '#ffd166';
        const delay = `${Math.round((b.i / count) * 420)}ms`;
        return (
          <g key={b.i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}>
            {on && (
              <g className="bulb-on" style={{ animationDelay: delay }}>
                <circle
                  cy={13}
                  r={isNight ? 27 : 22}
                  fill={`url(#${uid}-glow-${b.colorIdx})`}
                  className="bulb-breathe"
                  style={{ animationDelay: `${-(b.i % 7) * 0.6}s` }}
                />
              </g>
            )}
            <rect x={-3.5} y={-2} width={7} height={8} rx={1.5} fill={isNight ? '#e8dff5' : '#231942'} />
            <circle
              cy={13}
              r={7.5}
              fill={isNight ? '#342d52' : '#e6e1d6'}
              stroke={isNight ? '#130f22' : '#231942'}
              strokeWidth={2}
            />
            {on && (
              <g className="bulb-on" style={{ animationDelay: delay }}>
                <circle cy={13} r={6.5} fill={color} />
                <circle cx={-2.2} cy={10.6} r={2} fill="#ffffff" opacity={0.9} />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
});

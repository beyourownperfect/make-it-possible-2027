// String lights draped edge to edge across Vision Board and Weekly. The welcome curtain has none
// of its own: the Vision Board's string hangs in front of it.
// The garland is drawn at its real pixel width, so bulbs keep their size and
// phones simply get fewer of them. Bulbs come on one after another.
// Interactive ones can be tapped, or strummed by sliding across them. That is a bonus for
// pointers: the light switch in the top bar does the same job for keyboards and screen readers.

import { type PointerEvent, memo, useEffect, useId, useRef, useState } from 'react';
import { playBulbNote } from '../../audio/foley';

const BULB_COLORS = ['#ffd166', '#f05a3e', '#55a6e0', '#46a87e', '#f5b8d0'];
const HEIGHT = 66;
const SAG = 26;
/** One bulb size everywhere. */
const SIZE = 1.25;
/** How long the bulbs take to come on from left to right. */
const WAVE_MS = 700;
const NONE: ReadonlySet<number> = new Set();

interface StringLightsProps {
  on: boolean;
  isNight: boolean;
  interactive?: boolean;
  /** Zoom of the surface the string hangs on, so the bulbs can cancel it out. */
  zoom?: number;
  /** Someone lit every bulb by hand. */
  onAllLit?: () => void;
}

function swing(bulb: Element, degrees: number): void {
  if (typeof bulb.animate !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  bulb.animate(
    [0, degrees, -degrees * 0.65, degrees * 0.35, -degrees * 0.15, 0].map((d) => ({
      transform: `rotate(${d}deg)`,
    })),
    { duration: 900, easing: 'ease-in-out' },
  );
}

// Memoized: the lights would otherwise re-render on every key press and drag
export const StringLights = memo(function StringLights({
  on,
  isNight,
  interactive = false,
  zoom = 1,
  onAllLit,
}: StringLightsProps) {
  const scale = SIZE / zoom;
  const ref = useRef<SVGSVGElement | null>(null);
  const uid = useId().replace(/\W/g, '');
  const [width, setWidth] = useState(1000);
  // Bulbs switched by hand, against the main switch. Using the main switch forgets them.
  const [touched, setTouched] = useState({ on, bulbs: NONE });
  const flipped = touched.on === on ? touched.bulbs : NONE;
  // While sliding, every bulb passed gets the state the first one got
  const strumRef = useRef<{ lit: boolean; last: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      // clientWidth ignores the mind map's zoom transform
      if (el.clientWidth > 0) setWidth(el.clientWidth / scale);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [scale]);

  const swags = Math.max(1, Math.round(width / 330));
  const swagW = width / swags;
  const perSwag = Math.max(4, Math.round(swagW / 58));
  const count = swags * perSwag;

  const allLitByHand = !on && flipped.size >= count;
  useEffect(() => {
    if (allLitByHand) onAllLit?.();
  }, [allLitByHand, onAllLit]);

  const setBulb = (el: Element, lit: boolean) => {
    const i = Number(el.getAttribute('data-bulb'));
    if (strumRef.current) strumRef.current.last = i;
    const x = (i + 0.5) / count;
    swing(el, x < 0.5 ? 16 : -16);
    if (lit === (on !== flipped.has(i))) return;
    playBulbNote(i, lit, x);
    setTouched((prev) => {
      const next = new Set(prev.on === on ? prev.bulbs : NONE);
      if (lit === on) next.delete(i);
      else next.add(i);
      return { on, bulbs: next };
    });
  };

  const bulbAt = (e: PointerEvent): Element | null => {
    // A finger keeps reporting the bulb it started on, so look up what is under it now
    const el = document.elementFromPoint?.(e.clientX, e.clientY) ?? (e.target as Element);
    const bulb = el.closest('[data-bulb]');
    return bulb && ref.current?.contains(bulb) ? bulb : null;
  };

  const stopStrum = () => {
    strumRef.current = null;
  };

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
      style={{ height: HEIGHT * scale }}
      className={`string-lights w-full block overflow-visible ${
        interactive ? 'select-none touch-pan-y' : 'pointer-events-none'
      }`}
      aria-hidden="true"
      onPointerDown={
        interactive
          ? (e) => {
              const bulb = bulbAt(e);
              if (!bulb) return;
              const lit = on === flipped.has(Number(bulb.getAttribute('data-bulb')));
              strumRef.current = { lit, last: -1 };
              setBulb(bulb, lit);
            }
          : undefined
      }
      onPointerMove={
        interactive
          ? (e) => {
              const strum = strumRef.current;
              if (!strum) return;
              if (e.buttons === 0) return stopStrum();
              const bulb = bulbAt(e);
              if (bulb && Number(bulb.getAttribute('data-bulb')) !== strum.last) setBulb(bulb, strum.lit);
            }
          : undefined
      }
      onPointerUp={interactive ? stopStrum : undefined}
      onPointerCancel={interactive ? stopStrum : undefined}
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
        const lit = on !== flipped.has(b.i);
        // A bulb switched by hand answers at once
        const delay = lit === on ? `${Math.round((b.i / count) * WAVE_MS)}ms` : '0ms';
        return (
          <g key={b.i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}>
            <g
              data-bulb={interactive ? b.i : undefined}
              className={interactive ? 'cursor-pointer' : undefined}
              onPointerEnter={
                interactive
                  ? (e) => {
                      if (e.pointerType === 'mouse' && e.buttons === 0) swing(e.currentTarget, 7);
                    }
                  : undefined
              }
            >
              {interactive && <circle cy={11} r={22} fill="transparent" />}
              {lit && (
                <g className="bulb-on pointer-events-none" style={{ animationDelay: delay }}>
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
              {lit && (
                <g className="bulb-on" style={{ animationDelay: delay }}>
                  <circle cy={13} r={6.5} fill={color} />
                  <circle cx={-2.2} cy={10.6} r={2} fill="#ffffff" opacity={0.9} />
                </g>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
});

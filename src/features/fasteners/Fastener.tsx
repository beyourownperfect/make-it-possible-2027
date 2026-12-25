// Tactile indie-toybox fasteners: chunky flat-shaded magnets, bright masking tape,
// cobalt wire clip & geometric star stickers (zero Victorian wax seals!).

import type { FastenerKind } from '../../domain/board';

const MAGNET_COLORS: Record<string, string> = {
  'pin-crimson': '#f05a3e',
  'pin-cobalt': '#2d63e2',
  'pin-brass': '#ffd166',
  'pin-pine': '#46a87e',
  'pin-cream': '#f5b8d0',
};

const TAPE_COLORS: Record<string, string> = {
  'tape-gold': 'rgba(255, 209, 102, 0.88)',
  'tape-sage': 'rgba(121, 207, 165, 0.86)',
  'tape-rose': 'rgba(245, 184, 208, 0.88)',
  'tape-kraft': 'rgba(138, 198, 242, 0.86)',
};

const STAR_COLORS: Record<string, string> = {
  'wax-crimson': '#f05a3e',
  'wax-pine': '#46a87e',
  'wax-brass': '#ffd166',
};

interface FastenerProps {
  kind: FastenerKind;
  onClick?: () => void;
  title?: string;
}

export function Fastener({ kind, onClick, title }: FastenerProps) {
  if (kind === 'none') return null;

  const magnet = MAGNET_COLORS[kind];
  const tape = TAPE_COLORS[kind];
  const star = STAR_COLORS[kind];

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      title={title ?? 'Tap to swap magnet, tape or sticker'}
      aria-label={title ?? 'Change fastener'}
      className="absolute left-1/2 -top-4 -translate-x-1/2 z-20 w-11 h-11 flex items-center justify-center cursor-pointer group"
    >
      {magnet && (
        <span
          className="block w-5 h-5 rounded-full transition-transform group-hover:scale-110"
          style={{
            backgroundColor: magnet,
            border: '2px solid #231942',
            boxShadow: '2px 2px 0 #231942',
          }}
        />
      )}

      {tape && (
        <span
          className="block w-14 h-5 masking-tape -rotate-3 transition-transform group-hover:scale-105"
          style={{ backgroundColor: tape }}
        />
      )}

      {kind === 'paperclip' && (
        <svg viewBox="0 0 28 38" className="w-6 h-8 -mt-2 transition-transform group-hover:-translate-y-0.5">
          <path
            d="M9 10v16a5 5 0 0 0 10 0V7a7 7 0 0 0-14 0v19a9 9 0 0 0 18 0V12"
            fill="none"
            stroke="#231942"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M9 10v16a5 5 0 0 0 10 0V7a7 7 0 0 0-14 0v19a9 9 0 0 0 18 0V12"
            fill="none"
            stroke="#2d63e2"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      )}

      {star && (
        <svg viewBox="0 0 32 32" className="w-7 h-7 transition-transform group-hover:rotate-12 group-hover:scale-110">
          <path
            d="M16 2.5l3.7 8.4 9.1.9-6.8 6 2 8.9L16 22.1 8 26.7l2-8.9-6.8-6 9.1-.9L16 2.5z"
            fill={star}
            stroke="#231942"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </button>
  );
}

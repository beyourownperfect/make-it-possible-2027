// Redesigned A×C Mashup board items:
// - Broadsheet Masthead Word of the Year (FIG. 01 + ISSUE 2027)
// - Editorial Quote Clipping with bold coral quotation mark
// - Risograph Color Swatch Strip
// - Boarding-Pass / Metro-Card Ticket Stub
// - Sunny Indie Index Sleeve Folder Pocket (pull-out slips)
// - Dot-Matrix Daily Ritual Card (inspired by The Pudding)

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Copy, ExternalLink, Plus, X } from 'lucide-react';
import type {
  PocketItem,
  QuoteItem,
  RitualItem,
  SwatchItem,
  TicketItem,
  WordItem,
} from '../../domain/board';
import { isSafeHttpUrl, makeId } from '../../domain/board';
import { playCardFan, playPocketOpen, playSlipPull, playSoftTap, playStampThump } from '../../audio/foley';

// 1. Broadsheet Cover Masthead Word of the Year
export function WordCenterpiece({
  item,
  onUpdate,
}: {
  item: WordItem;
  onUpdate: (patch: Partial<WordItem>) => void;
}) {
  return (
    <div className="relative bg-white text-[#231942] rounded-md px-6 py-5 border-[2.5px] border-[#231942] shadow-[6px_6px_0_#231942] text-center">
      <div className="flex items-center justify-between pb-2 mb-3 border-b-2 border-[#231942]">
        <span className="font-stamp text-[10px] font-bold uppercase tracking-[0.18em] text-[#5a5075]">
          01 / Compass · Fig. 01
        </span>
        <span className="font-stamp text-[10px] font-bold px-2 py-0.5 rounded-sm bg-[#f05a3e] text-white">
          ISSUE 2027
        </span>
      </div>
      <input
        type="text"
        value={item.word}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => onUpdate({ word: e.target.value })}
        aria-label="Word of the Year"
        className="w-full bg-transparent text-center font-editorial text-4xl sm:text-5xl font-bold tracking-tight text-[#231942] focus:outline-none"
      />
      <input
        type="text"
        value={item.subtitle}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => onUpdate({ subtitle: e.target.value })}
        placeholder="Bold year. Calm pace."
        aria-label="Word of the Year subtitle"
        className="mt-2 w-full bg-transparent text-center text-sm font-medium text-[#5a5075] focus:outline-none"
      />
      <div className="mt-3 pt-2 border-t border-[#231942]/15 flex items-center justify-center gap-2 font-stamp text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2d63e2]">
        <span>✦</span>
        <span>Make it POSSIBLE!</span>
        <span>✦</span>
      </div>
    </div>
  );
}

// 2. Editorial Pull-Quote & Reading Clipping
export function QuoteClipping({
  item,
  onUpdate,
}: {
  item: QuoteItem;
  onUpdate: (patch: Partial<QuoteItem>) => void;
}) {
  const safeLink = isSafeHttpUrl(item.url) ? item.url : null;
  return (
    <div className="bg-white text-[#231942] rounded-md p-5 border-2 border-[#231942] shadow-[4px_4px_0_#231942]">
      <div className="flex items-center justify-between mb-1">
        <span className="font-editorial text-4xl leading-none font-bold text-[#f05a3e] select-none">“</span>
        <span className="font-stamp text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-[#ffd166] text-[#231942]">
          Clipping
        </span>
      </div>
      <textarea
        value={item.text}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => onUpdate({ text: e.target.value })}
        rows={3}
        placeholder="Clip a sentence that stays with you…"
        aria-label="Quote text"
        className="w-full resize-none bg-transparent font-editorial text-base leading-snug text-[#231942] placeholder:text-[#867d9e] focus:outline-none"
      />
      <div className="mt-2 pt-2 border-t-[1.5px] border-[#231942]/20 flex items-center justify-between gap-2">
        <input
          type="text"
          value={item.source}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => onUpdate({ source: e.target.value })}
          placeholder="— Author or book"
          aria-label="Quote source"
          className="flex-1 bg-transparent font-stamp text-[11px] font-semibold uppercase tracking-wider text-[#2d63e2] focus:outline-none"
        />
        {safeLink && (
          <a
            href={safeLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[#2d63e2] hover:text-[#f05a3e] p-1"
            title="Open reference link"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}

// 3. Risograph Color Swatch Strip
export function SwatchStrip({
  item,
  panX,
  onUpdate,
  onCopyHex,
}: {
  item: SwatchItem;
  panX: number;
  onUpdate: (patch: Partial<SwatchItem>) => void;
  onCopyHex: (hex: string) => void;
}) {
  return (
    <div className="bg-white text-[#231942] rounded-md p-3 border-2 border-[#231942] shadow-[4px_4px_0_#231942]">
      <input
        type="text"
        value={item.title}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => onUpdate({ title: e.target.value })}
        aria-label="Palette title"
        className="w-full bg-transparent font-stamp text-[10px] font-bold uppercase tracking-[0.16em] text-[#5a5075] mb-2 focus:outline-none"
      />
      <div className="flex gap-1.5">
        {item.colors.map((hex, i) => (
          <div key={`${hex}_${i}`} className="flex-1 flex flex-col items-center gap-1">
            <label
              className="w-full h-14 rounded-sm cursor-pointer block border-2 border-[#231942] relative overflow-hidden"
              style={{ backgroundColor: hex }}
              title={`Edit color ${hex}`}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <input
                type="color"
                value={hex}
                onChange={(e) => {
                  const next = [...item.colors];
                  next[i] = e.target.value;
                  onUpdate({ colors: next });
                }}
                className="opacity-0 w-full h-full cursor-pointer"
                aria-label={`Palette color ${i + 1}`}
              />
            </label>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playSoftTap(panX);
                onCopyHex(hex);
              }}
              className="font-stamp text-[9px] font-semibold text-[#5a5075] hover:text-[#f05a3e] inline-flex items-center gap-0.5"
              title="Copy hex"
            >
              <span>{hex.slice(1, 7).toUpperCase()}</span>
              <Copy className="w-2.5 h-2.5 opacity-60" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// 4. Clean Metro-Card / Boarding-Pass Ticket Stub
const TICKET_TINTS: Record<TicketItem['tint'], string> = {
  cream: '#fff6d9',
  sage: '#d5f0e2',
  rose: '#fce0eb',
  cobalt: '#d9e8ff',
};

export function TicketStub({
  item,
  onUpdate,
}: {
  item: TicketItem;
  onUpdate: (patch: Partial<TicketItem>) => void;
}) {
  const bg = TICKET_TINTS[item.tint];
  return (
    <div
      className="relative rounded-md border-2 border-[#231942] shadow-[4px_4px_0_#231942] overflow-hidden flex text-[#231942]"
      style={{ backgroundColor: bg }}
    >
      <div className="flex-1 px-4 py-3.5 pr-3 border-r-2 border-dashed border-[#231942]/45">
        <div className="font-stamp text-[9px] font-bold uppercase tracking-[0.2em] text-[#2d63e2]">
          Pass · {item.dateLabel}
        </div>
        <input
          type="text"
          value={item.title}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => onUpdate({ title: e.target.value })}
          aria-label="Ticket title"
          className="mt-1 w-full bg-transparent font-editorial text-lg font-bold leading-tight focus:outline-none"
        />
        <input
          type="text"
          value={item.subtitle}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => onUpdate({ subtitle: e.target.value })}
          aria-label="Ticket subtitle"
          className="mt-0.5 w-full bg-transparent text-xs font-medium text-[#4d4368] focus:outline-none"
        />
      </div>
      <div className="w-14 flex flex-col items-center justify-center px-1 py-2 bg-[#231942] text-[#ffd166]">
        <span className="font-stamp text-[10px] font-bold tracking-widest [writing-mode:vertical-rl] rotate-180">
          {item.stubCode}
        </span>
      </div>
    </div>
  );
}

// 5. Indie Organizing Index Sleeve Pocket (inspired by A Little to the Left!)
export function PaperPocket({
  item,
  panX,
  onUpdate,
}: {
  item: PocketItem;
  panX: number;
  onUpdate: (patch: Partial<PocketItem>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const toggleOpen = () => {
    if (!open) playPocketOpen(panX);
    else playCardFan(panX);
    setOpen((v) => !v);
  };

  const addSlip = () => {
    const text = draft.trim();
    if (!text) return;
    playSlipPull(panX);
    const tones: Array<'ivory' | 'parchment' | 'blush' | 'sage'> = ['ivory', 'parchment', 'blush', 'sage'];
    const tone = tones[item.slips.length % tones.length] ?? 'ivory';
    onUpdate({
      slips: [...item.slips, { id: makeId('slip'), text, tone }],
    });
    setDraft('');
  };

  const slipBg: Record<string, string> = {
    ivory: '#ffffff',
    parchment: '#fff3cc',
    blush: '#fce0eb',
    sage: '#d5f0e2',
  };

  return (
    <div className="relative pt-10">
      {/* Peeking color-coded index slips */}
      <div className="absolute inset-x-4 top-2 flex flex-col items-center pointer-events-none">
        {item.slips.slice(0, 3).map((s, idx) => (
          <motion.div
            key={s.id}
            className="w-[88%] h-10 rounded-t-md border-2 border-[#231942] px-2.5 pt-1 text-[10px] font-semibold text-[#231942] truncate"
            style={{
              backgroundColor: slipBg[s.tone] ?? '#ffffff',
              marginTop: idx === 0 ? 0 : -34,
              zIndex: 3 - idx,
              rotate: idx === 0 ? -2.2 : idx === 1 ? 1.8 : -0.6,
            }}
            animate={{ y: open ? -12 - idx * 8 : 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          >
            {s.text}
          </motion.div>
        ))}
      </div>

      {/* Playful mint index sleeve */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          toggleOpen();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleOpen();
          }
        }}
        className="relative z-10 rounded-xl bg-[#46a87e] border-2 border-[#231942] shadow-[4px_4px_0_#231942] px-4 pt-5 pb-4 text-[#231942] cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={item.label}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onUpdate({ label: e.target.value })}
            aria-label="Pocket label"
            className="w-full bg-transparent font-editorial font-bold text-base text-[#14201b] focus:outline-none"
          />
          <span className="font-stamp text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#231942] text-white shrink-0">
            {item.slips.length}
          </span>
        </div>
        <p className="text-[11px] font-medium text-[#14201b]/80 mt-0.5">
          {open ? 'Tap to tuck slips away' : 'Tap to fan notes out ✦'}
        </p>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="overflow-hidden mt-3 space-y-1.5"
            >
              {item.slips.map((slip) => (
                <div
                  key={slip.id}
                  className="flex items-start gap-2 rounded-md px-2.5 py-1.5 border-[1.5px] border-[#231942] text-xs font-medium text-[#231942]"
                  style={{ backgroundColor: slipBg[slip.tone] ?? '#ffffff' }}
                >
                  <span className="flex-1 leading-snug">{slip.text}</span>
                  <button
                    type="button"
                    aria-label="Remove slip"
                    onClick={() => {
                      playSoftTap(panX);
                      onUpdate({ slips: item.slips.filter((x) => x.id !== slip.id) });
                    }}
                    className="text-[#5a5075] hover:text-[#f05a3e] p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <div className="flex gap-1.5 pt-1">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSlip();
                    }
                  }}
                  placeholder="Tuck a new slip inside…"
                  className="flex-1 min-w-0 rounded-md px-2 py-1.5 text-xs bg-white border-[1.5px] border-[#231942] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addSlip}
                  aria-label="Add slip to pocket"
                  className="min-w-[34px] min-h-[34px] rounded-md bg-[#231942] text-white inline-flex items-center justify-center hover:bg-[#3a2b69]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// 6. Dot-Matrix Daily Ritual Card (The Pudding inspired — zero guilt streaks!)
const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function RitualCard({
  item,
  panX,
  onUpdate,
}: {
  item: RitualItem;
  panX: number;
  onUpdate: (patch: Partial<RitualItem>) => void;
}) {
  const toggleDay = (idx: number) => {
    const next = [...item.dots];
    next[idx] = !next[idx];
    if (next[idx]) playStampThump(panX);
    else playSoftTap(panX);
    onUpdate({ dots: next });
  };

  const count = item.dots.filter(Boolean).length;

  return (
    <div className="bg-white text-[#231942] rounded-xl p-4 border-2 border-[#231942] shadow-[4px_4px_0_#231942]">
      <div className="flex items-center justify-between">
        <span className="font-stamp text-[9px] font-bold uppercase tracking-[0.2em] text-[#f05a3e]">
          Daily Ritual
        </span>
        <span className="font-stamp text-[10px] font-bold text-[#2d63e2]">{count}/7</span>
      </div>
      <input
        type="text"
        value={item.title}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => onUpdate({ title: e.target.value })}
        aria-label="Ritual title"
        className="mt-0.5 w-full bg-transparent font-editorial text-base font-bold focus:outline-none"
      />
      <input
        type="text"
        value={item.cue}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => onUpdate({ cue: e.target.value })}
        aria-label="Ritual cue"
        className="w-full bg-transparent text-xs text-[#5a5075] focus:outline-none"
      />
      <div className="mt-3 pt-2.5 border-t-[1.5px] border-[#231942]/15 flex items-center justify-between gap-1">
        {DAY_LABELS.map((label, i) => {
          const done = item.dots[i] ?? false;
          return (
            <button
              key={`${label}_${i}`}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                toggleDay(i);
              }}
              aria-pressed={done}
              aria-label={`Mark ${label} ritual`}
              className={`w-7 h-7 rounded-full font-stamp text-[10px] font-bold transition-transform border-[1.8px] border-[#231942] ${
                done
                  ? 'bg-[#2d63e2] text-white scale-105'
                  : 'bg-[#f8f6f0] text-[#5a5075] hover:bg-[#ffd166]'
              }`}
            >
              {done ? '●' : label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Hero Photo-Flip 2027 Vision Board (renamed from Bingo!).
// - Collapsed grid-size picker (shows ONLY active size pill until clicked — 4x4 & 5x5 stay hidden!).
// - Cross-tag any goal picture to Mind-Map Words (Health, Wealth, Relationship, Creativity, etc.).
// - Drag-to-frame photo positioning & zoom (1x - 2.4x).
// - Year-End Review mode (green Done overlay / red Did not do overlay).
// - Triggers Completion Journaling Modal when marking a goal Done.

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  ClipboardCheck,
  ImagePlus,
  Move,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  X,
  BookOpen,
} from 'lucide-react';
import {
  type BingoCard,
  type BingoStatus,
  type BingoTile,
  type MindMapNode,
  GOAL_IDEAS,
  TEXT_LIMITS,
} from '../../domain/board';
import {
  countMissedTiles,
  countStampedTiles,
  getBingoWinningLines,
  getTileStatus,
  isBlankTile,
  isReviewSeason,
  nextGoalIdea,
  resizeBingoCard,
} from '../../domain/bingo';
import {
  playBingoChime,
  playPaperSettle,
  playPolaroidFlip,
  playSoftTap,
  playStampThump,
  playWaxPress,
} from '../../audio/foley';
import { useDialog } from '../../components/useDialog';
import { GrowingTitle } from '../../components/GrowingTitle';
import { useToday } from '../weekly/useToday';
import { StringLights } from '../board/StringLights';

/** The welcome curtain: in front of the page, fading away, or not there. */
export type CurtainState = 'dark' | 'lifting' | 'gone';

interface BingoViewProps {
  bingo: BingoCard;
  words: MindMapNode[];
  activeWordFilter: string | null;
  onWordFilterChange: (wordId: string | null) => void;
  mediaUrls: Record<string, string>;
  lightsOn: boolean;
  curtain: CurtainState;
  /** Someone lit every bulb by hand during the welcome. */
  onAllLit: () => void;
  isNight: boolean;
  year: number;
  /** Edits in a row with the same key undo as one step. */
  onChange: (next: BingoCard, coalesceKey?: string) => void;
  onGoalMarkedDone: (tile: BingoTile) => void;
  onEditJournal: (tile: BingoTile) => void;
  onUploadTilePhoto: (tileId: string, file: File) => void;
  onRemoveTilePhoto: (tileId: string) => void;
  onNotify: (msg: string) => void;
}

const ARROW_PAN: Record<string, [number, number]> = {
  ArrowLeft: [-5, 0],
  ArrowRight: [5, 0],
  ArrowUp: [0, -5],
  ArrowDown: [0, 5],
};

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

const SIZE_LABELS: Array<{ size: 3 | 4 | 5; note: string }> = [
  { size: 3, note: '9 goals · focused' },
  { size: 4, note: '16 goals · expanded' },
  { size: 5, note: '25 goals · ambitious' },
];

export function BingoView({
  bingo,
  words,
  activeWordFilter,
  onWordFilterChange,
  mediaUrls,
  lightsOn,
  curtain,
  onAllLit,
  isNight,
  year,
  onChange,
  onGoalMarkedDone,
  onEditJournal,
  onUploadTilePhoto,
  onRemoveTilePhoto,
  onNotify,
}: BingoViewProps) {
  const [flippedIds, setFlippedIds] = useState<Set<string>>(() => new Set());
  const [framingId, setFramingId] = useState<string | null>(null);
  const [reviewToggled, setReviewMode] = useState(false);
  useToday(); // Renders again at midnight, so the review appears on time in an open tab
  const inReviewSeason = isReviewSeason(year, new Date());
  const reviewMode = reviewToggled && inReviewSeason;
  // The square being written on, and the one showing a suggested idea
  const [typingId, setTypingId] = useState<string | null>(null);
  const [ideaId, setIdeaId] = useState<string | null>(null);
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const [justStampedId, setJustStampedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const uploadTargetRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panDragRef = useRef<{
    idx: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    /** One drag is one undo step. */
    gesture: string;
  } | null>(null);
  const sizeMenuRef = useDialog<HTMLDivElement>({
    open: sizeMenuOpen,
    onClose: () => setSizeMenuOpen(false),
    trapFocus: false,
  });

  // The side that turns away becomes inert, so carry keyboard focus over to the visible side
  const gridRef = useRef<HTMLDivElement | null>(null);
  const flippedTileRef = useRef<string | null>(null);
  useEffect(() => {
    const tileId = flippedTileRef.current;
    flippedTileRef.current = null;
    if (!tileId) return;
    const side = flippedIds.has(tileId) ? 'back' : 'front';
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-flip="${side}:${tileId}"]`)
      ?.focus({ preventScroll: true });
  }, [flippedIds]);
  const wasFramingRef = useRef<string | null>(null);
  useEffect(() => {
    // The button that starts framing disappears, and so does the one that ends it
    const target = framingId
      ? `[data-frame="${framingId}"]`
      : wasFramingRef.current && `[data-reframe="${wasFramingRef.current}"]`;
    wasFramingRef.current = framingId;
    if (target) gridRef.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
  }, [framingId]);

  const lines = useMemo(() => getBingoWinningLines(bingo), [bingo]);
  const winningIndices = useMemo(() => {
    const set = new Set<number>();
    lines.forEach((l) => l.indices.forEach((i) => set.add(i)));
    return set;
  }, [lines]);

  const wordById = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const activeWord = activeWordFilter ? wordById.get(activeWordFilter) : undefined;
  const doneCount = countStampedTiles(bingo.tiles);
  const missedCount = countMissedTiles(bingo.tiles);
  const totalCount = bingo.tiles.length || 1;
  const donePct = Math.round((doneCount / totalCount) * 100);
  const missedPct = Math.round((missedCount / totalCount) * 100);
  const hasBlankTiles = bingo.tiles.some(isBlankTile);
  const photoCount = bingo.tiles.filter((t) => Boolean(t.mediaId)).length;

  const toggleFlip = (tileId: string, panX: number) => {
    playPolaroidFlip(panX);
    flippedTileRef.current = tileId;
    setFlippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tileId)) next.delete(tileId);
      else next.add(tileId);
      return next;
    });
  };

  const setTileStatus = (tile: BingoTile, idx: number, nextStatus: BingoStatus) => {
    const curStatus = getTileStatus(tile);
    const resolved: BingoStatus = curStatus === nextStatus ? 'pending' : nextStatus;

    const updatedTile: BingoTile = {
      ...tile,
      status: resolved,
      stamped: resolved === 'done',
      stampedAt: resolved === 'pending' ? null : new Date().toISOString(),
      stampRotation:
        resolved !== 'pending'
          ? Math.round((Math.random() * 14 - 7) * 10) / 10
          : tile.stampRotation,
    };

    const nextCard: BingoCard = {
      ...bingo,
      tiles: bingo.tiles.map((t, i) => (i === idx ? updatedTile : t)),
    };

    const prevLineCount = lines.length;
    const nextLineCount = getBingoWinningLines(nextCard).length;
    const panX = ((idx % bingo.size) + 0.5) / bingo.size;

    if (resolved === 'done') {
      if (tile.stampStyle === 'wax') playWaxPress(panX);
      else playStampThump(panX);
      setJustStampedId(tile.id);
      window.setTimeout(() => setJustStampedId((c) => (c === tile.id ? null : c)), 360);
      if (nextLineCount > prevLineCount) {
        window.setTimeout(() => playBingoChime(), 160);
      }
      onChange(nextCard);
      // Open Completion Journaling Modal when marking Done!
      onGoalMarkedDone(updatedTile);
      return;
    }

    playSoftTap(panX);
    if (resolved === 'missed') {
      setJustStampedId(tile.id);
      window.setTimeout(() => setJustStampedId((c) => (c === tile.id ? null : c)), 300);
    }
    onChange(nextCard);
  };

  const updateTile = (idx: number, patch: Partial<BingoTile>, coalesceKey?: string) => {
    onChange(
      { ...bingo, tiles: bingo.tiles.map((t, i) => (i === idx ? { ...t, ...patch } : t)) },
      coalesceKey,
    );
  };

  const toggleWordTag = (idx: number, tile: BingoTile, wordId: string) => {
    playSoftTap();
    const cur = tile.wordIds ?? [];
    const next = cur.includes(wordId)
      ? cur.filter((id) => id !== wordId)
      : cur.length < 6
        ? [...cur, wordId]
        : cur;
    updateTile(idx, { wordIds: next });
  };

  const suggestIdea = (idx: number, tile: BingoTile) => {
    playPaperSettle();
    setTypingId(null);
    setIdeaId(tile.id);
    updateTile(idx, { label: nextGoalIdea(bingo, tile.label) });
  };

  const goalTextSize =
    bingo.size === 3 ? 'text-lg sm:text-xl md:text-[22px]' : 'text-lg sm:text-base';

  const triggerUploadFor = (tileId: string) => {
    playSoftTap();
    uploadTargetRef.current = tileId;
    fileInputRef.current?.click();
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-3 sm:px-6 pt-4 pb-8 sm:py-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const targetId = uploadTargetRef.current;
          if (f && targetId) onUploadTilePhoto(targetId, f);
          e.target.value = '';
        }}
      />

      <div
        className={`relative overflow-hidden rounded-2xl border-[2.5px] transition-colors duration-300 ${
          isNight
            ? 'bg-[#1b1730] text-[#faf6ed] border-[#ffd166]/65 shadow-[6px_6px_0_#0b0814]'
            : 'bg-white text-[#231942] border-[#231942] shadow-[6px_6px_0_#231942]'
        }`}
      >
        <div
          className={`transition-colors duration-300 pt-1 border-b-2 ${
            isNight ? 'border-[#ffd166]/45' : 'border-[#231942]'
          } ${lightsOn && !isNight ? 'bg-[#fff9e6]' : lightsOn && isNight ? 'bg-[#130f22]' : 'bg-[#2a2344]'}`}
        >
          {/* During the welcome this very string hangs in front of the curtain, so nothing changes
              size or place when the curtain lifts */}
          <div className={curtain === 'gone' ? undefined : 'relative z-[60]'}>
            <StringLights
              on={lightsOn}
              isNight={!lightsOn || isNight || curtain === 'dark'}
              interactive
              onAllLit={curtain === 'dark' ? onAllLit : undefined}
            />
          </div>
        </div>

        <div className="p-3.5 min-[400px]:p-4 sm:p-7">
          {/* Masthead Header — Editorial Double-Rule Gallery Plate */}
          <div
            className={`masthead-double-rule flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 ${
              isNight ? 'is-night' : ''
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span
                  className={`font-stamp text-[11px] font-semibold uppercase tracking-[0.1em] px-2 py-0.5 mr-1 rounded-sm ${
                    isNight ? 'bg-[#ffd166] text-[#1b1730]' : 'bg-[#2d63e2] text-white'
                  }`}
                >
                  Plate 01 · Vision Board
                </span>
                <span
                  className={`font-stamp text-xs font-medium ${
                    isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'
                  }`}
                >
                  {photoCount}/{bingo.tiles.length} photos
                </span>
                <span
                  className={`font-stamp text-xs font-semibold ${
                    isNight ? 'text-[#73d4a9]' : 'text-[#26704f]'
                  }`}
                >
                  {doneCount} done
                </span>
                {missedCount > 0 && (
                  <span
                    className={`font-stamp text-xs font-semibold ${
                      isNight ? 'text-[#ff8f7a]' : 'text-[#b8361f]'
                    }`}
                  >
                    {missedCount} did not do
                  </span>
                )}
              </div>
              <input
                type="text"
                value={bingo.title}
                onChange={(e) => onChange({ ...bingo, title: e.target.value }, 'board-title')}
                maxLength={TEXT_LIMITS.boardTitle}
                aria-label="Vision Board title"
                className={`quiet-input mt-2.5 bg-transparent font-editorial text-[34px] sm:text-5xl font-bold leading-[1.1] tracking-[-0.015em] w-full ${
                  isNight ? 'text-[#faf6ed]' : 'text-[#231942]'
                }`}
              />
              <p className={`text-[15px] leading-relaxed mt-1.5 max-w-[56ch] text-pretty ${isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'}`}>
                {reviewMode
                  ? 'Year-End Review: walk through every picture honestly — green for Done, red for Did not do.'
                  : hasBlankTiles
                    ? 'Tap a square and write what you want this year. Add a picture, then flip the card to say what it means to you.'
                    : 'Drop a picture onto each square, tag it to a Mind-Map Word, flip to write its meaning, and reflect when done.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Year-End Review, from December 1 of the board's year */}
              {inReviewSeason && (
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setReviewMode((v) => !v);
                  }}
                  aria-pressed={reviewMode}
                  className={`min-h-[42px] px-2 min-[380px]:px-2.5 sm:px-3.5 rounded-lg border-2 text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-[background-color,transform,box-shadow] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${
                    reviewMode
                      ? 'bg-coral-deep hover:bg-coral-deeper text-white border-[#231942]'
                      : 'bg-[#ffd166] text-[#231942] border-[#231942] hover:bg-[#ffdb85]'
                  } shadow-hard-2`}
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{reviewMode ? 'Exit Review' : 'Year-End Review'}</span>
                </button>
              )}

              {/* Collapsed Grid-Size Picker (only active size visible until clicked!) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setSizeMenuOpen((v) => !v);
                  }}
                  aria-expanded={sizeMenuOpen}
                  aria-label="Change grid size"
                  className={`min-h-[42px] px-2 min-[380px]:px-2.5 sm:px-3 rounded-lg border-2 font-stamp text-xs font-bold inline-flex items-center gap-1.5 ${
                    isNight
                      ? 'bg-[#2a2347] text-[#faf6ed] border-[#ffd166]/65 hover:bg-[#362d5a]'
                      : 'bg-[#f8f6f0] text-[#231942] border-[#231942] hover:bg-[#ffd166]/50'
                  }`}
                >
                  <span>
                    {bingo.size}×{bingo.size}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                <AnimatePresence>
                  {sizeMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setSizeMenuOpen(false)}
                        aria-hidden="true"
                      />
                      <motion.div
                        ref={sizeMenuRef}
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.97 }}
                        transition={{ duration: 0.14 }}
                        className={`absolute right-0 mt-2 z-40 w-52 rounded-xl border-2 p-1.5 space-y-1 ${
                          isNight
                            ? 'bg-[#241e3e] text-[#faf6ed] border-[#ffd166]/65 shadow-[4px_4px_0_#0b0814]'
                            : 'bg-white text-[#231942] border-[#231942] shadow-[4px_4px_0_#231942]'
                        }`}
                      >
                        {SIZE_LABELS.map((opt) => (
                          <button
                            key={opt.size}
                            type="button"
                            onClick={() => {
                              playSoftTap();
                              if (opt.size !== bingo.size) onChange(resizeBingoCard(bingo, opt.size));
                              setSizeMenuOpen(false);
                            }}
                            aria-pressed={bingo.size === opt.size}
                            className={`w-full min-h-[42px] px-2.5 rounded-lg text-left flex items-center justify-between text-xs font-bold transition-colors ${
                              bingo.size === opt.size
                                ? isNight
                                  ? 'bg-[#ffd166] text-[#1b1730]'
                                  : 'bg-[#231942] text-[#ffd166]'
                                : isNight
                                  ? 'hover:bg-white/10 text-[#faf6ed]'
                                  : 'hover:bg-[#f8f6f0] text-[#231942]'
                            }`}
                          >
                            <span className="font-stamp">
                              {opt.size}×{opt.size}
                            </span>
                            <span className="text-[11px] opacity-90 font-semibold">{opt.note}</span>
                          </button>
                        ))}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Live Mind-Map Word Filter Strip */}
          {words.length > 0 && (
            <div className="mt-6 -mx-3.5 px-3.5 min-[400px]:-mx-4 min-[400px]:px-4 sm:mx-0 sm:px-0 flex sm:flex-wrap items-center gap-1.5 overflow-x-auto sm:overflow-visible no-scrollbar py-0.5">
              <span
                className={`text-xs font-semibold mr-1 shrink-0 ${
                  isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'
                }`}
              >
                Show
              </span>
              <button
                type="button"
                onClick={() => {
                  playSoftTap();
                  onWordFilterChange(null);
                }}
                aria-pressed={activeWordFilter === null}
                className={`shrink-0 min-h-[36px] sm:min-h-[32px] px-3 rounded-full text-xs font-bold border-[1.5px] transition-colors ${
                  activeWordFilter === null
                    ? isNight
                      ? 'bg-[#ffd166] text-[#1b1730] border-[#ffd166]'
                      : 'bg-[#231942] text-white border-[#231942]'
                    : isNight
                      ? 'bg-[#2a2347] text-[#faf6ed] border-[#ffd166]/45 hover:bg-[#372d5d]'
                      : 'bg-[#f8f6f0] text-[#231942] border-[#231942] hover:bg-[#ffd166]/40'
                }`}
              >
                All
              </button>
              {words.map((w) => {
                const active = activeWordFilter === w.id;
                const count = bingo.tiles.filter((t) => t.wordIds.includes(w.id)).length;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      playSoftTap();
                      onWordFilterChange(active ? null : w.id);
                    }}
                    aria-pressed={active}
                    style={active ? { backgroundColor: w.color } : undefined}
                    className={`shrink-0 min-h-[36px] sm:min-h-[32px] px-3 rounded-full text-xs font-bold border-[1.5px] inline-flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'text-[#231942] border-[#231942] shadow-hard-2'
                        : isNight
                          ? 'bg-[#2a2347] text-[#faf6ed] border-[#ffd166]/40 hover:bg-[#372d5d]'
                          : 'bg-white text-[#231942] border-[#231942] hover:bg-[#f8f6f0]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-[#231942]"
                      style={{ backgroundColor: w.color }}
                    />
                    <span>{w.text}</span>
                    <span className="font-stamp text-[11px] opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Stacked Green (Done) + Red (Did not do) Progress Bar */}
          <div className={`${words.length > 0 ? 'mt-3.5' : 'mt-7'} space-y-2`}>
            <div
              role="img"
              aria-label={`${doneCount} of ${bingo.tiles.length} goals done, ${missedCount} not done`}
              className={`h-3 w-full rounded-full border-[1.5px] overflow-hidden flex ${
                isNight ? 'bg-[#2b2449] border-[#ffd166]/45' : 'bg-[#f0ece3] border-[#231942]'
              }`}
            >
              <motion.div
                className="h-full bg-[#46a87e]"
                animate={{ width: `${donePct}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                title={`${doneCount} Done`}
              />
              <motion.div
                className="h-full bg-[#f05a3e]"
                animate={{ width: `${missedPct}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                title={`${missedCount} Did not do`}
              />
            </div>
            {reviewMode && (
              <div
                className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-stamp font-semibold ${
                  isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'
                }`}
              >
                <span className={isNight ? 'text-[#73d4a9]' : 'text-[#26704f]'}>
                  ■ {doneCount} Done ({donePct}%)
                </span>
                <span className={isNight ? 'text-[#ff8f7a]' : 'text-[#b8361f]'}>
                  ■ {missedCount} Did not do ({missedPct}%)
                </span>
                <span>□ {bingo.tiles.length - doneCount - missedCount} Open</span>
              </div>
            )}
          </div>

          {lines.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 px-4 py-2.5 rounded-xl bg-[#231942] text-[#ffd166] text-sm font-bold flex items-center gap-2 border-2 border-line"
            >
              <Sparkles className="w-4 h-4 text-[#f05a3e]" />
              <span>
                {lines.length === 1
                  ? 'One completed 2027 line — NICE.'
                  : `${lines.length} completed lines in 2027 — YAY!`}
              </span>
            </motion.div>
          )}

          {activeWord && !bingo.tiles.some((t) => t.wordIds.includes(activeWord.id)) && (
            <p
              role="status"
              className="mt-4 px-4 py-3 rounded-xl border-2 border-dashed border-line-soft text-sm text-fg-muted"
            >
              No goals are tagged {activeWord.text} yet. Choose All, flip a goal, and tap + {activeWord.text}.
            </p>
          )}

          {/* Photo-Flip Vision Board Grid */}
          <div
            ref={gridRef}
            className={`mt-6 sm:mt-7 grid grid-cols-2 gap-3 min-[400px]:gap-3.5 sm:gap-5 ${
              bingo.size === 5
                ? 'sm:grid-cols-[repeat(auto-fill,minmax(146px,1fr))]'
                : bingo.size === 4
                  ? 'md:grid-cols-4'
                  : 'sm:grid-cols-3'
            }`}
          >
            {bingo.tiles.map((tile, idx) => {
              const status = getTileStatus(tile);
              const inLine = winningIndices.has(idx);
              const isFlipped = flippedIds.has(tile.id);
              const justStamped = justStampedId === tile.id;
              const imgUrl = tile.mediaId ? (mediaUrls[tile.mediaId] ?? null) : null;
              const panX = ((idx % bingo.size) + 0.5) / bingo.size;
              const name = tile.label.trim() || `goal ${idx + 1}`;
              const isTyping = typingId === tile.id && !imgUrl;
              const isUnwritten = !tile.label.trim() && !tile.mediaId && status === 'pending';
              const isDragOver = dragOverId === tile.id;
              const matchesFilter =
                !activeWordFilter || tile.wordIds.includes(activeWordFilter);
              const tileWords = tile.wordIds
                .map((id) => wordById.get(id))
                .filter((x): x is MindMapNode => Boolean(x));

              return (
                <motion.div
                  key={tile.id}
                  role="group"
                  aria-label={`Goal ${idx + 1}: ${tile.label.trim() || 'not written yet'}`}
                  animate={
                    justStamped
                      ? { scale: [1, 0.94, 1.04, 1], opacity: matchesFilter ? 1 : 0.28 }
                      : { scale: 1, opacity: matchesFilter ? 1 : 0.28 }
                  }
                  transition={{ duration: 0.24 }}
                  className={`flip-stage min-w-0 sm:aspect-square ${
                    // On the two-column phone grid an odd last goal spans the row
                    bingo.tiles.length % 2 === 1 && idx === bingo.tiles.length - 1
                      ? 'max-sm:col-span-2 max-sm:aspect-[8/5]'
                      : 'max-sm:aspect-[4/5]'
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverId(tile.id);
                  }}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverId(null);
                    const f = e.dataTransfer.files?.[0];
                    if (f) onUploadTilePhoto(tile.id, f);
                    else onNotify('Save that picture to your device first, then drop the file here.');
                  }}
                >
                  <div className={`flip-inner relative w-full h-full ${isFlipped ? 'is-flipped' : ''}`}>
                    {/* FRONT: Photo + Word Tags + Drag-to-Frame + Green/Red Overlay */}
                    <div
                      // A click anywhere flips the card, or starts writing on an empty one.
                      // Keyboard and screen reader users have buttons for both.
                      inert={isFlipped}
                      onClick={() => {
                        if (framingId === tile.id || isTyping) return;
                        if (isUnwritten) {
                          playSoftTap(panX);
                          setTypingId(tile.id);
                          return;
                        }
                        toggleFlip(tile.id, panX);
                      }}
                      className={`flip-face goal-front absolute inset-0 rounded-xl border-2 overflow-hidden flex flex-col transition-[transform,box-shadow,background-color] duration-200 ${
                        framingId === tile.id
                          ? 'ring-4 ring-[#ffd166] bg-[#231942] border-[#ffd166] cursor-grab active:cursor-grabbing'
                          : isDragOver
                            ? 'ring-4 ring-[#2d63e2] scale-[1.02] cursor-pointer border-[#231942]'
                            : inLine
                              ? 'bg-[#ffd166] border-[#231942] shadow-hard-4 cursor-pointer'
                              : isNight
                                ? 'bg-[#262044] border-[#ffd166]/45 shadow-hard-3 hover:-translate-x-px hover:-translate-y-0.5 hover:shadow-hard-5 cursor-pointer'
                                : 'bg-[#f8f6f0] border-[#231942] shadow-hard-3 hover:-translate-x-px hover:-translate-y-0.5 hover:shadow-hard-5 cursor-pointer'
                      }`}
                    >
                      <div
                        className={`relative flex-1 min-h-0 flex flex-col overflow-hidden ${
                          framingId === tile.id ? 'touch-none' : ''
                        }`}
                        data-frame={tile.id}
                        tabIndex={framingId === tile.id ? 0 : undefined}
                        role={framingId === tile.id ? 'group' : undefined}
                        aria-label={
                          framingId === tile.id
                            ? 'Photo framing. Use the arrow keys to move the photo.'
                            : undefined
                        }
                        onKeyDown={(e) => {
                          const step = ARROW_PAN[e.key];
                          if (framingId !== tile.id || !step) return;
                          e.preventDefault();
                          updateTile(
                            idx,
                            {
                              mediaPosX: clampPercent(tile.mediaPosX + step[0]),
                              mediaPosY: clampPercent(tile.mediaPosY + step[1]),
                            },
                            `frame-keys:${tile.id}`,
                          );
                        }}
                        onPointerCancel={() => {
                          panDragRef.current = null;
                        }}
                        onPointerDown={(e) => {
                          if (framingId !== tile.id) return;
                          e.stopPropagation();
                          const target = e.currentTarget as HTMLElement;
                          if (typeof target.setPointerCapture === 'function') {
                            try {
                              target.setPointerCapture(e.pointerId);
                            } catch {
                              // Ignore
                            }
                          }
                          panDragRef.current = {
                            idx,
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: tile.mediaPosX ?? 50,
                            origY: tile.mediaPosY ?? 50,
                            gesture: `frame:${tile.id}:${e.timeStamp}`,
                          };
                        }}
                        onPointerMove={(e) => {
                          const drag = panDragRef.current;
                          if (!drag || drag.idx !== idx) return;
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const scaleX = (e.clientX - drag.startX) / Math.max(40, rect.width);
                          const scaleY = (e.clientY - drag.startY) / Math.max(40, rect.height);
                          updateTile(
                            idx,
                            {
                              mediaPosX: clampPercent(drag.origX - scaleX * 120),
                              mediaPosY: clampPercent(drag.origY - scaleY * 120),
                            },
                            drag.gesture,
                          );
                        }}
                        onPointerUp={(e) => {
                          const drag = panDragRef.current;
                          if (!drag || drag.idx !== idx) return;
                          e.stopPropagation();
                          panDragRef.current = null;
                          const target = e.currentTarget as HTMLElement;
                          if (typeof target.releasePointerCapture === 'function') {
                            try {
                              target.releasePointerCapture(e.pointerId);
                            } catch {
                              // Ignore
                            }
                          }
                        }}
                      >
                        {/* Word Tag Pills on top-left corner */}
                        {tileWords.length > 0 && framingId !== tile.id && (
                          <div className="pointer-events-none absolute top-1.5 left-1.5 right-1.5 z-10 flex flex-wrap gap-1">
                            {tileWords.slice(0, 2).map((w) => (
                              <span
                                key={w.id}
                                className="font-stamp text-[10px] font-semibold px-2 py-0.5 rounded-full border border-[#231942] text-[#231942]"
                                style={{ backgroundColor: w.color }}
                              >
                                {w.text}
                              </span>
                            ))}
                          </div>
                        )}

                        {imgUrl ? (
                          <div className="relative flex-1 min-h-0 overflow-hidden">
                            <img
                              src={imgUrl}
                              alt={name}
                              className="w-full h-full object-cover select-none"
                              style={{
                                objectPosition: `${tile.mediaPosX ?? 50}% ${tile.mediaPosY ?? 50}%`,
                                transform:
                                  (tile.mediaZoom ?? 1) > 1
                                    ? `scale(${tile.mediaZoom ?? 1})`
                                    : undefined,
                                transformOrigin: `${tile.mediaPosX ?? 50}% ${tile.mediaPosY ?? 50}%`,
                              }}
                              draggable={false}
                            />
                            {framingId === tile.id ? (
                              <div className="pointer-events-none absolute top-1.5 inset-x-1.5 flex justify-center">
                                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#231942]/85 text-[#ffd166]">
                                  Drag to frame
                                </span>
                              </div>
                            ) : (
                              <div
                                className="absolute inset-x-0 bottom-0 z-[1] px-2.5 sm:px-3 pb-2 sm:pb-2.5 pt-8"
                                style={{
                                  background:
                                    'linear-gradient(to top, rgba(19, 13, 38, 0.94) 0%, rgba(19, 13, 38, 0.72) 56%, rgba(19, 13, 38, 0) 100%)',
                                }}
                              >
                                <p
                                  className="text-[13px] sm:text-sm font-bold text-white leading-tight line-clamp-2"
                                  style={{
                                    textShadow:
                                      '0 1px 3px rgba(11, 8, 20, 0.95), 0 0 10px rgba(11, 8, 20, 0.65)',
                                  }}
                                >
                                  {tile.label.trim() || 'Tap to name this goal'}
                                </p>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div
                            className={`photo-corners relative flex-1 flex flex-col justify-center p-4 sm:p-5 text-center ${
                              // A white sheet under the green tint; butter would turn it olive
                              inLine ? 'bg-white' : ''
                            }`}
                          >
                            <span
                              className={`font-stamp text-[11px] font-semibold absolute top-2.5 inset-x-0 ${
                                status === 'pending' ? '' : 'invisible'
                              } ${
                                inLine ? 'text-[#231942]' : isNight ? 'text-[#ffd166]' : 'text-[#2d63e2]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            {isTyping ? (
                              <GrowingTitle
                                value={tile.label}
                                onChange={(label) => updateTile(idx, { label }, `label:${tile.id}`)}
                                onBlur={() => setTypingId((id) => (id === tile.id ? null : id))}
                                autoFocus
                                maxLength={TEXT_LIMITS.goalLabel}
                                label={`Write goal ${idx + 1}`}
                                placeholder="I want to…"
                                className={`relative z-[1] max-h-full overflow-y-auto no-scrollbar font-editorial font-semibold leading-[1.15] [&>textarea]:text-center ${goalTextSize} ${
                                  isNight && !inLine ? 'text-[#faf6ed]' : 'text-[#231942]'
                                }`}
                              />
                            ) : isUnwritten ? (
                              <button
                                type="button"
                                aria-label={`Write goal ${idx + 1}`}
                                className={`relative z-[1] mx-auto rounded font-editorial font-medium leading-[1.2] text-balance ${goalTextSize} ${
                                  isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'
                                }`}
                              >
                                What do you want in {year}?
                              </button>
                            ) : (
                              <span
                                className={`relative z-[1] font-editorial font-semibold leading-[1.15] text-balance ${
                                  status === 'pending' ? 'line-clamp-4' : 'line-clamp-3 mt-auto'
                                } ${goalTextSize} ${
                                  isNight && !inLine ? 'text-[#faf6ed]' : 'text-[#231942]'
                                }`}
                              >
                                {tile.label}
                              </span>
                            )}
                          </div>
                        )}

                        {framingId !== tile.id && status === 'done' && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="pointer-events-none absolute inset-0 bg-[#46a87e]/50"
                          />
                        )}
                        {framingId !== tile.id && status === 'done' && (
                          <div
                            className={`pointer-events-none absolute inset-x-0 z-[2] flex justify-center ${
                              imgUrl ? 'top-[22%]' : 'top-[12%]'
                            }`}
                          >
                            <span
                              style={{ rotate: `${tile.stampRotation}deg` }}
                              className="stamp-land font-stamp text-sm font-bold px-3 py-1 rounded-md bg-white text-[#1f6b4b] border-2 border-[#1f6b4b] shadow-[2px_2px_0_#231942]"
                            >
                              {tile.stampStyle === 'wax' ? 'YAY! ★' : 'DONE ✓'}
                            </span>
                          </div>
                        )}

                        {framingId !== tile.id && status === 'missed' && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="pointer-events-none absolute inset-0 bg-[#f05a3e]/50"
                          />
                        )}
                        {framingId !== tile.id && status === 'missed' && (
                          <div
                            className={`pointer-events-none absolute inset-x-0 z-[2] flex justify-center ${
                              imgUrl ? 'top-[22%]' : 'top-[12%]'
                            }`}
                          >
                            <span
                              style={{ rotate: `${tile.stampRotation}deg` }}
                              className="font-stamp text-xs font-bold px-2.5 py-1 rounded-md stamp-land bg-white text-[#b32f18] border-2 border-[#b32f18] shadow-[2px_2px_0_#231942]"
                            >
                              DID NOT DO
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Bottom Action Bar */}
                      <div
                        className={`flex items-center justify-between gap-0.5 sm:gap-1 px-1 sm:px-1.5 py-1 border-t-[1.5px] ${
                          isNight && framingId !== tile.id && !inLine
                            ? 'bg-[#1c1733] border-[#ffd166]/35 text-[#faf6ed]'
                            : framingId === tile.id || inLine
                              ? 'bg-[#ffd166] border-[#231942] text-[#231942]'
                              : 'bg-white border-[#231942] text-[#231942]'
                        }`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {framingId === tile.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                playSoftTap(panX);
                                updateTile(idx, {
                                  mediaZoom: Math.max(1, Number(((tile.mediaZoom ?? 1) - 0.2).toFixed(1))),
                                }, `zoom:${tile.id}`);
                              }}
                              aria-label="Zoom out photo"
                              className="min-w-[36px] min-h-[34px] rounded-md bg-white text-[#231942] border border-[#231942] font-stamp text-sm font-bold"
                            >
                              −
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playPaperSettle(panX);
                                setFramingId(null);
                              }}
                              className="flex-1 min-h-[34px] rounded-md bg-[#231942] text-[#ffd166] text-xs font-bold"
                            >
                              Done
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playSoftTap(panX);
                                updateTile(idx, {
                                  mediaZoom: Math.min(2.4, Number(((tile.mediaZoom ?? 1) + 0.2).toFixed(1))),
                                }, `zoom:${tile.id}`);
                              }}
                              aria-label="Zoom in photo"
                              className="min-w-[36px] min-h-[34px] rounded-md bg-white text-[#231942] border border-[#231942] font-stamp text-sm font-bold"
                            >
                              +
                            </button>
                          </>
                        ) : reviewMode ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setTileStatus(tile, idx, 'done')}
                              aria-pressed={status === 'done'}
                              aria-label={`Mark ${name} done`}
                              className={`flex-1 min-h-[36px] sm:min-h-[32px] rounded-md text-xs font-bold border border-[#231942] inline-flex items-center justify-center gap-0.5 transition-colors ${
                                status === 'done'
                                  ? 'bg-[#46a87e] text-[#14201b]'
                                  : 'bg-[#ebf6ef] text-[#1f6b4b] hover:bg-[#46a87e]/40'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                              <span>Done</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setTileStatus(tile, idx, 'missed')}
                              aria-pressed={status === 'missed'}
                              aria-label={`Mark ${name} did not do`}
                              className={`flex-1 min-h-[36px] sm:min-h-[32px] rounded-md text-xs font-bold border border-[#231942] inline-flex items-center justify-center gap-0.5 transition-colors ${
                                status === 'missed'
                                  ? 'bg-coral-deep text-white'
                                  : 'bg-[#fde9e5] text-[#b32f18] hover:bg-[#f05a3e]/35'
                              }`}
                            >
                              <X className="w-3 h-3" />
                              <span>No</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => triggerUploadFor(tile.id)}
                                aria-label={`Add photo to ${name}`}
                                title="Add/swap photo"
                                className={`min-w-6 min-[400px]:min-w-7 min-h-[36px] sm:min-h-[32px] rounded-md inline-flex items-center justify-center transition-colors ${
                                  isNight && !inLine
                                    ? 'text-[#faf6ed] hover:bg-white/15'
                                    : 'text-[#231942] hover:bg-[#d7ecfa]'
                                }`}
                              >
                                <ImagePlus className="w-3.5 h-3.5" />
                              </button>
                              {ideaId === tile.id && !imgUrl && GOAL_IDEAS.includes(tile.label) && (
                                <button
                                  type="button"
                                  // Takes over from the Idea button, which is gone once the square is filled
                                  autoFocus
                                  onClick={() => suggestIdea(idx, tile)}
                                  aria-label={`Try another idea for goal ${idx + 1}`}
                                  title="Another idea"
                                  className={`min-w-6 min-[400px]:min-w-7 min-h-[36px] sm:min-h-[32px] rounded-md inline-flex items-center justify-center transition-colors ${
                                    isNight && !inLine
                                      ? 'text-[#ffd166] hover:bg-white/15'
                                      : 'text-[#231942] hover:bg-[#ffd166]'
                                  }`}
                                >
                                  <Shuffle className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {imgUrl && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSoftTap(panX);
                                    setFramingId(tile.id);
                                  }}
                                  data-reframe={tile.id}
                                  aria-label={`Reposition photo in ${name}`}
                                  title="Drag to frame photo"
                                  className={`min-w-6 min-[400px]:min-w-7 min-h-[36px] sm:min-h-[32px] rounded-md inline-flex items-center justify-center transition-colors ${
                                    isNight && !inLine
                                      ? 'text-[#faf6ed] hover:bg-white/15'
                                      : 'text-[#231942] hover:bg-[#ffd166]'
                                  }`}
                                >
                                  <Move className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {isUnwritten ? (
                              <button
                                type="button"
                                onClick={() => suggestIdea(idx, tile)}
                                aria-label={`Suggest an idea for goal ${idx + 1}`}
                                className={`min-h-[34px] sm:min-h-[30px] px-1.5 min-[400px]:px-2 rounded-md text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                                  isNight
                                    ? 'text-[#ffd166] hover:bg-white/15'
                                    : 'text-[#231942] hover:bg-[#ffd166]'
                                }`}
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Idea</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setTileStatus(tile, idx, 'done')}
                                aria-pressed={status === 'done'}
                                aria-label={status === 'done' ? `Unstamp ${name}` : `Stamp ${name} complete`}
                                title={status === 'done' ? 'Clear Done' : 'Mark Done'}
                                className={`min-h-[34px] sm:min-h-[30px] px-1.5 min-[400px]:px-2 rounded-md text-xs font-bold border transition-colors ${
                                  status === 'done'
                                    ? 'bg-[#46a87e] text-[#14201b] border-[#231942]'
                                    : status === 'missed'
                                      ? 'bg-coral-deep text-white border-[#231942]'
                                      : isNight && !inLine
                                        ? 'bg-[#2c254d] text-[#faf6ed] border-[#ffd166]/45 hover:bg-[#ffd166] hover:text-[#1b1730]'
                                        : 'bg-[#f8f6f0] text-[#231942] border-[#231942] hover:bg-[#ffd166]'
                                }`}
                              >
                                {status === 'done' ? 'Done' : status === 'missed' ? 'No' : 'Done?'}
                              </button>
                            )}

                            <button
                              type="button"
                              data-flip={`front:${tile.id}`}
                              onClick={() => toggleFlip(tile.id, panX)}
                              aria-label={`Flip ${name}`}
                              title="Flip to see note & tags"
                              className={`min-w-6 min-[400px]:min-w-7 min-h-[36px] sm:min-h-[32px] rounded-md inline-flex items-center justify-center transition-colors ${
                                isNight && !inLine
                                  ? 'text-[#faf6ed] hover:bg-white/15'
                                  : 'text-[#231942] hover:bg-[#ffd166]'
                              }`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* BACK: Goal Title + Meaning + Word Tagging + Journal Reflection */}
                    <div
                      inert={!isFlipped}
                      className={`flip-face flip-face-back absolute inset-0 rounded-xl border-2 p-2 sm:p-2.5 flex flex-col gap-1.5 overflow-y-auto no-scrollbar ${
                        isNight
                          ? 'bg-[#2a2347] text-[#faf6ed] border-[#ffd166] shadow-[3px_3px_0_#0b0814]'
                          : 'bg-[#ffd166] text-[#231942] border-[#231942] shadow-[3px_3px_0_#231942]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 shrink-0">
                        <span className="font-stamp text-[11px] font-semibold">
                          Goal {idx + 1}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              playSoftTap(panX);
                              updateTile(idx, { stampStyle: tile.stampStyle === 'ink' ? 'wax' : 'ink' });
                            }}
                            aria-label={`Badge style: ${tile.stampStyle === 'wax' ? 'YAY' : 'DONE'}. Switch badge style`}
                            className="w-7 h-7 rounded-full text-xs font-bold hover:bg-black/10"
                            title={`Badge style: ${tile.stampStyle === 'wax' ? 'YAY! ★' : 'DONE ✓'}`}
                          >
                            {tile.stampStyle === 'wax' ? '★' : '◎'}
                          </button>
                          <button
                            type="button"
                            data-flip={`back:${tile.id}`}
                            onClick={() => toggleFlip(tile.id, panX)}
                            aria-label={`Flip back ${name}`}
                            className="w-7 h-7 rounded-full hover:bg-black/10 inline-flex items-center justify-center"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <GrowingTitle
                        value={tile.label}
                        onChange={(label) => updateTile(idx, { label }, `label:${tile.id}`)}
                        maxLength={TEXT_LIMITS.goalLabel}
                        label={`Goal ${idx + 1} title`}
                        placeholder="Goal title…"
                        className={`shrink-0 max-h-[46px] overflow-y-auto no-scrollbar rounded border px-2 py-1 text-[13px] leading-[18px] font-bold ${
                          isNight
                            ? 'bg-[#1a1530] text-[#faf6ed] border-[#ffd166]/45 focus-within:border-[#ffd166]'
                            : 'bg-white/85 text-[#231942] border-[#231942]/40 focus-within:border-[#231942]'
                        }`}
                      />

                      <textarea
                        value={tile.backNote}
                        onChange={(e) => updateTile(idx, { backNote: e.target.value }, `note:${tile.id}`)}
                        maxLength={TEXT_LIMITS.goalNote}
                        placeholder="What does it mean?"
                        aria-label={`Goal ${idx + 1} meaning`}
                        className={`flex-1 min-h-[36px] sm:min-h-[42px] w-full resize-none rounded border px-2 py-1.5 text-xs leading-snug focus:outline-none ${
                          isNight
                            ? 'bg-[#1a1530] text-[#faf6ed] border-[#ffd166]/35 placeholder:text-[#9c92b8] focus:border-[#ffd166]'
                            : 'bg-white/80 text-[#231942] border-[#231942]/30 placeholder:text-[#5a5075] focus:border-[#231942]'
                        }`}
                      />

                      {/* Link to Mind-Map Words */}
                      {words.length > 0 && (
                        <div className="flex sm:flex-wrap gap-1 shrink-0 max-sm:overflow-x-auto no-scrollbar">
                          {words.map((w) => {
                            const selected = tile.wordIds.includes(w.id);
                            return (
                              <button
                                key={w.id}
                                type="button"
                                onClick={() => toggleWordTag(idx, tile, w.id)}
                                aria-pressed={selected}
                                style={selected ? { backgroundColor: w.color } : undefined}
                                className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold border border-[#231942] transition-colors ${
                                  selected ? 'text-[#231942]' : 'bg-white/80 text-[#4a4166]'
                                }`}
                              >
                                {selected ? `✓ ${w.text}` : `+ ${w.text}`}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Status pills */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setTileStatus(tile, idx, 'done')}
                          aria-pressed={status === 'done'}
                          className={`flex-1 min-h-[26px] rounded text-[11px] font-bold border border-[#231942] ${
                            status === 'done' ? 'bg-[#46a87e] text-[#14201b]' : 'bg-white/85 text-[#1f6b4b]'
                          }`}
                        >
                          ✓ Done
                        </button>
                        <button
                          type="button"
                          onClick={() => setTileStatus(tile, idx, 'missed')}
                          aria-pressed={status === 'missed'}
                          className={`flex-1 min-h-[26px] rounded text-[11px] font-bold border border-[#231942] ${
                            status === 'missed' ? 'bg-coral-deep text-white' : 'bg-white/85 text-[#b32f18]'
                          }`}
                        >
                          × Didn&apos;t
                        </button>
                      </div>

                      {/* Completion Journal Shortcut */}
                      <div className="flex items-center justify-between gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playSoftTap(panX);
                            onEditJournal(tile);
                          }}
                          className="text-[11px] font-bold inline-flex items-center gap-1 hover:underline"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>{tile.completionJournal?.entry ? 'Edit reflection' : 'Journal note'}</span>
                        </button>

                        {imgUrl ? (
                          <button
                            type="button"
                            onClick={() => {
                              playSoftTap(panX);
                              onRemoveTilePhoto(tile.id);
                            }}
                            aria-label="Remove tile photo"
                            className={`text-[11px] font-bold inline-flex items-center gap-1 hover:underline ${isNight ? 'text-[#ff9d8a]' : 'text-[#9a1b21]'}`}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Clear</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => triggerUploadFor(tile.id)}
                            className="text-[11px] font-bold underline underline-offset-2"
                          >
                            + Photo
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

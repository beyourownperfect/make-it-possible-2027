// Main interactive 2027 tactile wall canvas:
// - 4 switchable tactile surfaces (Emerald Baize, Corkboard, Sunlit Linen, Midnight Paper)
// - Renameable themed chapter/zone mats
// - Mode-aware controls for effortless desktop + 360px mobile ergonomics:
//   Move (drag, tilt, resize, keyboard arrows), Twine (connect/pluck/cut), Doodle (pencil/highlighter/eraser), Pan
// - Paste images directly from clipboard (Ctrl/Cmd+V) or drag-drop onto the wall!
// - Full Undo/Redo stack + subtle floating selection toolbar

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Eraser,
  Highlighter,
  Link2,
  Move,
  PenLine,
  RotateCcw,
  RotateCw,
  Trash2,
  ZoomIn,
  ZoomOut,
  Hand,
  Maximize2,
  ArrowUp,
  ArrowDown,
  Pin,
  X,
} from 'lucide-react';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  type BoardItem,
  type BoardState,
  type DoodleStroke,
  type FastenerKind,
  type PolaroidItem,
  makeId,
} from '../../domain/board';
import { Fastener } from '../fasteners/Fastener';
import { FASTENER_OPTIONS } from '../fasteners/fastenerOptions';
import { TwineLayer } from '../twine/TwineLayer';
import { StringLights } from './StringLights';
import { DoodleCanvas, type DoodleTool } from '../doodles/DoodleCanvas';
import { PolaroidCard } from '../items/PolaroidCard';
import {
  PaperPocket,
  QuoteClipping,
  RitualCard,
  SwatchStrip,
  TicketStub,
  WordCenterpiece,
} from '../items/BoardItemCards';
import {
  playPaperLift,
  playPaperSettle,
  playPaperclipSnap,
  playPinPopIn,
  playPinPullOut,
  playSoftTap,
  playTapeTear,
  playTwinePluck,
  playWaxPress,
} from '../../audio/foley';

export type BoardMode = 'move' | 'twine' | 'doodle' | 'pan';

interface BoardCanvasProps {
  board: BoardState;
  mediaUrls: Record<string, string>;
  mode: BoardMode;
  lightsOn: boolean;
  onModeChange: (mode: BoardMode) => void;
  onCommitBoard: (next: BoardState, recordUndo?: boolean) => void;
  onUploadPhotoToItem: (itemId: string, file: File) => void;
  onDropNewPhoto: (file: File, x: number, y: number) => void;
  onNotify: (msg: string) => void;
}

const DOODLE_COLORS = ['#231942', '#f05a3e', '#2d63e2', '#ffd166', '#46a87e', '#f5b8d0'];

function playFastenerSound(kind: FastenerKind, panX: number): void {
  if (kind === 'none') playPinPullOut(panX);
  else if (kind.startsWith('tape-')) playTapeTear(panX);
  else if (kind === 'paperclip') playPaperclipSnap(panX);
  else if (kind.startsWith('wax-')) playWaxPress(panX);
  else playPinPopIn(panX);
}

export function BoardCanvas({
  board,
  mediaUrls,
  mode,
  lightsOn,
  onModeChange,
  onCommitBoard,
  onUploadPhotoToItem,
  onDropNewPhoto,
  onNotify,
}: BoardCanvasProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(0.76);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [twineFromId, setTwineFromId] = useState<string | null>(null);
  const [twineColor, setTwineColor] = useState<'crimson' | 'gold' | 'linen' | 'pine'>('gold');
  const [doodleTool, setDoodleTool] = useState<DoodleTool>('pencil');
  const [doodleColor, setDoodleColor] = useState<string>('#f3e5c8');
  const [showFastenerPicker, setShowFastenerPicker] = useState(false);

  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const resizeRef = useRef<{
    id: string;
    startX: number;
    origWidth: number;
  } | null>(null);

  const panRef = useRef<{
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  // Auto-fit zoom cleanly to container width on first load
  const fitBoard = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const availW = Math.max(300, el.clientWidth - 28);
    const next = Math.max(0.28, Math.min(1.05, Number((availW / BOARD_WIDTH).toFixed(2))));
    setZoom(next);
  }, []);

  useEffect(() => {
    fitBoard();
    const onResize = () => {
      if (window.innerWidth < 768) fitBoard();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitBoard]);

  // Reset twine anchor when leaving twine mode
  useEffect(() => {
    if (mode !== 'twine') setTwineFromId(null);
  }, [mode]);

  // Set default doodle color contrast nicely when switching Edition
  useEffect(() => {
    setDoodleColor(board.surface === 'night' ? '#ffd166' : '#231942');
  }, [board.surface]);

  const selectedItem = board.items.find((i) => i.id === selectedId) ?? null;

  const updateItem = useCallback(
    (id: string, patch: Partial<BoardItem>, recordUndo = false) => {
      const nextItems = board.items.map((it) =>
        it.id === id ? ({ ...it, ...patch } as BoardItem) : it,
      );
      onCommitBoard({ ...board, items: nextItems }, recordUndo);
    },
    [board, onCommitBoard],
  );

  // Keyboard nudge & rotation accessibility for selected item
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!selectedItem) return;

      const step = e.shiftKey ? 24 : 8;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updateItem(selectedItem.id, { x: selectedItem.x - step }, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updateItem(selectedItem.id, { x: selectedItem.x + step }, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateItem(selectedItem.id, { y: selectedItem.y - step }, true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateItem(selectedItem.id, { y: selectedItem.y + step }, true);
      } else if (e.key === '[') {
        e.preventDefault();
        updateItem(selectedItem.id, { rotation: Math.max(-35, selectedItem.rotation - 2) }, true);
      } else if (e.key === ']') {
        e.preventDefault();
        updateItem(selectedItem.id, { rotation: Math.min(35, selectedItem.rotation + 2) }, true);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        updateItem(selectedItem.id, { width: Math.max(120, selectedItem.width - 20) }, true);
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        updateItem(selectedItem.id, { width: Math.min(560, selectedItem.width + 20) }, true);
      } else if (e.key === 'Escape') {
        setSelectedId(null);
        setShowFastenerPicker(false);
        setTwineFromId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedItem, updateItem]);

  const bringToFront = (id: string) => {
    const maxZ = board.items.reduce((m, i) => Math.max(m, i.zIndex), 1);
    updateItem(id, { zIndex: maxZ + 1 }, false);
  };

  const sendBackward = (id: string) => {
    const minZ = board.items.reduce((m, i) => Math.min(m, i.zIndex), 1);
    updateItem(id, { zIndex: Math.max(1, minZ - 1) }, true);
  };

  const handleItemPointerDown = (e: React.PointerEvent, item: BoardItem) => {
    const panX = Math.max(0, Math.min(1, (item.x + item.width * 0.5) / BOARD_WIDTH));

    if (mode === 'twine') {
      e.stopPropagation();
      if (!twineFromId) {
        setTwineFromId(item.id);
        playPinPopIn(panX);
        onNotify('Now tap a second pinned item to stretch twine.');
      } else if (twineFromId === item.id) {
        setTwineFromId(null);
        playSoftTap(panX);
      } else {
        const exists = board.twines.some(
          (t) =>
            (t.fromId === twineFromId && t.toId === item.id) ||
            (t.fromId === item.id && t.toId === twineFromId),
        );
        if (!exists) {
          onCommitBoard(
            {
              ...board,
              twines: [
                ...board.twines,
                { id: makeId('twine'), fromId: twineFromId, toId: item.id, color: twineColor },
              ],
            },
            true,
          );
          playTwinePluck(220, panX);
        }
        setTwineFromId(null);
      }
      return;
    }

    if (mode !== 'move') return;
    e.stopPropagation();
    setSelectedId(item.id);
    setShowFastenerPicker(false);
    const target = e.currentTarget as HTMLElement;
    if (typeof target.setPointerCapture === 'function') {
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic/unsupported events
      }
    }
    playPaperLift(panX);
    bringToFront(item.id);
    dragRef.current = {
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
      moved: false,
    };
  };

  const handleItemPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / zoom;
    const dy = (e.clientY - d.startY) / zoom;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) d.moved = true;
    const nx = Math.max(-40, Math.min(BOARD_WIDTH - 80, Math.round(d.origX + dx)));
    const ny = Math.max(-20, Math.min(BOARD_HEIGHT - 60, Math.round(d.origY + dy)));
    updateItem(d.id, { x: nx, y: ny }, false);
  };

  const handleResizePointerDown = (e: React.PointerEvent, item: BoardItem) => {
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    if (typeof target.setPointerCapture === 'function') {
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    playSoftTap((item.x + item.width * 0.5) / BOARD_WIDTH);
    resizeRef.current = {
      id: item.id,
      startX: e.clientX,
      origWidth: item.width,
    };
  };

  const handleResizePointerMove = (e: React.PointerEvent) => {
    const r = resizeRef.current;
    if (!r) return;
    e.stopPropagation();
    const dx = (e.clientX - r.startX) / zoom;
    const nextW = Math.max(120, Math.min(560, Math.round(r.origWidth + dx)));
    updateItem(r.id, { width: nextW }, false);
  };

  const handleResizePointerUp = (e: React.PointerEvent) => {
    const r = resizeRef.current;
    if (!r) return;
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    if (typeof target.releasePointerCapture === 'function') {
      try {
        target.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    resizeRef.current = null;
    playPaperSettle();
    onCommitBoard({ ...board }, true);
  };

  const handleItemPointerUp = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const target = e.currentTarget as HTMLElement;
    if (typeof target.releasePointerCapture === 'function') {
      try {
        target.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    dragRef.current = null;
    if (d.moved) {
      const it = board.items.find((x) => x.id === d.id);
      const panX = it ? (it.x + it.width * 0.5) / BOARD_WIDTH : 0.5;
      playPaperSettle(panX);
      onCommitBoard({ ...board }, true);
    }
  };

  const handleBoardDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(20, Math.min(BOARD_WIDTH - 260, Math.round((e.clientX - rect.left) / zoom - 110)));
    const y = Math.max(20, Math.min(BOARD_HEIGHT - 280, Math.round((e.clientY - rect.top) / zoom - 100)));
    onDropNewPhoto(file, x, y);
  };

  const handlePanStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'pan') return;
    const el = viewportRef.current;
    if (!el) return;
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
  };

  const handlePanMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = panRef.current;
    const el = viewportRef.current;
    if (!p || !el) return;
    el.scrollLeft = p.scrollLeft - (e.clientX - p.startX);
    el.scrollTop = p.scrollTop - (e.clientY - p.startY);
  };

  const handlePanEnd = () => {
    panRef.current = null;
  };

  const cycleFastener = (item: BoardItem) => {
    const order = FASTENER_OPTIONS.map((f) => f.id);
    const idx = order.indexOf(item.fastener);
    const next = order[(idx + 1) % order.length] ?? 'pin-brass';
    playFastenerSound(next, (item.x + item.width * 0.5) / BOARD_WIDTH);
    updateItem(item.id, { fastener: next }, true);
  };

  const handleDeleteItem = (id: string) => {
    const removed = board.items.find((i) => i.id === id);
    playPinPullOut();
    onCommitBoard(
      {
        ...board,
        items: board.items.filter((i) => i.id !== id),
        twines: board.twines.filter((t) => t.fromId !== id && t.toId !== id),
      },
      true,
    );
    setSelectedId(null);
    setShowFastenerPicker(false);
    if (removed) onNotify('Removed item. Press Ctrl/Cmd+Z (or Undo) to bring it back.');
  };

  const handleDeleteTwine = (id: string) => {
    onCommitBoard({ ...board, twines: board.twines.filter((t) => t.id !== id) }, true);
  };

  const handleDoodlesChange = (nextStrokes: DoodleStroke[]) => {
    onCommitBoard({ ...board, doodles: nextStrokes }, true);
  };

  const handleCopyHex = (hex: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(hex).catch(() => {});
    }
    onNotify(`Copied ${hex.toUpperCase()}`);
  };

  const modes: Array<{ id: BoardMode; label: string; icon: typeof Move }> = [
    { id: 'move', label: 'Arrange', icon: Move },
    { id: 'twine', label: 'Twine', icon: Link2 },
    { id: 'doodle', label: 'Doodle', icon: PenLine },
    { id: 'pan', label: 'Pan', icon: Hand },
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Calm Mode & Zoom Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b"
        style={{
          background: 'var(--surface-chrome)',
          borderColor: 'var(--surface-chrome-border)',
        }}
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          {modes.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  playSoftTap();
                  onModeChange(m.id);
                }}
                aria-pressed={active}
                className="min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                style={{
                  background: active ? 'var(--surface-pill-active)' : 'var(--surface-pill-bg)',
                  color: active ? 'var(--surface-pill-active-text)' : 'var(--surface-chrome-text)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}

          {mode === 'twine' && (
            <div className="flex items-center gap-1.5 ml-2 pl-2 border-l border-current/20">
              {(['crimson', 'gold', 'linen', 'pine'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setTwineColor(c);
                  }}
                  aria-label={`${c} twine thread`}
                  className={`w-6 h-6 rounded-full border-2 ${
                    twineColor === c ? 'border-white scale-110' : 'border-transparent opacity-75'
                  }`}
                  style={{
                    backgroundColor:
                      c === 'crimson'
                        ? '#b52831'
                        : c === 'gold'
                          ? '#d8ab4a'
                          : c === 'linen'
                            ? '#efe2c7'
                            : '#4a8563',
                  }}
                />
              ))}
              <span className="text-[11px] opacity-80 hidden md:inline ml-1">
                {twineFromId ? 'Tap 2nd item' : 'Tap 2 items · × to snip'}
              </span>
            </div>
          )}

          {mode === 'doodle' && (
            <div className="flex items-center gap-1 ml-2 pl-2 border-l border-current/20">
              {([
                { id: 'pencil' as const, icon: PenLine, label: 'Pencil' },
                { id: 'highlighter' as const, icon: Highlighter, label: 'Highlight' },
                { id: 'eraser' as const, icon: Eraser, label: 'Eraser' },
              ]).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-label={t.label}
                    onClick={() => {
                      playSoftTap();
                      setDoodleTool(t.id);
                    }}
                    className={`w-9 h-9 rounded-lg inline-flex items-center justify-center ${
                      doodleTool === t.id ? 'bg-[#961e26] text-[#fbf3e2]' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
              {doodleTool !== 'eraser' && (
                <div className="flex items-center gap-1 ml-1">
                  {DOODLE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        playSoftTap();
                        setDoodleColor(hex);
                      }}
                      aria-label={`Doodle color ${hex}`}
                      className={`w-5 h-5 rounded-full border ${
                        doodleColor === hex ? 'border-white scale-110 ring-1 ring-black' : 'border-black/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              )}
              {board.doodles.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    handleDoodlesChange([]);
                  }}
                  className="text-[11px] font-medium px-2 py-1 rounded hover:bg-black/15 ml-1"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              setZoom((z) => Math.max(0.28, Number((z - 0.1).toFixed(2))));
            }}
            aria-label="Zoom out"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center hover:bg-white/10"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-stamp text-xs w-11 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              setZoom((z) => Math.min(1.35, Number((z + 0.1).toFixed(2))));
            }}
            aria-label="Zoom in"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center hover:bg-white/10"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              fitBoard();
            }}
            aria-label="Fit board to view"
            title="Fit board"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center hover:bg-white/10"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable open editorial studio viewport */}
      <div
        ref={viewportRef}
        className={`relative flex-1 overflow-auto p-3 sm:p-6 ${
          mode === 'pan' ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
        style={{ background: 'var(--surface-backdrop)' }}
        onPointerDown={handlePanStart}
        onPointerMove={handlePanMove}
        onPointerUp={handlePanEnd}
        onPointerLeave={handlePanEnd}
        onClick={() => {
          setSelectedId(null);
          setShowFastenerPicker(false);
        }}
      >
        {/* Scaled wrapper keeps scrollbars exact */}
        <div
          className="mx-auto relative"
          style={{
            width: `${Math.round(BOARD_WIDTH * zoom) + 8}px`,
            height: `${Math.round(BOARD_HEIGHT * zoom) + 8}px`,
          }}
        >
          {/* Crisp editorial broadsheet frame (zero heavy wood border!) */}
          <div
            className="rounded-xl origin-top-left border-[2.5px] border-[#231942] shadow-[6px_6px_0_#231942] overflow-hidden"
            style={{
              width: `${BOARD_WIDTH}px`,
              height: `${BOARD_HEIGHT}px`,
              transform: `scale(${zoom})`,
            }}
          >
            <div
              data-surface={board.surface}
              className="board-surface relative overflow-hidden"
              style={{ width: `${BOARD_WIDTH}px`, height: `${BOARD_HEIGHT}px` }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleBoardDrop}
            >
              {/* Festive Indie String Lights */}
              <div className="pointer-events-none absolute top-0 inset-x-0 z-20">
                <StringLights on={lightsOn} isNight={!lightsOn || board.surface === 'night'} />
              </div>

              {/* Crisp magazine issue corner marks */}
              <div className="pointer-events-none absolute top-14 right-5 font-stamp text-[11px] font-bold tracking-[0.2em] opacity-40">
                MAKE IT POSSIBLE · VOL. 2027
              </div>

              {/* Chapter / Section Cards */}
              {board.showZones &&
                board.zones.map((zone) => (
                  <div
                    key={zone.id}
                    className="absolute rounded-2xl border-2 border-dashed p-3 transition-colors"
                    style={{
                      left: zone.x,
                      top: zone.y,
                      width: zone.width,
                      height: zone.height,
                      background: 'var(--surface-zone-bg)',
                      borderColor: 'var(--surface-zone-border)',
                    }}
                  >
                    <input
                      type="text"
                      value={zone.label}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const nextZones = board.zones.map((z) =>
                          z.id === zone.id ? { ...z, label: e.target.value } : z,
                        );
                        onCommitBoard({ ...board, zones: nextZones }, false);
                      }}
                      aria-label={`Chapter label ${zone.label}`}
                      className="rounded-md px-2.5 py-1 font-stamp text-[11px] uppercase tracking-[0.18em] font-bold focus:outline-none w-52"
                      style={{
                        background: 'var(--surface-zone-chip-bg)',
                        color: 'var(--surface-zone-chip-text)',
                      }}
                    />
                  </div>
                ))}

              {/* Catenary Twine Connectors */}
              <TwineLayer
                items={board.items}
                twines={board.twines}
                boardWidth={BOARD_WIDTH}
                boardHeight={BOARD_HEIGHT}
                connectMode={mode === 'twine'}
                onDeleteTwine={handleDeleteTwine}
              />

              {/* Board Items */}
              {board.items.map((item) => {
                const isSelected = selectedId === item.id;
                const isTwineAnchor = twineFromId === item.id;
                const panX = Math.max(0, Math.min(1, (item.x + item.width * 0.5) / BOARD_WIDTH));

                return (
                  <motion.div
                    key={item.id}
                    initial={false}
                    animate={{
                      rotate: item.rotation,
                      scale: isSelected ? 1.018 : 1,
                    }}
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    style={{
                      position: 'absolute',
                      left: item.x,
                      top: item.y,
                      width: item.width,
                      zIndex: item.zIndex + (isSelected ? 30 : 0),
                      touchAction: mode === 'move' ? 'none' : 'auto',
                    }}
                    className={`group select-none ${
                      mode === 'move' ? 'cursor-grab active:cursor-grabbing' : mode === 'twine' ? 'cursor-crosshair' : ''
                    } ${isTwineAnchor ? 'ring-2 ring-[#e7c275] rounded-lg ring-offset-4 ring-offset-transparent' : ''} ${
                      isSelected && mode === 'move' ? 'ring-2 ring-[#f05a3e]/90 rounded-[6px]' : ''
                    }`}
                    onPointerDown={(e) => handleItemPointerDown(e, item)}
                    onPointerMove={handleItemPointerMove}
                    onPointerUp={handleItemPointerUp}
                    onPointerCancel={handleItemPointerUp}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (mode === 'move') setSelectedId(item.id);
                    }}
                  >
                    {/* Unmistakable corner Remove × button (visible on hover or when selected) */}
                    {mode === 'move' && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteItem(item.id);
                        }}
                        aria-label={`Remove ${item.kind} card`}
                        title="Remove from board"
                        className={`absolute -top-3.5 -right-3.5 z-30 w-8 h-8 rounded-full bg-[#f05a3e] text-white border-2 border-[#231942] shadow-[2px_2px_0_#231942] inline-flex items-center justify-center transition-opacity hover:scale-105 ${
                          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                        }`}
                      >
                        <X className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    )}

                    {/* Corner drag-to-resize handle when selected in Arrange mode */}
                    {isSelected && mode === 'move' && (
                      <div
                        role="slider"
                        aria-label={`Resize ${item.kind} card`}
                        aria-valuemin={120}
                        aria-valuemax={560}
                        aria-valuenow={Math.round(item.width)}
                        title="Drag to resize"
                        onPointerDown={(e) => handleResizePointerDown(e, item)}
                        onPointerMove={handleResizePointerMove}
                        onPointerUp={handleResizePointerUp}
                        onPointerCancel={handleResizePointerUp}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute -bottom-3 -right-3 z-30 w-7 h-7 rounded-full bg-[#ffd166] text-[#231942] border-2 border-[#231942] shadow-[2px_2px_0_#231942] flex items-center justify-center cursor-nwse-resize touch-none font-stamp text-[11px] font-bold hover:scale-110 transition-transform"
                      >
                        ↘
                      </div>
                    )}

                    <Fastener
                      kind={item.fastener}
                      onClick={() => cycleFastener(item)}
                      title="Tap to swap magnet, tape or sticker"
                    />

                    {item.kind === 'word' && (
                      <WordCenterpiece
                        item={item}
                        onUpdate={(patch) => updateItem(item.id, patch, false)}
                      />
                    )}
                    {item.kind === 'polaroid' && (
                      <PolaroidCard
                        item={item as PolaroidItem}
                        imageUrl={item.mediaId ? (mediaUrls[item.mediaId] ?? null) : null}
                        panX={panX}
                        selected={isSelected}
                        onUpdate={(patch) => updateItem(item.id, patch, false)}
                        onUploadFile={(file) => onUploadPhotoToItem(item.id, file)}
                      />
                    )}
                    {item.kind === 'quote' && (
                      <QuoteClipping
                        item={item}
                        onUpdate={(patch) => updateItem(item.id, patch, false)}
                      />
                    )}
                    {item.kind === 'swatch' && (
                      <SwatchStrip
                        item={item}
                        panX={panX}
                        onUpdate={(patch) => updateItem(item.id, patch, false)}
                        onCopyHex={handleCopyHex}
                      />
                    )}
                    {item.kind === 'ticket' && (
                      <TicketStub
                        item={item}
                        onUpdate={(patch) => updateItem(item.id, patch, false)}
                      />
                    )}
                    {item.kind === 'pocket' && (
                      <PaperPocket
                        item={item}
                        panX={panX}
                        onUpdate={(patch) => updateItem(item.id, patch, false)}
                      />
                    )}
                    {item.kind === 'ritual' && (
                      <RitualCard
                        item={item}
                        panX={panX}
                        onUpdate={(patch) => updateItem(item.id, patch, false)}
                      />
                    )}
                  </motion.div>
                );
              })}

              {/* Freehand Board Doodle Layer */}
              <DoodleCanvas
                width={BOARD_WIDTH}
                height={BOARD_HEIGHT}
                strokes={board.doodles}
                active={mode === 'doodle'}
                tool={doodleTool}
                color={doodleColor}
                onChange={handleDoodlesChange}
                className="absolute inset-0 z-40"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Selected Item Contextual Action Bar */}
      {selectedItem && mode === 'move' && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-24px)] rounded-2xl bg-white text-[#231942] border-2 border-[#231942] shadow-[4px_4px_0_#231942] px-2.5 py-1.5 flex items-center gap-1 overflow-x-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              updateItem(selectedItem.id, { rotation: Math.max(-35, selectedItem.rotation - 3) }, true);
            }}
            aria-label="Tilt left"
            className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-black/10 inline-flex items-center justify-center"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              updateItem(selectedItem.id, { rotation: Math.min(35, selectedItem.rotation + 3) }, true);
            }}
            aria-label="Tilt right"
            className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-black/10 inline-flex items-center justify-center"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              updateItem(
                selectedItem.id,
                { width: Math.max(120, selectedItem.width - 24) },
                true,
              );
            }}
            aria-label="Decrease pin size"
            title="Smaller (-)"
            className="min-w-[38px] min-h-[40px] rounded-lg hover:bg-black/10 inline-flex items-center justify-center font-stamp text-base font-bold"
          >
            −
          </button>
          <span className="font-stamp text-[11px] font-bold w-11 text-center text-[#5a5075]">
            {Math.round(selectedItem.width)}px
          </span>
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              updateItem(
                selectedItem.id,
                { width: Math.min(560, selectedItem.width + 24) },
                true,
              );
            }}
            aria-label="Increase pin size"
            title="Larger (+)"
            className="min-w-[38px] min-h-[40px] rounded-lg hover:bg-black/10 inline-flex items-center justify-center font-stamp text-base font-bold"
          >
            +
          </button>
          <span className="w-px h-5 bg-[#231942]/20 mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              setShowFastenerPicker((v) => !v);
            }}
            aria-label="Choose fastener"
            className={`min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-semibold ${
              showFastenerPicker ? 'bg-[#1e4a38] text-[#fbf3e2]' : 'hover:bg-black/10'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span>Pin/Tape</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              bringToFront(selectedItem.id);
            }}
            aria-label="Bring forward"
            className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-black/10 inline-flex items-center justify-center"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              sendBackward(selectedItem.id);
            }}
            aria-label="Send back"
            className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-black/10 inline-flex items-center justify-center"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteItem(selectedItem.id)}
            aria-label="Remove item"
            className="min-h-[40px] px-2.5 rounded-lg text-[#f05a3e] hover:bg-[#f05a3e]/10 inline-flex items-center gap-1 text-xs font-bold"
          >
            <Trash2 className="w-4 h-4" />
            <span>Remove</span>
          </button>
        </div>
      )}

      {/* Fastener Swatch Picker Popover */}
      {selectedItem && showFastenerPicker && (
        <div
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[min(360px,calc(100vw-24px))] rounded-2xl bg-white text-[#231942] border-2 border-[#231942] shadow-[5px_5px_0_#231942] p-3"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
            {FASTENER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playFastenerSound(
                    opt.id,
                    (selectedItem.x + selectedItem.width * 0.5) / BOARD_WIDTH,
                  );
                  updateItem(selectedItem.id, { fastener: opt.id }, true);
                  setShowFastenerPicker(false);
                }}
                className={`flex flex-col items-center gap-1 p-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                  selectedItem.fastener === opt.id ? 'bg-[#1e4a38] text-[#fbf3e2]' : 'hover:bg-black/10'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full border border-black/20"
                  style={{ backgroundColor: opt.color }}
                />
                <span className="leading-tight text-center">{opt.label.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

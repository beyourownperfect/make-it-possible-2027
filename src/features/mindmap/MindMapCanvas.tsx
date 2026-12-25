// Clean, empty dotted-grid Mind Map centered on "Vision Board 2027".
// Drop in life-area Words (Health, Wealth, Relationship, Creativity, or custom),
// resize them freely, pull out curved strings to "things to keep in mind" notes,
// move everything around, and click goal counts to jump straight to tagged Vision Board photos!

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Maximize2, Plus, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  MINDMAP_HEIGHT,
  MINDMAP_WIDTH,
  type MindMapNode,
  type MindMapState,
} from '../../domain/board';
import { StringLights } from '../board/StringLights';
import {
  playPaperLift,
  playPaperSettle,
  playPinPopIn,
  playPinPullOut,
  playSoftTap,
  playTwinePluck,
} from '../../audio/foley';

const WORD_SUGGESTIONS = [
  { label: 'Health', color: '#46a87e' },
  { label: 'Wealth', color: '#ffd166' },
  { label: 'Relationship', color: '#f5b8d0' },
  { label: 'Creativity', color: '#55a6e0' },
];

const PALETTE = ['#46a87e', '#ffd166', '#f5b8d0', '#55a6e0', '#f05a3e', '#a9def9'];

interface MindMapCanvasProps {
  mindMap: MindMapState;
  goalCountsByWord: Record<string, number>;
  lightsOn: boolean;
  isNight: boolean;
  onChange: (next: MindMapState, recordUndo?: boolean) => void;
  onAddWord: (word: string, color: string) => void;
  onRemoveWord: (wordId: string, label: string) => void;
  onAddNote: (parentId: string, parentLabel: string) => void;
  onJumpToWordGoals: (wordId: string) => void;
  onNotify: (msg: string) => void;
}

function getNodeCenter(node: MindMapNode): { x: number; y: number } {
  const baseW = node.kind === 'root' ? 270 : node.kind === 'category' ? 164 : 184;
  const baseH = node.kind === 'root' ? 84 : node.kind === 'category' ? 68 : 76;
  return {
    x: node.x + (baseW * node.scale) * 0.5,
    y: node.y + (baseH * node.scale) * 0.5,
  };
}

export function MindMapCanvas({
  mindMap,
  goalCountsByWord,
  lightsOn,
  isNight,
  onChange,
  onAddWord,
  onRemoveWord,
  onAddNote,
  onJumpToWordGoals,
  onNotify,
}: MindMapCanvasProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(0.78);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pluckedEdgeId, setPluckedEdgeId] = useState<string | null>(null);
  const [customWord, setCustomWord] = useState('');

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
    origScale: number;
  } | null>(null);

  const fitCanvas = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const availW = Math.max(300, el.clientWidth - 28);
    const next = Math.max(0.32, Math.min(1.0, Number((availW / MINDMAP_WIDTH).toFixed(2))));
    setZoom(next);
  }, []);

  useEffect(() => {
    fitCanvas();
    const onResize = () => {
      if (window.innerWidth < 768) fitCanvas();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitCanvas]);

  const existingWordLabels = new Set(
    mindMap.nodes
      .filter((n) => n.kind === 'category')
      .map((n) => n.text.trim().toLowerCase()),
  );

  const availableSuggestions = WORD_SUGGESTIONS.filter(
    (s) => !existingWordLabels.has(s.label.toLowerCase()),
  );

  const updateNode = (id: string, patch: Partial<MindMapNode>, recordUndo = false) => {
    onChange(
      {
        ...mindMap,
        nodes: mindMap.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      },
      recordUndo,
    );
  };

  const handleAddCustomWord = () => {
    const clean = customWord.trim();
    if (!clean) return;
    if (existingWordLabels.has(clean.toLowerCase())) {
      onNotify(`"${clean}" is already on your mind map.`);
      return;
    }
    const color = PALETTE[mindMap.nodes.length % PALETTE.length] ?? '#2d63e2';
    onAddWord(clean, color);
    setCustomWord('');
  };

  const handleRemoveNode = (node: MindMapNode) => {
    if (node.kind === 'root') return;
    if (node.kind === 'category') {
      onRemoveWord(node.id, node.text);
      setSelectedId(null);
      return;
    }
    playPinPullOut();
    onChange(
      {
        nodes: mindMap.nodes.filter((n) => n.id !== node.id),
        edges: mindMap.edges.filter((e) => e.fromId !== node.id && e.toId !== node.id),
      },
      true,
    );
    setSelectedId(null);
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: MindMapNode) => {
    e.stopPropagation();
    setSelectedId(node.id);
    const target = e.currentTarget as HTMLElement;
    if (typeof target.setPointerCapture === 'function') {
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    playPaperLift(node.x / MINDMAP_WIDTH);
    dragRef.current = {
      id: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };
  };

  const handleNodePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / zoom;
    const dy = (e.clientY - d.startY) / zoom;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) d.moved = true;
    updateNode(
      d.id,
      {
        x: Math.max(20, Math.min(MINDMAP_WIDTH - 140, Math.round(d.origX + dx))),
        y: Math.max(66, Math.min(MINDMAP_HEIGHT - 80, Math.round(d.origY + dy))),
      },
      false,
    );
  };

  const handleNodePointerUp = (e: React.PointerEvent) => {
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
      playPaperSettle();
      onChange({ ...mindMap }, true);
    }
  };

  const handleResizeDown = (e: React.PointerEvent, node: MindMapNode) => {
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    if (typeof target.setPointerCapture === 'function') {
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    resizeRef.current = { id: node.id, startX: e.clientX, origScale: node.scale };
  };

  const handleResizeMove = (e: React.PointerEvent) => {
    const r = resizeRef.current;
    if (!r) return;
    e.stopPropagation();
    const dx = (e.clientX - r.startX) / zoom;
    const nextScale = Math.max(0.7, Math.min(2.0, Number((r.origScale + dx / 180).toFixed(2))));
    updateNode(r.id, { scale: nextScale }, false);
  };

  const handleResizeUp = (e: React.PointerEvent) => {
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
    onChange({ ...mindMap }, true);
  };

  const byId = new Map(mindMap.nodes.map((n) => [n.id, n]));
  const selectedNode = mindMap.nodes.find((n) => n.id === selectedId) ?? null;

  return (
    <div className="flex flex-col flex-1 min-h-0 px-3 sm:px-6 py-3" style={{ background: 'var(--surface-backdrop)' }}>
      <div
        className={`mx-auto w-full max-w-[1600px] flex flex-col flex-1 min-h-[540px] rounded-2xl border-[2.5px] overflow-hidden transition-colors duration-300 ${
          isNight
            ? 'bg-[#19152c] border-[#ffd166]/45 shadow-[6px_6px_0_#0b0814]'
            : 'bg-[#faf7f0] border-[#231942] shadow-[6px_6px_0_#231942]'
        }`}
      >
        {/* Compact Quick-Add Word Strip */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b-2 transition-colors duration-300 ${
            isNight
              ? 'bg-[#211c39] border-[#ffd166]/35 text-[#faf6ed]'
              : 'bg-[#f2ede0] border-[#231942] text-[#231942]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span
              className={`font-stamp text-[10px] font-bold uppercase tracking-[0.16em] mr-1 ${
                isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'
              }`}
            >
              Drop Word:
            </span>
            {availableSuggestions.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => onAddWord(s.label, s.color)}
                className="min-h-[34px] px-2.5 rounded-full border-2 border-[#231942] text-xs font-bold text-[#231942] inline-flex items-center gap-1 shadow-[1.5px_1.5px_0_#231942] hover:-translate-y-0.5 transition-transform"
                style={{ backgroundColor: s.color }}
              >
                <Plus className="w-3 h-3" />
                <span>{s.label}</span>
              </button>
            ))}

            <div className="inline-flex items-center gap-1 ml-1">
              <input
                type="text"
                value={customWord}
                onChange={(e) => setCustomWord(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomWord();
                  }
                }}
                placeholder="Custom word…"
                aria-label="Add custom mind-map word"
                className="w-32 sm:w-36 min-h-[34px] rounded-lg bg-white border-2 border-[#231942] px-2.5 text-xs font-medium text-[#231942] focus:outline-none focus:ring-2 focus:ring-[#2d63e2]"
              />
              <button
                type="button"
                onClick={handleAddCustomWord}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#231942] text-[#ffd166] text-xs font-bold hover:bg-[#362763]"
              >
                Add
              </button>
            </div>
          </div>

          <div className={`flex items-center gap-1 shrink-0 ${isNight ? 'text-[#faf6ed]' : 'text-[#231942]'}`}>
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                setZoom((z) => Math.max(0.32, Number((z - 0.1).toFixed(2))));
              }}
              aria-label="Zoom out mind map"
              className="w-8 h-8 rounded-lg hover:bg-[#ffd166]/60 inline-flex items-center justify-center"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-stamp text-xs font-bold w-10 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))));
              }}
              aria-label="Zoom in mind map"
              className="w-8 h-8 rounded-lg hover:bg-[#ffd166]/60 inline-flex items-center justify-center"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                fitCanvas();
              }}
              aria-label="Fit mind map"
              title="Fit mind map"
              className="w-8 h-8 rounded-lg hover:bg-[#ffd166]/60 inline-flex items-center justify-center"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dotted-Grid Interactive Mind Map Viewport */}
        <div
          ref={viewportRef}
          className="relative flex-1 overflow-auto"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="mx-auto relative"
            style={{
              width: `${Math.round(MINDMAP_WIDTH * zoom)}px`,
              height: `${Math.round(MINDMAP_HEIGHT * zoom)}px`,
            }}
          >
            <div
              data-surface={isNight ? 'night' : undefined}
              className="mindmap-surface relative origin-top-left"
              style={{
                width: `${MINDMAP_WIDTH}px`,
                height: `${MINDMAP_HEIGHT}px`,
                transform: `scale(${zoom})`,
              }}
            >
              {/* Subtle Studio Spread Corner Margin Stamp */}
              <div
                aria-hidden="true"
                className={`pointer-events-none select-none absolute bottom-5 right-6 z-0 font-stamp text-[11px] font-bold uppercase tracking-[0.24em] ${
                  isNight ? 'text-[#ffd166]/30' : 'text-[#231942]/28'
                }`}
              >
                Spread 02 · Mind Map · Drag &amp; Link
              </div>
              {/* Fairy String Lights across the top of the dotted grid */}
              <div className="pointer-events-none absolute top-0 inset-x-0 z-20">
                <StringLights on={lightsOn} isNight={!lightsOn || isNight} />
              </div>

              {/* Curved Pluckable Mind-Map Strings */}
              <svg
                width={MINDMAP_WIDTH}
                height={MINDMAP_HEIGHT}
                viewBox={`0 0 ${MINDMAP_WIDTH} ${MINDMAP_HEIGHT}`}
                className="absolute inset-0 z-10 pointer-events-none overflow-visible"
              >
                {mindMap.edges.map((edge) => {
                  const a = byId.get(edge.fromId);
                  const b = byId.get(edge.toId);
                  if (!a || !b) return null;
                  const p1 = getNodeCenter(a);
                  const p2 = getNodeCenter(b);
                  const dx = p2.x - p1.x;
                  const len = Math.hypot(dx, p2.y - p1.y);
                  const d = `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${(p1.x + dx * 0.45).toFixed(1)} ${p1.y.toFixed(1)}, ${(p2.x - dx * 0.45).toFixed(1)} ${p2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
                  const plucked = pluckedEdgeId === edge.id;
                  return (
                    <g key={edge.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={18}
                        className="pointer-events-auto cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          playTwinePluck(len, (p1.x + p2.x) * 0.5 / MINDMAP_WIDTH);
                          setPluckedEdgeId(edge.id);
                          window.setTimeout(() => setPluckedEdgeId((c) => (c === edge.id ? null : c)), 320);
                        }}
                      />
                      <motion.path
                        d={d}
                        fill="none"
                        stroke={edge.color}
                        strokeWidth={3.8}
                        strokeLinecap="round"
                        animate={plucked ? { translateY: [0, 5, -3.5, 2, 0] } : { translateY: 0 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                      />
                      <circle cx={p1.x} cy={p1.y} r={5} fill="#FFFFFF" stroke="#231942" strokeWidth={2} />
                      <circle cx={p2.x} cy={p2.y} r={5} fill={edge.color} stroke="#231942" strokeWidth={2} />
                    </g>
                  );
                })}
              </svg>

              {/* Nodes */}
              {mindMap.nodes.map((node) => {
                const isSelected = selectedId === node.id;
                const linkedCount = node.kind === 'category' ? (goalCountsByWord[node.id] ?? 0) : 0;

                return (
                  <motion.div
                    key={node.id}
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    style={{
                      position: 'absolute',
                      left: node.x,
                      top: node.y,
                      zIndex: node.kind === 'root' ? 20 : isSelected ? 30 : 15,
                      transformOrigin: 'top left',
                    }}
                    className="group select-none cursor-grab active:cursor-grabbing touch-none"
                    onPointerDown={(e) => handleNodePointerDown(e, node)}
                    onPointerMove={handleNodePointerMove}
                    onPointerUp={handleNodePointerUp}
                    onPointerCancel={handleNodePointerUp}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(node.id);
                    }}
                  >
                    {/* Remove button on non-root nodes */}
                    {node.kind !== 'root' && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveNode(node);
                        }}
                        aria-label={`Remove ${node.text}`}
                        className={`absolute -top-3 -right-3 z-30 w-7 h-7 rounded-full bg-[#f05a3e] text-white border-2 border-[#231942] shadow-[2px_2px_0_#231942] inline-flex items-center justify-center transition-opacity ${
                          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                        }`}
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    )}

                    {/* Corner Resize Handle */}
                    {isSelected && (
                      <div
                        title="Drag to resize"
                        onPointerDown={(e) => handleResizeDown(e, node)}
                        onPointerMove={handleResizeMove}
                        onPointerUp={handleResizeUp}
                        onPointerCancel={handleResizeUp}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute -bottom-3 -right-3 z-30 w-7 h-7 rounded-full bg-[#ffd166] text-[#231942] border-2 border-[#231942] shadow-[2px_2px_0_#231942] flex items-center justify-center cursor-nwse-resize font-stamp text-[11px] font-bold"
                      >
                        ↘
                      </div>
                    )}

                    {node.kind === 'root' && (
                      <div
                        className={`rounded-2xl bg-[#231942] text-white border-[2.5px] border-[#231942] shadow-[6px_6px_0_#f05a3e] text-center transition-shadow ${
                          isSelected ? 'ring-4 ring-[#ffd166]' : ''
                        }`}
                        style={{
                          padding: `${Math.round(18 * node.scale)}px ${Math.round(28 * node.scale)}px`,
                        }}
                      >
                        <div className="font-stamp text-[10px] font-bold uppercase tracking-[0.22em] text-[#ffd166]">
                          Center Anchor
                        </div>
                        <input
                          type="text"
                          value={node.text}
                          onPointerDown={(e) => e.stopPropagation()}
                          onChange={(e) => updateNode(node.id, { text: e.target.value }, false)}
                          aria-label="Center hub title"
                          className="mt-1 bg-transparent text-center font-editorial font-bold text-white focus:outline-none w-56"
                          style={{ fontSize: `${Math.round(24 * node.scale)}px` }}
                        />
                        <div className="mt-2">
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddNote(node.id, node.text);
                            }}
                            className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-[#ffd166] hover:text-[#231942] text-[10px] font-stamp font-bold inline-flex items-center gap-1 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Note</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {node.kind === 'category' && (
                      <div
                        className={`rounded-2xl text-[#231942] border-[2.5px] border-[#231942] shadow-[4px_4px_0_#231942] ${
                          isSelected ? 'ring-4 ring-[#2d63e2]/60' : ''
                        }`}
                        style={{
                          backgroundColor: node.color,
                          padding: `${Math.round(12 * node.scale)}px ${Math.round(18 * node.scale)}px`,
                          minWidth: `${Math.round(140 * node.scale)}px`,
                        }}
                      >
                        <input
                          type="text"
                          value={node.text}
                          onPointerDown={(e) => e.stopPropagation()}
                          onChange={(e) => updateNode(node.id, { text: e.target.value }, false)}
                          aria-label={`Word node ${node.text}`}
                          className="bg-transparent text-center font-editorial font-bold text-[#231942] focus:outline-none w-full"
                          style={{ fontSize: `${Math.round(20 * node.scale)}px` }}
                        />
                        <div className="mt-1.5 flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddNote(node.id, node.text);
                            }}
                            className="px-2 py-0.5 rounded-full bg-white/85 hover:bg-white border border-[#231942] text-[10px] font-stamp font-bold inline-flex items-center gap-0.5"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            <span>Note</span>
                          </button>
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToWordGoals(node.id);
                            }}
                            title="View tagged Vision Board goals"
                            className="px-2 py-0.5 rounded-full bg-[#231942] text-[#ffd166] text-[10px] font-stamp font-bold hover:opacity-85"
                          >
                            {linkedCount} {linkedCount === 1 ? 'goal' : 'goals'}
                          </button>
                        </div>
                      </div>
                    )}

                    {node.kind === 'note' && (
                      <div
                        className={`rounded-xl bg-white text-[#231942] border-2 border-[#231942] shadow-[3px_3px_0_#231942] ${
                          isSelected ? 'ring-4 ring-[#f05a3e]/50' : ''
                        }`}
                        style={{
                          borderTopColor: node.color,
                          borderTopWidth: '6px',
                          width: `${Math.round(196 * node.scale)}px`,
                          padding: `${Math.round(10 * node.scale)}px`,
                        }}
                      >
                        <textarea
                          rows={2}
                          value={node.text}
                          onPointerDown={(e) => e.stopPropagation()}
                          onChange={(e) => updateNode(node.id, { text: e.target.value }, false)}
                          placeholder="Thing to keep in mind…"
                          aria-label="Mind map reminder note"
                          className="w-full resize-none bg-transparent font-medium leading-snug text-[#231942] placeholder:text-[#867d9e] focus:outline-none"
                          style={{ fontSize: `${Math.round(12 * node.scale)}px` }}
                        />
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selected Node Floating Resize & Color Bar */}
        {selectedNode && (
          <div
            className={`flex flex-wrap items-center justify-center gap-2 px-3 py-2 border-t-2 transition-colors duration-300 ${
              isNight
                ? 'bg-[#211c39] border-[#ffd166]/35 text-[#faf6ed]'
                : 'bg-[#f2ede0] border-[#231942] text-[#231942]'
            }`}
          >
            <span
              className={`font-stamp text-[10px] font-bold uppercase ${
                isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'
              }`}
            >
              {selectedNode.kind === 'root' ? 'Center' : selectedNode.kind}:
            </span>
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                updateNode(
                  selectedNode.id,
                  { scale: Math.max(0.7, Number((selectedNode.scale - 0.15).toFixed(2))) },
                  true,
                );
              }}
              aria-label="Shrink selected node"
              className="min-w-[34px] min-h-[34px] rounded-lg bg-white border-2 border-[#231942] font-stamp font-bold"
            >
              −
            </button>
            <span className="font-stamp text-xs font-bold w-12 text-center">
              {selectedNode.scale.toFixed(1)}×
            </span>
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                updateNode(
                  selectedNode.id,
                  { scale: Math.min(2.0, Number((selectedNode.scale + 0.15).toFixed(2))) },
                  true,
                );
              }}
              aria-label="Enlarge selected node"
              className="min-w-[34px] min-h-[34px] rounded-lg bg-white border-2 border-[#231942] font-stamp font-bold"
            >
              +
            </button>
            {selectedNode.kind === 'category' && (
              <div className="flex items-center gap-1 ml-2">
                {PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      playPinPopIn();
                      const updatedEdges = mindMap.edges.map((e) =>
                        e.fromId === selectedNode.id || e.toId === selectedNode.id
                          ? { ...e, color: hex }
                          : e,
                      );
                      onChange(
                        {
                          nodes: mindMap.nodes.map((n) =>
                            n.id === selectedNode.id || n.parentId === selectedNode.id
                              ? { ...n, color: hex }
                              : n,
                          ),
                          edges: updatedEdges,
                        },
                        true,
                      );
                    }}
                    aria-label={`Set word color ${hex}`}
                    className={`w-6 h-6 rounded-full border-2 border-[#231942] ${
                      selectedNode.color === hex ? 'scale-110 ring-2 ring-[#231942]' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

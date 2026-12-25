// Freehand graphite pencil, translucent highlighter & eraser canvas overlay.
// Works both on the main 2027 board margins and on the back of every Polaroid!

import { useEffect, useRef } from 'react';
import type { DoodleStroke } from '../../domain/board';
import { makeId } from '../../domain/board';
import { drawStrokesToContext } from '../../domain/doodleDraw';
import { playEraserRub, playHighlighterSwoosh, playPencilScratch } from '../../audio/foley';

export type DoodleTool = 'pencil' | 'highlighter' | 'eraser';

interface DoodleCanvasProps {
  width: number;
  height: number;
  strokes: DoodleStroke[];
  active: boolean;
  tool: DoodleTool;
  color: string;
  onChange: (next: DoodleStroke[]) => void;
  className?: string;
}

export function DoodleCanvas({
  width,
  height,
  strokes,
  active,
  tool,
  color,
  onChange,
  className = '',
}: DoodleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<DoodleStroke | null>(null);
  const lastPtRef = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    drawStrokesToContext(ctx, strokes);
  }, [strokes, width, height]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = width / Math.max(1, rect.width);
    const scaleY = height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const eraseNear = (x: number, y: number) => {
    const radius = 22;
    const filtered = strokes.filter((s) => {
      for (let i = 0; i < s.points.length; i += 2) {
        const px = s.points[i] ?? 0;
        const py = s.points[i + 1] ?? 0;
        if (Math.hypot(px - x, py - y) <= radius) return false;
      }
      return true;
    });
    if (filtered.length !== strokes.length) {
      playEraserRub(x / Math.max(1, width));
      onChange(filtered);
    }
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLocalPoint(e);
    if (tool === 'eraser') {
      eraseNear(pt.x, pt.y);
      return;
    }
    const stroke: DoodleStroke = {
      id: makeId('drw'),
      tool,
      color,
      width: tool === 'highlighter' ? 16 : 3.2,
      points: [Math.round(pt.x * 10) / 10, Math.round(pt.y * 10) / 10],
    };
    drawingRef.current = stroke;
    lastPtRef.current = { x: pt.x, y: pt.y, t: performance.now() };
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active) return;
    e.stopPropagation();
    const pt = getLocalPoint(e);
    if (tool === 'eraser') {
      if (e.buttons > 0) eraseNear(pt.x, pt.y);
      return;
    }
    const stroke = drawingRef.current;
    if (!stroke) return;
    const last = lastPtRef.current;
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 2) return;

    const now = performance.now();
    const dt = last ? Math.max(8, now - last.t) : 16;
    const dist = last ? Math.hypot(pt.x - last.x, pt.y - last.y) : 1;
    const speed = dist / dt;

    stroke.points.push(Math.round(pt.x * 10) / 10, Math.round(pt.y * 10) / 10);
    lastPtRef.current = { x: pt.x, y: pt.y, t: now };

    if (tool === 'pencil') playPencilScratch(speed * 1.4, pt.x / Math.max(1, width));
    else playHighlighterSwoosh(pt.x / Math.max(1, width));

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      drawStrokesToContext(ctx, [...strokes, stroke]);
    }
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release failures
    }
    const stroke = drawingRef.current;
    drawingRef.current = null;
    lastPtRef.current = null;
    if (stroke && stroke.points.length >= 4) {
      onChange([...strokes, stroke]);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onPointerLeave={handleUp}
      className={`${className} ${active ? 'pointer-events-auto cursor-crosshair touch-none' : 'pointer-events-none'}`}
      aria-label="Freehand doodle layer"
    />
  );
}

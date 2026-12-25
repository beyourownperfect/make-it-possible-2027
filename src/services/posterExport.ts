// Deterministic high-DPI offscreen Canvas2D composer for Printable Poster PNG exports (A4 & Letter).
// Includes an automatic 150 DPI memory fallback for constrained mobile browsers.

import { BOARD_HEIGHT, BOARD_WIDTH, type BoardState } from '../domain/board';
import { TWINE_COLORS, computeTwinePath, getItemPinAnchor } from '../domain/twine';
import { drawStrokesToContext } from '../domain/doodleDraw';
import { getMediaBlob } from './boardStore';

export type PosterFormat = 'a4' | 'letter';

const POSTER_SIZES: Record<PosterFormat, { w300: number; h300: number; w150: number; h150: number; label: string }> = {
  a4: { w300: 2480, h300: 3508, w150: 1240, h150: 1754, label: 'A4 (210 × 297 mm)' },
  letter: { w300: 2550, h300: 3300, w150: 1275, h150: 1650, label: 'US Letter (8.5 × 11 in)' },
};

const SURFACE_BG: Record<BoardState['surface'], { bg: string; frame: string; text: string; zone: string }> = {
  newsprint: { bg: '#f8f6f0', frame: '#231942', text: '#231942', zone: '#231942' },
  'riso-mint': { bg: '#ebf6ef', frame: '#1d322b', text: '#1d322b', zone: '#1d322b' },
  butter: { bg: '#fff6d9', frame: '#231942', text: '#231942', zone: '#2d63e2' },
  night: { bg: '#1b1730', frame: '#110e1f', text: '#faf6ed', zone: '#ffd166' },
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let cy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, cy);
    cy += lineHeight;
  }
  return cy;
}

async function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement | null> {
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('decode failed'));
      img.src = url;
    });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface PosterExportResult {
  blob: Blob;
  dpi: 300 | 150;
  width: number;
  height: number;
}

async function renderPosterCanvas(
  board: BoardState,
  targetW: number,
  targetH: number,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const theme = SURFACE_BG[board.surface];

  // Outer frame margin
  ctx.fillStyle = theme.frame;
  ctx.fillRect(0, 0, targetW, targetH);

  const margin = Math.round(targetW * 0.045);
  const headerH = Math.round(targetH * 0.1);
  const footerH = Math.round(targetH * 0.05);
  const innerX = margin;
  const innerY = margin + headerH;
  const innerW = targetW - margin * 2;
  const innerH = targetH - margin * 2 - headerH - footerH;

  // Poster header
  ctx.fillStyle = '#fbf3e2';
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(targetW * 0.036)}px Georgia, serif`;
  ctx.fillText(board.title || 'Make it POSSIBLE!', targetW / 2, margin + headerH * 0.48);
  ctx.font = `400 ${Math.round(targetW * 0.015)}px "Courier New", monospace`;
  ctx.fillStyle = '#e7c275';
  ctx.fillText(`2027 VISION BOARD · PRINT ARCHIVE`, targetW / 2, margin + headerH * 0.78);

  // Inner board surface
  ctx.fillStyle = theme.bg;
  ctx.fillRect(innerX, innerY, innerW, innerH);
  ctx.strokeStyle = 'rgba(200,154,63,0.45)';
  ctx.lineWidth = Math.max(2, Math.round(targetW * 0.002));
  ctx.strokeRect(innerX, innerY, innerW, innerH);

  // Fit 1600×1040 board cleanly inside inner rect (centered)
  const scale = Math.min(innerW / BOARD_WIDTH, innerH / BOARD_HEIGHT);
  const drawW = BOARD_WIDTH * scale;
  const drawH = BOARD_HEIGHT * scale;
  const offsetX = innerX + (innerW - drawW) * 0.5;
  const offsetY = innerY + (innerH - drawH) * 0.5;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Zones
  if (board.showZones) {
    for (const z of board.zones) {
      ctx.save();
      ctx.strokeStyle = theme.zone;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(z.x, z.y, z.width, z.height);
      ctx.setLineDash([]);
      ctx.fillStyle = theme.zone;
      ctx.font = '600 16px "Courier New", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(z.label.toUpperCase(), z.x + 14, z.y + 26);
      ctx.restore();
    }
  }

  // Twines
  const byId = new Map(board.items.map((i) => [i.id, i]));
  for (const tw of board.twines) {
    const a = byId.get(tw.fromId);
    const b = byId.get(tw.toId);
    if (!a || !b) continue;
    const from = getItemPinAnchor(a);
    const to = getItemPinAnchor(b);
    const { d } = computeTwinePath(from, to);
    const path = new Path2D(d);
    ctx.save();
    ctx.strokeStyle = TWINE_COLORS[tw.color];
    ctx.lineWidth = 3;
    ctx.stroke(path);
    ctx.restore();
  }

  // Preload media blobs for Polaroids
  const imgMap = new Map<string, HTMLImageElement>();
  for (const item of board.items) {
    if (item.kind === 'polaroid' && item.mediaId) {
      const blob = await getMediaBlob(item.mediaId);
      if (blob) {
        const img = await loadImageFromBlob(blob);
        if (img) imgMap.set(item.mediaId, img);
      }
    }
  }

  // Items sorted by zIndex
  const sorted = [...board.items].sort((a, b) => a.zIndex - b.zIndex);
  for (const item of sorted) {
    ctx.save();
    const cx = item.x + item.width * 0.5;
    const cy = item.y + 100;
    ctx.translate(cx, cy);
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.translate(-item.width * 0.5, -100);

    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;

    if (item.kind === 'word') {
      ctx.fillStyle = '#fbf3e2';
      ctx.fillRect(0, 0, item.width, 165);
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#c89a3f';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, item.width, 165);
      ctx.fillStyle = '#785c36';
      ctx.textAlign = 'center';
      ctx.font = '600 12px "Courier New", monospace';
      ctx.fillText('2027 · WORD OF THE YEAR', item.width / 2, 34);
      ctx.fillStyle = '#1c1b18';
      ctx.font = '700 44px Georgia, serif';
      ctx.fillText(item.word, item.width / 2, 92);
      ctx.fillStyle = '#5c4e3c';
      ctx.font = 'italic 15px Georgia, serif';
      wrapText(ctx, item.subtitle, item.width / 2, 126, item.width - 36, 20);
    } else if (item.kind === 'polaroid') {
      const ph = Math.round(item.width * 0.92);
      const cardH = ph + 62;
      ctx.fillStyle = item.frame === 'film' ? '#1f1c19' : '#fcf7eb';
      ctx.fillRect(0, 0, item.width, cardH);
      ctx.shadowColor = 'transparent';
      const img = item.mediaId ? imgMap.get(item.mediaId) : undefined;
      if (img) {
        ctx.drawImage(img, 10, 10, item.width - 20, ph - 10);
      } else {
        ctx.fillStyle = '#dfd3bc';
        ctx.fillRect(10, 10, item.width - 20, ph - 10);
      }
      ctx.fillStyle = item.frame === 'film' ? '#f3e8d2' : '#2b241c';
      ctx.textAlign = 'center';
      ctx.font = '500 15px Georgia, serif';
      ctx.fillText(item.caption || '', item.width / 2, ph + 28);
    } else if (item.kind === 'quote') {
      ctx.fillStyle = '#faf3e4';
      ctx.fillRect(0, 0, item.width, 150);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#1f1c18';
      ctx.textAlign = 'left';
      ctx.font = '500 18px Georgia, serif';
      const endY = wrapText(ctx, `“${item.text}”`, 20, 38, item.width - 40, 24);
      ctx.fillStyle = '#66543e';
      ctx.font = '600 12px "Courier New", monospace';
      ctx.fillText(`— ${item.source}`, 20, Math.min(134, endY + 12));
    } else if (item.kind === 'swatch') {
      ctx.fillStyle = '#fdf8ec';
      ctx.fillRect(0, 0, item.width, 110);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#5c4e3c';
      ctx.textAlign = 'left';
      ctx.font = '600 12px "Courier New", monospace';
      ctx.fillText(item.title.toUpperCase(), 14, 24);
      const sw = (item.width - 28 - (item.colors.length - 1) * 6) / item.colors.length;
      item.colors.forEach((hex, idx) => {
        ctx.fillStyle = hex;
        ctx.fillRect(14 + idx * (sw + 6), 34, sw, 54);
      });
    } else if (item.kind === 'ticket') {
      ctx.fillStyle = '#f7ecd5';
      ctx.fillRect(0, 0, item.width, 108);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#241f18';
      ctx.textAlign = 'left';
      ctx.font = '600 10px "Courier New", monospace';
      ctx.fillText(`ADMIT ONE · ${item.dateLabel}`, 16, 28);
      ctx.font = '700 20px Georgia, serif';
      ctx.fillText(item.title, 16, 58);
      ctx.font = '400 13px sans-serif';
      ctx.fillStyle = '#5c4e3c';
      ctx.fillText(item.subtitle, 16, 82);
    } else if (item.kind === 'pocket') {
      ctx.fillStyle = '#cda77b';
      ctx.fillRect(0, 0, item.width, 112);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#2d1e10';
      ctx.textAlign = 'left';
      ctx.font = '700 18px Georgia, serif';
      ctx.fillText(item.label, 18, 56);
      ctx.font = '400 12px "Courier New", monospace';
      ctx.fillText(`${item.slips.length} tucked notes`, 18, 82);
    } else if (item.kind === 'ritual') {
      ctx.fillStyle = '#fbf4e4';
      ctx.fillRect(0, 0, item.width, 120);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#4e755b';
      ctx.font = '600 10px "Courier New", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('DAILY RITUAL', 16, 26);
      ctx.fillStyle = '#231d16';
      ctx.font = '700 18px Georgia, serif';
      ctx.fillText(item.title, 16, 54);
      ctx.font = '400 12px sans-serif';
      ctx.fillStyle = '#695843';
      ctx.fillText(item.cue, 16, 76);
      item.dots.forEach((done, i) => {
        ctx.beginPath();
        ctx.arc(28 + i * 32, 98, 9, 0, Math.PI * 2);
        ctx.fillStyle = done ? '#3b6a4f' : '#e8d7b4';
        ctx.fill();
      });
    }

    ctx.restore();
  }

  // Freehand board doodles on top
  drawStrokesToContext(ctx, board.doodles);
  ctx.restore();

  // Footer colophon
  ctx.fillStyle = '#d4c39c';
  ctx.textAlign = 'center';
  ctx.font = `400 ${Math.round(targetW * 0.012)}px "Courier New", monospace`;
  ctx.fillText(
    `MAKE IT POSSIBLE · ${board.year} · ${new Date().toLocaleDateString()}`,
    targetW / 2,
    targetH - margin * 0.65,
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not encode PNG');
  return blob;
}

export async function exportBoardPoster(
  board: BoardState,
  format: PosterFormat,
): Promise<PosterExportResult> {
  const spec = POSTER_SIZES[format];
  try {
    const blob = await renderPosterCanvas(board, spec.w300, spec.h300);
    return { blob, dpi: 300, width: spec.w300, height: spec.h300 };
  } catch {
    // Graceful memory fallback for constrained phones/tablets
    const blob = await renderPosterCanvas(board, spec.w150, spec.h150);
    return { blob, dpi: 150, width: spec.w150, height: spec.h150 };
  }
}

export function getPosterLabel(format: PosterFormat): string {
  return POSTER_SIZES[format].label;
}

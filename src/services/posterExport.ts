// Draws the Vision Board as a print-ready PNG (A4 & US Letter) on an offscreen canvas.
// Falls back to 150 DPI when a device does not have the memory for 300 DPI.

import type { BingoTile, BoardState } from '../domain/board';
import { getTileStatus } from '../domain/bingo';
import { POSTER_SIZES, type PosterFormat, type Rect, framePhoto } from '../domain/poster';
import { loadMediaEntries } from './boardStore';

interface PosterTheme {
  page: string;
  frame: string;
  card: string;
  cardText: string;
  line: string;
  accent: string;
}

const INK = '#231942';
const CREAM = '#faf6ed';
const BUTTER = '#ffd166';

const THEMES: Record<BoardState['surface'], PosterTheme> = {
  newsprint: { page: '#f8f6f0', frame: INK, card: '#ffffff', cardText: INK, line: INK, accent: '#2d63e2' },
  'riso-mint': { page: '#ebf6ef', frame: '#1d322b', card: '#ffffff', cardText: '#1d322b', line: '#1d322b', accent: '#2f8562' },
  butter: { page: '#fff6d9', frame: INK, card: '#ffffff', cardText: INK, line: INK, accent: '#f05a3e' },
  night: { page: '#1b1730', frame: '#110e1f', card: '#262044', cardText: CREAM, line: BUTTER, accent: BUTTER },
};

interface PosterFonts {
  serif: string;
  sans: string;
  mono: string;
}

/** Uses the fonts of the page itself, loaded up front because canvas does not wait for them. */
async function loadFonts(): Promise<PosterFonts> {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  const fonts: PosterFonts = {
    serif: read('--font-serif', 'Georgia, serif'),
    sans: read('--font-sans', 'sans-serif'),
    mono: read('--font-mono', '"Courier New", monospace'),
  };
  await Promise.allSettled([
    document.fonts.load(`700 40px ${fonts.serif}`),
    document.fonts.load(`700 40px ${fonts.sans}`),
    document.fonts.load(`700 40px ${fonts.mono}`),
  ]);
  return fonts;
}

async function loadPhoto(blob: Blob): Promise<HTMLImageElement | null> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadPhotos(tiles: BingoTile[]): Promise<Map<string, HTMLImageElement>> {
  const ids = new Set(tiles.flatMap((t) => (t.mediaId ? [t.mediaId] : [])));
  const photos = new Map<string, HTMLImageElement>();
  for (const { id, blob } of await loadMediaEntries(ids)) {
    const img = await loadPhoto(blob);
    if (img) photos.set(id, img);
  }
  return photos;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);

  const shown = lines.slice(0, maxLines);
  return shown.map((l, i) => {
    let fitted = i === maxLines - 1 && lines.length > maxLines ? `${l}…` : l;
    while (fitted.length > 2 && ctx.measureText(fitted).width > maxWidth) {
      fitted = `${fitted.replace(/…$/, '').slice(0, -1)}…`;
    }
    return fitted;
  });
}

/** Centers a block of lines on a point. */
function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  centerX: number,
  centerY: number,
  lineHeight: number,
): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => {
    ctx.fillText(line, centerX, centerY + (i - (lines.length - 1) / 2) * lineHeight);
  });
}

function roundedRect(ctx: CanvasRenderingContext2D, rect: Rect, radius: number): Path2D {
  const path = new Path2D();
  if (typeof ctx.roundRect === 'function') path.roundRect(rect.x, rect.y, rect.width, rect.height, radius);
  else path.rect(rect.x, rect.y, rect.width, rect.height);
  return path;
}

function drawDoneStamp(
  ctx: CanvasRenderingContext2D,
  tile: BingoTile,
  center: { x: number; y: number },
  size: number,
  fonts: PosterFonts,
): void {
  const text = tile.stampStyle === 'wax' ? 'YAY! ★' : 'DONE ✓';
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate((tile.stampRotation * Math.PI) / 180);
  ctx.font = `700 ${size}px ${fonts.mono}`;
  const width = ctx.measureText(text).width + size * 1.2;
  const badge = roundedRect(ctx, { x: -width / 2, y: -size, width, height: size * 2 }, size * 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.fill(badge);
  ctx.strokeStyle = '#1f6b4b';
  ctx.lineWidth = size * 0.14;
  ctx.stroke(badge);
  ctx.fillStyle = '#1f6b4b';
  drawLines(ctx, [text], 0, size * 0.05, 0);
  ctx.restore();
}

function drawGoal(
  ctx: CanvasRenderingContext2D,
  tile: BingoTile,
  index: number,
  card: Rect,
  photo: HTMLImageElement | undefined,
  theme: PosterTheme,
  fonts: PosterFonts,
): void {
  const unit = card.width / 100;
  const shape = roundedRect(ctx, card, unit * 3.5);
  const shadow = roundedRect(
    ctx,
    { ...card, x: card.x + unit * 1.6, y: card.y + unit * 1.6 },
    unit * 3.5,
  );
  ctx.fillStyle = theme.frame;
  ctx.fill(shadow);
  ctx.fillStyle = theme.card;
  ctx.fill(shape);

  const labelHeight = photo ? unit * 23 : 0;
  const face: Rect = { ...card, height: card.height - labelHeight };
  const centerX = card.x + card.width / 2;

  ctx.save();
  ctx.clip(shape);
  if (photo) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(face.x, face.y, face.width, face.height);
    ctx.clip();
    const placed = framePhoto(
      { width: photo.naturalWidth, height: photo.naturalHeight },
      face,
      { posX: tile.mediaPosX, posY: tile.mediaPosY, zoom: tile.mediaZoom },
    );
    ctx.drawImage(photo, face.x + placed.x, face.y + placed.y, placed.width, placed.height);
    ctx.restore();

    ctx.fillStyle = theme.line;
    ctx.fillRect(card.x, face.y + face.height, card.width, unit * 0.7);
    ctx.fillStyle = theme.cardText;
    ctx.font = `700 ${unit * 6.4}px ${fonts.sans}`;
    drawLines(
      ctx,
      wrapLines(ctx, tile.label, card.width - unit * 12, 2),
      centerX,
      face.y + face.height + labelHeight / 2,
      unit * 8,
    );
  } else {
    ctx.fillStyle = theme.accent;
    ctx.font = `700 ${unit * 5}px ${fonts.mono}`;
    drawLines(ctx, [String(index + 1).padStart(2, '0')], centerX, card.y + card.height * 0.34, 0);
    ctx.fillStyle = theme.cardText;
    ctx.font = `700 ${unit * 8.4}px ${fonts.sans}`;
    drawLines(
      ctx,
      wrapLines(ctx, tile.label, card.width - unit * 16, 4),
      centerX,
      card.y + card.height * 0.54,
      unit * 10.6,
    );
  }
  ctx.restore();

  ctx.strokeStyle = theme.line;
  ctx.lineWidth = unit * 0.9;
  ctx.stroke(shape);

  if (getTileStatus(tile) === 'done') {
    drawDoneStamp(
      ctx,
      tile,
      { x: card.x + card.width * 0.76, y: card.y + unit * 11 },
      unit * 5.4,
      fonts,
    );
  }
}

async function renderPoster(board: BoardState, width: number, height: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const [fonts, photos] = await Promise.all([loadFonts(), loadPhotos(board.bingo.tiles)]);
  const theme = THEMES[board.surface];
  const margin = Math.round(width * 0.045);
  const headerHeight = Math.round(height * 0.1);
  const footerHeight = Math.round(height * 0.03);

  ctx.fillStyle = theme.frame;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = CREAM;
  ctx.font = `700 ${Math.round(width * 0.046)}px ${fonts.serif}`;
  const title = wrapLines(ctx, board.bingo.title || '2027 Vision Board', width - margin * 2, 1);
  drawLines(ctx, title, width / 2, margin + headerHeight * 0.3, 0);
  ctx.fillStyle = BUTTER;
  ctx.font = `700 ${Math.round(width * 0.015)}px ${fonts.mono}`;
  drawLines(ctx, [`${board.title} · ${board.year}`.toUpperCase()], width / 2, margin + headerHeight * 0.7, 0);

  const page: Rect = {
    x: margin,
    y: margin + headerHeight,
    width: width - margin * 2,
    height: height - margin * 2 - headerHeight - footerHeight,
  };
  ctx.fillStyle = theme.page;
  ctx.fillRect(page.x, page.y, page.width, page.height);

  const n = board.bingo.size;
  const gap = Math.round(page.width * (0.1 / n));
  const cardWidth = (page.width - gap * (n + 1)) / n;
  const cardHeight = (page.height - gap * (n + 1)) / n;
  board.bingo.tiles.slice(0, n * n).forEach((tile, i) => {
    const card: Rect = {
      x: page.x + gap + (i % n) * (cardWidth + gap),
      y: page.y + gap + Math.floor(i / n) * (cardHeight + gap),
      width: cardWidth,
      height: cardHeight,
    };
    const photo = tile.mediaId ? photos.get(tile.mediaId) : undefined;
    drawGoal(ctx, tile, i, card, photo, theme, fonts);
  });

  ctx.fillStyle = CREAM;
  ctx.font = `400 ${Math.round(width * 0.012)}px ${fonts.mono}`;
  drawLines(ctx, [new Date().toLocaleDateString()], width / 2, height - margin * 0.5 - footerHeight / 2, 0);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not encode PNG');
  return blob;
}

export interface PosterExportResult {
  blob: Blob;
  dpi: 300 | 150;
}

export async function exportBoardPoster(
  board: BoardState,
  format: PosterFormat,
): Promise<PosterExportResult> {
  const size = POSTER_SIZES[format];
  try {
    return { blob: await renderPoster(board, size.w300, size.h300), dpi: 300 };
  } catch {
    return { blob: await renderPoster(board, size.w150, size.h150), dpi: 150 };
  }
}

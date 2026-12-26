// Poster paper sizes and the photo framing math shared with the on-screen goal cards.

export type PosterFormat = 'a4' | 'letter';

export const POSTER_SIZES: Record<
  PosterFormat,
  { w300: number; h300: number; w150: number; h150: number; label: string }
> = {
  a4: { w300: 2480, h300: 3508, w150: 1240, h150: 1754, label: 'A4 (210 × 297 mm)' },
  letter: { w300: 2550, h300: 3300, w150: 1275, h150: 1650, label: 'US Letter (8.5 × 11 in)' },
};

export function getPosterLabel(format: PosterFormat): string {
  return POSTER_SIZES[format].label;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where to draw a photo so that it fills a box with the framing chosen on the board:
 * the same result as CSS object-fit: cover, object-position, and a zoom around that point.
 */
export function framePhoto(
  photo: { width: number; height: number },
  box: { width: number; height: number },
  framing: { posX: number; posY: number; zoom: number },
): Rect {
  const cover = Math.max(box.width / photo.width, box.height / photo.height);
  const width = photo.width * cover;
  const height = photo.height * cover;
  const originX = (framing.posX / 100) * box.width;
  const originY = (framing.posY / 100) * box.height;
  const x = (framing.posX / 100) * (box.width - width);
  const y = (framing.posY / 100) * (box.height - height);
  return {
    x: originX + (x - originX) * framing.zoom,
    y: originY + (y - originY) * framing.zoom,
    width: width * framing.zoom,
    height: height * framing.zoom,
  };
}

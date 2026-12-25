// Client-side EXIF-stripping Canvas compression pipeline for local Polaroid photographs.

import { validateImageFile } from '../domain/imageValidation';

const MAX_DIMENSION = 1600;
const QUALITY = 0.84;

export interface ProcessedImageResult {
  ok: true;
  blob: Blob;
  width: number;
  height: number;
}

export interface ProcessedImageError {
  ok: false;
  error: string;
}

async function decodeToDrawable(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(file);
    return {
      source: bmp,
      width: bmp.width,
      height: bmp.height,
      cleanup: () => bmp.close(),
    };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image.'));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function processUploadedPhoto(
  file: File,
): Promise<ProcessedImageResult | ProcessedImageError> {
  const valid = await validateImageFile(file);
  if (!valid.ok) return valid;

  try {
    const decoded = await decodeToDrawable(file);
    try {
      const maxSide = Math.max(decoded.width, decoded.height);
      const scale = maxSide > MAX_DIMENSION ? MAX_DIMENSION / maxSide : 1;
      const targetW = Math.max(1, Math.round(decoded.width * scale));
      const targetH = Math.max(1, Math.round(decoded.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { ok: false, error: 'Canvas rendering is unavailable in this browser.' };

      // Drawing through Canvas automatically strips EXIF / GPS metadata.
      ctx.drawImage(decoded.source, 0, 0, targetW, targetH);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), 'image/webp', QUALITY);
      });
      if (!blob) {
        const fallback = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.86);
        });
        if (!fallback) return { ok: false, error: 'Could not compress image.' };
        return { ok: true, blob: fallback, width: targetW, height: targetH };
      }
      return { ok: true, blob, width: targetW, height: targetH };
    } finally {
      decoded.cleanup();
    }
  } catch {
    return { ok: false, error: 'Could not read that image. Try saving it as JPEG or PNG first.' };
  }
}

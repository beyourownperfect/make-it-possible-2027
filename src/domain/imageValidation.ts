// Strict MIME + magic-byte validation for local image uploads (zero SVG XSS risk!).

export const MAX_IMAGE_BYTES = 18 * 1024 * 1024; // 18 MB raw input before client compression

export type ImageValidationResult =
  | { ok: true; mime: 'image/jpeg' | 'image/png' | 'image/webp' }
  | { ok: false; error: string };

function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function isPng(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

function isWebp(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  );
}

function looksLikeHeic(bytes: Uint8Array, name: string, mime: string): boolean {
  const lower = name.toLowerCase();
  if (lower.endsWith('.heic') || lower.endsWith('.heif') || mime.includes('heic') || mime.includes('heif')) {
    return true;
  }
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8] ?? 0, bytes[9] ?? 0, bytes[10] ?? 0, bytes[11] ?? 0);
    return ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand);
  }
  return false;
}

export async function validateImageFile(file: File): Promise<ImageValidationResult> {
  if (file.size === 0) {
    return { ok: false, error: 'That image file appears to be empty.' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'Please pick a photo smaller than 18 MB.' };
  }
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    return { ok: false, error: 'SVG files are blocked for security. Please use JPEG, PNG, or WebP.' };
  }

  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());

  if (looksLikeHeic(head, file.name, file.type.toLowerCase())) {
    return {
      ok: false,
      error:
        'HEIC/HEIF photos are not supported directly in this browser. Convert to JPEG or PNG (or copy-paste the image) and try again.',
    };
  }
  if (isJpeg(head)) return { ok: true, mime: 'image/jpeg' };
  if (isPng(head)) return { ok: true, mime: 'image/png' };
  if (isWebp(head)) return { ok: true, mime: 'image/webp' };

  return {
    ok: false,
    error: 'Unsupported image format. Please choose a JPEG, PNG, or WebP photograph.',
  };
}

export function validateImageBytes(bytes: Uint8Array): ImageValidationResult {
  if (isJpeg(bytes)) return { ok: true, mime: 'image/jpeg' };
  if (isPng(bytes)) return { ok: true, mime: 'image/png' };
  if (isWebp(bytes)) return { ok: true, mime: 'image/webp' };
  return { ok: false, error: 'Unsupported binary image signature.' };
}

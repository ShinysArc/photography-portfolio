import { thumbHashToRGBA } from 'thumbhash';

export function base64ToBytes(b64: string): Uint8Array {
  // Trim whitespace/newlines and normalize URL-safe base64 (-,_ -> +,/)
  let s = b64.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  // Add padding if needed
  const pad = s.length % 4;
  if (pad) s += '='.repeat(4 - pad);

  // Decode in browser or Node
  let bin: string;
  if (typeof atob === 'function') {
    bin = atob(s);
  } else {
    bin = Buffer.from(s, 'base64').toString('binary');
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

const urls = new Map<string, string | null>();

/** Base64 ThumbHash → PNG data URL. Kept, since each one is needed again and again. */
export function thumbhashToDataURL(b64: string): string | null {
  let url = urls.get(b64);
  if (url === undefined) urls.set(b64, (url = toDataURL(b64)));
  return url;
}

function toDataURL(b64: string): string | null {
  try {
    if (!b64) return null;
    const bytes = base64ToBytes(b64);
    const { w, h, rgba } = thumbHashToRGBA(bytes);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const imgData = new ImageData(new Uint8ClampedArray(rgba), w, h);
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null; // fallback gracefully
  }
}

import { getImageProps } from 'next/image';
import { thumbHashToApproximateAspectRatio, thumbHashToRGBA } from 'thumbhash';

import { dictionaries, translateTag, type Lang } from './i18n';
import { base64ToBytes } from './thumbhash';

export type Tag = { id: string; name?: string | null; value?: string | null };
export type Exif = {
  make?: string;
  model?: string;
  lensModel?: string;
  fNumber?: number;
  exposureTime?: string | number;
  iso?: number;
  focalLength?: number;
  dateTimeOriginal?: string;
  timeZone?: string;
  exifImageWidth?: number;
  exifImageHeight?: number;
};

export type Item = {
  id: string;
  originalFileName?: string;
  exif: Exif;
  tags: Tag[] | null;
  previewPath?: string; // "preview/<id>.jpg"
  thumbHash?: string;
};

export type Cache = {
  album: { id: string; name: string; assetCount: number } | null;
  items: Item[];
};

export const tagLabel = (t: Tag, lang: Lang) =>
  translateTag((t.name || t.value || 'tag').toString(), lang);

/** Changes with the picture, which lets browsers keep a photo for good. */
const version = (it: Item) => (it.thumbHash ?? '0').replace(/[^\w]/g, '').slice(0, 24);

/** Large preview, 1440 px on its longest side. */
export function photoSrc(it: Item): string {
  return `/img/${it.previewPath?.split('/').pop() ?? ''}?v=${version(it)}`;
}

/** The photo in its original resolution: often 10 MB or more. */
export const fullSrc = (it: Item) => `/api/photos/${it.id}.jpg?v=${version(it)}`;

/** Row height the gallery aims for. thumbProps() has the same rule in CSS: keep them in step. */
export const rowTarget = (width: number) =>
  width < 640 ? width * 0.7 : Math.min(460, Math.max(300, width * 0.27));

/**
 * The gallery-sized version. `sizes` depends only on the photo, not on the row it lands in, so the
 * server can preload the very file the gallery will ask for, and filtering never fetches another.
 */
export function thumbProps(it: Item) {
  const r = Number(aspectRatio(it).toFixed(3));
  const phone = Math.min(100, Math.round(70 * r));
  const { props } = getImageProps({
    src: photoSrc(it),
    alt: '',
    fill: true,
    sizes: `(max-width: 688px) ${phone}vw, calc(${r} * clamp(300px, 27vw, 460px))`,
  });
  return { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
}

/** Text alternative built from what we know: the tags, else a generic label. */
export function photoAlt(it: Item, lang: Lang): string {
  const { photo, photoOf } = dictionaries[lang].gallery;
  return it.tags?.length ? photoOf(it.tags.map((t) => tagLabel(t, lang)).join(', ')) : photo;
}

/**
 * Width / height as displayed. EXIF dimensions can be the sensor's, before rotation, so a portrait
 * shot may be reported as landscape. The thumbhash comes from the rotated preview and settles it.
 */
export function aspectRatio(it: Item): number {
  let hash = 0;
  try {
    if (it.thumbHash) hash = thumbHashToApproximateAspectRatio(base64ToBytes(it.thumbHash));
  } catch {
    // unreadable hash: rely on EXIF alone
  }
  const { exifImageWidth: w, exifImageHeight: h } = it.exif;
  if (!w || !h) return hash || 1.5;
  const exif = w / h;
  return hash && hash > 1 !== exif > 1 ? 1 / exif : exif;
}

const tints = new Map<string, string>();

/**
 * The photo's most telling colour as CSS "hue saturation". Averaging a photo gives mud, so this looks
 * for the hue that carries the most saturation in the thumbhash instead.
 */
export function photoTint(it: Item): string {
  const neutral = '200 14%'; // greys and black & white
  if (!it.thumbHash) return neutral;
  const known = tints.get(it.thumbHash);
  if (known) return known;

  let tint = neutral;
  try {
    const { w, h, rgba } = thumbHashToRGBA(base64ToBytes(it.thumbHash));
    const BINS = 24;
    const weight = new Array<number>(BINS).fill(0);
    for (let i = 0; i < w * h * 4; i += 4) {
      const [r, g, b] = [rgba[i], rgba[i + 1], rgba[i + 2]];
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      if (d < 8) continue;
      const hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      weight[Math.floor((hue / 6) * BINS) % BINS] += d;
    }
    const top = weight.indexOf(Math.max(...weight));
    const chroma = weight.reduce((x, y) => x + y, 0) / (w * h); // 0–255, over the whole photo
    if (chroma > 6) {
      const hue = Math.round(((top + 0.5) / BINS) * 360);
      const cap = hue > 40 && hue < 105 ? 38 : 80; // strong yellows turn to mustard when darkened
      tint = `${hue} ${Math.round(Math.min(cap, 40 + chroma))}%`;
    }
  } catch {
    // unreadable hash: stay neutral
  }
  tints.set(it.thumbHash, tint);
  return tint;
}

export type Placed<T> = { item: T; x: number; y: number; width: number; height: number };

/**
 * Pack photos into full-width rows, in order and uncropped. Rather than filling row by row, this picks
 * the set of line breaks that keeps every row closest to the target height, so none ends up tiny or
 * huge next to its neighbours.
 */
export function justify<T>(
  items: T[],
  ratio: (item: T) => number,
  width: number,
  target: number,
  gap: number,
): { cells: Placed<T>[]; height: number } {
  const n = items.length;
  const ratios = items.map(ratio);
  // For the first j photos: the lowest cost, where their last row starts, and how tall it is.
  const best = [{ cost: 0, start: 0, height: 0 }];

  for (let j = 1; j <= n; j++) {
    best[j] = { cost: Infinity, start: j - 1, height: target };
    let sum = 0;
    for (let i = j - 1; i >= 0; i--) {
      sum += ratios[i];
      let height = (width - gap * (j - i - 1)) / sum;
      let cost = Math.log2(height / target) ** 2;
      if (j === n && height > target * 1.4) {
        // A last row too short to fill the width keeps its natural size.
        height = target;
        cost = 0.4;
      }
      if (best[i].cost + cost < best[j].cost) {
        best[j] = { cost: best[i].cost + cost, start: i, height };
      }
      if (height < target / 3) break;
    }
  }

  const rows: { start: number; end: number; height: number }[] = [];
  for (let end = n; end > 0; end = best[end].start) {
    rows.unshift({ start: best[end].start, end, height: best[end].height });
  }

  const cells: Placed<T>[] = [];
  let y = 0;
  for (const { start, end, height } of rows) {
    let x = 0;
    for (let i = start; i < end; i++) {
      const w = ratios[i] * height;
      cells.push({ item: items[i], x, y, width: w, height });
      x += w + gap;
    }
    y += height + gap;
  }
  return { cells, height: Math.max(0, y - gap) };
}

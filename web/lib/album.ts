import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

import type { Cache } from './photos';

/** Where the Go server writes the album: its data folder, or by default the volume mounted here. */
export const PHOTOS_DIR = process.env.PHOTOS_DIR || path.join(process.cwd(), 'public', 'photos');

let last: { mtime: number; album: Cache } | null = null;

/**
 * The album as the Go server last wrote it, parsed again only when the file changes. If it can't be
 * read (it may be mid-write), the previous version is served. Null when there has never been one.
 */
export async function readAlbum(): Promise<Cache | null> {
  const file = path.join(PHOTOS_DIR, 'cache.json');
  try {
    const { mtimeMs } = await stat(file);
    if (last?.mtime !== mtimeMs) {
      last = { mtime: mtimeMs, album: JSON.parse(await readFile(file, 'utf8')) };
    }
  } catch (err) {
    console.error('album: could not read cache.json', err);
  }
  return last?.album ?? null;
}

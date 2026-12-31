import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { PHOTOS_DIR } from '@/lib/album';

const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

/**
 * Serves the album's previews. Next only knows the files that were in public/ when it started, so
 * photos added later would be missing there, and it makes browsers check back on every use.
 */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const type = TYPES[path.extname(file).toLowerCase()];
  const notFound = () =>
    new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });

  if (!type || !/^[\w-]+\.\w+$/.test(file)) return notFound();
  try {
    const body = await readFile(path.join(PHOTOS_DIR, 'preview', file));
    // photoSrc() puts a version in the URL that changes with the picture, so it can be kept for good.
    const versioned = new URL(req.url).searchParams.has('v');
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': type,
        'Cache-Control': versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
      },
    });
  } catch {
    return notFound();
  }
}

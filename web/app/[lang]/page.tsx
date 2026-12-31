import { preload } from 'react-dom';

import Gallery from '@/components/Gallery';
import { readAlbum } from '@/lib/album';
import { alternates, type Lang } from '@/lib/i18n';
import { thumbProps } from '@/lib/photos';

import type { Metadata } from 'next';

// The album changes while the server runs, so read it on each visit rather than at build time.
export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: Lang }>;
}): Promise<Metadata> {
  const { lang } = await params;
  return {
    alternates: alternates(lang, '/'),
  };
}

const FIRST_SCREEN = 6; // photos the browser starts fetching before any script has run

export default async function Page() {
  const album = await readAlbum();

  (album?.items || [])
    .filter((it) => it.previewPath)
    .slice(0, FIRST_SCREEN)
    .forEach((it) => {
      const { src, srcSet, sizes } = thumbProps(it);
      preload(src, { as: 'image', imageSrcSet: srcSet, imageSizes: sizes, fetchPriority: 'high' });
    });

  return <Gallery album={album} />;
}

'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import Lightbox from '@/components/Lightbox';
import PhotoGrid from '@/components/PhotoGrid';
import { TagFilter, type TagOption } from '@/components/TagFilter';
import { tagLabel, type Cache, type Item } from '@/lib/photos';

const photoInUrl = () => new URLSearchParams(window.location.search).get('photo');

export default function Gallery({ album }: { album: Cache | null }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTags, setActiveTags] = useState<string[]>([]);
  // True when opening the photo added a history entry, so closing can step back over it.
  const pushed = useRef(false);
  const lastViewed = useRef<string | null>(null);

  // The open photo lives in the URL: it can be shared, and Back closes it.
  useEffect(() => {
    const sync = () => {
      const id = photoInUrl();
      if (!id) pushed.current = false;
      setSelectedId(id);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  // Keep the gallery on the photo being viewed, so closing lands on it, then hand focus back.
  useEffect(() => {
    if (selectedId) {
      lastViewed.current = selectedId;
      const tile = document.getElementById(`photo-${selectedId}`);
      tile?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    } else if (lastViewed.current) {
      document.getElementById(`photo-${lastViewed.current}`)?.focus({ preventScroll: true });
      lastViewed.current = null;
    }
  }, [selectedId]);

  const open = useCallback((it: Item) => {
    window.history.pushState(null, '', `/?photo=${encodeURIComponent(it.id)}`);
    pushed.current = true;
    setSelectedId(it.id);
  }, []);

  const navigate = useCallback((it: Item) => {
    window.history.replaceState(null, '', `/?photo=${encodeURIComponent(it.id)}`);
    setSelectedId(it.id);
  }, []);

  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, '', '/');
      setSelectedId(null);
    }
  }, []);

  const photos = useMemo(() => (album?.items || []).filter((it) => !!it.previewPath), [album]);

  const tags = useMemo(() => {
    const byId = new Map<string, TagOption>();
    photos.forEach((it) =>
      it.tags?.forEach((t) => {
        const seen = byId.get(t.id);
        if (seen) seen.count += 1;
        else byId.set(t.id, { id: t.id, label: tagLabel(t), count: 1 });
      }),
    );
    // most used first, then A→Z
    return Array.from(byId.values()).sort(
      (a, b) => b.count - a.count || a.label.localeCompare(b.label),
    );
  }, [photos]);

  const filtered = useMemo(
    () =>
      activeTags.length
        ? photos.filter((it) => it.tags?.some((t) => activeTags.includes(t.id)))
        : photos,
    [photos, activeTags],
  );

  return (
    <div className="px-4 pt-5 sm:px-6 sm:pt-8">
      <h1 className="sr-only">Photo gallery</h1>

      {!album && (
        <div className="py-16" role="alert">
          <p className="mb-4 text-lg">The photos couldn’t be loaded.</p>
          <button className="button" onClick={() => router.refresh()}>
            Try again
          </button>
        </div>
      )}
      {album && photos.length === 0 && <p className="py-16 text-lg">No photos here yet.</p>}

      {photos.length > 0 && (
        <>
          <div className="rise mb-3 sm:mb-4">
            <TagFilter
              tags={tags}
              total={photos.length}
              active={activeTags}
              onChange={setActiveTags}
            />
          </div>
          <PhotoGrid items={filtered} onOpen={open} />
        </>
      )}

      <Lightbox items={filtered} selectedId={selectedId} onNavigate={navigate} onClose={close} />
    </div>
  );
}

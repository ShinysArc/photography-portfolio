'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  aspectRatio,
  justify,
  photoAlt,
  photoSrc,
  photoTint,
  rowTarget,
  thumbProps,
} from '@/lib/photos';
import { thumbhashToDataURL } from '@/lib/thumbhash';

import { useI18n } from './I18n';

import type { Item, Placed } from '@/lib/photos';

const GAP = 8;
const WARM_UP = { first: 12, batch: 6, every: 300 }; // photos fetched ahead of scrolling, ms

// Kept while moving between pages, so coming back to the gallery shows it as it was left:
// photos already seen don't fade in again, and the layout is right from the first frame.
const seen = new Set<string>();
let lastWidth = 0;

/** How many photos to fetch ahead: the first screens, then the rest little by little. */
function useWarmUp(total: number): number {
  const [count, setCount] = useState(WARM_UP.first);

  useEffect(() => {
    const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } })
      .connection;
    if (net?.saveData || /2g|3g/.test(net?.effectiveType ?? '')) return; // only as they scroll
    if (count >= total) return;
    const next = () => setCount((n) => n + WARM_UP.batch);
    if (document.readyState !== 'complete') {
      window.addEventListener('load', next, { once: true });
      return () => window.removeEventListener('load', next);
    }
    const t = setTimeout(next, WARM_UP.every);
    return () => clearTimeout(t);
  }, [count, total]);

  return count;
}

function Tile({
  cell: { item, x, y, width, height },
  delay,
  eager,
  onOpen,
  onRatio,
}: {
  cell: Placed<Item>;
  delay: number;
  eager: boolean;
  onOpen: (item: Item) => void;
  onRatio: (id: string, ratio: number) => void;
}) {
  const { lang } = useI18n();
  const [loaded, setLoaded] = useState(() => seen.has(item.id));
  const img = useRef<HTMLImageElement>(null);
  const blur = useMemo(
    () => (item.thumbHash ? thumbhashToDataURL(item.thumbHash) : null),
    [item.thumbHash],
  );
  const tint = photoTint(item);
  const thumb = useMemo(() => thumbProps(item), [item]);

  const onLoad = useCallback(() => {
    const el = img.current;
    if (!el?.naturalWidth) return;
    setLoaded(true);
    seen.add(item.id);
    onRatio(item.id, el.naturalWidth / el.naturalHeight);
  }, [item.id, onRatio]);

  // A cached image can finish before React attaches onLoad.
  useEffect(() => {
    if (img.current?.complete) onLoad();
  }, [onLoad]);

  return (
    // The wrapper glides to its new place when the layout changes, e.g. after filtering.
    <div
      className="absolute left-0 top-0 transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:z-10 motion-reduce:transition-none"
      style={{ width, height, transform: `translate(${x}px, ${y}px)` }}
    >
      <motion.button
        id={`photo-${item.id}`}
        onClick={() => onOpen(item)}
        onPointerEnter={() => {
          // Likely about to be opened: start on the full-size version.
          new window.Image().src = photoSrc(item);
        }}
        className="group block scroll-my-24 h-full w-full cursor-zoom-in overflow-hidden rounded-md bg-surface2 bg-cover transition-shadow duration-200 hover:shadow-[0_18px_50px_-8px_hsl(var(--tint)_45%/0.75)]"
        style={
          {
            '--tint': tint,
            backgroundImage: blur ? `url(${blur})` : undefined,
          } as React.CSSProperties
        }
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1, transition: { duration: 0.28, delay } }}
        exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.15 } }}
        whileTap={{ scale: 0.97 }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={img}
          sizes={thumb.sizes}
          srcSet={thumb.srcSet}
          src={thumb.src}
          alt={photoAlt(item, lang)}
          loading={eager ? 'eager' : 'lazy'}
          decoding={loaded ? 'sync' : 'async'}
          onLoad={onLoad}
          className={`h-full w-full object-cover transition duration-300 ease-out group-hover:scale-[1.05] motion-reduce:transform-none ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </motion.button>
    </div>
  );
}

/** Colour the page glow after the photos in the middle of the screen. */
function useGlow(box: React.RefObject<HTMLDivElement>, cells: Placed<Item>[]) {
  useEffect(() => {
    const root = document.documentElement.style;
    let frame = 0;

    const update = () => {
      frame = 0;
      if (!box.current || !cells.length) return;
      const middle = window.innerHeight / 2 - box.current.getBoundingClientRect().top;
      const row = cells.filter((c) => c.y <= middle && c.y + c.height + GAP > middle);
      const shown = row.length ? row : [cells[middle < 0 ? 0 : cells.length - 1]];
      root.setProperty('--glow-a', photoTint(shown[0].item));
      root.setProperty('--glow-b', photoTint(shown[shown.length - 1].item));
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
      root.removeProperty('--glow-a');
      root.removeProperty('--glow-b');
    };
  }, [box, cells]);
}

export default function PhotoGrid({
  items,
  onOpen,
}: {
  items: Item[];
  onOpen: (item: Item) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(lastWidth);
  const [returning] = useState(lastWidth > 0);
  const warm = useWarmUp(items.length);
  // Real ratios, kept only for photos whose metadata turned out to be wrong.
  const [measured, setMeasured] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.floor(entry.contentRect.width);
      if (!w) return; // leaving the page
      lastWidth = w;
      setWidth(w);
    });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const ratios = useMemo(() => new Map(items.map((it) => [it.id, aspectRatio(it)])), [items]);

  const onRatio = useCallback(
    (id: string, real: number) => {
      const guess = ratios.get(id);
      if (guess && Math.abs(real / guess - 1) > 0.03) {
        setMeasured((m) => (m[id] === real ? m : { ...m, [id]: real }));
      }
    },
    [ratios],
  );

  const { cells, height } = useMemo(() => {
    if (!width) return { cells: [], height: 0 };
    const ratio = (it: Item) => measured[it.id] ?? ratios.get(it.id) ?? 1.5;
    return justify(items, ratio, width, rowTarget(width), GAP);
  }, [items, width, measured, ratios]);

  useGlow(box, cells);

  return (
    <div ref={box} className="relative" style={{ height }}>
      <AnimatePresence initial={!returning}>
        {cells.map((cell, i) => (
          <Tile
            key={cell.item.id}
            cell={cell}
            delay={Math.min(i, 8) * 0.02}
            eager={i < warm}
            onOpen={onOpen}
            onRatio={onRatio}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

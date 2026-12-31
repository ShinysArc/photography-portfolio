'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { setGlow } from '@/lib/glow';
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

const FADE_IN = { duration: 180, easing: 'ease-out' };
const FADE_OUT = { duration: 100, easing: 'ease-in' };
const MOVE = { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };

type Spot = { x: number; y: number; width: number };

const at = ({ x, y }: Spot, scale = 1) => `translate(${x}px, ${y}px) scale(${scale})`;

/** What the tiles need to know to decide whether to move or to jump. Read when they are placed. */
type Motion = { on: boolean; top: number; bottom: number };

/**
 * Take a tile to its new place, e.g. after filtering. It gets its final size at once and is only
 * scaled on the way there: animating the size itself would lay out and repaint every photo on every
 * frame. Photos the filters remove or bring back fade in place. Nothing is animated off screen.
 */
function useMove(
  { x, y, width }: Spot,
  height: number,
  hidden: boolean,
  motion: React.RefObject<Motion>,
) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<(Spot & { hidden: boolean }) | null>(null);
  const flight = useRef<{ from: Spot; to: Spot; animation: Animation } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const before = last.current;
    const to = { x, y, width };
    last.current = { ...to, hidden };
    if (!el || !before) return;
    const moved = before.x !== x || before.y !== y || before.width !== width;
    if (!moved && before.hidden === hidden) return;

    // Set off from where it is right now, which may be halfway through the previous move.
    let from: Spot = before;
    if (flight.current) {
      const { from: a, to: b, animation } = flight.current;
      const p = animation.effect?.getComputedTiming().progress ?? 1;
      const mix = (u: number, v: number) => u + (v - u) * p;
      from = { x: mix(a.x, b.x), y: mix(a.y, b.y), width: mix(a.width, b.width) };
      flight.current = null;
    }
    el.getAnimations().forEach((animation) => animation.cancel());

    const { on, top, bottom } = motion.current ?? { on: false, top: 0, bottom: 0 };
    const onScreen = (spotY: number) => spotY < bottom && spotY + height > top;
    if (!on || !(onScreen(from.y) || onScreen(y))) return;

    if (hidden) {
      if (!before.hidden) {
        // It has been put away already: fade it where it was.
        const there = at(from, from.width / width);
        el.animate(
          { opacity: [1, 0], visibility: ['visible', 'visible'], transform: [there, there] },
          FADE_OUT,
        );
      }
    } else if (before.hidden) {
      el.animate({ opacity: [0, 1] }, FADE_IN);
    } else {
      const animation = el.animate({ transform: [at(from, from.width / width), at(to)] }, MOVE);
      flight.current = { from, to, animation };
      animation.onfinish = () => {
        flight.current = null;
      };
    }
  }, [x, y, width, height, hidden, motion]);

  return ref;
}

/** A spot for a filtered-out photo within the grid: beyond it, it would make the page scroll on, empty. */
function putAway({ x, y, width, height }: Spot & { height: number }, gridW: number, gridH: number) {
  const k = Math.min(1, gridW / width, gridH / height);
  return {
    x: Math.max(0, Math.min(x, gridW - width * k)),
    y: Math.max(0, Math.min(y, gridH - height * k)),
    width: width * k,
    height: height * k,
  };
}

/** Memoised: with a long album, redrawing every tile takes long enough to be felt. */
const Tile = memo(function Tile({
  item,
  x,
  y,
  width,
  height,
  hidden,
  delay,
  eager,
  motion,
  onOpen,
  onRatio,
}: {
  item: Item;
  x: number;
  y: number;
  width: number;
  height: number;
  hidden: boolean; // left out by the filters
  delay: number | null; // ms before its entrance, null for none
  eager: boolean;
  motion: React.RefObject<Motion>;
  onOpen: (item: Item) => void;
  onRatio: (id: string, ratio: number) => void;
}) {
  const { lang } = useI18n();
  const wrapper = useMove({ x, y, width }, height, hidden, motion);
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
    <div
      ref={wrapper}
      className={`absolute left-0 top-0 origin-top-left hover:z-10 ${hidden ? 'invisible' : ''}`}
      style={{ width, height, transform: at({ x, y, width }) }}
    >
      <button
        id={`photo-${item.id}`}
        onClick={() => onOpen(item)}
        onPointerEnter={() => {
          // Likely about to be opened: start on the full-size version.
          new window.Image().src = photoSrc(item);
        }}
        className={`group block h-full w-full scroll-my-24 cursor-zoom-in overflow-hidden rounded-md bg-surface2 bg-cover transition-[transform,box-shadow] duration-150 hover:shadow-[0_18px_50px_-8px_hsl(var(--tint)_45%/0.75)] active:scale-[0.98] ${delay === null ? '' : 'tile-in'}`}
        style={
          {
            '--tint': tint,
            backgroundImage: blur ? `url(${blur})` : undefined,
            animationDelay: delay ? `${delay}ms` : undefined,
          } as React.CSSProperties
        }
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
          className={`h-full w-full object-cover transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.05] motion-reduce:transform-none ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </button>
    </div>
  );
});

/** Colour the page glow after the photos in the middle of the screen. */
function useGlow(box: React.RefObject<HTMLDivElement | null>, cells: Placed<Item>[]) {
  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      if (!box.current || !cells.length) return;
      const middle = window.innerHeight / 2 - box.current.getBoundingClientRect().top;
      const row = cells.filter((c) => c.y <= middle && c.y + c.height + GAP > middle);
      const shown = row.length ? row : [cells[middle < 0 ? 0 : cells.length - 1]];
      setGlow([photoTint(shown[0].item), photoTint(shown[shown.length - 1].item)]);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [box, cells]);

  // The other pages have the glow's own colours.
  useEffect(() => () => setGlow(null), []);
}

/** `items` is the whole album and `shown` what the filters let through, in the same order. */
function PhotoGrid({
  items,
  shown,
  onOpen,
}: {
  items: Item[];
  shown: Item[];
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
    return justify(shown, ratio, width, rowTarget(width), GAP);
  }, [shown, width, measured, ratios]);

  useGlow(box, cells);

  // Filtered-out photos stay in the page, only hidden: adding and removing dozens of them at once
  // would freeze the animation it is meant to play.
  const places = useRef(new Map<string, Placed<Item>>());
  const visible = useMemo(() => new Set(cells.map((c) => c.item.id)), [cells]);
  cells.forEach((c) => places.current.set(c.item.id, c));

  // Photos move when the filters change, but keep up with the window when it is being resized.
  const motion = useRef<Motion>({ on: false, top: 0, bottom: 0 });
  const laidOut = useRef({ shown, width });
  if (laidOut.current.shown !== shown || laidOut.current.width !== width) {
    const top = -(box.current?.getBoundingClientRect().top ?? 0);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    motion.current = {
      on: laidOut.current.width === width && !still,
      top,
      bottom: top + window.innerHeight,
    };
    laidOut.current = { shown, width };
  }

  return (
    <div ref={box} className="relative" style={{ height }}>
      {items.map((item, i) => {
        const hidden = !visible.has(item.id);
        const spot = places.current.get(item.id);
        const place = spot && hidden ? putAway(spot, width, height) : spot;
        return (
          place && (
            <Tile
              key={item.id}
              item={item}
              x={place.x}
              y={place.y}
              width={place.width}
              height={place.height}
              hidden={hidden}
              delay={returning ? null : Math.min(i, 10) * 20}
              eager={i < warm}
              motion={motion}
              onOpen={onOpen}
              onRatio={onRatio}
            />
          )
        );
      })}
    </div>
  );
}

export default memo(PhotoGrid);

'use client';

import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  usePresence,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { ChevronLeft, ChevronRight, Info, X } from 'lucide-react';
import {
  memo,
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { aspectRatio, fullSrc, photoAlt, photoSrc, thumbProps, type Item } from '@/lib/photos';
import { thumbhashToDataURL } from '@/lib/thumbhash';

import ExifCard from './ExifCard';
import { useI18n } from './I18n';

const SPRING = { type: 'spring', stiffness: 480, damping: 40 } as const;
// Movements run as native animations: the browser plays those apart from the page's own work, so they
// stay smooth while it is busy, for instance decoding the next photo.
const OPEN = { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
const CLOSE = { duration: 200, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'forwards' } as const;
const BACKDROP = 200; // ms, fading over the page and away
const GLIDE = { duration: 280, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
const SLIDE_GAP = 24; // px between photos in the carousel
const AHEAD = 2; // photos kept ready on each side
const LINGER = 300; // ms on a photo before its full resolution loads, so leafing through stays light
const FLICK = 200; // px/s that turns the page however short the swipe
const DISMISS = 110; // px pulled down that closes the viewer

const BUTTON =
  'flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition duration-200 hover:bg-white/30 active:scale-90 disabled:pointer-events-none disabled:opacity-30';

type Size = { width: number; height: number };

/** How far a running glide still has the carousel from its place. */
const glideOffset = (el: HTMLElement) => parseFloat(getComputedStyle(el).translate) || 0;

/** The photo in full resolution, over its preview. It appears once it is ready to be drawn. */
function FullPhoto({ item, ratio }: { item: Item; ratio: number }) {
  const [ready, setReady] = useState(false);

  const onLoad = async (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    // Not the same framing as the preview: keep that one rather than distort the photo.
    if (Math.abs(el.naturalWidth / el.naturalHeight / ratio - 1) > 0.02) return;
    await el.decode().catch(() => {}); // away from the page's own work, so nothing stutters
    setReady(true);
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fullSrc(item)}
      alt=""
      decoding="async"
      draggable={false}
      onLoad={onLoad}
      className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
        ready ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}

/** One photo of the carousel, fitted and centred in its slot. */
const Slide = memo(function Slide({
  item,
  stage,
  size,
  left,
  viewed,
  opening,
  closing,
  hidden,
  reduced,
  onTap,
  onOpened,
  onClosed,
}: {
  item: Item;
  stage: React.RefObject<HTMLDivElement | null>;
  size: Size;
  left: number;
  viewed: boolean;
  opening: boolean;
  closing: boolean;
  hidden: boolean;
  reduced: boolean;
  onTap: () => void;
  onOpened: () => void;
  onClosed: () => void;
}) {
  const { lang } = useI18n();
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [real, setReal] = useState<number | null>(null);
  const thumb = useMemo(() => thumbProps(item), [item]);
  const guess = useMemo(() => aspectRatio(item), [item]);
  const blur = useMemo(
    () => (item.thumbHash ? thumbhashToDataURL(item.thumbHash) : null),
    [item.thumbHash],
  );

  const onLoad = useCallback(() => {
    const el = img.current;
    if (!el?.naturalWidth) return;
    setLoaded(true);
    const r = el.naturalWidth / el.naturalHeight;
    if (Math.abs(r / guess - 1) > 0.005) setReal(r);
  }, [guess]);

  // Already in the browser cache (it usually is, from the gallery): show it without a fade.
  useLayoutEffect(() => {
    if (img.current?.complete) onLoad();
  }, [onLoad]);

  // Only the photo being looked at is in full resolution: they are heavy to download and to hold.
  const [full, setFull] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFull(viewed), LINGER); // leaving, it is out of sight by then
    return () => clearTimeout(timer);
  }, [viewed]);

  // Fit the photo ourselves, so its place is known before the file has loaded.
  const ratio = real ?? guess;
  const width = Math.min(size.width, size.height * ratio);
  const height = width / ratio;
  const box = { left: (size.width - width) / 2, top: (size.height - height) / 2, width, height };

  /** The transform that lays the photo exactly over its tile in the gallery. */
  const overTile = (): Keyframe => {
    const tile = document.getElementById(`photo-${item.id}`)?.getBoundingClientRect();
    const at = stage.current?.getBoundingClientRect();
    if (!tile || !at) return { transform: 'scale(0.96)', opacity: 0 };
    const [x, y] = [tile.left - at.left - box.left, tile.top - at.top - box.top];
    return { transform: `translate(${x}px, ${y}px) scale(${tile.width / width})`, opacity: 1 };
  };

  // Grow out of the tile, and back into it. What comes next waits for the actual end.
  const flight = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el || !opening) return;
    if (reduced) {
      onOpened();
      return;
    }
    flight.current = el.animate([overTile(), { transform: 'none', opacity: 1 }], OPEN);
    flight.current.onfinish = onOpened;
    // Only once, when it appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el || !closing) return;
    if (reduced) {
      setTimeout(onClosed); // AnimatePresence has to see the photo leaving first
      return;
    }
    const { transform, opacity } = getComputedStyle(el); // may still be on its way in
    const to = overTile();
    flight.current?.cancel();
    flight.current = el.animate([{ transform, opacity }, to], CLOSE);
    flight.current.onfinish = onClosed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);

  return (
    <div
      className="pointer-events-none absolute inset-y-0 w-full"
      style={{ left, visibility: hidden ? 'hidden' : undefined }}
      aria-hidden={hidden || undefined}
    >
      <div
        ref={frame}
        className="pointer-events-auto absolute origin-top-left overflow-hidden bg-cover shadow-2xl shadow-black/40 transition-[left,top,width,height] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none md:rounded-md"
        style={{ ...box, backgroundImage: blur ? `url(${blur})` : undefined }}
        onClick={onTap}
      >
        {/* The gallery's version is already here: show it until the full-size one arrives. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          {...thumb}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={img}
          src={photoSrc(item)}
          alt={photoAlt(item, lang)}
          draggable={false}
          onLoad={onLoad}
          className={`relative h-full w-full object-cover transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {full && loaded && <FullPhoto item={item} ratio={ratio} />}
      </div>
    </div>
  );
});

function Viewer({
  items,
  index,
  onNavigate,
  onClose,
}: {
  items: Item[];
  index: number;
  onNavigate: (item: Item) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [present, remove] = usePresence();
  const reduced = useReducedMotion() ?? false;
  const dialog = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [showInfo, setShowInfo] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [openedId] = useState(items[index].id);
  // Neighbours stay out of sight while the photo flies out of, or back to, the gallery.
  const [opened, setOpened] = useState(false);
  const [started, setStarted] = useState(false);

  const track = useRef<HTMLDivElement>(null);
  const trackX = useMotionValue(0);
  const pullY = useMotionValue(0);
  const backdrop = useTransform(pullY, [0, 320], [1, 0.35]);
  const touch = useRef<{
    x: number;
    y: number;
    from: number; // where the carousel was when touched
    axis: 'x' | 'y' | null;
    trail: { x: number; y: number; at: number }[]; // recent finger positions, to measure its speed
  } | null>(null);

  const item = items[index];
  const prev = items[index - 1];
  const next = items[index + 1];
  const step = (size?.width ?? 0) + SLIDE_GAP;
  const rest = -index * step;
  const ahead = started ? AHEAD : 0;

  const go = useCallback(
    (to: Item | undefined) => {
      if (!to) return;
      setOpened(true);
      onNavigate(to);
    },
    [onNavigate],
  );

  /** Where the carousel is on screen, counting a glide in progress. */
  const position = useCallback(
    () => trackX.get() + (track.current ? glideOffset(track.current) : 0),
    [trackX],
  );

  const moveTo = useCallback(
    (x: number) => {
      track.current?.getAnimations().forEach((a) => a.cancel());
      trackX.set(x);
    },
    [trackX],
  );

  /** Put the carousel in its place, and glide there from where it was. */
  const settle = useCallback(() => {
    const from = position() - rest;
    moveTo(rest);
    if (!reduced && Math.abs(from) > 0.5) {
      track.current?.animate({ translate: [`${from}px`, '0px'] }, GLIDE);
    }
  }, [position, moveTo, rest, reduced]);

  // Glide when the photo changes, but jump when it is the screen that changed size.
  const laidOut = useRef(0);
  useLayoutEffect(() => {
    if (!size) return;
    if (laidOut.current === step) {
      settle();
    } else {
      laidOut.current = step;
      moveTo(rest);
    }
  }, [size, step, rest, settle, moveTo]);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Everything the opening doesn't need waits until it is under way, so that it starts at once:
  // touching the page's own styles, focus, and the neighbouring photos.
  useEffect(() => {
    if (!present) return;
    const root = document.documentElement;
    const { overflow, backgroundColor } = root.style;
    let later: ReturnType<typeof setTimeout>;
    let covered: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() => {
      later = setTimeout(() => {
        root.style.overflow = 'hidden';
        dialog.current?.focus();
        startTransition(() => setStarted(true));
      });
      // globals.css reserves a scrollbar gutter, which shows the root background: match the viewer.
      // Only while the viewer covers the page, or the page would jump to it instead of fading. Phones
      // have no gutter, and there pulling the photo down shows the page behind it.
      covered = setTimeout(() => {
        if (window.innerWidth > root.clientWidth) root.style.backgroundColor = '#071318';
      }, BACKDROP + 50);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(later);
      clearTimeout(covered);
      root.style.overflow = overflow;
      root.style.backgroundColor = backgroundColor;
    };
  }, [present]);

  useEffect(() => {
    if (!present) animate(pullY, 0, { duration: CLOSE.duration / 1000 });
  }, [present, pullY]);

  const onOpened = useCallback(() => setOpened(true), []);
  const onClosed = useCallback(() => remove?.(), [remove]);

  // While the page is pinch-zoomed, fingers pan the photo instead of turning the page.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onZoom = () => setZoomed(vv.scale > 1.05);
    vv.addEventListener('resize', onZoom);
    return () => vv.removeEventListener('resize', onZoom);
  }, []);

  useEffect(() => {
    if (!present) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') go(prev);
      else if (e.key === 'ArrowRight') go(next);
      else if (e.key === 'i') setShowInfo((v) => !v);
      else if (e.key === 'Tab' && dialog.current) {
        // Keep focus inside the viewer.
        const stops = Array.from(
          dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled)'),
        );
        const at = stops.indexOf(document.activeElement as HTMLElement);
        const to = e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at + 1) % stops.length;
        e.preventDefault();
        stops[to]?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [present, prev, next, go, onClose]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || zoomed) {
      touch.current = null;
      settle();
      return;
    }
    moveTo(position()); // catch the carousel mid-glide
    const { clientX: x, clientY: y } = e.touches[0];
    touch.current = { x, y, from: trackX.get(), axis: null, trail: [{ x, y, at: e.timeStamp }] };
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const t = touch.current;
    if (!t) return;
    const dx = e.touches[0].clientX - t.x;
    const dy = e.touches[0].clientY - t.y;
    const { clientX, clientY } = e.touches[0];
    t.trail = [...t.trail, { x: clientX, y: clientY, at: e.timeStamp }].slice(-5);
    if (!t.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      t.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      setOpened(true);
    }
    if (t.axis === 'x') {
      // Resist when there is nothing further that way.
      trackX.set(t.from + ((dx > 0 ? prev : next) ? dx : dx / 4));
    } else {
      pullY.set(Math.max(0, dy));
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    // px/s over the last moments; a finger that rested before lifting is not flicking
    const first = t.trail[0];
    const last = t.trail[t.trail.length - 1];
    const rested = e.timeStamp - last.at > 80;
    const speed = (from: number, to: number) =>
      rested || last.at <= first.at ? 0 : ((to - from) / (last.at - first.at)) * 1000;
    if (t.axis === 'y') {
      if (pullY.get() > DISMISS || speed(first.y, last.y) > FLICK * 3) onClose();
      else animate(pullY, 0, SPRING);
      settle();
      return;
    }
    const moved = trackX.get() - t.from; // by this finger
    const offset = trackX.get() - rest; // may include the end of the previous glide
    const speedX = speed(first.x, last.x);
    const turned =
      Math.abs(speedX) > FLICK
        ? Math.sign(speedX) === Math.sign(moved) // flicking back at the end means "stay"
        : Math.abs(offset) > step * 0.3 && Math.sign(offset) === Math.sign(moved);
    const to = t.axis === 'x' && turned ? (moved > 0 ? prev : next) : undefined;
    if (to) go(to);
    else settle();
  };

  const onTouchCancel = () => {
    touch.current = null;
    animate(pullY, 0, SPRING);
    settle();
  };

  // The surroundings follow the photo a moment later rather than hold it up.
  const settled = useDeferredValue(item);
  const blur = settled.thumbHash ? thumbhashToDataURL(settled.thumbHash) : null;

  const toggleInfo = useCallback(() => setShowInfo((v) => !v), []);
  const showNeighbours = opened && present;

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={t.viewer.label}
      tabIndex={-1}
      className={`fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden text-white !outline-none ${
        present ? '' : 'pointer-events-none'
      }`}
    >
      {/* The backdrop is the photo's thumbhash stretched out: only its colours, and no costly blur. */}
      <motion.div className="absolute inset-0" style={{ opacity: backdrop }}>
        <motion.div
          className="absolute inset-0 overflow-hidden bg-[#071318]"
          initial={{ opacity: 0 }}
          animate={{ opacity: present ? 1 : 0 }}
          transition={{ duration: BACKDROP / 1000 }}
        >
          <AnimatePresence>
            {blur && (
              <motion.div
                key={settled.id}
                className="absolute -inset-[20%] bg-[length:100%_100%]"
                style={{ backgroundImage: `url(${blur})` }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              />
            )}
          </AnimatePresence>
          <div className="absolute inset-0 bg-[#071318]/65" />
        </motion.div>
      </motion.div>

      <motion.div
        className="relative z-10 flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] sm:px-6 sm:pt-4"
        initial={{ opacity: 0, transform: 'translateY(-20px)' }}
        animate={
          present
            ? { opacity: 1, transform: 'translateY(0px)' }
            : { opacity: 0, transform: 'translateY(-20px)' }
        }
      >
        <p className="mr-auto text-[0.95rem] tabular-nums text-white/85" aria-live="polite">
          {t.viewer.position(index + 1, items.length)}
        </p>
        <button
          className={BUTTON}
          disabled={!prev}
          onClick={() => go(prev)}
          aria-label={t.viewer.previous}
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <button
          className={BUTTON}
          disabled={!next}
          onClick={() => go(next)}
          aria-label={t.viewer.next}
        >
          <ChevronRight className="h-6 w-6" />
        </button>
        <button
          className={`${BUTTON} ${showInfo ? '!bg-white/90 !text-[#071318]' : ''}`}
          onClick={toggleInfo}
          aria-label={t.viewer.details}
          aria-pressed={showInfo}
        >
          <Info className="h-5 w-5" />
        </button>
        <button className={BUTTON} onClick={onClose} aria-label={t.viewer.close}>
          <X className="h-6 w-6" />
        </button>
      </motion.div>

      <div className="relative flex min-h-0 flex-1 flex-col gap-3 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3 md:flex-row md:items-center md:gap-6 md:p-6 md:pt-4">
        <div
          ref={stage}
          className={`relative min-h-0 w-full flex-1 md:h-full ${
            zoomed ? 'touch-auto' : 'touch-pinch-zoom'
          } ${showNeighbours ? '[overflow-x:clip]' : ''}`}
          onClick={(e) => e.target === e.currentTarget && onClose()}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchCancel}
        >
          <motion.div
            ref={track}
            className="pointer-events-none absolute inset-0 will-change-transform"
            style={{ x: trackX, y: pullY }}
          >
            {size &&
              items.slice(Math.max(0, index - ahead), index + ahead + 1).map((it) => {
                const current = it.id === item.id;
                return (
                  <Slide
                    key={it.id}
                    item={it}
                    stage={stage}
                    size={size}
                    left={items.indexOf(it) * step}
                    viewed={current && showNeighbours}
                    opening={it.id === openedId}
                    closing={current && !present}
                    hidden={!current && !showNeighbours}
                    reduced={reduced}
                    onTap={toggleInfo}
                    onOpened={onOpened}
                    onClosed={onClosed}
                  />
                );
              })}
          </motion.div>
        </div>

        <AnimatePresence mode="popLayout">
          {showInfo && (
            <motion.aside
              key="info"
              aria-label={t.viewer.details}
              className="mx-4 shrink-0 md:mx-0 md:w-80"
              initial={{ opacity: 0, transform: 'translateY(40px)' }}
              animate={
                present
                  ? { opacity: 1, transform: 'translateY(0px)' }
                  : { opacity: 0, transform: 'translateY(40px)' }
              }
              exit={{ opacity: 0, transform: 'translateY(40px)' }}
              transition={SPRING}
            >
              <ExifCard item={settled} />
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function Lightbox({
  items,
  selectedId,
  onNavigate,
  onClose,
}: {
  items: Item[];
  selectedId: string | null;
  onNavigate: (item: Item) => void;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const index = selectedId ? items.findIndex((it) => it.id === selectedId) : -1;

  return createPortal(
    <AnimatePresence>
      {index >= 0 && (
        <Viewer
          key="viewer"
          items={items}
          index={index}
          onNavigate={onNavigate}
          onClose={onClose}
        />
      )}
    </AnimatePresence>,
    document.body,
  );
}

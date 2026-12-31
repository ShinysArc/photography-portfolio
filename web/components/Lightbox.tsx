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
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { aspectRatio, photoAlt, photoSrc, thumbProps, type Item } from '@/lib/photos';
import { thumbhashToDataURL } from '@/lib/thumbhash';

import ExifCard from './ExifCard';
import { useI18n } from './I18n';

const SPRING = { type: 'spring', stiffness: 260, damping: 30 } as const;
const GLIDE = { type: 'spring', stiffness: 300, damping: 36, restDelta: 0.5 } as const;
const CLOSE_MS = 380;
const SLIDE_GAP = 24; // px between photos in the carousel
const AHEAD = 2; // photos kept ready on each side
const FLICK = 200; // px/s that turns the page however short the swipe
const DISMISS = 110; // px pulled down that closes the viewer

const BUTTON =
  'flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition duration-300 hover:bg-white/30 active:scale-90 disabled:pointer-events-none disabled:opacity-30';

type Size = { width: number; height: number };
type Pose = { x: number; y: number; scale: number; opacity: number };

const AT_REST: Pose = { x: 0, y: 0, scale: 1, opacity: 1 };

/** One photo of the carousel, fitted and centred in its slot. */
function Slide({
  item,
  stage,
  size,
  left,
  opening,
  closing,
  hidden,
  onTap,
}: {
  item: Item;
  stage: React.RefObject<HTMLDivElement>;
  size: Size;
  left: number;
  opening: boolean;
  closing: boolean;
  hidden: boolean;
  onTap: () => void;
}) {
  const { lang } = useI18n();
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

  // Fit the photo ourselves, so its place is known before the file has loaded.
  const ratio = real ?? guess;
  const width = Math.min(size.width, size.height * ratio);
  const height = width / ratio;
  const box = { left: (size.width - width) / 2, top: (size.height - height) / 2, width, height };

  /** The pose that lays the photo exactly over its tile in the gallery. */
  const overTile = (): Pose => {
    const tile = document.getElementById(`photo-${item.id}`)?.getBoundingClientRect();
    const at = stage.current?.getBoundingClientRect();
    if (!tile || !at) return { x: 0, y: 0, scale: 0.9, opacity: 0 };
    return {
      x: tile.left - at.left - box.left,
      y: tile.top - at.top - box.top,
      scale: tile.width / width,
      opacity: 1,
    };
  };

  return (
    <div
      className="pointer-events-none absolute inset-y-0 w-full"
      style={{ left, visibility: hidden ? 'hidden' : undefined }}
      aria-hidden={hidden || undefined}
    >
      <motion.div
        className="pointer-events-auto absolute overflow-hidden bg-cover shadow-2xl shadow-black/40 transition-[left,top,width,height] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none md:rounded-md"
        style={{
          ...box,
          originX: 0,
          originY: 0,
          backgroundImage: blur ? `url(${blur})` : undefined,
        }}
        initial={opening ? overTile() : false}
        animate={closing ? overTile() : AT_REST}
        transition={closing ? { duration: CLOSE_MS / 1000, ease: [0.3, 0, 0.1, 1] } : SPRING}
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
      </motion.div>
    </div>
  );
}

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
  const reduced = useReducedMotion();
  const dialog = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [showInfo, setShowInfo] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [openedId] = useState(items[index].id);
  // Neighbours stay out of sight while the photo flies out of, or back to, the gallery.
  const [opened, setOpened] = useState(false);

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

  const go = useCallback(
    (to: Item | undefined) => {
      if (!to) return;
      setOpened(true);
      onNavigate(to);
    },
    [onNavigate],
  );

  const settle = useCallback(() => {
    if (reduced) trackX.set(rest);
    else animate(trackX, rest, GLIDE); // carries on at the speed of the finger
  }, [reduced, rest, trackX]);

  // Glide when the photo changes, but jump when it is the screen that changed size.
  const laidOut = useRef(0);
  useLayoutEffect(() => {
    if (!size) return;
    if (laidOut.current === step) {
      settle();
    } else {
      laidOut.current = step;
      trackX.stop();
      trackX.set(rest);
    }
  }, [size, step, rest, settle, trackX]);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const { overflow, backgroundColor } = root.style;
    root.style.overflow = 'hidden';
    // globals.css reserves a scrollbar gutter, which shows the root background: match the viewer.
    root.style.backgroundColor = '#071318';
    dialog.current?.focus();
    const t = setTimeout(() => setOpened(true), 600);
    return () => {
      clearTimeout(t);
      root.style.overflow = overflow;
      root.style.backgroundColor = backgroundColor;
    };
  }, []);

  useEffect(() => {
    if (present) return;
    animate(pullY, 0, { duration: CLOSE_MS / 1000 });
    const t = setTimeout(remove, CLOSE_MS);
    return () => clearTimeout(t);
  }, [present, remove, pullY]);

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
    trackX.stop(); // catch the carousel mid-glide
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

  const blur = useMemo(
    () => (item.thumbHash ? thumbhashToDataURL(item.thumbHash) : null),
    [item.thumbHash],
  );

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
          transition={{ duration: 0.35 }}
        >
          <AnimatePresence>
            {blur && (
              <motion.div
                key={item.id}
                className="absolute -inset-[20%] bg-[length:100%_100%]"
                style={{ backgroundImage: `url(${blur})` }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6 }}
              />
            )}
          </AnimatePresence>
          <div className="absolute inset-0 bg-[#071318]/65" />
        </motion.div>
      </motion.div>

      <motion.div
        className="relative z-10 flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] sm:px-6 sm:pt-4"
        initial={{ opacity: 0, y: -20 }}
        animate={present ? { opacity: 1, y: 0 } : { opacity: 0, y: -20 }}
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
            className="pointer-events-none absolute inset-0 will-change-transform"
            style={{ x: trackX, y: pullY }}
          >
            {size &&
              items.slice(Math.max(0, index - AHEAD), index + AHEAD + 1).map((it) => {
                const current = it.id === item.id;
                return (
                  <Slide
                    key={it.id}
                    item={it}
                    stage={stage}
                    size={size}
                    left={items.indexOf(it) * step}
                    opening={it.id === openedId}
                    closing={current && !present}
                    hidden={!current && !showNeighbours}
                    onTap={toggleInfo}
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
              initial={{ opacity: 0, y: 60, scale: 0.94 }}
              animate={
                present ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 60, scale: 0.94 }
              }
              exit={{ opacity: 0, y: 60, scale: 0.94 }}
              transition={SPRING}
            >
              <ExifCard item={item} />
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

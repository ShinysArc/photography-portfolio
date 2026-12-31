'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Camera, CircleDot, Focus, Gauge, Timer } from 'lucide-react';
import { memo } from 'react';

import { type Lang } from '@/lib/i18n';
import { photoTint, tagLabel, type Exif, type Item } from '@/lib/photos';

import ApertureIcon from './ApertureIcon';
import { useI18n } from './I18n';

function takenOn(e: Exif, lang: Lang): string {
  const d = e.dateTimeOriginal ? new Date(e.dateTimeOriginal) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/** A value that rolls over when the photo changes. */
function Rolling({ value }: { value: string }) {
  return (
    <span className="relative inline-flex overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function ExifCard({ item }: { item: Item }) {
  const { lang, t: text } = useI18n();
  const { exif } = item;
  const tint = photoTint(item);
  const icon = 'h-5 w-5 shrink-0 text-[hsl(var(--tint)_78%)] transition-colors duration-200';

  const settings = [
    exif.focalLength && {
      label: text.exif.focal,
      value: `${exif.focalLength} mm`,
      icon: <Focus className={icon} />,
    },
    exif.fNumber && {
      label: text.exif.aperture,
      value: `f/${exif.fNumber}`,
      icon: <ApertureIcon f={exif.fNumber} className={icon} />,
    },
    exif.exposureTime && {
      label: text.exif.shutter,
      value: `${exif.exposureTime} s`,
      icon: <Timer className={icon} />,
    },
    exif.iso && { label: text.exif.iso, value: `${exif.iso}`, icon: <Gauge className={icon} /> },
  ].filter((s) => !!s);

  const details = [
    { label: text.exif.camera, value: exif.model, icon: <Camera className={icon} /> },
    { label: text.exif.taken, value: takenOn(exif, lang), icon: <CalendarDays className={icon} /> },
    { label: text.exif.lens, value: exif.lensModel, icon: <CircleDot className={icon} /> },
  ].filter((d) => d.value);

  const tags = item.tags || [];

  return (
    <div
      className="rounded-[1.75rem] bg-[hsl(var(--tint)_16%/0.88)] p-4 text-white shadow-2xl shadow-black/40 ring-1 ring-inset ring-white/10 transition-colors duration-200 md:p-5"
      style={{ '--tint': tint } as React.CSSProperties}
    >
      {settings.length > 0 && (
        <dl className="grid grid-cols-4 gap-2 md:grid-cols-2">
          {settings.map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center rounded-2xl bg-white/[0.08] px-1 py-2.5 md:items-start md:p-4"
            >
              <dt>
                {s.icon}
                <span className="sr-only md:not-sr-only md:mt-3 md:block md:text-sm md:text-white/70">
                  {s.label}
                </span>
              </dt>
              <dd className="mt-1.5 whitespace-nowrap text-[0.95rem] font-semibold tabular-nums md:mt-0 md:text-xl">
                <Rolling value={s.value} />
              </dd>
            </div>
          ))}
        </dl>
      )}

      {details.length > 0 && (
        <dl className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2 md:mt-5 md:block md:space-y-3.5">
          {details.map((d) => (
            <div key={d.label} className="flex items-center gap-3 text-sm md:text-[0.95rem]">
              <dt>
                {d.icon}
                <span className="sr-only">{d.label}</span>
              </dt>
              <dd className="min-w-0 leading-snug">{d.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {tags.length > 0 && (
        <ul aria-label={text.exif.tags} className="mt-3.5 flex flex-wrap gap-2 md:mt-5">
          {tags.map((t) => (
            <li
              key={t.id}
              className="rounded-full bg-[hsl(var(--tint)_78%/0.2)] px-3 py-1 text-sm transition-colors duration-200"
            >
              {tagLabel(t, lang)}
            </li>
          ))}
        </ul>
      )}

      {!settings.length && !details.length && !tags.length && (
        <p className="text-sm text-white/80">{text.exif.none}</p>
      )}
    </div>
  );
}

export default memo(ExifCard);

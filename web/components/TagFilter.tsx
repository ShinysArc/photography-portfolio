'use client';

import clsx from 'clsx';

import { useI18n } from './I18n';

export type TagOption = { id: string; label: string; count: number };

export function TagFilter({
  tags,
  total,
  active,
  onChange,
}: {
  tags: TagOption[];
  total: number;
  active: string[];
  onChange: (ids: string[]) => void;
}) {
  const { t: text } = useI18n();

  const toggle = (id: string) =>
    onChange(active.includes(id) ? active.filter((x) => x !== id) : [...active, id]);

  const chip = (label: string, count: number, pressed: boolean, onClick: () => void) => (
    <button
      key={label}
      onClick={onClick}
      aria-pressed={pressed}
      className={clsx(
        'flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[0.95rem] transition duration-200 active:scale-95',
        pressed
          ? 'bg-accent text-accentFg shadow-lg shadow-accent/25'
          : 'bg-card/60 text-text hover:bg-card',
      )}
    >
      {label}
      <span className="tabular-nums opacity-75">{count}</span>
    </button>
  );

  return (
    <div
      role="group"
      aria-label={text.gallery.filter}
      // Scrolling clips the shadows, so it gets room for them below; from sm up it wraps instead.
      className="-mx-4 -mb-6 flex gap-2 overflow-x-auto px-4 pb-8 pt-2 [scrollbar-width:none] sm:mx-0 sm:mb-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-2"
    >
      {chip(text.gallery.all, total, active.length === 0, () => onChange([]))}
      {tags.map((t) => chip(t.label, t.count, active.includes(t.id), () => toggle(t.id)))}
    </div>
  );
}

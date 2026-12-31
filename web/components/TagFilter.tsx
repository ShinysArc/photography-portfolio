'use client';

import clsx from 'clsx';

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
  const toggle = (id: string) =>
    onChange(active.includes(id) ? active.filter((x) => x !== id) : [...active, id]);

  const chip = (label: string, count: number, pressed: boolean, onClick: () => void) => (
    <button
      key={label}
      onClick={onClick}
      aria-pressed={pressed}
      className={clsx(
        'flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[0.95rem] transition duration-300 active:scale-95',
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
      aria-label="Filter by tag"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {chip('All', total, active.length === 0, () => onChange([]))}
      {tags.map((t) => chip(t.label, t.count, active.includes(t.id), () => toggle(t.id)))}
    </div>
  );
}

import { useId } from 'react';

import type { Lang } from '@/lib/i18n';

/** Round flag for a language. Drawn here because Windows has no flag emoji. */
export function Flag({ lang, className }: { lang: Lang; className?: string }) {
  const clip = useId();

  return (
    <svg viewBox="15 0 30 30" className={className} aria-hidden>
      {lang === 'fr' ? (
        <>
          <path fill="#000091" d="M15 0h10v30H15z" />
          <path fill="#fff" d="M25 0h10v30H25z" />
          <path fill="#e1000f" d="M35 0h10v30H35z" />
        </>
      ) : (
        <>
          <clipPath id={clip}>
            <path d="M30 15h30v15zv15H0zH0V0zV0h30z" />
          </clipPath>
          <path fill="#012169" d="M0 0h60v30H0z" />
          <path stroke="#fff" strokeWidth="6" d="M0 0l60 30M60 0L0 30" />
          <path
            stroke="#c8102e"
            strokeWidth="4"
            clipPath={`url(#${clip})`}
            d="M0 0l60 30M60 0L0 30"
          />
          <path stroke="#fff" strokeWidth="10" d="M30 0v30M0 15h60" />
          <path stroke="#c8102e" strokeWidth="6" d="M30 0v30M0 15h60" />
        </>
      )}
    </svg>
  );
}

'use client';

import clsx from 'clsx';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { barePath, localePath } from '@/lib/i18n';

import { useI18n } from './I18n';
import { LangSwitch } from './LangSwitch';
import { ThemeToggle } from './ThemeToggle';

const LINKS = [
  { href: '/', key: 'gallery' },
  { href: '/about', key: 'about' },
  { href: '/gear', key: 'gear' },
  { href: '/contact', key: 'contact' },
] as const;

export default function Navbar() {
  const { lang, t } = useI18n();
  const path = barePath(usePathname());

  return (
    <header className="pointer-events-none sticky -top-16 [&>*]:pointer-events-auto sm:top-0 z-40 flex flex-wrap items-center justify-between gap-x-2 px-4 pt-3 sm:px-6 sm:pt-4">
      <Link
        href={localePath(lang, '/')}
        className="flex min-h-[3.25rem] items-center rounded-full bg-card/75 px-4 font-semibold tracking-tight min-[380px]:px-5 min-[380px]:text-lg shadow-lg shadow-black/5 backdrop-blur-xl transition-colors duration-300 hover:text-accent"
      >
        Stéphane Gelibert
      </Link>
      {/* Below sm the links take their own row, and only that row stays on screen when scrolling. */}
      <nav
        aria-label={t.nav.label}
        className="order-last mt-2 flex w-full rounded-full bg-card/75 p-1 shadow-lg shadow-black/5 backdrop-blur-xl sm:order-none sm:ml-auto sm:mt-0 sm:w-auto"
      >
        {LINKS.map(({ href, key }) => {
          const current = path === href;
          return (
            <Link
              key={href}
              href={localePath(lang, href)}
              aria-current={current ? 'page' : undefined}
              className={clsx(
                'relative flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full px-1 text-sm transition-colors min-[360px]:px-2 min-[360px]:text-[0.95rem] sm:px-4 duration-300',
                current ? 'text-accentFg' : 'text-muted hover:text-text',
              )}
            >
              {current && (
                <motion.span
                  layoutId="nav-current"
                  className="absolute inset-0 rounded-full bg-accent"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              <span className="relative">{t.nav[key]}</span>
            </Link>
          );
        })}
      </nav>
      <div className="flex gap-2">
        <LangSwitch />
        <ThemeToggle />
      </div>
    </header>
  );
}

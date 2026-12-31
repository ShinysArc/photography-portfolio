'use client';

import clsx from 'clsx';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ThemeToggle } from './ThemeToggle';

const LINKS = [
  { href: '/', label: 'Gallery' },
  { href: '/about', label: 'About' },
  { href: '/gear', label: 'Gear' },
  { href: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="pointer-events-none sticky -top-16 [&>*]:pointer-events-auto sm:top-0 z-40 flex flex-wrap items-center justify-between gap-x-4 px-4 pt-3 sm:px-6 sm:pt-4">
      <Link
        href="/"
        className="flex min-h-[3.25rem] items-center rounded-full bg-card/75 px-5 text-lg font-semibold tracking-tight shadow-lg shadow-black/5 backdrop-blur-xl transition-colors duration-300 hover:text-accent"
      >
        Stéphane Gelibert
      </Link>
      {/* Below sm the links take their own row, and only that row stays on screen when scrolling. */}
      <nav
        aria-label="Main"
        className="order-last mt-2 flex w-full rounded-full bg-card/75 p-1 shadow-lg shadow-black/5 backdrop-blur-xl sm:order-none sm:ml-auto sm:mt-0 sm:w-auto"
      >
        {LINKS.map(({ href, label }) => {
          const current = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? 'page' : undefined}
              className={clsx(
                'relative flex min-h-11 flex-1 items-center justify-center rounded-full px-4 text-[0.95rem] transition-colors duration-300',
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
              <span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
      <ThemeToggle />
    </header>
  );
}

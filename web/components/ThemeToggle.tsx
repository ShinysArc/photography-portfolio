'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import { useI18n } from './I18n';

export function ThemeToggle() {
  const { t } = useI18n();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted ? theme === 'dark' || resolvedTheme === 'dark' : false;

  const handleClick = () => {
    const root = document.documentElement;
    root.classList.add('theme-transition');
    requestAnimationFrame(() => {
      setTheme(isDark ? 'light' : 'dark');
      setTimeout(() => root.classList.remove('theme-transition'), 350);
    });
  };

  return (
    <button
      aria-label={t.nav.theme}
      onClick={handleClick}
      className="inline-flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-full bg-card/75 text-text shadow-lg shadow-black/5 backdrop-blur-xl transition duration-300 hover:text-accent active:scale-90"
    >
      <span
        className="relative inline-flex h-5 w-5 items-center justify-center"
        suppressHydrationWarning
      >
        <Sun
          className={`h-5 w-5 transition duration-500 ${isDark ? 'rotate-90 scale-50 opacity-0' : 'opacity-100'}`}
          aria-hidden={isDark}
        />
        <Moon
          className={`h-5 w-5 absolute inset-0 transition duration-500 ${isDark ? 'opacity-100' : '-rotate-90 scale-50 opacity-0'}`}
          aria-hidden={!isDark}
        />
      </span>
    </button>
  );
}

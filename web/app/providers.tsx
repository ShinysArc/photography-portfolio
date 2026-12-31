'use client';

import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from 'next-themes';
import { useEffect, useLayoutEffect } from 'react';

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Changing language renders <html> anew, without the class next-themes had put on it. It adds it back,
 * but only after a frame in the wrong colours, so do it before that frame.
 */
function KeepTheme() {
  useBeforePaint(() => {
    let theme: string | null = null;
    try {
      theme = localStorage.getItem('theme');
    } catch {
      // storage blocked: follow the system
    }
    const dark =
      theme === 'dark' ||
      (theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  }, []);
  return null;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <KeepTheme />
      <MotionConfig reducedMotion="user" transition={{ duration: 0.22, ease: 'easeOut' }}>
        {children}
      </MotionConfig>
    </ThemeProvider>
  );
}

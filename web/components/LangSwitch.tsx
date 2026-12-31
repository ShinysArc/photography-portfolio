'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { barePath, LANG_COOKIE, localePath } from '@/lib/i18n';

import { Flag } from './Flag';
import { useI18n } from './I18n';

export function LangSwitch() {
  const { lang } = useI18n();
  const path = barePath(usePathname());
  const other = lang === 'en' ? 'fr' : 'en';

  // Saved on press, before any navigation, including opening the link in a new tab.
  const remember = () => {
    document.cookie = `${LANG_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <Link
      href={localePath(other, path)}
      hrefLang={other}
      lang={other}
      // Fetched ahead, it would be redirected according to the language in use now.
      prefetch={false}
      scroll={false}
      onPointerDown={remember}
      onClick={remember}
      aria-label={other === 'fr' ? 'Passer en français' : 'Switch to English'}
      className="group inline-flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-full bg-card/75 shadow-lg shadow-black/5 backdrop-blur-xl transition duration-300 active:scale-90"
    >
      <Flag
        lang={other}
        className="h-7 w-7 rounded-full ring-1 ring-black/15 transition-transform duration-300 group-hover:scale-110"
      />
    </Link>
  );
}

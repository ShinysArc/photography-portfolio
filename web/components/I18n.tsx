'use client';

import { createContext, useContext } from 'react';

import { dictionaries, type Lang } from '@/lib/i18n';

const LangContext = createContext<Lang>('en');

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** The current language and its texts, for client components. */
export function useI18n() {
  const lang = useContext(LangContext);
  return { lang, t: dictionaries[lang] };
}

'use client';

import Link from 'next/link';

import { useI18n } from '@/components/I18n';
import { localePath } from '@/lib/i18n';

export default function NotFound() {
  const { lang, t } = useI18n();

  return (
    <section className="page rise">
      <h1 className="page-title mb-3">{t.notFound.title}</h1>
      <p className="mb-8 max-w-prose text-muted">
        {t.notFound.before}
        <Link href={localePath(lang, '/contact')} className="text-link">
          {t.notFound.link}
        </Link>
        .
      </p>
      <Link href={localePath(lang, '/')} className="button">
        {t.notFound.back}
      </Link>
    </section>
  );
}

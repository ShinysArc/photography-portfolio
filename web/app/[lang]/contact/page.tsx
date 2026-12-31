import ContactForm from '@/components/ContactForm';
import { alternates, dictionaries, type Lang } from '@/lib/i18n';

import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: Lang }>;
}): Promise<Metadata> {
  const { lang } = await params;
  return {
    title: dictionaries[lang].nav.contact,
    alternates: alternates(lang, '/contact'),
  };
}

export default function ContactPage() {
  return <ContactForm />;
}

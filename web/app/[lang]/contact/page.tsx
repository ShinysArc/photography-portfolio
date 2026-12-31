import ContactForm from '@/components/ContactForm';
import { alternates, dictionaries, type Lang } from '@/lib/i18n';

import type { Metadata } from 'next';

export const generateMetadata = ({ params }: { params: { lang: Lang } }): Metadata => ({
  title: dictionaries[params.lang].nav.contact,
  alternates: alternates(params.lang, '/contact'),
});

export default function ContactPage() {
  return <ContactForm />;
}

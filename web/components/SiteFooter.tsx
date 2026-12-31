import { dictionaries, type Lang } from '@/lib/i18n';

export default function SiteFooter({ lang }: { lang: Lang }) {
  return (
    <footer className="px-4 py-8 text-sm text-muted sm:px-6">
      © {new Date().getFullYear()} Stéphane Gelibert. {dictionaries[lang].site.rights}
    </footer>
  );
}

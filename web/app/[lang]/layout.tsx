import '../globals.css';

import localFont from 'next/font/local';

import { LangProvider } from '@/components/I18n';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import { dictionaries, LANGS, type Lang } from '@/lib/i18n';

import Providers from '../providers';

import type { Metadata, Viewport } from 'next';

// Bricolage Grotesque, served from here. It redraws itself for its size: more character in titles,
// plainer in small text.
const sans = localFont({
  src: '../fonts/bricolage-grotesque.woff2',
  weight: '200 800',
  variable: '--font-sans',
});

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#dfedf0' },
    { media: '(prefers-color-scheme: dark)', color: '#0a1c24' },
  ],
};

type Props = { params: Promise<{ lang: string }> };

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = (await params) as { lang: Lang };
  const { site } = dictionaries[lang];
  return {
    metadataBase: new URL('https://photo.stephanegelibert.com'),
    title: {
      default: site.title,
      template: '%s · Stéphane Gelibert',
    },
    description: site.description,
    applicationName: 'Photo Portfolio',
    authors: [{ name: 'Stéphane Gelibert', url: 'https://photo.stephanegelibert.com' }],
    robots: { index: true, follow: true },

    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
        { url: '/icon-512.png', type: 'image/png', sizes: '512x512' },
      ],
      apple: [{ url: '/apple-touch-icon.png' }],
      shortcut: ['/favicon.ico'],
      other: [{ rel: 'mask-icon', url: '/safari-pinned-tab.svg', color: '#000000' }],
    },

    openGraph: {
      type: 'website',
      locale: lang === 'fr' ? 'fr_FR' : 'en_US',
      siteName: 'Stéphane Gelibert',
      title: site.title,
      description: site.tagline,
      images: [{ url: '/og.jpg', width: 1200, height: 630, alt: site.preview }],
    },

    twitter: {
      card: 'summary_large_image',
      title: site.title,
      description: site.tagline,
      images: ['/og.jpg'],
    },

    manifest: '/site.webmanifest',
  };
}

export default async function RootLayout({
  children,
  params,
}: Props & { children: React.ReactNode }) {
  const { lang } = (await params) as { lang: Lang };
  return (
    <html lang={lang} className={sans.variable} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <LangProvider lang={lang}>
          <Providers>
            <div
              id="glow"
              aria-hidden
              className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
            >
              <div className="absolute inset-0">
                <div className="glow glow-a" />
                <div className="glow glow-b" />
              </div>
            </div>
            <Navbar />
            <main className="flex-1">{children}</main>
            <SiteFooter lang={lang} />
          </Providers>
        </LangProvider>
      </body>
    </html>
  );
}

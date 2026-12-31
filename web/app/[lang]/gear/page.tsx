import Image from 'next/image';

import { gear, type GearPhoto } from '@/data/gear';
import { alternates, dictionaries, type Lang } from '@/lib/i18n';

import type { Metadata } from 'next';

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return {
    title: dictionaries[lang].nav.gear,
    alternates: alternates(lang, '/gear'),
  };
}

const srcOf = (p: GearPhoto) => (p.kind === 'immich' ? `/api/img/${p.assetId}?q=preview` : p.src);

export default async function GearPage({ params }: Props) {
  const { lang } = await params;
  return (
    <section className="page">
      <h1 className="rise page-title mb-8">{dictionaries[lang].nav.gear}</h1>

      <div className="space-y-10">
        {gear.map((g, i) => (
          <section
            key={g.group.en}
            className="rise"
            style={{ '--i': i + 1 } as React.CSSProperties}
          >
            <h2 className="mb-4 text-lg font-medium text-muted">{g.group[lang]}</h2>
            <div className="space-y-6">
              {g.items.map((item) => (
                <article
                  key={item.name}
                  className={`panel group grid gap-1 p-3 ${item.photo ? 'md:grid-cols-2' : ''}`}
                >
                  <div className="space-y-2 empty:hidden">
                    {[...(item.photo ? [item.photo] : []), ...(item.gallery ?? [])].map((p) => (
                      <div
                        key={srcOf(p)}
                        className="relative aspect-[3/2] overflow-hidden rounded-2xl bg-white"
                      >
                        <Image
                          src={srcOf(p)}
                          alt={item.name}
                          fill
                          sizes="(max-width: 768px) 100vw, 480px"
                          className="object-contain transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transform-none"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="max-w-prose self-center p-4 sm:p-8">
                    <h3 className="text-2xl font-semibold">{item.name}</h3>
                    {item.note && <p className="mt-1 text-muted">{item.note[lang]}</p>}
                    {item.about && (
                      <p className="mt-4 whitespace-pre-wrap leading-relaxed">{item.about[lang]}</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

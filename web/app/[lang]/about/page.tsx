import Image from 'next/image';
import Link from 'next/link';

import { alternates, dictionaries, type Lang } from '@/lib/i18n';

import type { Metadata } from 'next';

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return {
    title: dictionaries[lang].nav.about,
    alternates: alternates(lang, '/about'),
  };
}

const English = () => (
  <>
    <p>
      I&apos;m Stéphane, and welcome to my photography portfolio. I&apos;ve always had a camera
      close by, what started as a small hobby quickly became something I can&apos;t imagine leaving
      behind. During my time as president of my uni&apos;s photography club{' '}
      <Link href="https://ephemere.photo/" className="text-link">
        Ephemere
      </Link>
      , I spent countless nights shooting parties, and events. Those experiences taught me how to
      capture people&apos;s energy, movement, and the atmosphere of a moment before it fades.
    </p>

    <p>
      Outside of events, I take my camera everywhere I go. When I travel, it&apos;s always one of
      the first things I pack. I love taking portraits of friends, wandering through new streets,
      and finding beauty in small, quiet details that most people might overlook.
    </p>

    <p>
      I also enjoy simple walks with no destination, just me and my camera, seeing what catches my
      eye.
    </p>

    <p>
      If you like my work or just want to talk photography, feel free to reach out through the{' '}
      <Link href="/contact" className="text-link">
        contact page
      </Link>
      .
    </p>
  </>
);

const French = () => (
  <>
    <p>
      Je m’appelle Stéphane, bienvenue sur mon portfolio photo. J’ai toujours eu un appareil à
      portée de main, et ce qui n’était au départ qu’un petit loisir est vite devenu quelque chose
      dont je ne pourrais plus me passer. Quand j’étais président d’
      <Link href="https://ephemere.photo/" className="text-link">
        Ephemere
      </Link>
      , le club photo de mon université, j’ai passé d’innombrables nuits à photographier des soirées
      et des événements. J’y ai appris à saisir l’énergie des gens, le mouvement et l’atmosphère
      d’un instant avant qu’il ne disparaisse.
    </p>

    <p>
      En dehors des événements, j’emporte mon appareil partout. Quand je voyage, c’est toujours
      l’une des premières choses que je mets dans mon sac. J’aime faire le portrait de mes amis,
      flâner dans des rues que je ne connais pas et trouver de la beauté dans les petits détails
      discrets que la plupart des gens ne remarquent pas.
    </p>

    <p>
      J’aime aussi les balades sans destination, juste mon appareil et moi, à l’affût de ce qui
      attire mon regard.
    </p>

    <p>
      Si mon travail vous plaît ou si vous avez simplement envie de parler photo, n’hésitez pas à
      m’écrire depuis la{' '}
      <Link href="/fr/contact" className="text-link">
        page de contact
      </Link>
      .
    </p>
  </>
);

export default async function AboutPage({ params }: Props) {
  const { lang } = await params;
  return (
    <section className="page grid items-start gap-6 md:grid-cols-[2fr_3fr] md:gap-8">
      <Image
        src="/me.jpg"
        alt={
          lang === 'fr'
            ? 'Canon EOS R6 Mark II sur une surface sombre et réfléchissante'
            : 'Canon EOS R6 Mark II on a dark reflective surface'
        }
        width={7141}
        height={4761}
        sizes="(max-width: 768px) 100vw, 480px"
        className="rise h-auto w-full rounded-[1.75rem] shadow-xl shadow-black/25"
        priority
      />

      <article
        className="rise panel max-w-prose space-y-5 p-6 leading-relaxed sm:p-8"
        style={{ '--i': 1 } as React.CSSProperties}
      >
        <h1 className="page-title">{dictionaries[lang].nav.about}</h1>
        {lang === 'fr' ? <French /> : <English />}
      </article>
    </section>
  );
}

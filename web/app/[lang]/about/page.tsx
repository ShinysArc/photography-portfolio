import Image from 'next/image';
import Link from 'next/link';

export default function AboutPage() {
  return (
    <section className="page grid items-start gap-6 md:grid-cols-[2fr_3fr] md:gap-8">
      <Image
        src="/me.jpg"
        alt="Canon EOS R6 Mark II on a dark reflective surface"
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
        <h1 className="page-title">About</h1>
        <p>
          I&apos;m Stéphane, and welcome to my photography portfolio. I&apos;ve always had a camera
          close by, what started as a small hobby quickly became something I can&apos;t imagine
          leaving behind. During my time as president of my uni&apos;s photography club{' '}
          <Link href="https://ephemere.photo/" className="text-link">
            Ephemere
          </Link>
          , I spent countless nights shooting parties, and events. Those experiences taught me how
          to capture people&apos;s energy, movement, and the atmosphere of a moment before it fades.
        </p>

        <p>
          Outside of events, I take my camera everywhere I go. When I travel, it&apos;s always one
          of the first things I pack. I love taking portraits of friends, wandering through new
          streets, and finding beauty in small, quiet details that most people might overlook.
        </p>

        <p>
          I also enjoy simple walks with no destination, just me and my camera, seeing what catches
          my eye.
        </p>

        <p>
          If you like my work or just want to talk photography, feel free to reach out through the{' '}
          <Link href="/contact" className="text-link">
            contact page
          </Link>
          .
        </p>
      </article>
    </section>
  );
}

import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="page rise">
      <h1 className="page-title mb-3">Page not found</h1>
      <p className="mb-8 max-w-prose text-muted">
        This page doesn’t exist or has moved. If a link on the site brought you here, please{' '}
        <Link href="/contact" className="text-link">
          let me know
        </Link>
        .
      </p>
      <Link href="/" className="button">
        Back to the gallery
      </Link>
    </section>
  );
}

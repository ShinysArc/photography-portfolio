import { NextResponse, type NextRequest } from 'next/server';

import { barePath, LANG_COOKIE, localePath, type Lang } from '@/lib/i18n';

/** The visitor's choice if they made one, else whichever of our languages their browser ranks first. */
function preferred(req: NextRequest): Lang {
  const chosen = req.cookies.get(LANG_COOKIE)?.value;
  if (chosen === 'en' || chosen === 'fr') return chosen;

  const ranked = (req.headers.get('accept-language') ?? '')
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(';');
      const q = params.find((p) => p.trim().startsWith('q='));
      return { lang: tag.split('-')[0], q: q ? Number(q.trim().slice(2)) || 0 : 1 };
    })
    .filter(({ lang, q }) => q > 0 && (lang === 'en' || lang === 'fr'))
    .sort((a, b) => b.q - a.q);
  return ranked[0]?.lang === 'fr' ? 'fr' : 'en';
}

export function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const { pathname } = url;
  const path = barePath(pathname);

  if (pathname === localePath('fr', path)) return NextResponse.next();

  // English pages have no prefix: /en/about is only their internal address.
  if (pathname !== path) {
    url.pathname = path;
    return NextResponse.redirect(url);
  }
  if (preferred(req) === 'fr') {
    url.pathname = localePath('fr', path);
    return NextResponse.redirect(url);
  }
  url.pathname = path === '/' ? '/en' : `/en${path}`;
  return NextResponse.rewrite(url);
}

// Pages only: not the API, the photos, or any other file.
export const config = { matcher: ['/((?!api/|_next/|img/|photos/|.*\\.).*)'] };

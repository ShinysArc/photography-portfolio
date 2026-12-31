/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Self-contained output for the Nix package; Docker uses `next start`, which doesn't support it.
  output: process.env.NEXT_STANDALONE ? 'standalone' : undefined,
  images: {
    // Few sizes, so each photo is only resized a handful of times.
    imageSizes: [256, 384],
    deviceSizes: [640, 828, 1080, 1440],
    minimumCacheTTL: 31536000,
    // The album's photos carry a version (?v=...), which has to be allowed.
    localPatterns: [{ pathname: '/img/**' }, { pathname: '/**', search: '' }],
  },
  allowedDevOrigins: ['photo.stephanegelibert.com'],
  async rewrites() {
    return [
      // English pages have no prefix. Everything that isn't a page is left alone, as in proxy.ts.
      { source: '/', destination: '/en' },
      {
        source: '/:path((?!api/|_next/|img/|photos/|(?:en|fr)(?:/|$)|.*\\.).*)',
        destination: '/en/:path',
      },
      { source: '/api/:path*', destination: `${process.env.NEXT_PUBLIC_API_BASE}/api/:path*` },
    ];
  },
};
export default nextConfig;

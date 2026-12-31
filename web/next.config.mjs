/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Few sizes, so each photo is only resized a handful of times.
    imageSizes: [256, 384],
    deviceSizes: [640, 828, 1080, 1440],
    minimumCacheTTL: 31536000,
  },
  allowedDevOrigins: ['photo.stephanegelibert.com'],
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${process.env.NEXT_PUBLIC_API_BASE}/api/:path*` },
    ];
  },
};
export default nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@courtly/shared', '@courtly/ui', 'mapbox-gl'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;

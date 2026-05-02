/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@courtly/shared', '@courtly/ui'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
};

export default nextConfig;

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Jewel photos in our Vercel Blob store. Their addresses end in ?v=..., so any search is allowed.
    remotePatterns: [
      { protocol: 'https', hostname: 'qfbsn94ay2tkuc2y.public.blob.vercel-storage.com' },
    ],
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;

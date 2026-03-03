/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['sharp'],
  // output: 'export',
  // experimental: {
  //   serverActions: {},
  //   serverComponentsExternalPackages: ['sharp', 'pino', 'pino-pretty'],
  // },
  images: { unoptimized: true },
};

module.exports = nextConfig;
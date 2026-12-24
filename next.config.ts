import type { NextConfig } from 'next';
import path from 'path';

const projectRoot = path.resolve(__dirname);

const nextConfig: NextConfig = {
  // Desktop / portable packaging uses standalone server output.
  output: "standalone",
  // Keep tracing/standalone rooted at this repo even if a parent lockfile exists.
  outputFileTracingRoot: projectRoot,
  turbopack: {
    root: projectRoot,
  },
  outputFileTracingExcludes: {
    "*": [
      "./desktop/runtime/**/*",
      "./desktop/dist/**/*",
      "./horse-analysis-worker/**/*",
      "./data/**/*",
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*',
        pathname: '/**',
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '500mb',
    },
  },
};

export default nextConfig;

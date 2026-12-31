import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function nextConfig(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    output: 'standalone',
    images: {
      unoptimized: true,
    },
    trailingSlash: false,
    experimental: {
      optimizePackageImports: ['lucide-react', 'three'],
    },
    webpack: (config) => {
      if (config.output) {
        config.output.chunkLoadTimeout = 300000;
      }
      return config;
    },
  };
}

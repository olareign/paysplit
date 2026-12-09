import type { NextConfig } from 'next';

const API_URL = process.env.API_URL ?? 'http://localhost:4100';

/**
 * The browser only talks to this origin. /api/* is proxied to the API server, so the session cookie is
 * first-party, httpOnly, and never readable by page scripts.
 */
const config: NextConfig = {
  transpilePackages: ['@paysplit/contracts'],
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;

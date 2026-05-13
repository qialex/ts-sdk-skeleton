import type { NextConfig } from 'next';
const config: NextConfig = {
  output: 'standalone',
  async headers() {
    return [{
      source: '/api/:path*',
      headers: [
        { key: 'Access-Control-Allow-Origin',  value: process.env.WEB_URL ?? '*' },
        { key: 'Access-Control-Allow-Methods', value: 'GET,POST,OPTIONS' },
        { key: 'Access-Control-Allow-Headers', value: 'Content-Type,Authorization' },
      ],
    }];
  },
};
export default config;

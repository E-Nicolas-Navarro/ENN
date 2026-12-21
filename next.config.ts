import type { NextConfig } from 'next';
const config: NextConfig = {
  devIndicators: false,
  // The dev command binds all interfaces. Allow both the loopback IP
  // and the existing LAN preview when Next advertises "localhost".
  allowedDevOrigins: ['127.0.0.1', '192.168.*.*'],
  async headers() {
    // These public URLs are stable, not content hashes. Revalidate after
    // a day rather than redownloading the two GLBs on every navigation.
    return ['/fonts/:font.woff2', '/studies/sentinel/v6/:model.glb'].map(source => ({
      source,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }],
    }));
  },
  webpack(config) {
    // Supply only the deformable checkpoint via URL. The port's default
    // loader inlines six models and imports node:fs/promises in the browser.
    config.module.rules.push({
      test: /[\\/]nedo-web-sim[\\/]dist[\\/]index\.js$/,
      resolve: { alias: { './weights/index.js$': false } },
    });
    return config;
  },
};
export default config;

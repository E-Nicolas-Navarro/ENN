import type { NextConfig } from 'next';
const config: NextConfig = {
  devIndicators: false,
  // Let other devices on the local network open the dev server (e.g. http://192.168.68.56:3000).
  allowedDevOrigins: ['192.168.*.*'],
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

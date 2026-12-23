import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import harden from './scripts/harden.mjs';

// Canonical origin. Override at build time: SITE_URL=https://example.org npm run build
const site = process.env.SITE_URL || 'https://drsrmittal.com';

export default defineConfig({
  site,
  integrations: [
    react(),
    // Keep prototype/debug routes out of the sitemap.
    sitemap({ filter: (page) => !/\/(proto|review|visits\/desk|visits\/status)(\/|$)/.test(page) }),
    harden(), // production only: drop debug pages, write security headers (scripts/harden.mjs)
  ],
  server: { port: 4321, host: true },
  // Local dev only: the visits API runs from scripts/dev-api.mjs (on Cloudflare it is a Pages Function).
  vite: { server: { proxy: { '/api': 'http://127.0.0.1:8788' } } },
});

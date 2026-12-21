// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import serviceWorker from './integrations/service-worker.mjs';
import { localCloudflare } from './tools/local-cloudflare.mjs';

// For GitHub Pages at https://<user>.github.io/<repo>/ set
// SITE_URL=https://<user>.github.io and BASE_PATH=/<repo>/ at build time.
const site = process.env.SITE_URL ?? 'http://localhost:4321';
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  integrations: [react(), serviceWorker()],
  vite: {
    // localCloudflare: daily rewrites and API in the dev server (see tools/local-cloudflare.mjs).
    plugins: [tailwindcss(), localCloudflare()],
  },
});

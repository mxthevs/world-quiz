// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import serviceWorker from './integrations/service-worker.mjs';
import { localCloudflare } from './tools/local-cloudflare.mjs';

// SITE_URL is the public origin (e.g. https://wq.<subdomain>.workers.dev). The deployed site is
// served at the root; set BASE_PATH=/<path>/ only to build for a subpath. See docs/DEPLOY.md.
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

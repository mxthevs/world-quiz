// Serves the built site (dist/) the way Cloudflare will: static files, the
// rewrites in _redirects and the daily API. Used by `pnpm run preview` and the
// end-to-end tests, until they can run on `wrangler dev`.
//
// Usage: node tools/preview.mjs [--port 4322]

import { fileURLToPath } from 'node:url';
import { createServer, preview } from 'vite';
import { localCloudflareMiddleware } from './local-cloudflare.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const i = process.argv.indexOf('--port');
const port = i > 0 ? Number(process.argv[i + 1]) : 4321;

// A Vite server only to load worker/index.ts (TypeScript, with the @/ alias).
const loader = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  optimizeDeps: { noDiscovery: true, include: [] },
});

const server = await preview({
  root,
  configFile: false,
  appType: 'mpa',
  build: { outDir: 'dist' },
  preview: { port, strictPort: true },
  plugins: [
    {
      name: 'wq-local-cloudflare-preview',
      configurePreviewServer(s) {
        s.middlewares.use(
          localCloudflareMiddleware({
            loadWorker: () => loader.ssrLoadModule('/worker/index.ts'),
            redirects: 'dist/_redirects',
          }),
        );
      },
    },
  ],
});
server.printUrls();

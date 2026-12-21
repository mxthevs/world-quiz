// Local stand-in for Cloudflare, for `pnpm run dev`, `pnpm run preview` and the
// end-to-end tests: the rewrites in public/_redirects and the daily API served
// by the real Worker handler (worker/index.ts).
//
// Local only: the secret defaults to a fixed development value, KV is kept in
// memory, and an `x-local-now` request header (epoch ms) overrides the server
// clock so tests can play days before the launch. The deployed Worker has none
// of this.

import fs from 'node:fs';

const DEV_SECRET = 'local-dev-secret';

/** Rewrite rules with status 200 from a Cloudflare `_redirects` file. */
function readRewrites(file) {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.replace(/#.*/, '').trim().split(/\s+/))
    .filter((parts) => parts.length === 3 && parts[2] === '200' && parts[0].endsWith('*'))
    .map(([from, to]) => ({ prefix: from.slice(0, -1), to }));
}

function memoryKv() {
  const data = new Map();
  return {
    get: (key) => Promise.resolve(data.has(key) ? JSON.parse(data.get(key)) : null),
    put: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
  };
}

/**
 * Connect middleware. `loadWorker` returns the module of worker/index.ts (it is
 * TypeScript, so a Vite server loads it).
 */
export function localCloudflareMiddleware({ loadWorker, redirects = 'public/_redirects' }) {
  const env = { DAILY_SECRET: process.env.DAILY_SECRET ?? DEV_SECRET, DAILY_KV: memoryKv() };
  const rewrites = readRewrites(redirects);
  return async (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      try {
        const { handleApi } = await loadWorker();
        const fake = Number(req.headers['x-local-now']);
        const now = Number.isFinite(fake) && fake > 0 ? fake : Date.now();
        const request = new Request(url, { method: req.method, headers: { accept: '*/*' } });
        const response = await handleApi(request, env, { waitUntil: () => {} }, now);
        if (!response) return next();
        res.statusCode = response.status;
        response.headers.forEach((value, key) => res.setHeader(key, value));
        res.end(req.method === 'HEAD' ? undefined : await response.text());
      } catch (e) {
        next(e);
      }
      return;
    }
    const rule = rewrites.find((r) => url.pathname.startsWith(r.prefix) && url.pathname !== r.to);
    if (rule) req.url = rule.to + url.search;
    next();
  };
}

/** Vite plugin for the dev server (astro dev). */
export function localCloudflare() {
  return {
    name: 'wq-local-cloudflare',
    configureServer(server) {
      server.middlewares.use(
        localCloudflareMiddleware({ loadWorker: () => server.ssrLoadModule('/worker/index.ts') }),
      );
    },
  };
}

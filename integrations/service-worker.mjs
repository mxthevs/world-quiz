// Astro integration: writes dist/sw.js at the end of the build with the list
// of files to precache, so the quiz works offline after the first visit.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  });
}

/** Precached files: app, fonts, data, flags, silhouettes and main pages (not maps). */
function shouldPrecache(f) {
  if (f.startsWith('og/') || ['sw.js', 'sitemap.xml', 'robots.txt'].includes(f)) return false;
  // Maps belong to the detail pages, which are not precached either: they are cached as they
  // are viewed. The same goes for the map library (src/features/map/engines/), loaded on demand.
  if (f.startsWith('maps/')) return false;
  if (/^_astro\/maplibre[.-]/.test(f)) return false;
  // Cloudflare reads _redirects and _headers as configuration and does not serve them.
  if (['_redirects', '_headers'].includes(f)) return false;
  // GitHub Pages does not serve dotfiles (e.g. .nojekyll); a single 404 makes the whole
  // install fail, so the site would never work offline.
  if (f.split('/').some((part) => part.startsWith('.'))) return false;
  if (f.endsWith('.html')) {
    const depth = f.split('/').length;
    // index.html, <lang>/index.html, <lang>/<section>/index.html (no detail pages)
    return depth <= 3;
  }
  return true;
}

export default function serviceWorker() {
  let base = '/';
  return {
    name: 'world-quiz-service-worker',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      },
      'astro:build:done': ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        const files = walk(out).filter(shouldPrecache).sort();
        const template = fs.readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
        const hash = crypto.createHash('sha256').update(template);
        for (const f of files) hash.update(f).update(fs.readFileSync(path.join(out, f)));
        const version = hash.digest('hex').slice(0, 12);
        const urls = files.map((f) => base + f.replace(/(^|\/)index\.html$/, '$1'));
        const sw = template
          .replace('__VERSION__', JSON.stringify(version))
          .replace('__PRECACHE__', JSON.stringify(urls))
          .replace('__BASE__', JSON.stringify(base));
        fs.writeFileSync(path.join(out, 'sw.js'), sw);
        logger.info(`sw.js: ${urls.length} files precached (version ${version})`);
      },
    },
  };
}

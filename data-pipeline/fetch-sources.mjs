// Downloads the raw geographic sources (Natural Earth, public domain).
// Files are stored in data-pipeline/sources/ (not tracked by git).
//
// Each source is pinned to a commit and checked against a SHA-256 hash, so the same inputs always
// produce the same dataset and a changed upstream file cannot slip into the build unnoticed.
// To update a source: change the commit, run this script once, and copy the reported hash.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sources');

// natural-earth-vector v5.1.0, the last commit that changed this file.
const NE_COMMIT = '117488dc884bad03366ff727eca013e434615127';

const SOURCES = [
  {
    name: 'ne_10m_admin_0_map_units.geojson',
    url: `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${NE_COMMIT}/geojson/ne_10m_admin_0_map_units.geojson`,
    sha256: '57da82be755f4afccd8f3b14251bb2752f5df1395f47d2d86f817470c4a48862',
  },
];

fs.mkdirSync(dir, { recursive: true });
for (const { name, url, sha256 } of SOURCES) {
  process.stdout.write(`downloading ${name}… `);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} while downloading ${url}`);
  const data = Buffer.from(await res.arrayBuffer());
  const actual = createHash('sha256').update(data).digest('hex');
  if (actual !== sha256) {
    throw new Error(`checksum mismatch for ${name}: expected ${sha256}, got ${actual}`);
  }
  fs.writeFileSync(path.join(dir, name), data);
  console.log('ok');
}

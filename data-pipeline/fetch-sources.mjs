// Downloads the raw geographic sources (Natural Earth, public domain).
// Files are stored in data-pipeline/sources/ (not tracked by git).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sources');
// Set NE_REF to a commit SHA for reproducible builds; defaults to master.
const NE_REF = process.env.NE_REF ?? 'master';
const FILES = {
  'ne_10m_admin_0_map_units.geojson': `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${NE_REF}/geojson/ne_10m_admin_0_map_units.geojson`,
};

fs.mkdirSync(dir, { recursive: true });
for (const [name, url] of Object.entries(FILES)) {
  process.stdout.write(`downloading ${name}… `);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} while downloading ${url}`);
  fs.writeFileSync(path.join(dir, name), Buffer.from(await res.arrayBuffer()));
  console.log('ok');
}

// Downloads the raw geographic sources (Natural Earth, public domain): the map units and the
// point-of-view editions used for claim maps. The OpenStreetMap microstate outlines have their own
// script (fetch-osm.mjs).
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

const neUrl = (name) => {
  return `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${NE_COMMIT}/geojson/${name}`;
};

// Point-of-view editions of Admin 0 countries: each draws the world as one country sees it. Only
// the countries listed in curated/maps.mjs (CLAIM_VIEWS) are downloaded.
const POV_SHA256 = {
  arg: '83a55f2265dfaee266c79df5ef163d9a5c89a6932e32c69eab55a52a290cd2e8',
  chn: 'dab7224a97ca866c50ff587e0974676f333702326926485f1f19cf88ef38245b',
  ind: 'f5938d65303d51216cf539a09c5ac723127922fc23abc4cab81126e73ea5f4f1',
  jpn: '30248bc5a64173d86442b955d6eb90234b017f4962f049c678c07d373a231bc0',
  mar: '474169b7e499b67cbf3ed120fec1f122b23c952ade3fb470d901fccda5bd80d9',
  nep: '562f9c5fecfdb30ce83583c376b6e993548163f06a5a492f3a21b4b4c7c95b5f',
  pak: '777fcd9ca518a8c131fcb51a34feac2d2d68b07b9738790b9f5799e7439e550c',
  prt: '0ebeebc82406a157115996a32252baef23b945a91fb45284a2dd57aba0082d8f',
  pse: 'b15d8ea331d592f2ddcf3b4b94339edc97e932d35c71d1585886a77c0de7fdfd',
  ukr: '8e0535f616b36893b421e2ef5b95452a69d2ac0b712713edbb55c24f334972ca',
};

const SOURCES = [
  {
    name: 'ne_10m_admin_0_map_units.geojson',
    url: neUrl('ne_10m_admin_0_map_units.geojson'),
    sha256: '57da82be755f4afccd8f3b14251bb2752f5df1395f47d2d86f817470c4a48862',
  },
  ...Object.entries(POV_SHA256).map(([pov, sha256]) => {
    const name = `ne_10m_admin_0_countries_${pov}.geojson`;
    return { name, url: neUrl(name), sha256 };
  }),
];

fs.mkdirSync(dir, { recursive: true });
const hashOf = (data) => createHash('sha256').update(data).digest('hex');
/** Whether `file` exists and matches `sha256` (read once, no separate existence check). */
function isCached(file, sha256) {
  try {
    return hashOf(fs.readFileSync(file)) === sha256;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}
for (const { name, url, sha256 } of SOURCES) {
  const file = path.join(dir, name);
  if (isCached(file, sha256)) {
    console.log(`${name} already present`);
    continue;
  }
  process.stdout.write(`downloading ${name}… `);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} while downloading ${url}`);
  const data = Buffer.from(await res.arrayBuffer());
  const actual = hashOf(data);
  if (actual !== sha256) {
    throw new Error(`checksum mismatch for ${name}: expected ${sha256}, got ${actual}`);
  }
  fs.writeFileSync(path.join(dir, name), data);
  console.log('ok');
}

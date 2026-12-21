// Extracts detailed microstate outlines from OpenStreetMap data and writes
// data-pipeline/curated/osm/microstates.geojson (© OpenStreetMap contributors, ODbL 1.0).
//
// Natural Earth draws Vatican City with 7 points, too coarse for a map that zooms in. The source is
// the `countries-land-10m` release of geo-maps (https://github.com/simonepri/geo-maps, v0.6.0):
// OpenStreetMap country boundaries already clipped to the coastline, simplified to 10 m. For each
// entity in OSM_OUTLINES (curated/maps.mjs) this script writes:
//   - its outline;
//   - a detail box around it and the land inside the box, which replaces Natural Earth there at
//     close zoom, so the coast and the neighbors line up with the outline.
//
// The download is large (168 MB), so the result is committed and this script runs by hand
// (`pnpm run data:osm`), not in CI. The download is pinned to a release and checked against a
// SHA-256 hash.
//
// Usage: node data-pipeline/fetch-osm.mjs
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { intersection, union } from 'polyclip-ts';
import { OSM_OUTLINES } from './curated/maps.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(here, 'sources', 'countries-land-10m.geo.json');
const URL_ =
  'https://github.com/simonepri/geo-maps/releases/download/v0.6.0/countries-land-10m.geo.json';
const SHA256 = '61baa35a5e7f28a84d2773a62f770662454e5affa69959f03a29bcd278af3967';
const OUT = path.join(here, 'curated', 'osm', 'microstates.geojson');

/** ISO alpha-3 code of each microstate in the source (its only property). */
const ALPHA3 = { AD: 'AND', GI: 'GIB', LI: 'LIE', MC: 'MCO', MO: 'MAC', SM: 'SMR', VA: 'VAT' };
/** Margin around the outline, as a fraction of its size, and the minimum in degrees. */
const BOX_MARGIN = 0.5;
const BOX_MIN_MARGIN_DEG = 0.03;
/** Coordinates are rounded to 1e-6° (about 0.1 m). */
const PRECISION = 1e6;

const hashOf = (data) => createHash('sha256').update(data).digest('hex');

/** The cached source if it matches the pinned hash, else null. Read once, then only these bytes are used. */
function readCached() {
  try {
    const data = fs.readFileSync(SRC);
    return hashOf(data) === SHA256 ? data : null;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

let source = readCached();
if (!source) {
  console.log('downloading countries-land-10m.geo.json (168 MB)…');
  const res = await fetch(URL_);
  if (!res.ok) throw new Error(`${res.status} while downloading ${URL_}`);
  const data = Buffer.from(await res.arrayBuffer());
  const actual = hashOf(data);
  if (actual !== SHA256) throw new Error(`checksum mismatch: expected ${SHA256}, got ${actual}`);
  fs.mkdirSync(path.dirname(SRC), { recursive: true });
  fs.writeFileSync(SRC, data);
  source = data;
}
const features = JSON.parse(source.toString('utf8')).features;

/** A GeoJSON geometry as polyclip geometry (a list of polygons). */
const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

function bboxOf(polys) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polys) {
    for (const [x, y] of poly[0]) {
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
  }
  return b;
}

const overlaps = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const boxPolygon = ([w, s, e, n]) => {
  return [
    [
      [w, s],
      [e, s],
      [e, n],
      [w, n],
      [w, s],
    ],
  ];
};

const round = (polys) => {
  return polys.map((poly) => {
    return poly.map((ring) => {
      return ring.map(([x, y]) => [
        Math.round(x * PRECISION) / PRECISION,
        Math.round(y * PRECISION) / PRECISION,
      ]);
    });
  });
};

const out = [];
for (const [code, { landlocked }] of Object.entries(OSM_OUTLINES)) {
  const a3 = ALPHA3[code] ?? fail(`no alpha-3 code for ${code}`);
  const f = features.find((x) => x.properties.A3 === a3) ?? fail(`${a3} not in the source`);
  // Outer rings only: the holes in the source are lakes (it is land-only), which Natural Earth and
  // the rest of the map draw as land. None of these microstates contains an enclave.
  const outline = polysOf(f.geometry).map((poly) => [poly[0]]);
  const b = bboxOf(outline);
  const mx = Math.max((b[2] - b[0]) * BOX_MARGIN, BOX_MIN_MARGIN_DEG);
  const my = Math.max((b[3] - b[1]) * BOX_MARGIN, BOX_MIN_MARGIN_DEG);
  const box = [b[0] - mx, b[1] - my, b[2] + mx, b[3] + my];
  const boxPoly = boxPolygon(box);

  // Land inside the box: every country polygon that reaches it, clipped to it.
  const pieces = [];
  for (const g of features) {
    for (const poly of polysOf(g.geometry)) {
      if (!overlaps(bboxOf([poly]), box)) continue;
      const clipped = intersection([poly], boxPoly);
      if (clipped.length) pieces.push(clipped);
    }
  }
  const merged = pieces.length ? union(pieces[0], ...pieces.slice(1)) : [];
  const area = (polys) => {
    let a = 0;
    for (const poly of polys) {
      for (const [i, ring] of poly.entries()) {
        let s = 0;
        for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
          s += (ring[j][0] - ring[k][0]) * (ring[j][1] + ring[k][1]);
        }
        a += (i === 0 ? 1 : -1) * Math.abs(s / 2);
      }
    }
    return a;
  };
  // Sanity check against the curated flag. Country polygons in the source do not share their
  // borders exactly, so a landlocked box shows thin gaps: its land is the whole box instead.
  const share = area(merged) / area([boxPoly]);
  if (landlocked && share < 0.95) throw new Error(`${code}: landlocked, but the box is not land`);
  if (!landlocked && share > 0.95) throw new Error(`${code}: coastal, but the box is all land`);
  const land = landlocked ? [boxPoly] : merged;

  out.push(
    {
      type: 'Feature',
      properties: { code, role: 'outline' },
      geometry: { type: 'MultiPolygon', coordinates: round(outline) },
    },
    {
      type: 'Feature',
      properties: {
        code,
        role: 'land',
        box: box.map((v) => Math.round(v * PRECISION) / PRECISION),
      },
      geometry: { type: 'MultiPolygon', coordinates: round(land) },
    },
  );
  console.log(
    `${code}: ${outline.length} polygon(s), land covers ${(share * 100).toFixed(0)}% of the box`,
  );
}

function fail(message) {
  throw new Error(message);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(
  OUT,
  JSON.stringify({
    type: 'FeatureCollection',
    license: 'ODbL-1.0',
    attribution: '© OpenStreetMap contributors',
    source: 'OpenStreetMap via geo-maps v0.6.0 (countries-land-10m)',
    features: out,
  }) + '\n',
);
console.log(`wrote ${path.relative(process.cwd(), OUT)}`);

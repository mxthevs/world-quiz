// Generates, from Natural Earth 1:10m (public domain):
//   - data-pipeline/generated/silhouettes/<CODE>.svg  silhouette of each entity
//   - data-pipeline/generated/geo.json                area, neighbors and centroid
//
// Usage: node data-pipeline/build-geo.mjs
// Requires data-pipeline/sources/ne_10m_admin_0_map_units.geojson
// (download it with `pnpm run data:fetch`).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoArea, geoCentroid, geoPath, geoAzimuthalEqualArea } from 'd3-geo';
import { topology } from 'topojson-server';
import { neighbors } from 'topojson-client';
import { CODES } from './lib/entities-universe.mjs';
import { SILHOUETTE_OVERRIDES } from './curated/silhouettes.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(here, 'sources', 'ne_10m_admin_0_map_units.geojson');
const OUT_DIR = path.join(here, 'generated');
const SIL_DIR = path.join(OUT_DIR, 'silhouettes');

const EARTH_RADIUS_KM = 6371.0088;
const VIEW = 1000;
const PAD = 40;

// Natural Earth units without their own ISO code (ISO_A2_EH = -99) or
// assigned to another code, and where they go in our dataset.
const REASSIGN = {
  'Johnston Atoll': 'UM',
  'Jarvis I.': 'UM',
  'Baker I.': 'UM',
  'Howland I.': 'UM',
  'Wake Atoll': 'UM',
  'Midway Is.': 'UM',
  'Navassa I.': 'UM',
  'Palmyra Atoll': 'UM',
  'Kingman Reef': 'UM',
  'Jan Mayen I.': 'SJ',
  Somaliland: 'SO',
  'N. Cyprus': 'CY',
  'Cyprus U.N. Buffer Zone': 'CY',
};
// Dropped units (they belong to no dataset entity, or are islets that
// distort the silhouette).
const DROP = new Set(['Clipperton I.', 'Brazilian I.']);

function log(...a) {
  console.log('[geo]', ...a);
}

const ne = JSON.parse(fs.readFileSync(SRC, 'utf8'));

/** @type {Record<string, number[][][][]>} code -> list of polygons */
const polysByCode = Object.fromEntries(CODES.map((c) => [c, []]));

for (const f of ne.features) {
  const p = f.properties;
  if (DROP.has(p.NAME)) continue;
  const code = REASSIGN[p.NAME] ?? p.ISO_A2_EH;
  if (!polysByCode[code]) continue;
  const g = f.geometry;
  if (g.type === 'Polygon') polysByCode[code].push(g.coordinates);
  else if (g.type === 'MultiPolygon') polysByCode[code].push(...g.coordinates);
}

const missing = CODES.filter((c) => polysByCode[c].length === 0);
if (missing.length) throw new Error(`No geometry in Natural Earth: ${missing.join(', ')}`);

// d3-geo expects clockwise exterior rings (spherical convention). GeoJSON
// uses the opposite winding; a polygon with area > 2π is inverted.
function rewind(poly) {
  const a = geoArea({ type: 'Polygon', coordinates: poly });
  return a > 2 * Math.PI ? poly.map((ring) => [...ring].reverse()) : poly;
}
for (const c of CODES) polysByCode[c] = polysByCode[c].map(rewind);

const geomOf = (polys) => ({ type: 'MultiPolygon', coordinates: polys });

// ---------------------------------------------------------------------------
// Neighbors (shared land borders)
// ---------------------------------------------------------------------------
log('computing neighbors…');
const fc = {
  type: 'GeometryCollection',
  geometries: CODES.map((c) => ({ ...geomOf(polysByCode[c]), id: c })),
};
const topo = topology({ e: fc }, 1e6);
const nb = neighbors(topo.objects.e.geometries);
const neighborsByCode = {};
CODES.forEach((c, i) => {
  neighborsByCode[c] = [...new Set(nb[i].map((j) => CODES[j]))].filter((x) => x !== c).sort();
});

// ---------------------------------------------------------------------------
// Silhouettes
// ---------------------------------------------------------------------------

/** Picks the "main territory": largest polygon + nearby neighbors. */
function mainCluster(code, polys) {
  const ov = SILHOUETTE_OVERRIDES[code] ?? {};
  if (ov.keepAll) return polys;
  // With the absolute minimum distance, atoll archipelagos (Maldives,
  // Tuvalu, Marshall Islands) become invisible dots. If the cluster ends up
  // much larger than the main island, redo it without that distance.
  const withAbs = cluster(polys, ov, true);
  if (withAbs.spread <= 8) return withAbs.polys;
  return cluster(polys, ov, false).polys;
}

function cluster(polys, ov, useAbsGap) {
  const items = polys.map((poly) => ({
    poly,
    area: geoArea({ type: 'Polygon', coordinates: poly }),
  }));
  items.sort((a, b) => b.area - a.area);
  const main = items[0];
  const center = geoCentroid({ type: 'Polygon', coordinates: main.poly });
  const proj = geoAzimuthalEqualArea().rotate([-center[0], -center[1]]).scale(1).translate([0, 0]);
  const pathGen = geoPath(proj);
  for (const it of items) it.b = pathGen.bounds({ type: 'Polygon', coordinates: it.poly });

  const k = ov.gapFactor ?? 0.35;
  const minAreaRatio = ov.minAreaRatio ?? 0.0005;
  // Absolute minimum distance (in Earth radii) for grouping islands, so that
  // small archipelagos (Cape Verde, Comoros) do not lose islands.
  const absGap = useAbsGap ? (ov.minGapKm ?? 300) / EARTH_RADIUS_KM : 0;
  const bboxGap = (a, b) => {
    const dx = Math.max(0, a[0][0] - b[1][0], b[0][0] - a[1][0]);
    const dy = Math.max(0, a[0][1] - b[1][1], b[0][1] - a[1][1]);
    return Math.hypot(dx, dy);
  };
  let bbox = main.b.map((p) => [...p]);
  const chosen = [main];
  let changed = true;
  while (changed) {
    changed = false;
    const diag = Math.hypot(bbox[1][0] - bbox[0][0], bbox[1][1] - bbox[0][1]);
    for (const it of items) {
      if (chosen.includes(it)) continue;
      // Distance to the nearest already chosen polygon.
      const gap = Math.min(...chosen.map((c) => bboxGap(it.b, c.b)));
      // Tiny islets are only included if they touch the cluster.
      const tiny = it.area < main.area * minAreaRatio;
      const limit = tiny ? diag * 0.02 : Math.max(diag * k, absGap);
      if (gap <= limit) {
        chosen.push(it);
        bbox = [
          [Math.min(bbox[0][0], it.b[0][0]), Math.min(bbox[0][1], it.b[0][1])],
          [Math.max(bbox[1][0], it.b[1][0]), Math.max(bbox[1][1], it.b[1][1])],
        ];
        changed = true;
      }
    }
  }
  const d = (b) => Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]);
  return { polys: chosen.map((it) => it.poly), spread: d(bbox) / (d(main.b) || 1e-9) };
}

/** Douglas–Peucker on planar coordinates. */
function simplify(points, tol) {
  if (points.length <= 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [s, e] = stack.pop();
    const [ax, ay] = points[s];
    const [bx, by] = points[e];
    const dx = bx - ax,
      dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-12;
    let maxD = -1,
      idx = -1;
    for (let i = s + 1; i < e; i++) {
      const [px, py] = points[i];
      let t = ((px - ax) * dx + (py - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const qx = ax + t * dx - px,
        qy = ay + t * dy - py;
      const d = qx * qx + qy * qy;
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > t2) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function ringsToPath(rings) {
  return rings
    .map((r) => 'M' + r.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z')
    .join('');
}

function silhouetteSvg(code, polys) {
  const chosen = mainCluster(code, polys);
  const geom = geomOf(chosen);
  const c = geoCentroid(geom);
  const ov = SILHOUETTE_OVERRIDES[code] ?? {};
  const rotate = ov.rotate ?? [-c[0], -c[1]];
  const proj = geoAzimuthalEqualArea()
    .rotate(rotate)
    .fitExtent(
      [
        [PAD, PAD],
        [VIEW - PAD, VIEW - PAD],
      ],
      geom,
    );

  // Collect the projected rings.
  const rings = [];
  let cur = null;
  const ctx = {
    moveTo(x, y) {
      cur = [[x, y]];
      rings.push(cur);
    },
    lineTo(x, y) {
      cur.push([x, y]);
    },
    closePath() {},
    arc() {},
  };
  geoPath(proj, ctx)(geom);

  const out = [];
  for (const r of rings) {
    const s = simplify(r, 0.6);
    if (s.length < 3) continue;
    const xs = s.map((p) => p[0]),
      ys = s.map((p) => p[1]);
    const w = Math.max(...xs) - Math.min(...xs),
      h = Math.max(...ys) - Math.min(...ys);
    if (w < 1.2 && h < 1.2) continue; // invisible
    out.push(s);
  }
  if (!out.length) throw new Error(`Empty silhouette: ${code}`);
  const d = ringsToPath(out);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>\n`,
    parts: chosen.length,
    totalParts: polys.length,
  };
}

fs.mkdirSync(SIL_DIR, { recursive: true });
const geo = {};
let bytes = 0;
for (const code of CODES) {
  const polys = polysByCode[code];
  const geom = geomOf(polys);
  const area =
    polys.reduce((s, p) => s + geoArea({ type: 'Polygon', coordinates: p }), 0) *
    EARTH_RADIUS_KM ** 2;
  const sil = silhouetteSvg(code, polys);
  fs.writeFileSync(path.join(SIL_DIR, `${code}.svg`), sil.svg);
  bytes += sil.svg.length;
  const [lon, lat] = geoCentroid(geom);
  geo[code] = {
    areaKm2: Math.round(area),
    neighbors: neighborsByCode[code],
    centroid: [Number(lon.toFixed(3)), Number(lat.toFixed(3))],
    silhouette: { parts: sil.parts, totalParts: sil.totalParts },
  };
}
fs.writeFileSync(path.join(OUT_DIR, 'geo.json'), JSON.stringify(geo, null, 1));
log(`${CODES.length} silhouettes, ${(bytes / 1024).toFixed(0)} KB total`);

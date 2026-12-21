// Generates the locator map of each entity, from Natural Earth 1:10m (public domain) and, for a
// few microstates, OpenStreetMap outlines (ODbL, see curated/osm/):
//   - data-pipeline/generated/maps/<CODE>.svg         starting detail, loaded with the page
//   - data-pipeline/generated/maps/<CODE>.detail.svg  finer detail, loaded when zooming in
//   - data-pipeline/generated/maps/<CODE>.claim.svg   the entity's own claim (CLAIM_VIEWS)
//   - data-pipeline/generated/maps/<CODE>.claim.detail.svg
//   - data-pipeline/generated/maps.json   which maps show OpenStreetMap data (they need its credit)
//
// Each map is pre-projected: an azimuthal equal-area projection centered on the entity, clipped to
// a cap around it, so the browser only draws paths. The SVG files carry no colors, only classes
// (see the `.map-*` rules in src/styles/global.css), and the view metadata the client needs (see
// src/features/map/). See docs/DATASET.md, "Maps".
//
// Usage: node data-pipeline/build-maps.mjs (after build-geo.mjs; part of `pnpm run data`)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  geoAzimuthalEqualArea,
  geoArea,
  geoCentroid,
  geoDistance,
  geoGraticule,
  geoPath,
} from 'd3-geo';
import { topology } from 'topojson-server';
import { merge, mesh } from 'topojson-client';
import { CODES } from './lib/entities-universe.mjs';
import { loadMapUnits, polygonsOf, readSource } from './lib/map-units.mjs';
import { MAP_OVERRIDES, OSM_OUTLINES } from './curated/maps.mjs';
import { CLAIM_VIEWS } from './lib/claim-views.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(here, 'generated', 'maps');
const OSM_FILE = path.join(here, 'curated', 'osm', 'microstates.geojson');

const EARTH_RADIUS_KM = 6371.0088;
/** Frame of every map, in SVG units (4:3). */
const W = 1000;
const H = 750;
/** Plate width the detail levels are tuned for, in CSS pixels. */
const PLATE_PX = 800;
/** Douglas–Peucker tolerance, in pixels of that plate. */
const TOL_PX = 0.6;
/** Smallest starting view (km across): microstates start with their surroundings in view. */
const MIN_START_KM = 200;
/** Zoom cap (smallest view, km across): Natural Earth 1:10m holds up to about this scale. */
const MIN_SPAN_KM = 50;
/** Zoom cap for entities with an OpenStreetMap outline. */
const MIN_SPAN_KM_OSM = 1.5;
/** The finer level replaces the starting one once the view is this many times narrower. */
const DETAIL_ZOOM = 3;
/** A part smaller than this share of the starting view gets a ring marker. */
const MARKER_SIZE = 0.012;

function log(...a) {
  console.log('[maps]', ...a);
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Projects a geometry and returns its rings/lines in SVG units. */
function project(proj, geom) {
  const out = [];
  let cur = null;
  geoPath(proj, {
    moveTo(x, y) {
      cur = [[x, y]];
      out.push(cur);
    },
    lineTo(x, y) {
      cur.push([x, y]);
    },
    closePath() {
      cur.closed = true;
    },
    arc() {},
  })(geom);
  return out;
}

function bboxOf(lines) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of lines) {
    for (const [x, y] of l) {
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
  }
  return b;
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
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-12;
    let maxD = -1;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const [px, py] = points[i];
      let t = ((px - ax) * dx + (py - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const qx = ax + t * dx - px;
      const qy = ay + t * dy - py;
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

/**
 * SVG path data: simplified to `tol`, rings and lines smaller than `minSize` dropped, coordinates
 * rounded to the precision the tolerance needs.
 */
function pathData(lines, tol, minSize = 0) {
  const digits = Math.max(1, Math.min(4, Math.ceil(-Math.log10(tol)) + 1));
  let d = '';
  for (const line of lines) {
    const s = simplify(line, tol);
    if (s.length < 2) continue;
    if (minSize > 0) {
      const b = bboxOf([s]);
      if (Math.max(b[2] - b[0], b[3] - b[1]) < minSize) continue;
    }
    // Rounded once, then written as relative moves: shorter, and exact (no rounding drift).
    const scale = 10 ** digits;
    const pts = [];
    for (const [x, y] of s) {
      const p = [Math.round(x * scale), Math.round(y * scale)];
      const last = pts.at(-1);
      if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
    }
    if (pts.length < 2) continue;
    const num = (v) => {
      const t = String(Number((v / scale).toFixed(digits)));
      return t.replace(/^(-?)0\./, '$1.');
    };
    // Numbers are joined with a space, except before a minus sign (SVG path grammar allows it).
    const pair = (a, b) => {
      const nb = num(b);
      return num(a) + (nb.startsWith('-') ? '' : ' ') + nb;
    };
    let seg = 'M' + pair(pts[0][0], pts[0][1]) + 'l';
    const rel = [];
    for (let i = 1; i < pts.length; i++) {
      rel.push(pair(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    seg += rel.reduce((acc, r) => acc + (r.startsWith('-') ? '' : ' ') + r);
    d += seg + (line.closed ? 'Z' : '');
  }
  return d;
}

const round = (v, n = 2) => Number(v.toFixed(n));

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

/**
 * A world: its units (id, entity code or null, polygons) as a topology, with the land and
 * international borders already merged.
 */
function makeWorld(units) {
  const features = units.map((u, i) => ({
    type: 'Feature',
    id: i,
    properties: { code: u.code, key: u.key },
    geometry: { type: 'MultiPolygon', coordinates: u.polys },
  }));
  const topo = topology({ u: { type: 'FeatureCollection', features } }, 1e6);
  const geoms = topo.objects.u.geometries;
  const keyOf = (g) => g.properties.key;
  return {
    topo,
    geoms,
    land: merge(topo, geoms),
    /** Borders between different keys, leaving out those that touch `skip` codes. */
    borders(skip = new Set()) {
      return mesh(topo, topo.objects.u, (a, b) => {
        return (
          a !== b &&
          keyOf(a) !== keyOf(b) &&
          !skip.has(a.properties.code) &&
          !skip.has(b.properties.code)
        );
      });
    },
    target(code) {
      return merge(
        topo,
        geoms.filter((g) => g.properties.code === code),
      );
    },
    /** Land borders of an entity, leaving out those that touch `skip` codes. */
    targetBorders(code, skip = new Set()) {
      return mesh(topo, topo.objects.u, (a, b) => {
        const ca = a.properties.code;
        const cb = b.properties.code;
        return (
          a !== b && ca !== cb && (ca === code || cb === code) && !skip.has(ca) && !skip.has(cb)
        );
      });
    },
  };
}

const defaultUnits = loadMapUnits(CODES).map((u) => ({ ...u, key: u.code ?? u.name }));
log('building topology…');
const world = makeWorld(defaultUnits);
const OSM_CODES = new Set(Object.keys(OSM_OUTLINES));
const worldBorders = world.borders(OSM_CODES);

/** OpenStreetMap outlines and their detail boxes, by code. */
const osm = {};
if (OSM_CODES.size) {
  if (!fs.existsSync(OSM_FILE)) {
    throw new Error(`Missing ${path.relative(process.cwd(), OSM_FILE)}: run \`pnpm run data:osm\``);
  }
  for (const f of JSON.parse(fs.readFileSync(OSM_FILE, 'utf8')).features) {
    const { code, role, box } = f.properties;
    osm[code] ??= { landlocked: OSM_OUTLINES[code]?.landlocked === true };
    osm[code][role] = { type: 'MultiPolygon', coordinates: polygonsOf(f.geometry) };
    if (box) osm[code].box = box;
  }
  const missing = [...OSM_CODES].filter((c) => !osm[c]?.outline || !osm[c]?.land);
  if (missing.length) throw new Error(`No OSM outline for ${missing.join(', ')}: run data:osm`);
}

// ---------------------------------------------------------------------------
// One map
// ---------------------------------------------------------------------------

/**
 * Projection and views of an entity, from its default (de facto) territory. The claim view reuses
 * them, so switching between the two keeps the same frame.
 */
function frameFor(code, targetGeom) {
  const center = MAP_OVERRIDES[code]?.center ?? geoCentroid(targetGeom);
  // Angular radius of the entity around its center, in degrees.
  let r = 0;
  for (const poly of targetGeom.coordinates) {
    for (const ring of poly) for (const p of ring) r = Math.max(r, geoDistance(center, p));
  }
  r = (r * 180) / Math.PI;
  const clip = Math.min(90, Math.max(5, r * 2.2 + 3));
  const proj = geoAzimuthalEqualArea()
    .rotate([-center[0], -center[1]])
    .clipAngle(clip)
    .fitExtent(
      [
        [0, 0],
        [W, H],
      ],
      { type: 'Sphere' },
    );
  const unitsPerKm = proj.scale() / EARTH_RADIUS_KM;
  return { center, clip, proj, unitsPerKm };
}

/** Starting view: the entity with some margin, at least MIN_START_KM across, 4:3. */
function startView(frame, targetLines) {
  const b = bboxOf(targetLines);
  let w = Math.max(
    (b[2] - b[0]) * 1.5,
    ((b[3] - b[1]) * 1.5 * W) / H,
    MIN_START_KM * frame.unitsPerKm,
  );
  w = Math.min(w, W);
  const h = (w * H) / W;
  const x = Math.min(Math.max((b[0] + b[2]) / 2 - w / 2, 0), W - w);
  const y = Math.min(Math.max((b[1] + b[3]) / 2 - h / 2, 0), H - h);
  return [x, y, w, h].map((v) => round(v));
}

/** Ring markers for parts too small to see at the starting view and far from visible parts. */
function markers(frame, targetGeom, view) {
  const parts = targetGeom.coordinates
    .map((poly) => bboxOf(project(frame.proj, { type: 'Polygon', coordinates: poly })))
    .filter((b) => Number.isFinite(b[0]));
  const limit = view[2] * MARKER_SIZE;
  const tiny = (b) => b[2] - b[0] < limit && b[3] - b[1] < limit;
  const gap = (a, b) => {
    return Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
  };
  const out = [];
  for (const b of parts) {
    if (!tiny(b)) continue;
    // Next to a visible part of the same entity: the part itself is enough.
    if (parts.some((o) => o !== b && !tiny(o) && gap(o, b) < view[2] * 0.04)) continue;
    const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const size = Math.max(b[2] - b[0], b[3] - b[1]);
    const near = out.find((m) => Math.hypot(m.x - c[0], m.y - c[1]) < view[2] * 0.03);
    if (near) {
      near.size = Math.max(near.size, size);
      continue;
    }
    out.push({ x: c[0], y: c[1], size });
  }
  return out.map((m) => ({ x: round(m.x), y: round(m.y), size: round(m.size, 4) }));
}

/**
 * The layers of one detail level. `clipRect` limits the projection to a window (finer level);
 * `tol` is the simplification tolerance in SVG units.
 */
/** Whether the map being written shows OpenStreetMap data (it then needs the OSM credit). */
let showsOsm = false;

function layers({ frame, w, code, targetGeom, ownOsm, borders, tol, clipRect }) {
  const proj = clipRect
    ? frame.proj.clipExtent([
        [clipRect[0], clipRect[1]],
        [clipRect[0] + clipRect[2], clipRect[1] + clipRect[3]],
      ])
    : frame.proj.clipExtent(null);
  const out = [];
  out.push(`<path class="map-land" d="${pathData(project(proj, w.land), tol * 1.5, tol * 2)}"/>`);
  if (ownOsm && !ownOsm.landlocked) {
    // Inside the detail box, the OSM coast replaces Natural Earth (sea first, then land). The
    // land patch has a stroke in the land color so no seam shows where it meets Natural Earth land.
    // A landlocked box is all land in both sources: nothing to replace.
    const box = osmBox(proj, ownOsm.box);
    out.push(`<path class="map-sea map-patch" d="${pathData(box, tol / 4)}"/>`);
    const land = pathData(project(proj, ownOsm.land), tol / 4);
    out.push(`<path class="map-land map-patch" d="${land}"/>`);
  }
  out.push(`<path class="map-border" d="${pathData(project(proj, borders), tol * 1.5)}"/>`);
  // Other microstates inside the finer level's window: their OSM outline, drawn as land with a
  // border. At the starting level they are a few pixels at most, and Natural Earth is enough.
  for (const c of OSM_CODES) {
    if (!clipRect || c === code || !osm[c]) continue;
    if (geoDistance(frame.center, geoCentroid(osm[c].outline)) > (frame.clip * Math.PI) / 180) {
      continue;
    }
    const d = pathData(project(proj, osm[c].outline), tol / 4);
    if (d) {
      out.push(`<path class="map-land map-border" d="${d}"/>`);
      showsOsm = true;
    }
  }
  const t = ownOsm ? ownOsm.outline : targetGeom;
  const tTol = ownOsm ? Math.min(tol, frame.osmTol) : tol;
  out.push(
    `<path class="map-target" fill-rule="evenodd" d="${pathData(project(proj, t), tTol, tTol * 0.5)}"/>`,
  );
  const tb = w.targetBorders(code, OSM_CODES);
  out.push(`<path class="map-target-border" d="${pathData(project(proj, tb), tol)}"/>`);
  return out.join('');
}

/** The detail box of an OSM microstate (lon/lat rectangle) as a projected ring. */
function osmBox(proj, [w, s, e, n]) {
  const ring = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) ring.push([w + ((e - w) * i) / steps, s]);
  for (let i = 0; i <= steps; i++) ring.push([e, s + ((n - s) * i) / steps]);
  for (let i = 0; i <= steps; i++) ring.push([e - ((e - w) * i) / steps, n]);
  for (let i = 0; i <= steps; i++) ring.push([w, n - ((n - s) * i) / steps]);
  // GeoJSON winding reversed for d3-geo (clockwise exterior).
  return project(proj, { type: 'Polygon', coordinates: [ring.reverse()] });
}

/** Writes the starting and finer files of one map variant. */
function writeMap({ name, code, frame, w, targetGeom, borders }) {
  const ownOsm = osm[code] && name === code ? osm[code] : null;
  showsOsm = Boolean(ownOsm);
  const targetForView = ownOsm ? ownOsm.outline : targetGeom;
  const targetLines = project(frame.proj.clipExtent(null), targetForView);
  if (!targetLines.length) throw new Error(`${name}: the entity falls outside its own map`);
  const view = startView(frame, targetLines);
  const tb = bboxOf(targetLines).map((v) => round(v, 3));
  const minSpan = round((ownOsm ? MIN_SPAN_KM_OSM : MIN_SPAN_KM) * frame.unitsPerKm, 3);
  frame.osmTol = (minSpan / PLATE_PX) * TOL_PX;
  const tol0 = (view[2] / PLATE_PX) * TOL_PX;
  // The finer level is shown from DETAIL_ZOOM× closer than the start to the zoom cap.
  const tol1 = Math.max(tol0 / 5, (minSpan / PLATE_PX) * TOL_PX);
  const window = detailWindow(view, tb);

  const proj = frame.proj.clipExtent(null);
  const sphere = pathData(project(proj, { type: 'Sphere' }), tol0 / 4);
  const graticule = geoGraticule()
    .extent([
      [-180, -80],
      [180, 80.001],
    ])
    .step([10, 10]);
  const grat = pathData(project(proj, graticule()), tol0);
  const ms = markers(frame, targetForView, view);
  const small = Math.max(tb[2] - tb[0], tb[3] - tb[1]) < view[2] * 0.05;

  const attrs = [
    `viewBox="${view.join(' ')}"`,
    `data-frame="0 0 ${W} ${H}"`,
    `data-view="${view.join(' ')}"`,
    `data-min-span="${minSpan}"`,
    `data-target="${tb.join(' ')}"`,
    `data-detail-zoom="${DETAIL_ZOOM}"`,
    `data-detail-window="${window.join(' ')}"`,
    small ? 'data-small=""' : '',
    ownOsm ? 'data-osm=""' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const hl = small
    ? `<g class="map-highlight"><path class="map-halo" d="${pathData(targetLines, frame.osmTol)}"/>` +
      `<path class="map-edge" d="${pathData(targetLines, frame.osmTol)}"/></g>`
    : '';
  const mk = ms
    .map((m) => `<circle class="map-marker" cx="${m.x}" cy="${m.y}" r="8" data-size="${m.size}"/>`)
    .join('');
  const base = { frame, w, code, targetGeom, ownOsm, borders };
  const start =
    `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>` +
    `<path class="map-sea" d="${sphere}"/><path class="map-graticule" d="${grat}"/>` +
    `<g class="map-level" data-level="0">${layers({ ...base, tol: tol0 })}</g>` +
    `${hl}<g class="map-markers">${mk}</g></svg>\n`;
  const detail =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${window.join(' ')}">` +
    `<g class="map-level" data-level="1">${layers({ ...base, tol: tol1, clipRect: window })}</g></svg>\n`;
  fs.writeFileSync(path.join(OUT_DIR, `${name}.svg`), start);
  fs.writeFileSync(path.join(OUT_DIR, `${name}.detail.svg`), detail);
  manifest[name] = { bytes: start.length + detail.length, openStreetMap: showsOsm };
  return start.length + detail.length;
}

/** Where the finer level is drawn: the starting view and the entity, with a margin. */
function detailWindow(view, tb) {
  const x0 = Math.min(view[0], tb[0]);
  const y0 = Math.min(view[1], tb[1]);
  const x1 = Math.max(view[0] + view[2], tb[2]);
  const y1 = Math.max(view[1] + view[3], tb[3]);
  const mx = (x1 - x0) * 0.25;
  const my = (y1 - y0) * 0.25;
  const x = Math.max(0, x0 - mx);
  const y = Math.max(0, y0 - my);
  return [x, y, Math.min(W, x1 + mx) - x, Math.min(H, y1 + my) - y].map((v) => round(v));
}

// ---------------------------------------------------------------------------
// All maps
// ---------------------------------------------------------------------------

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const frames = {};
/** Per map: size and whether it shows OpenStreetMap data. */
const manifest = {};
let bytes = 0;
for (const code of CODES) {
  const targetGeom = world.target(code);
  if (!targetGeom.coordinates.length) throw new Error(`No geometry for ${code}`);
  const frame = frameFor(code, osm[code]?.outline ?? targetGeom);
  frames[code] = frame;
  bytes += writeMap({ name: code, code, frame, w: world, targetGeom, borders: worldBorders });
}
log(`${CODES.length} maps, ${(bytes / 1024 / 1024).toFixed(1)} MB`);

for (const [code, { pov }] of Object.entries(CLAIM_VIEWS)) {
  if (!CODES.includes(code)) throw new Error(`CLAIM_VIEWS: unknown code ${code}`);
  log(`claim view ${code} (${pov})…`);
  const ne = readSource(`ne_10m_admin_0_countries_${pov}.geojson`);
  const units = ne.features.map((f) => {
    const a2 = f.properties.ISO_A2_EH;
    return {
      // Microstates keep their code too, so their Natural Earth borders are skipped in favor of
      // the OSM outline, as on the default map.
      code: a2 === code || OSM_CODES.has(a2) ? a2 : null,
      key: f.properties.ADM0_A3,
      name: f.properties.NAME,
      polys: polygonsOf(f.geometry),
    };
  });
  if (!units.some((u) => u.code === code)) throw new Error(`${pov}: no feature for ${code}`);
  const pw = makeWorld(units);
  const targetGeom = pw.target(code);
  // The claimed territory must contain the default one, or the table points at the wrong file.
  if (geoArea(targetGeom) < geoArea(world.target(code)) * 0.999) {
    throw new Error(`${code}: the ${pov} claim is smaller than the default territory`);
  }
  bytes += writeMap({
    name: `${code}.claim`,
    code,
    frame: frames[code],
    w: pw,
    targetGeom,
    borders: pw.borders(OSM_CODES),
  });
}
log(`all maps: ${(bytes / 1024 / 1024).toFixed(1)} MB`);
const index = Object.fromEntries(
  Object.entries(manifest)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, m]) => [name, { openStreetMap: m.openStreetMap }]),
);
fs.writeFileSync(path.join(here, 'generated', 'maps.json'), JSON.stringify(index, null, 1) + '\n');

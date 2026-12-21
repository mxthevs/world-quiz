// Generates the data of the locator globe on the details pages, from Natural Earth 1:10m (public
// domain) and, for a few microstates, OpenStreetMap outlines (ODbL, see curated/osm/):
//   - data-pipeline/generated/maps/tiles/<z>/<x>/<y>.pbf  world vector tiles (Mapbox Vector Tile),
//       every tile of zooms 0–6, empty for open sea:
//       `land`     one polygon per map unit, with its entity code (`c`) when it has one
//       `borders`  land borders, one feature per pair of neighbors with both codes (`a`, `b`),
//                  without those of the OSM microstates
//   - data-pipeline/generated/maps/osm.json        the OSM microstates (GeoJSON): `outline`, and for
//                                                  coastal ones the detail `box` and its `land`
//   - data-pipeline/generated/maps/<CODE>.json     one entity: starting view, zoom cap, size and
//                                                  ring markers for parts too small to see
//   - data-pipeline/generated/maps/<CODE>.claim.json  the entity's own claim (CLAIM_VIEWS), GeoJSON
//
// Nothing here depends on the map library: the tiles follow the Mapbox Vector Tile specification
// and the rest is plain GeoJSON and JSON (see src/features/map/ for the client). Distances are in
// kilometers, so the client turns them into zoom levels for its own projection. See
// docs/DATASET.md, "Maps".
//
// Usage: node data-pipeline/build-maps.mjs (after build-geo.mjs; part of `pnpm run data`)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoAzimuthalEqualArea, geoArea, geoCentroid, geoPath } from 'd3-geo';
import { topology } from 'topojson-server';
import { feature, merge, mesh, neighbors } from 'topojson-client';
import { GeoJSONVT } from '@maplibre/geojson-vt';
import { fromGeojsonVt } from '@maplibre/vt-pbf';
import { CODES } from './lib/entities-universe.mjs';
import { loadMapUnits, polygonsOf, readSource } from './lib/map-units.mjs';
import { MAP_OVERRIDES, OSM_OUTLINES } from './curated/maps.mjs';
import { CLAIM_VIEWS } from './lib/claim-views.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(here, 'generated', 'maps');
const OSM_FILE = path.join(here, 'curated', 'osm', 'microstates.geojson');

const EARTH_RADIUS_KM = 6371.0088;
/** Highest tile zoom. Past it the client overzooms: at z6 a tile is ~600 km, 4096 units wide. */
const TILE_MAX_ZOOM = 6;
const TILE_EXTENT = 4096;
/** Simplification per zoom, in tile units (geojson-vt): about a quarter pixel on screen. */
const TILE_TOLERANCE = 1;
/** Smallest starting view (km across): microstates start with their surroundings in view. */
const MIN_START_KM = 200;
/** Zoom cap (smallest view, km across): Natural Earth 1:10m holds up to about this scale. */
const MIN_SPAN_KM = 50;
/** Zoom cap for entities with an OpenStreetMap outline. */
const MIN_SPAN_KM_OSM = 1.5;
/** A part smaller than this share of the starting view gets a ring marker. */
const MARKER_SIZE = 0.012;
/** Claim outlines: Douglas–Peucker tolerance in degrees (~100 m) and coordinate precision. */
const CLAIM_TOL_DEG = 0.001;
const COORD_DIGITS = 5;

function log(...a) {
  console.log('[maps]', ...a);
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Projects a geometry and returns its rings/lines in projected units. */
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
    closePath() {},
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

const round = (v, n = 2) => Number(v.toFixed(n));
const roundPoint = ([x, y]) => [round(x, COORD_DIGITS), round(y, COORD_DIGITS)];

/** A MultiPolygon simplified in lon/lat (rings that collapse are dropped). */
function simplifyPolygons(geom, tol) {
  const coordinates = [];
  for (const poly of geom.coordinates) {
    const rings = [];
    for (const ring of poly) {
      const s = simplify(ring, tol).map(roundPoint);
      if (s.length >= 4) rings.push(s);
    }
    if (rings.length) coordinates.push(rings);
  }
  return { type: 'MultiPolygon', coordinates };
}

const json = (v) => JSON.stringify(v) + '\n';

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

/**
 * A world: its units (entity code or null, grouping key, polygons) as a topology, with helpers to
 * merge an entity and to draw the borders between keys.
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
    /**
     * Borders between different keys, one feature per pair of keys with the codes of both sides
     * (`a`, `b`; '' for a unit without one), leaving out those that touch `skip` codes.
     */
    borders(skip = new Set()) {
      const pairs = new Map();
      neighbors(geoms).forEach((ns, i) => {
        for (const j of ns) {
          const [a, b] = [geoms[i], geoms[j]];
          if (keyOf(a) === keyOf(b)) continue;
          if (skip.has(a.properties.code) || skip.has(b.properties.code)) continue;
          const keys = [keyOf(a), keyOf(b)].sort();
          const id = keys.join('|');
          if (!pairs.has(id)) pairs.set(id, { keys, a, b });
        }
      });
      return [...pairs.values()].map(({ keys, a, b }) => {
        const [ka, kb] = keys;
        const geometry = mesh(topo, topo.objects.u, (x, y) => {
          return (keyOf(x) === ka && keyOf(y) === kb) || (keyOf(x) === kb && keyOf(y) === ka);
        });
        return {
          type: 'Feature',
          properties: { a: a.properties.code ?? '', b: b.properties.code ?? '' },
          geometry,
        };
      });
    },
    target(code) {
      return merge(
        topo,
        geoms.filter((g) => g.properties.code === code),
      );
    },
  };
}

const defaultUnits = loadMapUnits(CODES).map((u) => ({ ...u, key: u.code ?? u.name }));
log('building topology…');
const world = makeWorld(defaultUnits);
const OSM_CODES = new Set(Object.keys(OSM_OUTLINES));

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

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// World tiles
// ---------------------------------------------------------------------------

function writeTiles() {
  // One feature per map unit, in the topology's coordinates (shared borders line up exactly).
  const land = world.geoms.map((g) => {
    const f = feature(world.topo, g);
    return {
      type: 'Feature',
      properties: g.properties.code ? { c: g.properties.code } : {},
      geometry: f.geometry,
    };
  });
  const borders = world.borders(OSM_CODES);
  const options = {
    maxZoom: TILE_MAX_ZOOM,
    indexMaxZoom: TILE_MAX_ZOOM,
    indexMaxPoints: 0,
    tolerance: TILE_TOLERANCE,
    extent: TILE_EXTENT,
    buffer: 64,
  };
  const index = {
    land: new GeoJSONVT({ type: 'FeatureCollection', features: land }, options),
    borders: new GeoJSONVT({ type: 'FeatureCollection', features: borders }, options),
  };
  let files = 0;
  let bytes = 0;
  for (let z = 0; z <= TILE_MAX_ZOOM; z++) {
    const n = 2 ** z;
    for (let x = 0; x < n; x++) {
      for (let y = 0; y < n; y++) {
        const layers = {};
        for (const [name, idx] of Object.entries(index)) {
          const tile = idx.getTile(z, x, y);
          if (tile?.features.length) layers[name] = tile;
        }
        // Open sea: an empty file (a valid tile with no layers), so the server answers 200 with
        // nothing instead of its HTML 404 page.
        const data = Object.keys(layers).length
          ? fromGeojsonVt(layers, { version: 2, extent: TILE_EXTENT })
          : new Uint8Array(0);
        const dir = path.join(OUT_DIR, 'tiles', String(z), String(x));
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, `${y}.pbf`), data);
        files++;
        bytes += data.length;
      }
    }
  }
  log(`tiles z0–${TILE_MAX_ZOOM}: ${files} files, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
}

// ---------------------------------------------------------------------------
// Microstates (OpenStreetMap)
// ---------------------------------------------------------------------------

function writeOsm() {
  const features = [];
  const precise = (g) => ({
    type: 'MultiPolygon',
    coordinates: g.coordinates.map((p) => p.map((r) => r.map(roundPoint))),
  });
  for (const code of [...OSM_CODES].sort()) {
    const o = osm[code];
    features.push({
      type: 'Feature',
      properties: { c: code, role: 'outline' },
      geometry: precise(o.outline),
    });
    if (o.landlocked) continue;
    const [w, s, e, n] = o.box;
    const box = [
      [w, s],
      [e, s],
      [e, n],
      [w, n],
      [w, s],
    ];
    features.push({
      type: 'Feature',
      properties: { c: code, role: 'box' },
      geometry: { type: 'Polygon', coordinates: [box] },
    });
    features.push({
      type: 'Feature',
      properties: { c: code, role: 'land' },
      geometry: precise(o.land),
    });
  }
  fs.writeFileSync(path.join(OUT_DIR, 'osm.json'), json({ type: 'FeatureCollection', features }));
}

// ---------------------------------------------------------------------------
// One entity
// ---------------------------------------------------------------------------

/** Equal-area projection centered on the entity: only used to measure it. */
function frameFor(code, targetGeom) {
  const center = MAP_OVERRIDES[code]?.center ?? geoCentroid(targetGeom);
  const proj = geoAzimuthalEqualArea()
    .rotate([-center[0], -center[1]])
    .clipAngle(179)
    .scale(EARTH_RADIUS_KM)
    .translate([0, 0]);
  return { center, proj };
}

/** Starting view: the entity with some margin, at least MIN_START_KM across (km, 4:3). */
function startSpanKm(b) {
  return Math.min(
    Math.max((b[2] - b[0]) * 1.5, (b[3] - b[1]) * 1.5 * (4 / 3), MIN_START_KM),
    20000,
  );
}

/** Ring markers for parts too small to see at the starting view and far from visible parts. */
function markers(frame, targetGeom, spanKm) {
  const parts = targetGeom.coordinates
    .map((poly) => bboxOf(project(frame.proj, { type: 'Polygon', coordinates: poly })))
    .filter((b) => Number.isFinite(b[0]));
  const limit = spanKm * MARKER_SIZE;
  const tiny = (b) => b[2] - b[0] < limit && b[3] - b[1] < limit;
  const gap = (a, b) => {
    return Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
  };
  const out = [];
  for (const b of parts) {
    if (!tiny(b)) continue;
    // Next to a visible part of the same entity: the part itself is enough.
    if (parts.some((o) => o !== b && !tiny(o) && gap(o, b) < spanKm * 0.04)) continue;
    const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const size = Math.max(b[2] - b[0], b[3] - b[1]);
    const near = out.find((m) => Math.hypot(m.x - c[0], m.y - c[1]) < spanKm * 0.03);
    if (near) {
      near.size = Math.max(near.size, size);
      continue;
    }
    out.push({ x: c[0], y: c[1], size });
  }
  return out.map((m) => {
    const [lon, lat] = frame.proj.invert([m.x, m.y]);
    return [round(lon, 4), round(lat, 4), round(Math.max(m.size, 0.01), 3)];
  });
}

/** The entity's view: what the client needs to frame it, in degrees and kilometers. */
function entityMap(code) {
  const targetGeom = osm[code]?.outline ?? world.target(code);
  if (!targetGeom.coordinates.length) throw new Error(`No geometry for ${code}`);
  const frame = frameFor(code, targetGeom);
  const lines = project(frame.proj, targetGeom);
  if (!lines.length) throw new Error(`${code}: the entity falls outside its own projection`);
  const b = bboxOf(lines);
  const spanKm = startSpanKm(b);
  // The view is centered on the entity's extent, not its centroid (a long coast, scattered islands).
  const center =
    MAP_OVERRIDES[code]?.center ?? frame.proj.invert([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]);
  return {
    center: center.map((v) => round(v, 4)),
    spanKm: round(spanKm, 1),
    minSpanKm: osm[code] ? MIN_SPAN_KM_OSM : MIN_SPAN_KM,
    sizeKm: round(Math.max(b[2] - b[0], b[3] - b[1]), 3),
    osm: Boolean(osm[code]),
    markers: markers(frame, targetGeom, spanKm),
  };
}

// ---------------------------------------------------------------------------
// All data
// ---------------------------------------------------------------------------

writeTiles();
writeOsm();

let bytes = 0;
for (const code of CODES) {
  const data = json(entityMap(code));
  fs.writeFileSync(path.join(OUT_DIR, `${code}.json`), data);
  bytes += data.length;
}
log(`${CODES.length} entities, ${(bytes / 1024).toFixed(0)} KB`);

for (const [code, { pov }] of Object.entries(CLAIM_VIEWS)) {
  if (!CODES.includes(code)) throw new Error(`CLAIM_VIEWS: unknown code ${code}`);
  const ne = readSource(`ne_10m_admin_0_countries_${pov}.geojson`);
  const units = ne.features.map((f) => {
    const a2 = f.properties.ISO_A2_EH;
    return {
      code: a2 === code ? code : null,
      key: f.properties.ADM0_A3,
      name: f.properties.NAME,
      polys: polygonsOf(f.geometry),
    };
  });
  if (!units.some((u) => u.code === code)) throw new Error(`${pov}: no feature for ${code}`);
  const targetGeom = makeWorld(units).target(code);
  // The claimed territory must contain the default one, or the table points at the wrong file.
  if (geoArea(targetGeom) < geoArea(world.target(code)) * 0.999) {
    throw new Error(`${code}: the ${pov} claim is smaller than the default territory`);
  }
  const data = json({
    type: 'Feature',
    properties: { c: code },
    geometry: simplifyPolygons(targetGeom, CLAIM_TOL_DEG),
  });
  fs.writeFileSync(path.join(OUT_DIR, `${code}.claim.json`), data);
  log(`claim view ${code} (${pov}): ${(data.length / 1024).toFixed(0)} KB`);
}

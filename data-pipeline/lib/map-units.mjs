// Natural Earth 1:10m Admin 0 map units grouped by dataset entity. Shared by the silhouettes
// (build-geo.mjs) and the maps (build-maps.mjs), so both draw exactly the same territory.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoArea } from 'd3-geo';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SOURCES_DIR = path.join(here, '..', 'sources');

// Natural Earth units without their own ISO code (ISO_A2_EH = -99) or
// assigned to another code, and where they go in our dataset.
export const REASSIGN = {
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
export const DROP = new Set(['Clipperton I.', 'Brazilian I.']);

/**
 * d3-geo expects clockwise exterior rings (spherical convention). GeoJSON uses the opposite
 * winding; a polygon with area > 2π is inverted.
 */
export function rewind(poly) {
  const a = geoArea({ type: 'Polygon', coordinates: poly });
  return a > 2 * Math.PI ? poly.map((ring) => [...ring].reverse()) : poly;
}

/** Polygons of a GeoJSON geometry, rewound for d3-geo. */
export function polygonsOf(geometry) {
  if (!geometry) return [];
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polys.map(rewind);
}

/** Reads a GeoJSON file from data-pipeline/sources/. */
export function readSource(name) {
  return JSON.parse(fs.readFileSync(path.join(SOURCES_DIR, name), 'utf8'));
}

/**
 * Every Natural Earth map unit with the dataset code it belongs to (null when it belongs to no
 * entity in `codes`), its name and its polygons.
 */
export function loadMapUnits(codes) {
  const known = new Set(codes);
  const ne = readSource('ne_10m_admin_0_map_units.geojson');
  return ne.features.map((f) => {
    const name = f.properties.NAME;
    const code = DROP.has(name) ? null : (REASSIGN[name] ?? f.properties.ISO_A2_EH);
    return { code: known.has(code) ? code : null, name, polys: polygonsOf(f.geometry) };
  });
}

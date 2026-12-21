// The map engine port: everything the locator map needs from a map library, in the app's own
// terms. The controller (controller.ts) only talks to this interface, and each adapter in
// engines/ implements it for one library. Changing library means writing a new adapter and
// pointing engines/index.ts at it; the controller, the component and the data stay as they are.
//
// Units are library-neutral: degrees for positions, kilometers for distances, CSS pixels for pans,
// and zoom as a factor relative to the starting view (1 = start, 2 = twice as close).
import type { Feature, MultiPolygon, Polygon } from 'geojson';

/** Map data of an entity (data-pipeline/build-maps.mjs, `public/maps/<id>.json`). */
export interface EntityView {
  /** Center of the starting view, [lon, lat]. */
  center: [number, number];
  /** Width of the starting view, in km. */
  spanKm: number;
  /** Zoom cap: the narrowest view, in km across. */
  minSpanKm: number;
  /** Largest extent of the entity, in km (small entities get a highlight as they grow). */
  sizeKm: number;
  /** The entity's outline comes from the OpenStreetMap microstates, not the world tiles. */
  osm: boolean;
  /** Parts too small to see at the starting view: [lon, lat, size in km]. */
  markers: [number, number, number][];
}

/** What the map highlights. */
export type MapTarget =
  /** An entity of the world tiles or, if `osm`, of the OpenStreetMap microstates. */
  | { kind: 'entity'; code: string; osm: boolean }
  /** An outline given as GeoJSON (an entity's own claim). */
  | { kind: 'outline'; feature: Feature<Polygon | MultiPolygon> };

/** Shared map data. */
export interface MapSources {
  /** Mapbox Vector Tile URL template with {z}, {x} and {y}; layers `land` (with `c`) and `borders`. */
  tiles: string;
  /** Highest zoom the tiles exist for; the engine overzooms past it. */
  tilesMaxZoom: number;
  /** GeoJSON of the OpenStreetMap microstates: features with `c` and `role` (outline, box, land). */
  microstates: string;
}

/** Colors from the site's design tokens, as hex (no CSS variables); the engine adds opacity. */
export interface MapColors {
  sea: string;
  land: string;
  border: string;
  /** The entity, its glow and its markers. */
  target: string;
  /** The entity's outline against its neighbors. */
  targetBorder: string;
  /** Text color: the graticule (faint) and the crisp edge of a small entity. */
  ink: string;
}

export interface MapTexts {
  /** Shown when the page scrolls over the map with the mouse wheel. */
  wheelHint: string;
  /** Shown on touch screens when one finger scrolls over the map. */
  touchHint: string;
}

export interface MapOptions {
  /** The element the map draws into; the engine fills it. */
  container: HTMLElement;
  sources: MapSources;
  view: EntityView;
  target: MapTarget;
  colors: MapColors;
  texts: MapTexts;
  /** Jump instead of animating. */
  reducedMotion: boolean;
}

export interface ViewState {
  /** Zoom relative to the starting view. */
  zoom: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
}

export interface MapEngine {
  /** Zooms around the center by a factor (> 1 closer, < 1 farther), within the limits. */
  zoomBy(factor: number): void;
  /** Moves the view by CSS pixels (positive x shows what is to the east of the view). */
  panBy(dx: number, dy: number): void;
  /** Back to the starting view. */
  reset(): void;
  setTarget(target: MapTarget): void;
  setColors(colors: MapColors): void;
  /** Called on every view change, and once right away. */
  onViewChange(listener: (state: ViewState) => void): void;
  destroy(): void;
}

/** A map library, loaded on demand. */
export interface MapEngineProvider {
  /** Whether this platform can run the engine. Cheap: does not load the library. */
  isSupported(): boolean;
  /** Loads the library and creates a map; resolves once the map has drawn. */
  create(options: MapOptions): Promise<MapEngine>;
}

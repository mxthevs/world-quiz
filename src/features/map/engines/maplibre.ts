// MapLibre GL adapter of the map engine port (../engine.ts). This is the only module that imports
// maplibre-gl; it is loaded on demand (./index.ts), so the library stays out of the page's bundle.
//
// The style draws a globe when zoomed out and a flat map when zoomed in (MapLibre's globe
// projection). Layers, bottom to top:
//   background   the sea (on the globe only; space is transparent, so the frame shows through)
//   graticule    every 30°
//   land         world tiles (data-pipeline/build-maps.mjs), all land in one color
//   osm-*        OpenStreetMap microstates: sea and land patches for coastal ones, then outlines
//   borders      land borders of the world tiles (without the microstates')
//   target-*     the highlighted entity: halo (small entities), fill, outline and crisp edge
//   markers      rings on parts too small to see
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import {
  Map as MapLibreMap,
  type LngLat,
  setWorkerUrl,
  type ExpressionSpecification,
  type FilterSpecification,
  type GeoJSONSource,
  type StyleSpecification,
} from 'maplibre-gl';
// Styles as strings, added when a map is created: imported as CSS, they would be linked from
// every page that can show a map, before the library is even needed.
import libraryCss from 'maplibre-gl/dist/maplibre-gl.css?inline';
import adapterCss from './maplibre.css?inline';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { EntityView, MapColors, MapEngine, MapOptions, MapTarget, ViewState } from '../engine';

// The bundled build cannot find its worker on its own.
setWorkerUrl(workerUrl);

function addStyles() {
  if (document.querySelector('style[data-map-engine]')) return;
  const style = document.createElement('style');
  style.dataset.mapEngine = 'maplibre';
  style.textContent = libraryCss + adapterCss;
  document.head.append(style);
}

/** Size of a world tile at zoom 0, in pixels (MapLibre's convention). */
const TILE_PX = 512;
const EARTH_KM = 40075;
/** Fully zoomed out, the globe is about this share of the frame's smaller side (MapLibre's perspective draws it a little smaller). */
const GLOBE_FILL = 1;
/** MapLibre's lowest zoom. */
const MIN_ZOOM = -2;
const ANIMATION_MS = 220;
/** A small entity shows a ring below REVEAL_FROM px and in full from REVEAL_TO px. */
const REVEAL_FROM = 6;
const REVEAL_TO = 24;
const MARKER_PX = 9;

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Highest latitude of Web Mercator: zoom is bounded there, also for centers on a pole. */
const MAX_LAT = 85.051129;

/**
 * Pixels per km at zoom 0 around a view centered at latitude `lat`. MapLibre keeps the Web
 * Mercator scale at the center, also on the globe: at the same zoom, a view farther from the
 * equator shows a bigger globe.
 */
function pxPerKmAtZ0(lat: number): number {
  const cos = Math.cos((Math.min(Math.abs(lat), MAX_LAT) * Math.PI) / 180);
  return TILE_PX / (EARTH_KM * cos);
}

/** Zoom at which `km` fills `px` pixels at latitude `lat`. */
function zoomFor(px: number, km: number, lat: number): number {
  return Math.log2(px / (km * pxPerKmAtZ0(lat)));
}

function graticule(): FeatureCollection<LineString> {
  const lines: Feature<LineString>[] = [];
  const line = (coordinates: [number, number][]): Feature<LineString> => {
    return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } };
  };
  for (let lon = -180; lon < 180; lon += 30) {
    const coords: [number, number][] = [];
    for (let lat = -80; lat <= 80; lat += 2) coords.push([lon, lat]);
    lines.push(line(coords));
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const coords: [number, number][] = [];
    for (let lon = -180; lon <= 180; lon += 2) coords.push([lon, lat]);
    lines.push(line(coords));
  }
  return { type: 'FeatureCollection', features: lines };
}

/** Markers with `k`: log2 of their size in pixels at zoom 0, so they show while k + zoom is small. */
function markerData(view: EntityView): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: view.markers.map(([lon, lat, km]) => {
      return {
        type: 'Feature',
        properties: { k: Math.log2(km * pxPerKmAtZ0(lat)) },
        geometry: { type: 'Point', coordinates: [lon, lat] },
      };
    }),
  };
}

/** Where the target is drawn from: world tiles, microstates or its own outline. */
function targetLayer(target: MapTarget) {
  if (target.kind === 'outline') return { source: 'claim', filter: true } as const;
  const code: FilterSpecification = ['==', ['get', 'c'], target.code];
  return target.osm
    ? {
        source: 'osm',
        filter: ['all', code, ['==', ['get', 'role'], 'outline']] as FilterSpecification,
      }
    : { source: 'world', 'source-layer': 'land', filter: code };
}

/** The target's land borders (world tiles only: coasts and claims get none). */
function targetBorders(target: MapTarget): FilterSpecification {
  if (target.kind === 'outline' || target.osm) return false;
  return ['any', ['==', ['get', 'a'], target.code], ['==', ['get', 'b'], target.code]];
}

function style(options: MapOptions): StyleSpecification {
  const { colors: c, sources, target } = options;
  const t = targetLayer(target);
  return {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      world: {
        type: 'vector',
        // Absolute (the tiles load in a worker), with the {z}/{x}/{y} braces kept.
        tiles: [decodeURI(new URL(sources.tiles, location.href).href)],
        minzoom: 0,
        maxzoom: sources.tilesMaxZoom,
      },
      osm: { type: 'geojson', data: new URL(sources.microstates, location.href).href },
      claim: {
        type: 'geojson',
        data: target.kind === 'outline' ? target.feature : EMPTY,
      },
      graticule: { type: 'geojson', data: graticule() },
      markers: { type: 'geojson', data: markerData(options.view) },
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': c.sea } },
      {
        id: 'graticule',
        type: 'line',
        source: 'graticule',
        paint: { 'line-color': c.ink, 'line-opacity': 0.08, 'line-width': 0.75 },
      },
      {
        id: 'land',
        type: 'fill',
        source: 'world',
        'source-layer': 'land',
        paint: { 'fill-color': c.land },
      },
      {
        id: 'osm-box',
        type: 'fill',
        source: 'osm',
        filter: ['==', ['get', 'role'], 'box'],
        paint: { 'fill-color': c.sea, 'fill-antialias': false },
      },
      {
        id: 'osm-land',
        type: 'fill',
        source: 'osm',
        filter: ['in', ['get', 'role'], ['literal', ['land', 'outline']]],
        paint: { 'fill-color': c.land },
      },
      {
        id: 'borders',
        type: 'line',
        source: 'world',
        'source-layer': 'borders',
        paint: { 'line-color': c.border, 'line-width': 0.75 },
        layout: { 'line-join': 'round' },
      },
      {
        id: 'osm-borders',
        type: 'line',
        source: 'osm',
        filter: ['==', ['get', 'role'], 'outline'],
        paint: { 'line-color': c.border, 'line-width': 0.75 },
        layout: { 'line-join': 'round' },
      },
      {
        id: 'target-halo',
        type: 'line',
        ...t,
        paint: { 'line-color': c.target, 'line-opacity': 0, 'line-width': 8, 'line-blur': 2 },
        layout: { 'line-join': 'round' },
      },
      {
        id: 'target',
        type: 'fill',
        ...t,
        paint: { 'fill-color': c.target },
      },
      {
        id: 'target-border',
        type: 'line',
        source: 'world',
        'source-layer': 'borders',
        filter: targetBorders(target),
        paint: { 'line-color': c.targetBorder, 'line-width': 1 },
        layout: { 'line-join': 'round' },
      },
      {
        id: 'target-edge',
        type: 'line',
        ...t,
        paint: { 'line-color': c.ink, 'line-opacity': 0, 'line-width': 1.25 },
        layout: { 'line-join': 'round' },
      },
      {
        id: 'markers',
        type: 'circle',
        source: 'markers',
        paint: {
          'circle-radius': MARKER_PX,
          'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-color': c.target,
          'circle-stroke-width': 1.5,
        },
      },
    ],
  };
}

class MapLibreEngine implements MapEngine {
  private readonly map: MapLibreMap;
  private readonly view: EntityView;
  private readonly reducedMotion: boolean;
  private startZoom = 0;
  /** Where a button or key animation is heading, so quick presses add up. */
  private pending: { center: LngLat; zoom: number } | null = null;
  private listeners: ((state: ViewState) => void)[] = [];

  constructor(map: MapLibreMap, options: MapOptions) {
    this.map = map;
    this.view = options.view;
    this.reducedMotion = options.reducedMotion;
    this.startZoom = this.fitStart();
    this.applyLimits();
    map.on('move', () => this.update());
    // The animation ended or a gesture took over: the next step starts from where the map is.
    map.on('moveend', () => {
      this.pending = null;
    });
    // A new frame size (phone rotated, window resized) needs a new starting zoom: the view keeps
    // its zoom relative to the start, and reset fits the entity again.
    map.on('resize', () => {
      const start = this.fitStart();
      const shift = start - this.startZoom;
      this.startZoom = start;
      this.pending = null;
      this.applyLimits();
      if (Math.abs(shift) > 1e-6) map.jumpTo({ zoom: map.getZoom() + shift });
      else this.update();
    });
  }

  private size() {
    const { clientWidth: w, clientHeight: h } = this.map.getContainer();
    return { w: Math.max(w, 1), h: Math.max(h, 1) };
  }

  /** Zoom that fits the starting view in the frame as it is now. */
  private fitStart() {
    const { w, h } = this.size();
    const lat = this.view.center[1];
    // spanKm is the width of a 4:3 view: in a wider frame, the height sets the scale.
    const start = zoomFor(Math.min(w, (h * 4) / 3), this.view.spanKm, lat);
    return Math.min(Math.max(start, this.minZoomAt(lat)), this.maxZoomAt(lat));
  }

  /**
   * Fully zoomed out, the whole globe fits the frame, for a view centered at the equator. MapLibre
   * lowers this minimum by itself away from the equator (on the globe, zoom follows the Mercator
   * scale at the center), so the globe keeps its size on screen: it is given this value as is.
   */
  private equatorMinZoom() {
    const { w, h } = this.size();
    // The globe's diameter is 2^zoom · TILE_PX / π pixels at the equator.
    const z = zoomFor((GLOBE_FILL * Math.min(w, h) * Math.PI) / TILE_PX, EARTH_KM / TILE_PX, 0);
    return Math.max(z, MIN_ZOOM);
  }

  /** The lowest zoom MapLibre allows for a view centered at latitude `lat`. */
  private minZoomAt(lat: number) {
    return this.equatorMinZoom() + Math.log2(TILE_PX / EARTH_KM / pxPerKmAtZ0(lat));
  }

  /** Fully zoomed in, the view is minSpanKm across; the zoom for that follows the latitude. */
  private maxZoomAt(lat: number) {
    const { w, h } = this.size();
    return Math.max(zoomFor(Math.min(w, h), this.view.minSpanKm, lat), this.minZoomAt(lat));
  }

  private applyLimits() {
    const min = this.equatorMinZoom();
    const max = this.maxZoomAt(this.map.getCenter().lat);
    const map = this.map;
    if (Math.abs(map.getMinZoom() - min) < 1e-6 && Math.abs(map.getMaxZoom() - max) < 1e-6) return;
    // MapLibre refuses a minimum above the current maximum (and the reverse): order the updates.
    if (min > map.getMaxZoom()) {
      map.setMaxZoom(max);
      map.setMinZoom(min);
    } else {
      map.setMinZoom(min);
      map.setMaxZoom(max);
    }
  }

  get initialCamera() {
    return { center: this.view.center, zoom: this.startZoom };
  }

  private update() {
    this.applyLimits();
    const z = this.map.getZoom();
    this.revealSmallParts(z);
    const state: ViewState = {
      zoom: 2 ** (z - this.startZoom),
      canZoomIn: z < this.map.getMaxZoom() - 1e-3,
      canZoomOut: z > this.minZoomAt(this.map.getCenter().lat) + 1e-3,
    };
    for (const l of this.listeners) l(state);
  }

  /** Small entity: halo and edge fade in as it grows on screen; markers fade out. */
  private revealSmallParts(z: number) {
    const lat = this.map.getCenter().lat;
    const sizePx = this.view.sizeKm * pxPerKmAtZ0(lat) * 2 ** z;
    const t = Math.min(Math.max((sizePx - REVEAL_FROM) / (REVEAL_TO - REVEAL_FROM), 0), 1);
    const small =
      this.view.sizeKm * pxPerKmAtZ0(this.view.center[1]) * 2 ** this.startZoom < REVEAL_TO;
    this.map.setPaintProperty('target-halo', 'line-opacity', small ? 0.35 * t : 0);
    this.map.setPaintProperty('target-edge', 'line-opacity', small ? t : 0);
    // Rings on parts still under REVEAL_TO px, fading as they grow.
    const k: ExpressionSpecification = ['+', ['get', 'k'], z];
    this.map.setPaintProperty('markers', 'circle-stroke-opacity', [
      'interpolate',
      ['linear'],
      ['^', 2, k],
      REVEAL_FROM,
      1,
      REVEAL_TO,
      0.15,
    ]);
  }

  /** Animates to a camera, from where the running button or key animation is heading. */
  private go(change: { center?: LngLat; zoom?: number }) {
    const next = {
      center: change.center ?? this.pending?.center ?? this.map.getCenter(),
      zoom: change.zoom ?? this.pending?.zoom ?? this.map.getZoom(),
    };
    this.map.easeTo({ ...next, duration: this.reducedMotion ? 0 : ANIMATION_MS });
    // After easeTo: interrupting the previous animation fires its moveend, which clears pending.
    this.pending = next;
  }

  zoomBy(factor: number) {
    const lat = (this.pending?.center ?? this.map.getCenter()).lat;
    const from = this.pending?.zoom ?? this.map.getZoom();
    const zoom = Math.min(
      Math.max(from + Math.log2(factor), this.minZoomAt(lat)),
      this.maxZoomAt(lat),
    );
    this.go({ zoom });
  }

  panBy(dx: number, dy: number) {
    const from = this.map.project(this.pending?.center ?? this.map.getCenter());
    this.go({ center: this.map.unproject([from.x + dx, from.y + dy]) });
  }

  reset() {
    this.map.easeTo({ ...this.initialCamera, duration: this.reducedMotion ? 0 : ANIMATION_MS });
  }

  setTarget(target: MapTarget) {
    const claim = this.map.getSource<GeoJSONSource>('claim');
    void claim?.setData(target.kind === 'outline' ? target.feature : EMPTY);
    const t = targetLayer(target);
    // A layer's source cannot change: rebuild the target layers in place.
    for (const id of ['target-halo', 'target', 'target-edge']) {
      // getStyle() returns a copy each time: find the layer and the one above it in the same copy.
      const layers = this.map.getStyle().layers;
      const i = layers.findIndex((l) => l.id === id);
      const layer = layers[i];
      if (!layer || layer.type === 'background') continue;
      const before = layers[i + 1]?.id;
      this.map.removeLayer(id);
      // Drop the old source's tile layer: a GeoJSON source has none.
      const { 'source-layer': _old, ...rest } = layer;
      this.map.addLayer({ ...rest, ...t }, before);
    }
    this.map.setFilter('target-border', targetBorders(target));
    this.update();
  }

  setColors(c: MapColors) {
    type PaintProperty = Parameters<MapLibreMap['setPaintProperty']>[1];
    const set = (layer: string, prop: PaintProperty, value: string) => {
      this.map.setPaintProperty(layer, prop, value);
    };
    set('sea', 'background-color', c.sea);
    set('graticule', 'line-color', c.ink);
    set('land', 'fill-color', c.land);
    set('osm-box', 'fill-color', c.sea);
    set('osm-land', 'fill-color', c.land);
    set('borders', 'line-color', c.border);
    set('osm-borders', 'line-color', c.border);
    set('target-halo', 'line-color', c.target);
    set('target', 'fill-color', c.target);
    set('target-border', 'line-color', c.targetBorder);
    set('target-edge', 'line-color', c.ink);
    set('markers', 'circle-stroke-color', c.target);
  }

  onViewChange(listener: (state: ViewState) => void) {
    this.listeners.push(listener);
    this.update();
  }

  destroy() {
    this.listeners = [];
    this.map.remove();
    this.map.getContainer().remove();
  }
}

export function createMapLibreEngine(options: MapOptions): Promise<MapEngine> {
  return new Promise((resolve, reject) => {
    addStyles();
    // An element of our own: MapLibre restyles its container.
    const container = document.createElement('div');
    container.className = 'wq-maplibre';
    options.container.append(container);
    const map = new MapLibreMap({
      container,
      style: style(options),
      center: options.view.center,
      zoom: 0,
      attributionControl: false,
      // North stays up: no rotation or tilt.
      maxPitch: 0,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      // Our own keys (../controller.ts) work the same with any engine.
      keyboard: false,
      // A plain wheel or one finger scrolls the page; the map needs Ctrl/⌘ or two fingers.
      cooperativeGestures: true,
      locale: {
        'CooperativeGesturesHandler.WindowsHelpText': options.texts.wheelHint,
        'CooperativeGesturesHandler.MacHelpText': options.texts.wheelHint,
        'CooperativeGesturesHandler.MobileHelpText': options.texts.touchHint,
      },
      fadeDuration: 0,
      renderWorldCopies: false,
    });
    map.touchZoomRotate.disableRotation();
    // The frame (our stage element) takes keyboard focus, not the canvas.
    map.getCanvas().tabIndex = -1;
    map.getCanvas().removeAttribute('aria-label');
    let settled = false;
    // Layers can only be changed once the style has loaded.
    map.once('load', () => {
      const engine = new MapLibreEngine(map, options);
      map.jumpTo(engine.initialCamera);
      map.once('idle', () => {
        if (settled) return;
        settled = true;
        resolve(engine);
      });
    });
    map.on('error', (e) => {
      // A tile that fails (offline, a server hiccup) stays empty; the rest of the map still works.
      if (settled || 'tile' in e) return;
      settled = true;
      map.remove();
      container.remove();
      reject(new Error('The map could not load', { cause: e.error }));
    });
  });
}

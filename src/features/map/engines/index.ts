// The map library in use. This is the only place outside the adapter that names it: to change
// library, write another adapter implementing MapEngineProvider's create() and point this at it.
import type { MapEngineProvider } from '../engine';
import { supportsWebGL } from '../webgl';

export const mapEngine: MapEngineProvider = {
  // MapLibre GL 6 draws with WebGL 2.
  isSupported: () => supportsWebGL(2),
  // Loaded on demand: the library (~400 KB gzipped) is only fetched when a map comes into view.
  create: async (options) => {
    const { createMapLibreEngine } = await import('./maplibre');
    return createMapLibreEngine(options);
  },
};

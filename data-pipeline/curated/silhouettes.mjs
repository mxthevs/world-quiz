// Manual silhouette adjustments (see data-pipeline/build-geo.mjs).
//   keepAll      keep every part (no main-territory clipping)
//   gapFactor    maximum distance for grouping islands, as a fraction of the diagonal
//   minGapKm     absolute minimum distance for grouping islands (default 300 km)
//   minAreaRatio minimum area, relative to the largest polygon, for detached islands
//   rotate       projection rotation [λ, φ] (default: centroid)
export const SILHOUETTE_OVERRIDES = {
  // Center on the South Pole for the continent's classic shape.
  AQ: { rotate: [0, 90] },
  // Contiguous states + Alaska; no Hawaii and no western Aleutians.
  US: { minGapKm: 150, gapFactor: 0.2 },
};

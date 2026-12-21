---
paths:
  - 'data-pipeline/**'
  - 'src/data/**'
  - 'tests/dataset/**'
---

# Dataset

- Generated output (`src/data/generated/`, `data-pipeline/generated/`, `public/flags/`, `public/silhouettes/`, `public/maps/`, `data-pipeline/curated/osm/`) is never edited by hand. A hook blocks it.
- Manual data decisions go in `data-pipeline/curated/`. Read the format comment at the top of each file before editing; fields are separated by `|` and lists by `;`.
- After changing the pipeline or curated data, run `pnpm run data:build` (or `pnpm run data` when geometry changes) and then `pnpm test`. Commit the curated change and the regenerated output together.
- Follow the acceptance rules in `docs/VALIDATION.md` and the field conventions in `docs/DATASET.md` (missing values are `null` or `[]`, never omitted). Update those docs when the rules change.

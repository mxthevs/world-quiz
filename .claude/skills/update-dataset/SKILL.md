---
name: update-dataset
description: Change country data (names, aliases, capitals, classification, notes, silhouettes) through the data pipeline. Use for data corrections, new accepted answers, or refreshing CLDR / Natural Earth sources.
---

# Update the dataset

1. Read `docs/DATASET.md` and, for names and capitals, `docs/VALIDATION.md`.
2. Find where the data comes from (the "Fields and sources" table in `docs/DATASET.md`):
   - names, official names, aliases, endonyms → `data-pipeline/curated/names.mjs`
   - capitals and their roles → `data-pipeline/curated/capitals.mjs`
   - category, territory type, administering state, notes → `data-pipeline/curated/classification.mjs`
   - silhouette clustering and projection → `data-pipeline/curated/silhouettes.mjs`
   - CLDR data (codes, currencies, languages) → bump the `cldr-*` packages
3. Edit the curated file, following the format comment at its top. Add an alias only if it still differs after normalization (diacritics, case, punctuation and hyphens are already ignored).
4. Regenerate:
   - `pnpm run data:build` for names, capitals, classification and CLDR changes;
   - `pnpm run data:fetch` (once) and `pnpm run data` for silhouette or geometry changes.
5. Run `pnpm test`. The dataset tests catch duplicate names across entities, broken borders, missing assets and count changes. If a count changes on purpose, update the expected numbers in `tests/dataset/dataset.test.ts` and in the tables of `docs/DATASET.md`.
6. Add a unit test in `tests/unit/answers.test.ts` for any newly accepted or rejected answer.
7. Review the diff of `src/data/generated/` to confirm only the intended entities changed, then commit the curated change and the generated output together (`fix(data): …`).

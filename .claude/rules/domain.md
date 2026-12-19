---
paths:
  - 'src/domain/**'
  - 'tests/unit/**'
---

# Game domain

- `src/domain/` is plain TypeScript: no React, no DOM, no `localStorage`, no `Date.now()` or `performance.now()`. Time comes in as a `now` argument; randomness comes from a seed (`rng.ts`).
- State is immutable: transitions return a new `GameState`.
- Answer matching lives only in `normalize.ts` and `answers.ts`. Normalization rules are specified in `docs/VALIDATION.md`; update that doc together with the code.
- Every behavior change gets a unit test in `tests/unit/`.

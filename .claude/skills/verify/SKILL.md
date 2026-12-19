---
name: verify
description: Run the same checks as CI (format, lint, types, unit and dataset tests, build, end-to-end tests) and fix what fails. Use before declaring a task done, before committing, or when asked to check the project.
---

# Verify

Run the checks in this order and stop at the first failure to fix it before continuing:

1. `npm run format:check`: on failure, run `npm run format`.
2. `npm run lint`: on failure, run `npm run lint:fix`, then fix the remaining errors by hand. Do not disable rules to get a green run; a line-level `eslint-disable-next-line` needs a comment explaining why.
3. `npm run check`: TypeScript and Astro diagnostics.
4. `npm test`: unit and dataset tests.
5. `npm run build`
6. `npm run test:e2e`: only when UI, routing, the service worker or `src/features/` changed. Needs the build from step 5 and the Chromium browser (`npx playwright install chromium`).

On Windows Git Bash, prefix commands that set a path-like variable with `MSYS_NO_PATHCONV=1` (for example `MSYS_NO_PATHCONV=1 BASE_PATH=/ npm run build`), or Git Bash rewrites `/` into its install folder.

Finish with a short report: each step, pass or fail, and what was fixed.

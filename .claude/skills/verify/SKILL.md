---
name: verify
description: Run the same checks as CI (format, lint, types, unit and dataset tests, build, end-to-end tests) and fix what fails. Use before declaring a task done, before committing, or when asked to check the project.
---

# Verify

Run the checks in this order and stop at the first failure to fix it before continuing:

1. `pnpm run check:skills`: on failure, do not approve a source or delete a skill to get a green run; report it to the user.
2. `pnpm run format:check`: on failure, run `pnpm run format`.
3. `pnpm run lint`: on failure, run `pnpm run lint:fix`, then fix the remaining errors by hand. Do not disable rules to get a green run; a line-level `eslint-disable-next-line` needs a comment explaining why.
4. `pnpm run check`: TypeScript and Astro diagnostics.
5. `pnpm test`: unit and dataset tests.
6. `pnpm run build`
7. `pnpm run test:e2e`: only when UI, routing, the service worker or `src/features/` changed. Needs the build from step 6 and the Chromium browser (`pnpm exec playwright install chromium`).

On Windows Git Bash, prefix commands that set a path-like variable with `MSYS_NO_PATHCONV=1` (for example `MSYS_NO_PATHCONV=1 BASE_PATH=/ pnpm run build`), or Git Bash rewrites `/` into its install folder.

Finish with a short report: each step, pass or fail, and what was fixed.

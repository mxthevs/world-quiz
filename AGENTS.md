# AGENTS.md

Instructions for AI coding agents working in this repository. Human contributors: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Project

World Quiz is a static geography quiz (flags, silhouettes, capitals) built with Astro 7, a React 19 island for the game, Tailwind CSS 4 and TypeScript (strict). The dataset ships with the site, user data lives in `localStorage`, and a service worker makes it work offline. The only backend is a small Cloudflare Worker (`worker/`) that serves each day's daily challenge questions. Locales: `en` and `pt-BR`.

## Language rule

**Everything in this repository is written in English**: code, identifiers, comments, JSDoc, error messages, log output, test names, commit messages, pull requests and documentation. This applies to existing and future files.

The only exceptions are localized content: `src/i18n/messages/pt-BR.ts`, Portuguese columns in `data-pipeline/curated/*.mjs`, the generated `src/data/generated/i18n/pt-BR.json`, and test inputs that exercise Portuguese answers. Talk to the user in whatever language they use, but write files in English.

## Commands

```bash
pnpm run dev           # dev server at http://localhost:4321
pnpm run verify        # skills check + format check + lint + typecheck + unit tests + build (run before finishing)
pnpm run lint:fix      # ESLint with autofix
pnpm run format        # Prettier
pnpm run check         # astro check (TypeScript + Astro)
pnpm test              # Vitest: tests/unit and tests/dataset
pnpm run test:e2e      # Playwright: tests/e2e (needs `pnpm run build` first)
pnpm run data          # regenerate silhouettes + dataset from sources
```

Package manager: pnpm only (version pinned in `package.json`, settings in `pnpm-workspace.yaml`); never run npm or commit a `package-lock.json`. Node.js version: see `.nvmrc` (current LTS line). Run a single test file with `pnpm exec vitest run tests/unit/game.test.ts` or `pnpm exec playwright test tests/e2e/game.spec.ts`.

## Layout

```
src/domain/      game rules: pure TypeScript, no React/DOM/storage, clock injected
src/data/        typed access to the generated dataset (the only reader of generated JSON)
src/storage/     Repository over a StorageAdapter (localStorage, versioned keys wq:v1:*)
src/i18n/        locales, UI strings (messages/), localized routes, formatting
src/features/    React islands: quiz/, countries/, history/, shared/
src/components/  static Astro components
src/pages/       routes ([lang]/…, og/ images)
data-pipeline/   dataset build scripts; curated/ holds every manual data decision
integrations/    Astro integration that generates the service worker
worker/          Cloudflare Worker: the daily challenge API (shares src/domain and src/data)
tools/           local ESLint plugin (wq/*), local Cloudflare stand-in for dev, preview and e2e
tests/           unit/, dataset/ (Vitest), e2e/ (Playwright + axe)
docs/            ARCHITECTURE.md, DATASET.md, VALIDATION.md, DEPLOY.md
```

Read the relevant doc in `docs/` before changing game rules, answer validation or data.

## Rules

- **Generated files are never edited by hand**: `src/data/generated/`, `public/flags/`, `public/silhouettes/`, `public/maps/`, `data-pipeline/generated/`, `data-pipeline/curated/osm/` (written by `pnpm run data:osm`). Change `data-pipeline/` (usually `curated/`) and run `pnpm run data:build` (or `pnpm run data` when geometry changes).
- **Dependencies flow downwards**: `features` → `domain`, `data`, `storage`, `i18n`. `domain` must not import React, the DOM or storage.
- **Answer validation only in `src/domain/answers.ts` and `normalize.ts`**. Components never compare strings.
- **Every UI string goes in `src/i18n/messages/` for every locale**; the `Messages` type enforces matching keys.
- **Accessibility is a requirement**: keyboard support, labels, contrast. `tests/e2e/pages.spec.ts` runs axe (WCAG 2 A/AA).
- **Arrow functions whose body does not fit on the `=>` line use a block body with `return`** (`wq/arrow-body-multiline`, autofixable).
- Keep changes focused. Do not add dependencies without a clear need; prefer the platform and existing utilities.
- Never weaken lint rules, skip hooks (`--no-verify`) or disable tests to make a check pass. If a rule is wrong for a line, disable it for that line with a comment explaining why.

## Done means

1. `pnpm run verify` passes.
2. For UI or routing changes, `pnpm run test:e2e` passes too.
3. Behavior changes have tests; docs in `docs/` reflect the change.
4. Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`).
5. Commits are signed: `main` requires verified signatures. Never disable signing (`--no-gpg-sign`, `commit.gpgsign=false`) to get a commit through.

## Security

- Do not commit secrets. Build-time variables are `SITE_URL`, `BASE_PATH` and `PUBLIC_REPO_URL`. The Worker's only secret, `DAILY_SECRET`, lives in Cloudflare (see `docs/DEPLOY.md`); never put it in the repository, CI or tests (they use a fixed development value).
- `dangerouslySetInnerHTML` is only used for silhouettes generated by our own pipeline. Never pass user input or remote content to it.
- Agent skills are code. Only install them from the sources approved in `scripts/check-skills.mjs`, by full `owner/repo`; never approve a new source or edit that list without the user's explicit request. CI runs `pnpm run check:skills`.
- New dependencies must be well maintained and permissively licensed (see `THIRD_PARTY_NOTICES.md` for data licenses); CI runs `pnpm audit`.

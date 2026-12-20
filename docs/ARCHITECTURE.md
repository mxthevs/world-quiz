# Architecture

World Quiz is a static site (Astro) with an interactive React island for the game. There is no backend and no external calls at runtime: the dataset, flags and silhouettes ship with the site.

## Layers

```
data-pipeline/   builds the dataset from the sources (runs during development, not on the site)
src/data/        generated dataset + typed access (the single entry point to the data)
src/domain/      game rules in plain TypeScript, no React or DOM
src/storage/     local persistence behind an interface (StorageAdapter)
src/i18n/        locales, UI strings, localized routes, formatting
src/features/    interactive components (quiz, country list, history)
src/components/  static Astro components (header, country details)
src/pages/       routes
src/og/          preview image generation (build time)
integrations/    service worker generated at build time
tests/           unit/, dataset/ (Vitest) and e2e/ (Playwright)
tools/           project tooling (custom ESLint rules)
```

Dependencies only flow downwards: `features` uses `domain`, `data`, `storage` and `i18n`; `domain` knows nothing about React or storage; no component reads the generated JSON directly.

## Game engine (`src/domain`)

| Module         | Responsibility                                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| `config.ts`    | Game configuration (mode × scope × region × length), record key, eligible-entity filter                         |
| `rng.ts`       | Seeded generator (mulberry32) and Fisher–Yates shuffle                                                          |
| `game.ts`      | Immutable game state and transitions (`startGame`, `answerCorrect`, `skipQuestion`, `abandonGame`, `summarize`) |
| `normalize.ts` | Answer normalization                                                                                            |
| `answers.ts`   | Accepted answers per question and ambiguous-prefix detection                                                    |
| `scoring.ts`   | Result comparison for records                                                                                   |

The clock is injected (`now`), so the engine is deterministic and tested without a browser. The question order is fixed at the start with a seed saved in the game: the same seed gives the same order. A future daily challenge only needs to derive the seed from the date (`seedFromString('2026-11-27')`).

### Game flow

```
SetupView ──Start──▶ createGame + startGame ──▶ PlayView
                                                │  type → matchAnswer
                                                │    correct            → answerCorrect
                                                │    correct-ambiguous  → wait for a trailing "." or Enter
                                                │  Esc / Skip           → skipQuestion
                                                ▼
                                  status = finished → Repository.saveGame → ResultsView
```

### Instant image display

`src/features/quiz/assets.ts` keeps the current question and the next 6 ready:

- **Flags:** the `<img>` is created and decoded (`img.decode()`) ahead of time, and the question inserts that same element before paint.
- **Silhouettes:** the SVG is fetched as text and inserted inline, with no new request or decoding at display time.
- **First question:** the timer only starts once its image is ready.
- **Memory:** assets of answered questions are released.

`tests/e2e/assets.spec.ts` checks that, in the frame right after the question changes, the image is already ready, and that each file is requested only once.

## Persistence (`src/storage`)

`Repository` writes to `localStorage` through a `StorageAdapter`. Moving to a backend with accounts means implementing the same interface.

| Key              | Content                                             |
| ---------------- | --------------------------------------------------- |
| `wq:v1:settings` | locale, theme, sound, last configuration            |
| `wq:v1:records`  | best completed game per configuration key           |
| `wq:v1:history`  | up to 500 games (completed and abandoned)           |
| `wq:v1:stats`    | correct answers, skips and time per entity and mode |

The `v1` prefix allows migrating the format later without losing data.

The theme setting is `null` until the user presses the theme toggle; while it is `null`, the page follows `prefers-color-scheme`, both on load (an inline script in `BaseLayout.astro` applies it before paint) and when the system preference changes. Saving other settings never writes a theme.

## Routes

| Route                                         | Page                                                                                           |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `/`                                           | Redirects to the saved locale or the browser's; carries the English home metadata for crawlers |
| `/pt/`, `/en/`                                | Quiz                                                                                           |
| `/pt/paises/`, `/en/countries/`               | List with search and filters (filters live in the URL)                                         |
| `/pt/paises/<slug>/`, `/en/countries/<slug>/` | Details, with its own preview image                                                            |
| `/pt/historico/`, `/en/history/`              | Records, most skipped entities and recent games                                                |
| `/og/<lang>/<id>.png`                         | Preview image (generated at build time)                                                        |
| `/sitemap.xml`, `/robots.txt`                 | Indexable pages with hreflang alternates; sitemap link                                         |

## Search and social metadata

`src/components/SeoHead.astro` writes the `<head>` metadata of every page: title, description, canonical URL, `hreflang` alternates (with `x-default` pointing to English), Open Graph and Twitter card tags, and JSON-LD (`WebSite` on the home, `BreadcrumbList` on country pages). Titles and descriptions are localized in the `seo` section of `src/i18n/messages/`. The history and 404 pages are `noindex` and stay out of the sitemap.

Crawlers read `robots.txt` only at the root of a host, so on a project site (`https://<user>.github.io/<repo>/`) submit `sitemap.xml` in the search engines' webmaster tools instead.

## How to extend

**New locale**

1. Add the code to `src/i18n/locales.ts` (`LOCALES`, `PATH_PREFIX`, `SEGMENTS`, `LOCALE_LABEL`, and `LOCALE_FLAG`: the dataset entity whose flag represents the locale in the header menu).
2. Create `src/i18n/messages/<locale>.ts`; the `Messages` type requires every key.
3. In the pipeline, add the locale to `LOCALES` in `build-dataset.mjs` and the name columns in `curated/names.mjs` and `curated/capitals.mjs`.
4. Register the loader in `src/data/dataset.ts` and `src/data/static.ts`.

**New quiz mode**

1. Add the mode to `QUIZ_MODES` (`src/domain/config.ts`) and the eligibility field to the dataset.
2. Define the accepted answers in `answerKey` (`src/domain/answers.ts`).
3. Render the question in `Prompt.tsx` and add the strings to `messages/*`.

## Offline

`integrations/service-worker.mjs` writes `dist/sw.js` at the end of the build with the list of files to precache: app, fonts, data, flags, silhouettes and main pages. Detail pages and preview images are cached as they are visited.

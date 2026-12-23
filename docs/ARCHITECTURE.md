# Architecture

World Quiz is a static site (Astro) with interactive React islands. The dataset, flags and silhouettes ship with the site. The only runtime call is the daily challenge API: one small Cloudflare Worker (`worker/`) that picks each day's questions (see [Daily challenge](#daily-challenge)).

## Layers

```
data-pipeline/   builds the dataset from the sources (runs during development, not on the site)
src/data/        generated dataset + typed access (the single entry point to the data)
src/domain/      game rules in plain TypeScript, no React or DOM
src/storage/     local persistence behind an interface (StorageAdapter)
src/i18n/        locales, UI strings, localized routes, formatting
src/features/    interactive components (quiz, country list, history, map)
src/components/  static Astro components (header, country details)
src/pages/       routes
src/og/          preview image generation (build time)
integrations/    service worker generated at build time
worker/          Cloudflare Worker: the daily challenge API
tests/           unit/, dataset/ (Vitest) and e2e/ (Playwright)
tools/           project tooling (custom ESLint rules, local Cloudflare stand-in)
```

Dependencies only flow downwards: `features` uses `domain`, `data`, `storage` and `i18n`; `domain` knows nothing about React or storage; no component reads the generated JSON directly.

## Game engine (`src/domain`)

| Module           | Responsibility                                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| `config.ts`      | Game configuration (mode × scope × region × length), record key, eligible-entity filter                         |
| `rng.ts`         | Seeded generator (mulberry32) and Fisher–Yates shuffle                                                          |
| `game.ts`        | Immutable game state and transitions (`startGame`, `answerCorrect`, `skipQuestion`, `abandonGame`, `summarize`) |
| `normalize.ts`   | Answer normalization                                                                                            |
| `answers.ts`     | Accepted answers per question and ambiguous-prefix detection                                                    |
| `challenge.ts`   | Friend challenge links: encoding, validation and dataset check                                                  |
| `scoring.ts`     | Result comparison for records                                                                                   |
| `daily.ts`       | Daily challenge rules: UTC date keys, release times, ranked question selection                                  |
| `daily-stats.ts` | Daily streak and statistics, computed from the official results                                                 |

The clock is injected (`now`), so the engine is deterministic and tested without a browser. The question order is fixed at the start with a seed saved in the game: the same seed gives the same order. `createGame` is `gameOrder` (free play: the pool shuffled by the seed) plus `newGame` (a ready state for any order), so a daily challenge is just another `GameState` with a given order and `daily` set to its date.

### Game flow

```
SetupView ──Start──▶ createGame + startGame ──▶ PlayView   (DailyApp: newGame with the day's order)
                                                │  type → matchAnswer
                                                │    correct            → answerCorrect
                                                │    correct-ambiguous  → wait for a trailing "." or Enter
                                                │  Esc / Skip           → skipQuestion
                                                ▼
                                  status = finished → Repository.saveGame → ResultsView
```

`src/features/quiz/useQuizSession.ts` holds this phase machine (idle → playing → results), the locale names, the answer index and the sound setting. Free play (`QuizApp`) and daily challenges (`DailyApp`) both use it.

### Instant image display

`src/features/quiz/assets.ts` keeps the current question and the next 6 ready:

- **Flags:** the `<img>` is created and decoded (`img.decode()`) ahead of time, and the question inserts that same element before paint.
- **Silhouettes:** the SVG is fetched as text and inserted inline, with no new request or decoding at display time.
- **First question:** the timer only starts once its image is ready.
- **Memory:** assets of answered questions are released.

`tests/e2e/assets.spec.ts` checks that, in the frame right after the question changes, the image is already ready, and that each file is requested only once.

### Friend challenges

After a free-play game, "Challenge a friend" shares a link to the free play page with the game and the score to beat: `?challenge=<mode>.<scope>.<region>.<length>.<seed>.<checksum>.<correct>.<ms>` (`src/domain/challenge.ts`). Nothing is stored on a server. The button opens a dialog (`src/features/quiz/ChallengeDialog.tsx`) with the link on its own and the message: "Share challenge" opens the browser's share sheet where the Web Share API exists, and both the link and the message can be copied.

- **Same questions:** the seed gives the same order as long as both players have the same dataset. The checksum of the order detects when they do not, and the page then explains it instead of asking other questions.
- **Rules:** results are compared like records (`compareResults`). A challenge goes to the history marked as such and never counts as a record, since its link can be replayed with known questions.
- **Trust:** the score in the link is not signed, so it can be edited. It is a game between friends; anything ranked needs a server.
- **Before hydration:** `src/components/PlayPrepaint.astro` hides the server-rendered setup for a challenge link, like the daily pages do.

## Dialogs (`src/features/shared/dialog`)

Every modal goes through two pieces; the browser's `confirm` and `alert` are not used (ESLint's `no-alert`).

- **`Dialog.tsx`** is the frame: title, content (text or JSX), actions, an optional close button and a variant (`info`, `warning`, `error`, `success`). It knows no use case: every text comes from the caller. Use it directly for a dialog with its own state, like `ChallengeDialog`.
- **`DialogProvider.tsx`** opens dialogs from code. Each island that needs them is wrapped in a provider, and `useDialog()` gives `confirm` (a boolean), `alert`, and `open<T>`, which resolves to the chosen action's value. The first two are thin presets of the third, and so is any new kind of dialog. `presets.ts` holds options that several screens share: `confirmLoss` for quitting or deleting.

```tsx
const ok = await dialog.confirm({
  variant: 'warning',
  title: 'Quit this game?',
  content: 'It won’t count as a record.',
  confirm: { label: 'Quit', appearance: 'danger' },
  cancel: { label: 'Keep playing' },
});
```

- **Accessibility:** it is a native modal `<dialog>`, so the page behind is inert, Escape closes it and the focus returns to the trigger. Tab can still reach the browser's own controls, but nothing in the page. `confirm` and `alert` are an `alertdialog` with the content as description, and a click outside does not close them. The focus starts on the safe answer when the other one is a `danger`. A variant is an icon with its own shape and a word for screen readers, besides the color.
- **The page keeps running:** unlike `window.confirm`, a dialog does not freeze it. The game clock goes on (it always counted that time), and shortcuts on `window` must check `isDialogOpen()`: otherwise Escape on "Quit?" would skip a question instead of closing it.

`tests/e2e/dialogs.spec.ts` tests the system on a page of its own, bundled by the test, including what no screen uses yet.

## Persistence (`src/storage`)

`Repository` writes to `localStorage` through a `StorageAdapter`. Moving to a backend with accounts means implementing the same interface.

| Key               | Content                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------- |
| `wq:v1:settings`  | locale, theme, sound, last configuration                                                |
| `wq:v1:records`   | best completed game per configuration key                                               |
| `wq:v1:history`   | up to 500 games (completed and abandoned), with the ms spent on each question (`times`) |
| `wq:v1:stats`     | correct answers, skips and time per entity and mode                                     |
| `wq:v1:daily`     | official daily results by `date:mode`, with the ms per question (about 280 KB a year)   |
| `wq:v1:daily-run` | the official daily run in progress, so a reload resumes it                              |

The `v1` prefix allows migrating the format later without losing data.

The theme setting is `null` until the user presses the theme toggle; while it is `null`, the page follows `prefers-color-scheme`, both on load (an inline script in `BaseLayout.astro` applies it before paint) and when the system preference changes. Saving other settings never writes a theme.

## Routes

| Route                                           | Page                                                                                           |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `/`                                             | Redirects to the saved locale or the browser's; carries the English home metadata for crawlers |
| `/pt/`, `/en/`                                  | Home: today's daily challenges, countdown, link to free play                                   |
| `/pt/jogar/`, `/en/play/`                       | Free play (mode, scope, region and length; records), or a friend challenge (`?challenge=…`)    |
| `/pt/diario/`, `/en/daily/`                     | Daily challenges: a day's three challenges and the calendar                                    |
| `/en/daily/<date>/`, `/en/daily/<date>/<mode>/` | One day, or one challenge (rewritten to `/en/daily/`, see below)                               |
| `/api/today`, `/api/daily/<date>/<mode>`        | Daily challenge API (Worker)                                                                   |
| `/pt/paises/`, `/en/countries/`                 | List with search and filters (filters live in the URL)                                         |
| `/pt/paises/<slug>/`, `/en/countries/<slug>/`   | Details, with its own preview image                                                            |
| `/pt/historico/`, `/en/history/`                | Records, most skipped entities and recent games                                                |
| `/og/<lang>/<id>.png`                           | Preview image (generated at build time)                                                        |
| `/sitemap.xml`, `/robots.txt`                   | Indexable pages with hreflang alternates; sitemap link                                         |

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

## Locator map

The details page (`src/components/CountryMap.astro`) shows a globe that opens zoomed in on the entity and zooms out to the whole Earth. Its data is generated at build time (see [DATASET.md](DATASET.md#maps)) and drawn with [MapLibre GL JS](https://maplibre.org/) (BSD-3-Clause). The map library sits behind a port, so it can be replaced by writing one adapter:

```
src/features/map/
  engine.ts           the port: MapEngine, MapEngineProvider and their types (no library)
  controller.ts       loading, buttons, keys, boundary views, theme (talks to the port only)
  webgl.ts            WebGL support check
  engines/index.ts    the provider in use: the only place that names the library's adapter
  engines/maplibre.ts the MapLibre adapter: the only module that imports maplibre-gl
```

- **Lazy loading:** the page ships only the controller. When the map nears the viewport, it fetches `<id>.json` and imports the adapter, a separate chunk with the library (about 410 KB gzipped, with its worker). The service worker does not precache that chunk either.
- **No WebGL:** MapLibre needs WebGL 2. The provider checks for it first (`isSupported`), without loading anything; where it is missing, the map's section is hidden and nothing is downloaded.
- **Projection:** a globe when zoomed out, turning into a flat Web Mercator map as it zooms in. North stays up (no rotation or tilt). The zoom limits follow the latitude of the center, so the whole globe fits when zoomed out and the zoom cap holds anywhere.
- **Input:** the library handles drag, two-finger pinch, double click and Ctrl/⌘ + wheel; a plain wheel or a one-finger swipe scrolls the page and shows a hint (the library's cooperative gestures, with our strings). The +/−/reset buttons and the keys (arrows, +, −, 0 when the map has focus) go through the port.
- **Colors:** read from the design tokens (`--map-*`, `--color-ocean`, `--color-ink`) and updated when the theme changes.
- **Small entities:** ring markers on parts too small to see; as the entity grows on screen, a glow and a crisp edge fade in.
- **Claim view:** where the dataset has one, a switch loads `<id>.claim.json` and highlights it instead, keeping the camera.
- **Failure:** if the map cannot load, the frame shows a message and the controls stay hidden; the rest of the page is static HTML and unaffected. If only the claim view fails, the current view stays.

## Offline

`integrations/service-worker.mjs` writes `dist/sw.js` at the end of the build with the list of files to precache: app, fonts, data, flags, silhouettes and main pages. Detail pages, their map data (`maps/`), the map library's chunk and preview images are cached as they are visited. Map data is fetched network first, with the cached copy as the offline fallback: it keeps its URL when the dataset is regenerated, and tiles must match each other. `_redirects` and `_headers` are never precached: Cloudflare reads them as configuration and does not serve them, and a single 404 would break the install.

Offline, a page that was never cached falls back to its nearest cached parent path, so every daily URL finds the daily page. Daily question lists (`/api/daily/*`) are cached like assets once loaded, so a day already opened replays offline; `/api/today` is never cached.

## Daily challenge

Ten questions per mode per day, the same for everyone, released at 00:00 UTC from the launch date (`DAILY_EPOCH`, 2026-12-22). The pool is the countries scope (197 entities per mode).

**Selection (`src/domain/daily.ts`).** Each eligible id gets a score from the day's seed and the id alone (`seedFromString`), and the 10 lowest win. Unlike a shuffle of the whole pool, adding or removing an entity only changes the days where it ranks in the top 10.

**API (`worker/index.ts`).** The seed is `HMAC-SHA256(DAILY_SECRET, "v1:<date>:<mode>")`, so future days cannot be computed in the browser, and the release is checked against the server clock.

| Request                                  | Response                                        | Cache-Control                         |
| ---------------------------------------- | ----------------------------------------------- | ------------------------------------- |
| `GET /api/today`                         | `{ date, now, nextReleaseAt }`                  | `no-store`                            |
| `GET /api/daily/<date>/<mode>`, released | `{ date, mode, order }`                         | `public, max-age=31536000, immutable` |
| same, future day                         | 404 `{ error: 'not-released', now, releaseAt }` | `no-store`                            |
| bad date or mode, before launch          | 404 `{ error: 'not-found' }`                    | `no-store`                            |

With a `DAILY_KV` binding, the first response of a day is saved, which freezes it: later dataset edits or a secret rotation never change a day already served. The exception is a frozen day with an entity the dataset no longer has, or that is no longer eligible for the mode: the Worker recomputes it, since clients check the same rule (`isPlayableOrder`) and would reject it as outdated. Without a secret the API answers 503.

**Client (`src/data/daily-api.ts`).** Plain `fetch`: `loadDaily` is memoized per page, checks that the response has 10 distinct ids playable in the mode with this page's dataset (`outdated` asks for a reload after a dataset change), and retries once. Anything that is not the API's own JSON, such as the 429 Cloudflare returns once the free plan's daily requests are spent, is `unavailable`. `syncClock` reads `/api/today` once per page (cached for a few minutes per tab) and corrects the device clock; offline, the device clock is used. `useDailyClock` does not wait for it: right after hydration it uses the device clock (or the cached offset) and corrects itself when the answer arrives.

**Attempts.** The official attempt is the first one started: a reload resumes it with the clock still running (`wq:v1:daily-run`), and quitting saves it: unanswered questions score nothing and show as ⬛ in the share text. Later runs are practice: they go to history marked as such and never replace the official result. Daily runs never create records. Clearing the history keeps daily results, so it cannot reset an official attempt. A played day needs no request: its result stores the question order.

**Streak and statistics (`src/domain/daily-stats.ts`).** Both are computed from the official results. A day counts for the streak when at least one of its challenges, in any mode, was started on that UTC day and finished; quitting, or playing a past day from the calendar, does not count. The start is saved once, on the server's clock, when the run begins (`startedAt`), so a run that crosses 00:00 UTC still counts, even if the device sleeps meanwhile; older results fall back to `playedAt - totalMs`. The home and daily pages read the results again when they come back from the back/forward cache, when their tab is shown and when another tab saves (`useSavedVersion`). The streak holds through today until the day ends. Every 7 days played in a streak earn a freeze, up to 2 in stock; a missed day spends one automatically and keeps the streak without adding to it, and with none left the streak resets. The freezes come from walking the days in order, so changing these rules also changes past streaks. The totals and the distribution cover every official result, including past days and runs quit. `StreakBadge` colors the streak by length (`streakTier`: neutral, then blue, teal, yellow, orange and red from 3, 7, 14, 30 and 100 days) and in ice while a freeze has just saved it, until the next day played; the `--streak-*` tokens hold each theme's colors.

**Sharing (`src/features/daily/share.ts`).** Each result has a share text with an emoji row that does not give the answers away. Once the three challenges of a day are played, the results, the home and the daily page also offer the whole day: one row per mode, the total and a link to the day. These one-click buttons open the share sheet on touch screens and copy the text elsewhere (`quickShare` in `src/features/shared/share.tsx`, which also has the copy confirmation used by every share button).

**Pages.** One static page per locale (`/en/daily/`) serves every daily URL through the rewrites in `public/_redirects`; `DailyApp` reads the date and mode from the URL after hydration and points the locale menu at the same day. `DailyHome` (the home page) shows today's three challenges. `NewChallengeBar.astro`, in every page's layout, shows a blue bar when 00:00 UTC passes while a page is open, confirmed against `/api/today`.

**Before hydration.** The server HTML of the home and daily pages cannot know whether the daily challenge has launched, nor which daily URL is open, so it holds every variant: the launch countdown and the mode cards, and on the daily page the hub and an empty challenge view. `src/components/DailyPrepaint.astro`, an inline script placed before the island, marks the right ones on `<html>` (`data-daily-launch`, `data-daily-view`) from the device clock and the URL, and the `when-*` rules in `global.css` hide the others. React's first render matches that HTML; after it, only the right variant renders (`src/features/daily/variant.ts`). Without this, the mode cards flashed before the countdown, and a shared challenge link showed the hub first.

**Local development.** `tools/local-cloudflare.mjs` stands in for Cloudflare in `pnpm run dev`, `pnpm run preview` and the end-to-end tests: it applies the `_redirects` rewrites and serves `/api/*` with the real Worker handler, a fixed development secret and in-memory KV. It also honors an `x-local-now` header (epoch ms) as the server clock, which `tests/e2e/daily.spec.ts` uses to play days before the launch. The deployed Worker has none of this; [DEPLOY.md](DEPLOY.md) covers deployment and running the real runtime with `wrangler dev`.

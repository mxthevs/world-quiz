# World Quiz

[![CI](https://github.com/mxthevs/wq/actions/workflows/ci.yml/badge.svg)](https://github.com/mxthevs/wq/actions/workflows/ci.yml)

**Play it at [mxthevs.dev/wq](https://mxthevs.dev/wq/).**

Fast geography quizzes to learn to recognize every country in the world: by **flag**, by **silhouette** and by **capital**. A new daily challenge for each mode every day at 00:00 UTC. No account: records and history stay in the browser. Works offline after the first visit.

- 250 entities: 193 UN members, 2 observers (Vatican City, Palestine), 2 states with limited recognition (Kosovo, Taiwan) and 53 territories and dependencies.
- English and Portuguese (pt-BR), with answer validation that tolerates diacritics, case, punctuation and alternative names.
- Hard mode with territories, continent filter, quick (20 questions) or full games.
- A details page with its own URL and preview image for every country.

Built with [Astro](https://astro.build), [React](https://react.dev) and [Tailwind CSS](https://tailwindcss.com).

## Getting started

Requires the Node.js version in [`.nvmrc`](.nvmrc) (current LTS line) and [pnpm](https://pnpm.io/installation). The pnpm version is pinned in `package.json` (`packageManager`); any pnpm 11 or later switches to it automatically.

```bash
pnpm install
pnpm run dev         # http://localhost:4321
```

| Command               | What it does                                                        |
| --------------------- | ------------------------------------------------------------------- |
| `pnpm run dev`        | Development server                                                  |
| `pnpm run build`      | Builds the static site into `dist/`                                 |
| `pnpm run preview`    | Serves `dist/` locally, with the daily API and rewrites             |
| `pnpm run verify`     | Format check, lint, type check, unit tests and build (what CI runs) |
| `pnpm run lint`       | ESLint                                                              |
| `pnpm run format`     | Prettier                                                            |
| `pnpm run check`      | Type checking (TypeScript + Astro)                                  |
| `pnpm test`           | Unit and dataset tests (Vitest)                                     |
| `pnpm run test:e2e`   | End-to-end tests (Playwright; build first)                          |
| `pnpm run data:fetch` | Downloads the raw geographic sources (Natural Earth)                |
| `pnpm run data`       | Regenerates silhouettes, maps and the dataset from the sources      |
| `pnpm run data:osm`   | Refreshes the OpenStreetMap microstate outlines (rarely needed)     |
| `pnpm run icons`      | Regenerates the app icons from `public/favicon.svg`                 |

The generated dataset (`src/data/generated/`, `public/flags/`, `public/silhouettes/`, `public/maps/`) is committed. You only need to run the data pipeline to change or update the data.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). AI coding agents follow [AGENTS.md](AGENTS.md). All code and documentation are written in English.

## Deploying

The [CI workflow](.github/workflows/ci.yml) runs formatting, lint, type checks, unit tests, a dependency audit and the end-to-end tests on every pull request and push. On pushes to `main` it publishes the site and the daily challenge API to Cloudflare Workers (free plan), configured in [`wrangler.jsonc`](wrangler.jsonc). [docs/DEPLOY.md](docs/DEPLOY.md) has the one-time setup.

The site is served at the domain root. `BASE_PATH` still lets you build for a subpath, for example to inspect a build:

```bash
SITE_URL=https://example.dev BASE_PATH=/wq/ pnpm run build
```

The daily challenge needs the Worker (`/api/*`) and the `_redirects` rewrites, so a plain static host such as GitHub Pages can serve everything else but not the daily challenge.

## Documentation

- [Architecture](docs/ARCHITECTURE.md): code organization, data flow and how to extend.
- [Dataset](docs/DATASET.md): sources, fields, entity classification and how to update.
- [Answer validation](docs/VALIDATION.md): normalization, accepted names, multiple capitals and ambiguous prefixes.
- [Deploying](docs/DEPLOY.md): Cloudflare Workers setup, secrets and limits.

## License

Code under the [MIT](LICENSE) license. Third-party data and assets are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); all have permissive licenses compatible with open source use.

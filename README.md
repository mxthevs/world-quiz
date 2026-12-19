# World Quiz

[![CI](https://github.com/mxthevs/world-quiz/actions/workflows/ci.yml/badge.svg)](https://github.com/mxthevs/world-quiz/actions/workflows/ci.yml)

**Play it at [mxthevs.dev/world-quiz](https://mxthevs.dev/world-quiz/).**

Fast geography quizzes to learn to recognize every country in the world: by **flag**, by **silhouette** and by **capital**. No account and no backend: records and history stay in the browser. Works offline after the first visit.

- 250 entities: 193 UN members, 2 observers (Vatican City, Palestine), 2 states with limited recognition (Kosovo, Taiwan) and 53 territories and dependencies.
- English and Portuguese (pt-BR), with answer validation that tolerates diacritics, case, punctuation and alternative names.
- Hard mode with territories, continent filter, quick (20 questions) or full games.
- A details page with its own URL and preview image for every country.

Built with [Astro](https://astro.build), [React](https://react.dev) and [Tailwind CSS](https://tailwindcss.com).

## Getting started

Requires the Node.js version in [`.nvmrc`](.nvmrc) (current LTS line).

```bash
npm install
npm run dev          # http://localhost:4321
```

| Command              | What it does                                                        |
| -------------------- | ------------------------------------------------------------------- |
| `npm run dev`        | Development server                                                  |
| `npm run build`      | Builds the static site into `dist/`                                 |
| `npm run preview`    | Serves `dist/` locally                                              |
| `npm run verify`     | Format check, lint, type check, unit tests and build (what CI runs) |
| `npm run lint`       | ESLint                                                              |
| `npm run format`     | Prettier                                                            |
| `npm run check`      | Type checking (TypeScript + Astro)                                  |
| `npm test`           | Unit and dataset tests (Vitest)                                     |
| `npm run test:e2e`   | End-to-end tests (Playwright; build first)                          |
| `npm run data:fetch` | Downloads the raw geographic sources (Natural Earth)                |
| `npm run data`       | Regenerates silhouettes and the dataset from the sources            |
| `npm run icons`      | Regenerates the app icons from `public/favicon.svg`                 |

The generated dataset (`src/data/generated/`, `public/flags/`, `public/silhouettes/`) is committed. You only need to run the data pipeline to change or update the data.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). AI coding agents follow [AGENTS.md](AGENTS.md). All code and documentation are written in English.

## Deploying to GitHub Pages

The [CI workflow](.github/workflows/ci.yml) runs formatting, lint, type checks, unit tests, a dependency audit and the end-to-end tests on every pull request and push. On pushes to `main` it can also publish `dist/` to GitHub Pages:

1. In the repository, open **Settings → Pages** and choose **GitHub Actions** as the source.
2. In **Settings → Secrets and variables → Actions → Variables**, add `PAGES_ENABLED` with the value `true`.
3. Push to `main`.

The workflow sets `SITE_URL` and `BASE_PATH` for a project site (`https://<user>.github.io/<repo>/`). If the account serves Pages from a custom domain, set the repository variable `SITE_URL` to it (for example `https://example.dev`). For a user site (`<user>.github.io`), change `BASE_PATH` to `/` in the workflow.

To build locally with another path:

```bash
SITE_URL=https://example.github.io BASE_PATH=/wq/ npm run build
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md): code organization, data flow and how to extend.
- [Dataset](docs/DATASET.md): sources, fields, entity classification and how to update.
- [Answer validation](docs/VALIDATION.md): normalization, accepted names, multiple capitals and ambiguous prefixes.

## License

Code under the [MIT](LICENSE) license. Third-party data and assets are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); all have permissive licenses compatible with open source use.

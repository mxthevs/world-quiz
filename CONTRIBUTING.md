# Contributing to World Quiz

Thanks for your interest in improving World Quiz! This guide covers how to set up the project, the rules every change follows, and how to get it merged.

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report unacceptable behavior to [conduct@mxthevs.dev](mailto:conduct@mxthevs.dev).

## Ground rules

- **English only.** Code, comments, error messages, commit messages, issues, pull requests and documentation are written in English. User-facing text lives in `src/i18n/messages/` and is translated for every supported locale.
- **Every change goes through a pull request.** `main` is protected: a pull request can only be merged when all CI checks pass.
- **Commits must be signed.** `main` only accepts commits with a verified signature (see [Signing commits](#signing-commits)).
- **Never edit generated files by hand.** `src/data/generated/`, `public/flags/`, `public/silhouettes/` and `public/maps/` are produced by the data pipeline. Fixes go into `data-pipeline/curated/` (see [docs/DATASET.md](docs/DATASET.md)).

## Setup

Requires the Node.js version in [`.nvmrc`](.nvmrc) (the current Node.js LTS line) and [pnpm](https://pnpm.io/installation). The pnpm version is pinned in `package.json` (`packageManager`): any pnpm 11 or later downloads and runs that version, so a global `npm install -g pnpm` is enough (Node.js no longer ships Corepack). With [nvm](https://github.com/nvm-sh/nvm) or [fnm](https://github.com/Schniz/fnm):

```bash
nvm use            # or: fnm use
pnpm install       # also installs the git hooks (lefthook)
pnpm run dev       # http://localhost:4321
```

To run the end-to-end tests, install the Playwright browser once with `pnpm exec playwright install chromium`.

## Checks

| Command                 | What it does                                           |
| ----------------------- | ------------------------------------------------------ |
| `pnpm run format`       | Formats every file with Prettier                       |
| `pnpm run lint`         | ESLint (TypeScript, Astro, React hooks, accessibility) |
| `pnpm run lint:fix`     | ESLint with autofix                                    |
| `pnpm run check:skills` | Sources and contents of the agent skills               |
| `pnpm run check`        | Type checking (TypeScript + Astro)                     |
| `pnpm test`             | Unit and dataset tests (Vitest)                        |
| `pnpm run build`        | Static build into `dist/`                              |
| `pnpm run test:e2e`     | End-to-end tests (Playwright; build first)             |
| `pnpm run verify`       | Everything CI runs except the end-to-end tests         |

Git hooks run automatically: `pre-commit` lints and formats the staged files, `pre-push` runs the type checker and unit tests. CI runs everything again, plus `pnpm audit` and the end-to-end tests.

## Making a change

1. Open an issue first for anything larger than a small fix, so we can agree on the approach.
2. Create a branch from `main` (`fix/…`, `feat/…`, `docs/…`, `chore/…`).
3. Keep the change focused. Add or update tests for behavior changes:
   - game rules → `tests/unit/`
   - dataset rules → `tests/dataset/`
   - user flows, accessibility, responsiveness → `tests/e2e/`
4. Update the docs in `docs/` when you change how something works.
5. Run `pnpm run verify` (and `pnpm run test:e2e` for UI changes).
6. Open a pull request and fill in the template.

### Signing commits

Every commit in a pull request must show as **Verified** on GitHub. Sign with a GPG or SSH key:

1. Follow GitHub's guide to [sign commits](https://docs.github.com/authentication/managing-commit-signature-verification/signing-commits) and add the key to your account as a **signing key**.
2. Enable signing for this repository: `git config commit.gpgsign true` (plus `git config gpg.format ssh` for an SSH key).
3. The committer email must be a verified email on your GitHub account, and for GPG it must also be one of the key's identities. If you use your `@users.noreply.github.com` address, add it to the GPG key (`gpg --quick-add-uid <key-id> "Name <id+user@users.noreply.github.com>"`) and upload the key again.

Check a commit locally with `git log --show-signature -1`. Commits made in the GitHub web interface are signed by GitHub automatically.

### Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat: add a daily challenge`, `fix(answers): accept "Czechia" in Portuguese`, `docs: explain silhouette clustering`. Pull requests are squash-merged, so the pull request title becomes the commit message on `main`.

### Code style

Prettier and ESLint are the source of truth; the hooks fix most issues for you. Beyond that:

- Keep `src/domain/` free of React, the DOM and storage. It is plain TypeScript, tested without a browser.
- Components never compare answers themselves: all validation goes through `src/domain/answers.ts`.
- Arrow functions whose body does not fit on the `=>` line use a block body with an explicit `return` (enforced by the local `wq/arrow-body-multiline` rule in `tools/`).
- Every UI string must exist in every locale; the `Messages` type enforces this.
- Interactive UI must be keyboard-accessible and pass the axe checks in `tests/e2e/pages.spec.ts`.

### Agent skills

Agents follow the instructions in a skill, so review skills like code. `pnpm run check:skills` (also in CI) fails when a third-party skill in `skills-lock.json` comes from an unapproved source or is not pinned to a commit, when an installed skill is not in the lock file, or when a skill contains anything other than Markdown.

To add a source, check who owns the repository, read the whole skill, and add its `owner/repo` to `APPROVED_SOURCES` in `scripts/check-skills.mjs`. Do not rely on a skill's name, install count or skills.sh ranking: malicious copies [have used all three](https://research.jfrog.com/post/leaderboardcoup-skills-sh-campaign-windows-infostealer/). The check does not judge the text itself, so read the diff of every skill update. A new skill written in this repository goes in `PROJECT_SKILLS`.

### Data corrections

Wrong capital, missing alias, outdated name? Open a **Data correction** issue with a source, or send a pull request that changes `data-pipeline/curated/` and the regenerated output (`pnpm run data:build`). See [docs/DATASET.md](docs/DATASET.md) and [docs/VALIDATION.md](docs/VALIDATION.md) for the rules on which names and capitals are accepted.

## Reporting security issues

Do not open a public issue. Follow [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).

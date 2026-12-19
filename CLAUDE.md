@AGENTS.md

## Claude Code

- Hooks in `.claude/settings.json` format and lint every file you edit (`.claude/hooks/format.mjs`) and block edits to generated data (`.claude/hooks/protect-generated.mjs`). If the format hook reports ESLint errors, fix them before moving on.
- Path-scoped rules live in `.claude/rules/`.
- Project skills: `/verify` runs the full CI check suite, `/update-dataset` walks through a data change.
- Third-party skills (installed with `pnpm dlx skills`, pinned in `skills-lock.json`): `vercel-react-best-practices` (React performance; its Next.js and server-side rules do not apply to this static Astro site), `web-design-guidelines` (UI review) and `accessibility` (WCAG 2.2 audits). Update them with `pnpm dlx skills update -p` and review the diff before committing.

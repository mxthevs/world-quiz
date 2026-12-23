---
paths:
  - 'src/features/**'
  - 'src/components/**'
  - 'src/pages/**'
  - 'src/layouts/**'
---

# UI

- React components are Astro islands rendered on the server first. Read browser-only state (`localStorage`, URL, `navigator`) after hydration, in an effect, so the first client render matches the HTML.
- UI strings come from `t(locale)` (`src/i18n/messages/`), never hard-coded; add each key to every locale.
- Use the design tokens in `src/styles/global.css` (`ink`, `muted`, `paper`, `ocean`, …) instead of raw colors; support both light and dark themes.
- Reuse the shared control classes in `src/styles/global.css` (`btn-primary`, `btn-secondary`, `btn-ghost`, `field`, `popover`) instead of repeating their utilities; add only size and layout utilities next to them. Frame flags with `ring-1 ring-line`.
- For questions, messages and other modals, use the dialog system (`src/features/shared/dialog/`): `useDialog()` inside a `DialogProvider`, or `<Dialog>`. Never use `window.confirm` or `window.alert` (`no-alert`). Shortcuts on `window` check `isDialogOpen()` first.
- Keep it accessible: real buttons and labels, visible focus, keyboard support, WCAG AA contrast. `tests/e2e/pages.spec.ts` runs axe on the main pages.
- Build internal links with `routes` / `withBase` from `src/i18n/routes.ts`, never hard-coded paths, so the site works under a GitHub Pages base path.

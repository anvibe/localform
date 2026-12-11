# Contributing to Localform

Thanks for helping! Bug reports, ideas and pull requests are welcome.

## Setup

```bash
npm install
npm run dev          # extension with hot reload (opens Chrome)
npm run playground   # test site on http://localhost:5173 (add ?localform to load the editor without the extension)
```

## Before opening a pull request

```bash
npm run check        # typecheck + lint + unit tests + build
npm run test:e2e     # Playwright tests with the real extension
```

If Playwright's Chromium is missing, run `npx playwright install chromium`.

## Guidelines

- Keep the extension local-only: no new host permissions, no network calls except to the local bridge on 127.0.0.1, no analytics, no remote code, no `eval`.
- Page content is untrusted data. Never inject page text as HTML, and never put it in the AI prompt without a note that it is data.
- Every visual change must stay reversible (undo, reset element, clear all).
- UI lives in the Shadow DOM; do not add global styles to the page.
- Add a unit test for engine or exporter changes, and an e2e test for new interactions where it is practical.

## Project layout

See the "Project layout" and "Architecture decisions" sections of the [README](README.md).

## Releasing (maintainers)

1. Bump the version in `package.json` (extension) and/or `packages/mcp/package.json` (bridge).
2. `npm run zip` creates the Chrome Web Store zip in `dist/`.
3. `npm publish -w localform-mcp` publishes the bridge to npm.

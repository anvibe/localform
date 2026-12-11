# Localform

**Select. Change. Apply.** Edit the website you are building directly in Chrome, then let Claude Code, Gemini, Antigravity, Cursor or Codex write the changes into your code.

![Localform: edit a localhost page visually, and the changes sync to Claude Code, which applies them to your source files](docs/hero.svg)

**[Download for Chrome](https://github.com/anvibe/localform/releases/latest/download/localform-chrome.zip)** · [Install steps](#install) · Free and open source (MIT)

The website is the canvas. There is no sidebar, no layers panel and no separate editor: just a small toolbar, selection outlines, handles and a popover that adapts to what you select.

## How it works

1. **Select.** Open your site on `localhost` and click the Localform icon. Click any heading, button, image or section.
2. **Change.** A small popover shows the right controls for that element: font, size, colour, spacing, layout, images. Double-click text to rewrite it. Drag handles to change padding, margin and gap. Everything can be undone.
3. **Apply.** Your edits are only a preview in the browser. To make them real, either:
   - **with Claude Code, Gemini CLI or Antigravity:** changes sync automatically through the local [`localform-mcp`](packages/mcp) helper. Ask your agent to *"apply my Localform changes"* and it edits the right files; or
   - **with any AI tool:** click **Copy changes for AI** and paste the prompt into Cursor, Codex or any chat.

**Private by design:** it only works on local addresses, runs only when you click it, never reads password fields, and sends nothing to the internet.

---

## Install

Localform is not in the Chrome Web Store yet, so you add it to Chrome yourself. It takes a minute.

**1. Download it**

**[Download localform-chrome.zip](https://github.com/anvibe/localform/releases/latest/download/localform-chrome.zip)** (latest release) and unzip it. You get a `localform-chrome` folder.

**2. Load it into Chrome**

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `localform-chrome` folder.
4. Click the puzzle icon in the Chrome toolbar and pin Localform.

Keep the folder: Chrome loads the extension from it. To update, download the new zip from [Releases](https://github.com/anvibe/localform/releases), replace the folder's contents and click the reload arrow on the Localform card in `chrome://extensions`.

<details>
<summary>Or build it from source</summary>

You need [Node.js](https://nodejs.org) 18.17 or newer and Git.

```bash
git clone https://github.com/anvibe/localform.git
cd localform
npm install
npm run build
```

Then load the `localform/dist/chrome-mv3` folder with **Load unpacked**.
</details>

**3. (Optional) Connect your AI agent**: see [Send changes to your AI agent automatically](#send-changes-to-your-ai-agent-automatically-no-copy-and-paste).

For development with auto-rebuild run `npm run dev` (WXT opens a Chrome window with the extension loaded).

## Use

1. Open your app on `localhost`, `127.0.0.1`, `0.0.0.0` or `*.localhost` (any port).
2. Click the Localform icon or press **⌥⇧L** (Alt+Shift+L). The icon is greyed out on other sites.
3. Hover to inspect, click to select, change things in the popover, double-click text to edit it.
4. Click **Export → Copy changes for AI** and paste into your coding agent.
5. Click the power button, the icon or ⌥⇧L again to exit. Your visual changes stay on the page until you reload or reset them.

### Shortcuts (while editing)

| Key | Action |
| --- | --- |
| `V` `T` `L` `A` | Select, Text, Layout and Appearance tools |
| Click / double-click | Select / edit text inline |
| `Enter` / `Shift+Enter` | Select first child / parent |
| `Tab` / `Shift+Tab` | Next / previous sibling |
| `Esc` | Close panel, deselect, cancel text editing |
| `⌘Z` / `⌘⇧Z` (Ctrl on Windows/Linux) | Undo / redo |
| Hold `⌥` / Alt | Interact with the real website (clicks pass through) |
| Numeric fields | Type values with units, `↑`/`↓` (Shift ×10, Alt ×0.1), or drag the label to scrub |
| Padding handles | Drag; Shift = both opposite sides, Alt = all sides |
| Resize handles | Drag; Shift locks ratio (images lock by default); double-click resets |

### Tools

- **Select**: the popover opens on the most relevant tab for the element type.
- **Text**: clicking an element starts inline text editing straight away.
- **Layout**: shows margin (orange), padding (green) and gap (pink) overlays and opens layout controls.
- **Appearance**: opens the Style tab (fill, radius, opacity, border, shadow).

### Popover by element type

| Type | Tabs |
| --- | --- |
| Text (headings, paragraphs, labels…) | Type (family, weight, size, line height, letter spacing, align, colour, transform, decoration) · Box · Style |
| Button / button-like link | Button (text, size, weight, colours, H/V padding, radius, width) · Box · Style (border, shadow) |
| Image | Image (replace by URL or local file preview, W/H with ratio lock, object-fit, position, radius, opacity) · Box · Style |
| Container | Layout (display, flex direction, 3×3 alignment pad, distribution, wrap, gap, grid columns, padding, margin) · Size (W/H, min/max, overflow, reorder) · Style |

### Send changes to your AI agent automatically (no copy and paste)

A small local bridge, [`localform-mcp`](packages/mcp), receives your changes from the extension and gives them to your coding agent through MCP. It works with **Claude Code, Gemini CLI, Google Antigravity**, Cursor and any other MCP client.

**One-time setup**: add the Localform MCP server to the tool you use.

> **Not on npm yet.** Until `localform-mcp` is published, the `npx -y localform-mcp` commands below won't work. Run it from a copy of this repository instead: `git clone https://github.com/anvibe/localform.git`, then `cd localform` and `npm install`, and replace `npx -y localform-mcp` with `node /full/path/to/localform/packages/mcp/bin/localform-mcp.mjs`. For example, in Claude Code:
>
> ```bash
> claude mcp add --scope user localform -- node "$PWD/packages/mcp/bin/localform-mcp.mjs"
> ```
>
> (Run that from inside the `localform` folder so `$PWD` is the right path.) In JSON configs use `"command": "node"` and `"args": ["/full/path/to/localform/packages/mcp/bin/localform-mcp.mjs"]`.

<details open>
<summary><b>Claude Code</b></summary>

```bash
claude mcp add --scope user localform -- npx -y localform-mcp
```
</details>

<details>
<summary><b>Gemini CLI</b></summary>

```bash
gemini mcp add --scope user localform npx -y localform-mcp
```
Check it with `/mcp` inside Gemini CLI.
</details>

<details>
<summary><b>Google Antigravity</b></summary>

In the Agent panel, open the **…** menu → **MCP Servers** → **Manage MCP Servers** → **View raw config**, and add:

```json
{
  "mcpServers": {
    "localform": {
      "command": "npx",
      "args": ["-y", "localform-mcp"]
    }
  }
}
```
Save, then refresh the server list. (Merge `localform` into `mcpServers` if the file already has other servers.)
</details>

<details>
<summary><b>Cursor, Windsurf, VS Code and other MCP clients</b></summary>

Add a stdio server named `localform` with command `npx` and args `["-y", "localform-mcp"]`. In Cursor that is `~/.cursor/mcp.json`, using the same JSON as Antigravity above.
</details>

Optional, so changes sync even when no Claude Code session is open (macOS and Linux; starts at login):

```bash
npx localform-mcp install
```

**Every day:**

1. Edit visually in the browser. The export icon gets a green dot and the Export menu says **Synced to your AI agent**.
2. In your agent (Claude Code, Gemini CLI, Antigravity…) opened on your website's project, say **"apply my Localform changes"**. It calls `localform_get_changes`, edits your source files, then calls `localform_mark_applied`.
3. The page reloads with the real code. Localform shows **"Your AI agent applied these changes"**: click **Clear preview** to drop the temporary browser overrides.

MCP tools: `localform_get_changes` (optional `url`, `format: prompt | json | both`), `localform_list_pages`, `localform_mark_applied`. There is also an MCP prompt, `/mcp__localform__apply`.

How it works: the bridge listens on `127.0.0.1:7457` (change with `LOCALFORM_PORT`) and keeps pending changes in `~/.localform/changes.json`. It only accepts requests from the Chrome extension (web pages are rejected) and never contacts the internet. If several agent sessions run it, the first owns the port and the others read the same file. Copy changes for AI still works without the bridge.

### Export

- **Copy changes for AI**: human-readable prompt with page URL, viewport, element labels, selectors, ancestry context, original → new values, text changes and implementation rules.
- **Copy CSS**: style changes only, one rule per element.
- **Copy JSON / Download JSON**: structured change records (id, page URL, element id, selector, tag, classes, original/new value, original/modified text, timestamp, viewport, type).
- **Clear all changes**.

Sessions are saved per page in `chrome.storage.local`. When you activate Localform again after a reload it offers to restore them; changes whose elements cannot be identified confidently are skipped and reported.

---

## Project layout

```
entrypoints/
  background.ts          service worker: icon/shortcut → inject + toggle, badge, enable only on localhost
  content/index.tsx      runtime-injected content script (message listener)
  content/mount.tsx      creates <localform-root> + open shadow root, mounts React
  content/App.tsx        overlay, popover, toolbar
  content/style.css      Tailwind (rem → px) + shadow-root reset
engine/                  DOM/CSSOM logic, no React
  editor.ts              controller: selection, tools, keyboard, history, text, images, reorder, export, sessions
  inspector.ts           capture-phase event interception, hover (rAF throttled), ⌥ pass-through
  styleEngine.ts         computed/inline/authored values, reversible inline overrides, !important detection
  mutationTracker.ts     ChangeSet: one consolidated change per element/property, restore originals, HMR rebinding
  textEngine.ts          safe contenteditable editing, text-node snapshots, sanitising
  elementLocator.ts      robust selectors, human labels, descriptor resolution
  history.ts             command history with transactions
  selection.ts           element type detection, DOM navigation helpers
components/              React UI (Toolbar, SelectionOverlay, SpacingHandles, ContextualPopover, *Controls, ChangesPanel)
store/editorStore.ts     Zustand store for UI state
exporters/               aiPrompt.ts, css.ts, json.ts
packages/mcp/             localform-mcp: local HTTP + MCP bridge for Claude Code (npm package)
playground/              Vite + React test site (npm run playground → http://localhost:5173)
tests/unit               Vitest (happy-dom)
tests/e2e                Playwright, loads the built extension into Chromium
```

## Architecture decisions

- **Injected on demand.** The content script uses WXT runtime registration: nothing runs on a page until you click the icon. The background worker pings the tab, injects `content-scripts/content.js` with `chrome.scripting` if needed, then toggles. Host permissions are limited to local development hosts.
- **Shadow DOM isolation.** The UI lives in a `<localform-root>` element appended to `<html>` (outside the app's React/Vue root). `:host { all: initial }` blocks inherited page styles; the shadow-root reset uses `:where()` so Tailwind utilities win; a PostCSS step converts `rem` to `px` so the page's root font size cannot rescale the editor. Overlays are `position: fixed` and `pointer-events: none` except handles and panels, so they never change the page layout.
- **Event interception, not DOM changes.** While active, capture-phase listeners on `window` stop clicks, pointer and submit events from reaching the page (no navigation, no button handlers). Holding ⌥ lets them through. On exit every listener and observer is removed and the UI is unmounted.
- **Reversible inline overrides.** Changes are applied as inline styles. The original inline declaration (value + priority) is recorded and restored exactly. `!important` is only used when the computed value does not change otherwise (the page's CSS uses `!important`), and it is tracked and reported. Stylesheets are never rewritten. Values are validated with `CSS.supports`.
- **Computed vs authored.** Controls show computed values. On the first change the engine also records the authored value from same-origin stylesheets (approximate cascade: specificity, `!important`, source order, matching media queries), so the AI prompt can say “authored as `var(--brand)`”.
- **One change per property.** The `ChangeSet` stores original → current for each element/property, so exports are consolidated by construction. History is a separate command stack; drags, scrubs and multi-property edits are wrapped in transactions so they undo in one step.
- **Text edits keep the DOM.** Inline editing uses `contenteditable="plaintext-only"` (no pasted markup). Text values are snapshots of every text node, so undo rewrites `Text.data` on the existing nodes rather than replacing children (important for framework-owned DOM). Elements containing nested blocks are refused with an explanation. A sanitised HTML copy is kept only as a fallback.
- **Element identity.** Selectors prefer stable IDs, `data-testid`-style attributes and meaningful classes (hashed CSS-in-JS / module classes and framework IDs are filtered out), add ancestors until unique and fall back to `:nth-of-type` on the nearest distinguishing ancestor. Each record also carries a label, ancestry path and text snippet; ambiguous selectors are flagged in exports.
- **Re-renders and HMR.** A debounced `MutationObserver` re-binds records whose element was replaced (resolving the descriptor and re-applying overrides) and re-finds or clears the selection. A `ResizeObserver` keeps overlays in sync.
- **Reordering** uses CSS `order` inside flex/grid parents only; DOM nodes are never moved. Outside flex/grid the control is disabled with the reason.
- **Moveable.js was not needed.** Resize, padding and gap handles are small custom pointer-capture handlers, keeping dependencies to React, Zustand, Floating UI and Lucide.

## Development

```bash
npm run playground   # test site on http://localhost:5173
                     # open http://localhost:5173/?localform to mount the editor without the extension
npm run dev          # WXT dev mode
npm run typecheck
npm run lint
npm test             # unit tests
npm run build
npm run test:e2e     # builds must exist; loads dist/chrome-mv3 into Chromium
                     # set CHROME_PATH to use a specific Chromium / Chrome for Testing binary
npm run check        # typecheck + lint + unit tests + build
```

## Status

Working and verified (unit + end-to-end in Chromium with the real extension):
activation/deactivation via icon and shortcut, hover inspection with labels, selection without triggering the page, ⌥ pass-through, contextual popover per element type, typography, colours, spacing, size, flexbox/grid, radius, border, shadow, opacity, inline text editing with undo/redo, resize/padding/gap handles, CSS-order reordering, change tracking and review panel, AI prompt / CSS / JSON export, session save and restore, React re-render resilience, clean teardown.

## Known limitations

- Out of scope for the MVP: cross-origin iframes, closed shadow roots, canvas/WebGL content, multi-element selection, breakpoint-specific editing, writing to source files.
- `http://[::1]` is not covered: Chrome match patterns cannot express IPv6 hosts. Use `localhost` instead.
- Authored-value detection skips cross-origin stylesheets and approximates the cascade (no `@layer`/`@scope` ordering).
- Resizing centred elements (`margin: auto`) grows them on both sides, so the handle moves at half speed.
- `<picture>` sources are not rewritten when replacing an image; the `<img>` `src`/`srcset` are. Local file previews use object URLs and are not saved across reloads.
- Changes on elements a framework re-creates with different text may not re-bind automatically; they stay listed in the changes panel as “not on page”.
- Text editing inside elements with nested block children is refused; select the inner text element instead.
- The extension's own keyboard shortcut can be changed at `chrome://extensions/shortcuts`.

## Privacy

Localform collects nothing and sends nothing to the internet. See [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE)

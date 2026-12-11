# Localform privacy policy

_Last updated: 11 December 2026_

Localform is a Chrome extension for visually editing websites that run on your own computer (`localhost`, `127.0.0.1`, `*.localhost`).

**Localform does not collect, store remotely, sell or share any data.** It has no analytics, no tracking, no accounts and no servers.

## What the extension accesses

- **Pages on local addresses only.** The extension can only run on `localhost`, `127.0.0.1`, `0.0.0.0`, `[::1]` and `*.localhost`. It runs only after you click its icon or press its shortcut on that tab. It reads the page's structure and styles to let you edit them.
- **It never reads password fields or other sensitive form values.**

## What it stores

- Your edits for each local page, your toolbar position and whether you have seen the first-run hint are stored with `chrome.storage.local`, on your computer. You can delete them with **Clear all changes**, or by removing the extension.

## Optional Claude Code bridge

If you install the optional `localform-mcp` helper, the extension sends your edits (a description of the changed elements and their old and new values) to that helper at `http://127.0.0.1:7457`, which runs on your own computer. The helper saves them in `~/.localform/changes.json` and passes them to the AI coding tool you run locally, such as Claude Code, only when that tool asks. What that tool then does with them is governed by its own terms. Neither the extension nor the helper contacts any other server.

## Permissions

| Permission | Why |
| --- | --- |
| Access to local addresses (`localhost`, `127.0.0.1`…) | To edit your local site and to reach the optional local helper |
| `scripting` | To start the editor on the current tab when you click the icon |
| `storage` | To keep your edits when you reload the page |

## Contact

Questions: open an issue at https://github.com/anvibe/localform/issues.

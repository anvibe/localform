# localform-mcp

Connects the [Localform](../../README.md) Chrome extension to Claude Code (or any MCP client). Visual edits you make on your localhost site sync automatically; then ask Claude Code to **"apply my Localform changes"**.

## Setup

```bash
claude mcp add --scope user localform -- npx -y localform-mcp
npx localform-mcp install   # optional: start the bridge at login so changes sync even when Claude Code is closed
```

## Commands

| Command | What it does |
| --- | --- |
| `localform-mcp` | MCP server over stdio (what Claude Code runs). Also starts the bridge if it is not running. |
| `localform-mcp serve` | Run only the bridge receiver in the foreground. |
| `localform-mcp install` / `uninstall` | Start the bridge automatically at login (macOS LaunchAgent, Linux systemd user service). |
| `localform-mcp status` | Show whether the bridge is running. |

## MCP tools

- `localform_get_changes`: pending changes as implementation instructions (`url`, `format: prompt | json | both`, `include_applied`).
- `localform_list_pages`: pages with changes and their status.
- `localform_mark_applied`: mark changes as implemented; the extension then offers to clear its browser preview.
- Prompt `apply`: available as `/mcp__localform__apply` in Claude Code.

## Privacy and security

- Listens on `127.0.0.1:7457` only (`LOCALFORM_PORT` to change). Requests from web pages are rejected; only the Chrome extension may post changes.
- Pending changes are stored in `~/.localform/changes.json` (`LOCALFORM_HOME` to change). Nothing is sent to the internet.

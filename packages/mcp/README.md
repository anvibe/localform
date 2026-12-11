# localform-mcp

Connects the [Localform](https://github.com/anvibe/localform) Chrome extension to Claude Code, Gemini CLI, Google Antigravity or any other MCP client. Visual edits you make on your localhost site sync automatically; then ask your agent to **"apply my Localform changes"**.

## Setup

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

Optional, start the bridge at login so changes sync even when your agent is closed (macOS, Linux):

```bash
npx localform-mcp install
```

## Commands

| Command | What it does |
| --- | --- |
| `localform-mcp` | MCP server over stdio (what your agent runs). Also starts the bridge if it is not running. |
| `localform-mcp serve` | Run only the bridge receiver in the foreground. |
| `localform-mcp install` / `uninstall` | Start the bridge automatically at login (macOS LaunchAgent, Linux systemd user service). |
| `localform-mcp status` | Show whether the bridge is running. |

## MCP tools

- `localform_get_changes`: pending changes as implementation instructions (`url`, `format: prompt | json | both`, `include_applied`).
- `localform_list_pages`: pages with changes and their status.
- `localform_mark_applied`: mark changes as implemented; the extension then offers to clear its browser preview.
- Prompt `apply`: `/mcp__localform__apply` in Claude Code, `/apply` in Gemini CLI.

## Privacy and security

- Listens on `127.0.0.1:7457` only (`LOCALFORM_PORT` to change). Requests from web pages are rejected; only the Chrome extension may post changes.
- Pending changes are stored in `~/.localform/changes.json` (`LOCALFORM_HOME` to change). Nothing is sent to the internet.

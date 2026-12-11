#!/usr/bin/env node
/**
 * localform-mcp: connects the Localform Chrome extension to Claude Code (or any MCP client).
 *
 *   localform-mcp              MCP server over stdio (what `claude mcp add` runs)
 *   localform-mcp serve        run only the bridge receiver in the foreground
 *   localform-mcp install      start the bridge automatically at login (macOS, Linux)
 *   localform-mcp uninstall    remove the login service
 *   localform-mcp status       show whether the bridge is running
 *
 * Setup:  claude mcp add --scope user localform -- npx -y localform-mcp
 */
const [, , command] = process.argv;

if (command === '--help' || command === '-h' || command === 'help') {
  console.log(`localform-mcp: sync visual changes from the Localform extension to Claude Code

Usage:
  localform-mcp              Run the MCP server (used by: claude mcp add localform -- npx -y localform-mcp)
  localform-mcp serve        Run the bridge receiver in the foreground
  localform-mcp install      Start the bridge automatically at login (macOS, Linux)
  localform-mcp uninstall    Remove the login service
  localform-mcp status       Show bridge status

Environment: LOCALFORM_PORT (default 7457), LOCALFORM_HOME (default ~/.localform)`);
} else if (command === 'serve' || command === '--http-only') {
  const { startHttp } = await import('../src/http.mjs');
  startHttp({ retry: true, keepAlive: true });
} else if (command === 'install' || command === 'uninstall' || command === 'status') {
  const service = await import('../src/service.mjs');
  await service[command]();
} else if (command === undefined || command === 'mcp') {
  const { startHttp } = await import('../src/http.mjs');
  const http = startHttp({ retry: true });
  const { startMcp } = await import('../src/mcp.mjs');
  await startMcp(http);
} else {
  console.error(`Unknown command "${command}". Run localform-mcp --help.`);
  process.exit(1);
}

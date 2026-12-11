// Installs the bridge receiver as a background service that starts at login, so changes sync
// even when no Claude Code session is open. The receiver files are copied to ~/.localform/daemon
// (they have no dependencies), so the service keeps working if the npx cache is cleared.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME, PORT, ping } from './state.mjs';

const SRC = dirname(fileURLToPath(import.meta.url));
const DAEMON = join(HOME, 'daemon');
const LABEL = 'dev.localform.bridge';
const PLIST = join(homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`);
const UNIT_DIR = join(homedir(), '.config', 'systemd', 'user');
const UNIT = join(UNIT_DIR, 'localform-bridge.service');

function copyDaemon() {
  mkdirSync(DAEMON, { recursive: true, mode: 0o700 });
  for (const f of ['state.mjs', 'http.mjs']) copyFileSync(join(SRC, f), join(DAEMON, f));
  writeFileSync(
    join(DAEMON, 'serve.mjs'),
    "import { startHttp } from './http.mjs';\nstartHttp({ retry: true, keepAlive: true });\n",
  );
  return join(DAEMON, 'serve.mjs');
}

const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function run(cmd, args, { ignore = false } = {}) {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' });
  } catch (err) {
    if (!ignore) throw err;
  }
}

export async function install() {
  const entry = copyDaemon();
  const node = process.execPath;
  const os = platform();

  if (os === 'darwin') {
    const uid = String(process.getuid());
    mkdirSync(dirname(PLIST), { recursive: true });
    writeFileSync(
      PLIST,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array><string>${xml(node)}</string><string>${xml(entry)}</string></array>
  <key>EnvironmentVariables</key>
  <dict><key>LOCALFORM_PORT</key><string>${PORT}</string><key>LOCALFORM_HOME</key><string>${xml(HOME)}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardErrorPath</key><string>${xml(join(HOME, 'bridge.log'))}</string>
</dict>
</plist>
`,
    );
    run('launchctl', ['bootout', `gui/${uid}/${LABEL}`], { ignore: true });
    run('launchctl', ['bootstrap', `gui/${uid}`, PLIST]);
  } else if (os === 'linux') {
    mkdirSync(UNIT_DIR, { recursive: true });
    writeFileSync(
      UNIT,
      `[Unit]
Description=Localform bridge (syncs browser changes to Claude Code)

[Service]
ExecStart="${node}" "${entry}"
Environment=LOCALFORM_PORT=${PORT}
Environment=LOCALFORM_HOME=${HOME}
Restart=always

[Install]
WantedBy=default.target
`,
    );
    run('systemctl', ['--user', 'daemon-reload']);
    run('systemctl', ['--user', 'enable', '--now', 'localform-bridge.service']);
  } else {
    console.log('Automatic start is supported on macOS and Linux. On Windows, run `npx localform-mcp serve` in a terminal.');
    return;
  }

  for (let i = 0; i < 20; i++) {
    if (await ping()) {
      console.log(`✔ Localform bridge installed and running on 127.0.0.1:${PORT}. It starts automatically at login.`);
      return;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  console.log('Service installed, but the bridge did not answer yet. If another program uses port ' + PORT + ', set LOCALFORM_PORT.');
}

export async function uninstall() {
  const os = platform();
  if (os === 'darwin') {
    run('launchctl', ['bootout', `gui/${process.getuid()}/${LABEL}`], { ignore: true });
    rmSync(PLIST, { force: true });
  } else if (os === 'linux') {
    run('systemctl', ['--user', 'disable', '--now', 'localform-bridge.service'], { ignore: true });
    rmSync(UNIT, { force: true });
  }
  rmSync(DAEMON, { recursive: true, force: true });
  console.log('✔ Localform bridge service removed. Saved changes in ' + join(HOME, 'changes.json') + ' were kept.');
}

export async function status() {
  const health = await ping();
  const installed = existsSync(PLIST) || existsSync(UNIT);
  console.log(`Bridge: ${health ? `running on 127.0.0.1:${PORT} (pid ${health.pid ?? '?'})` : 'not running'}`);
  console.log(`Auto-start service: ${installed ? 'installed' : 'not installed (run: npx localform-mcp install)'}`);
  console.log(`State file: ${join(HOME, 'changes.json')}`);
}

// HTTP receiver: the Localform extension pushes changes here. Listens on 127.0.0.1 only and
// accepts requests from chrome-extension:// origins only. No dependencies.
import http from 'node:http';
import { PORT, VERSION, isLocalUrl, log, pageKey, readState, writeState } from './state.mjs';

const MAX_BODY = 4 * 1024 * 1024;

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** Only the extension (and local tools without an Origin) may talk to the bridge. */
function allowed(req) {
  const host = (req.headers.host || '').toLowerCase();
  if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) return false; // DNS rebinding guard
  const origin = req.headers.origin;
  if (!origin) return req.method === 'GET';
  return origin.startsWith('chrome-extension://');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handle(req, res) {
  if (!allowed(req)) return send(res, 403, { error: 'forbidden' });
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    return send(res, 200, { ok: true, name: 'localform-bridge', version: VERSION, pid: process.pid });
  }

  if (req.method === 'GET' && url.pathname === '/status') {
    const key = pageKey(url.searchParams.get('url') || '');
    const page = key ? readState().pages[key] : undefined;
    return send(res, 200, {
      ok: true,
      status: page ? page.status : 'none',
      changeCount: page?.changeCount ?? 0,
      appliedAt: page?.appliedAt ?? null,
      updatedAt: page?.updatedAt ?? null,
    });
  }

  if (req.method === 'POST' && url.pathname === '/changes') {
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      return send(res, 400, { error: 'invalid body' });
    }
    if (typeof body?.url !== 'string' || !isLocalUrl(body.url)) return send(res, 400, { error: 'url must be a local page' });
    const key = pageKey(body.url);
    const state = readState();
    if (!body.changeCount) {
      delete state.pages[key];
      writeState(state);
      return send(res, 200, { ok: true, status: 'none' });
    }
    state.pages[key] = {
      url: body.url,
      title: typeof body.title === 'string' ? body.title.slice(0, 200) : '',
      viewport: body.viewport ?? null,
      changeCount: Number(body.changeCount) || 0,
      elementCount: Number(body.elementCount) || 0,
      prompt: String(body.prompt ?? ''),
      json: body.json ?? null,
      status: 'pending',
      updatedAt: new Date().toISOString(),
      appliedAt: null,
    };
    writeState(state);
    return send(res, 200, { ok: true, status: 'pending' });
  }

  return send(res, 404, { error: 'not found' });
}

/**
 * Starts the receiver. When another bridge already owns the port it keeps retrying, so it
 * takes over if that one exits. Returns an object reporting whether this process listens.
 */
export function startHttp({ retry = true, keepAlive = false } = {}) {
  const state = { listening: false };
  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      log('request failed', err);
      send(res, 500, { error: 'internal error' });
    });
  });
  const tryListen = () => {
    if (state.listening) return;
    server.once('error', (err) => {
      if (err.code !== 'EADDRINUSE') log('http error', err.message);
    });
    server.listen(PORT, '127.0.0.1', () => {
      state.listening = true;
      log(`bridge listening on http://127.0.0.1:${PORT}`);
    });
  };
  tryListen();
  if (retry) {
    const timer = setInterval(tryListen, 10_000);
    if (!keepAlive) timer.unref();
  }
  return state;
}

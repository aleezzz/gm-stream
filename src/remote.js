// Controle pelo celular: um servidor só para o celular, na rede de casa (Wi-Fi), separado do servidor do OBS.
// Tudo pede a senha do controle (fica no QR code). Senha errada várias vezes bloqueia aquele aparelho por um tempo.
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let server = null, opts = null, port = 0;
const clients = new Set();
const fails = new Map();   // ip -> { n, until }

function lanAddresses() {   // endereços do PC na rede de casa (o celular acessa por eles)
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      if (/^(169\.254|127\.)/.test(a.address)) continue;
      const priv = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address);
      const virt = /(vmware|virtualbox|vbox|hyper-v|vethernet|wsl|docker|loopback|tailscale|zerotier)/i.test(name);
      out.push({ address: a.address, name, score: (priv ? 2 : 0) + (virt ? -3 : 0) + (/^192\.168\./.test(a.address) ? 1 : 0) });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

const STATIC = {
  '/': ['controle.html', 'text/html; charset=utf-8'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/sw.js': ['sw.js', 'text/javascript; charset=utf-8']
};

function okToken(req, url) {
  const want = Buffer.from(String(opts.token() || ''));
  const got = Buffer.from(String(req.headers['x-gm-token'] || url.searchParams.get('t') || ''));
  return want.length >= 16 && want.length === got.length && crypto.timingSafeEqual(want, got);
}
function blocked(ip) { const f = fails.get(ip); return f && f.until > Date.now(); }
function failed(ip) {
  const f = fails.get(ip) || { n: 0, until: 0 };
  f.n++; if (f.n >= 10) { f.until = Date.now() + 10 * 60000; f.n = 0; }
  fails.set(ip, f);
}
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const ip = req.socket.remoteAddress || '';
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const st = STATIC[url.pathname];
  if (st && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': st[1], 'Cache-Control': 'no-cache' });
    return res.end(fs.readFileSync(path.join(__dirname, 'remote', st[0])));
  }
  if (url.pathname === '/icon.png') { res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=86400' }); return res.end(fs.readFileSync(path.join(__dirname, 'renderer', 'icon.png'))); }
  if (!url.pathname.startsWith('/api/')) { res.statusCode = 404; return res.end(); }
  if (blocked(ip)) return json(res, 429, { ok: false, error: 'Muitas tentativas com a senha errada. Espere 10 minutos e abra de novo pelo QR code do GM Stream.' });
  if (!okToken(req, url)) { failed(ip); return json(res, 401, { ok: false, error: 'Senha do controle inválida. Abra de novo pelo QR code do GM Stream.' }); }
  fails.delete(ip);

  if (url.pathname === '/api/state' && req.method === 'GET') {
    Promise.resolve().then(() => opts.state()).then(d => json(res, 200, { ok: true, data: d }), e => json(res, 500, { ok: false, error: e.message }));
    return;
  }
  if (url.pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(': ok\n\n');
    (opts.recentChat() || []).forEach(m => res.write(`data: ${JSON.stringify({ type: 'chat', m })}\n\n`));
    clients.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => { clearInterval(ping); clients.delete(res); });
    return;
  }
  if (url.pathname === '/api/do' && req.method === 'POST') {
    let body = '';
    req.on('data', ch => { body += ch; if (body.length > 8192) req.destroy(); });
    req.on('end', () => {
      let p; try { p = JSON.parse(body || '{}'); } catch { return json(res, 400, { ok: false, error: 'Pedido inválido.' }); }
      Promise.resolve().then(() => opts.run(String(p.action || ''), p.params && typeof p.params === 'object' ? p.params : {}))
        .then(msg => json(res, 200, { ok: true, msg: typeof msg === 'string' ? msg : '' }), e => json(res, 400, { ok: false, error: e.message }));
    });
    return;
  }
  res.statusCode = 404; res.end();
}

module.exports = {
  lanAddresses,
  running: () => !!server,
  port: () => port,
  clients: () => clients.size,
  // o: { port, token(), state(), run(action, params), recentChat(), onError(msg) }
  start(o) {
    this.stop();
    opts = o; port = o.port;
    server = http.createServer(handler);
    server.on('error', e => { o.onError(e.code === 'EADDRINUSE' ? `A porta ${port} do controle pelo celular está ocupada. Troque a porta no Controle pelo celular.` : 'Controle pelo celular: ' + e.message); this.stop(); });
    server.listen(port, '0.0.0.0');
  },
  stop() {
    clients.forEach(c => { try { c.end(); } catch {} }); clients.clear();
    if (server) { try { server.close(); } catch {} server = null; }
  },
  push(type, data) {
    if (!clients.size) return;
    const d = `data: ${JSON.stringify({ type, ...data })}\n\n`;
    clients.forEach(c => { try { c.write(d); } catch { clients.delete(c); } });
  }
};

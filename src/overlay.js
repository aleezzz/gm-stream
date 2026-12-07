const http = require('http');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const cfg = require('./config');

const MIME = {
  '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.webm': 'video/webm', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4'
};
const clients = new Set();
const recent = [];   // alertas e mídias recentes: reenviados se o OBS não confirmou o recebimento
let midSeq = 0;
const last = {};   // última cena e música: reenviadas a quem conecta (ex.: o OBS abrindo depois)
let listFonts = () => [];
let onReport = () => {};
let deckHandler = null;
const setDeck = fn => { deckHandler = fn; };
const crypto = require('crypto');
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const version = () => (app.getVersion && app.getVersion()) || '0';
const fontsDir = () => path.join(app.getPath('userData'), 'fonts');
function serve(res, file, req) {
  const type = MIME[path.extname(file).toLowerCase()];
  if (!type || !fs.existsSync(file)) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', type);
  res.setHeader('Accept-Ranges', 'bytes');
  const size = fs.statSync(file).size, m = req && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {   // vídeos precisam de "Range" para repetir (loop) direito
    let a = m[1] === '' ? size - Number(m[2]) : Number(m[1]), b = m[1] !== '' && m[2] !== '' ? Number(m[2]) : size - 1;
    a = Math.max(0, a); b = Math.min(size - 1, b);
    if (a > b) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${size}`); return res.end(); }
    res.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 });
    return fs.createReadStream(file, { start: a, end: b }).pipe(res);
  }
  res.setHeader('Content-Length', size);
  fs.createReadStream(file).pipe(res);
}
const port = () => cfg.get().overlayPort || 7777;
const routes = new Map();   // páginas extras (ex.: retorno do login do Kick)
const mediaDir = () => path.join(app.getPath('userData'), 'media');

// Servidor local (só acessível neste PC): página do overlay, eventos em tempo real e arquivos de mídia.
const CHAT_PAGE = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>GM Stream Chat</title>
<style>html,body{margin:0;height:100%;background:transparent;overflow:hidden}#c{position:absolute;inset:0}</style></head>
<body><div id="c"></div><script src="/chatbox.js"></script><script>
let box = null, key = '';
fetch('/fonts.json').then(r => r.json()).then(l => l.forEach(f => new FontFace(f.family, 'url(/fonts/' + encodeURIComponent(f.file) + ')', { weight: f.weight, style: f.style }).load().then(x => document.fonts.add(x)).catch(() => {}))).catch(() => {});
function connect() {
  const es = new EventSource('/events');
  es.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === 'chatstyle') { const k = JSON.stringify(m.style || {}); if (!box) box = GMChat.mount(document.getElementById('c'), m.style); else if (k !== key) box.setStyle(m.style); key = k; }
    if (!box) return;
    if (m.type === 'chat') box.add(m); else if (m.type === 'chat-delete') box.remove(m); else if (m.type === 'chat-clear') box.clear();
  };
  es.onerror = () => { es.close(); setTimeout(connect, 2000); };
}
connect();
</script></body></html>`;

// vosk-browser guarda o modelo (60+ MB extraído) no IndexedDB a cada início, e isso falha ("FS error").
// O modelo já vem do próprio GM, então o worker embutido (em base64) é servido sem esse cache: fica só na memória.
let voskCache = null;
function voskScript() {
  if (voskCache) return voskCache;
  const src = fs.readFileSync(require.resolve('vosk-browser/dist/vosk.js'), 'utf8');
  const m = src.match(/createBase64WorkerFactory\('([A-Za-z0-9+/=]+)'/);
  if (!m) throw new Error('vosk: worker não encontrado');
  const worker = Buffer.from(m[1], 'base64').toString('utf8');
  const MOUNT = 'this.Vosk.FS.mount(this.Vosk.IDBFS, {}, storagePath);';
  if (!worker.includes(MOUNT)) throw new Error('vosk: versão inesperada');
  // a 1ª linha do worker é pulada pelo carregador: o repasse entra logo depois dela.
  // Repasse: o aviso "palavra fora do vocabulário" (que o Vosk escreve no console do worker) vira um evento para a janela.
  const nl = worker.indexOf('\n', 10) + 1;
  const HOOK = "(function(){var w=console.warn.bind(console);console.warn=function(){try{var s=Array.prototype.join.call(arguments,' ');var m=s.match(/missing in vocabulary: '([^']+)'/);if(m)self.postMessage({event:'gmmissing',word:m[1]});}catch(e){}return w.apply(console,arguments);};})();\n";
  const patched = worker.slice(0, nl) + HOOK + worker.slice(nl).replace(MOUNT, '/* GM Stream: sem IndexedDB, o modelo fica na memória */');
  voskCache = src.replace(m[1], Buffer.from(patched, 'utf8').toString('base64'));
  return voskCache;
}

function start(onError, fonts, report) {
  if (fonts) listFonts = fonts;
  if (report) onReport = report;
  fs.mkdirSync(mediaDir(), { recursive: true });
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/overlay') {
      // Sem cache e com a versão embutida: se o app for atualizado, o OBS recarrega a página sozinho.
      const html = fs.readFileSync(path.join(__dirname, 'overlay', 'overlay.html'), 'utf8').replace('__VERSION__', version());
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(html);
    }
    if (url.pathname === '/voz' || url.pathname === '/voz/engine.js') {   // janela escondida dos comandos de voz
      const f = path.join(__dirname, 'voice', url.pathname === '/voz' ? 'voice.html' : 'engine.js');
      res.writeHead(200, { 'Content-Type': (f.endsWith('.html') ? 'text/html' : 'text/javascript') + '; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(f));
    }
    if (url.pathname === '/voz/vosk.js') {
      try { const js = voskScript(); res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(js); }
      catch (e) { res.statusCode = 500; return res.end(); }
    }
    if (url.pathname === '/voice-model.tar.gz') {   // modelo dos comandos de voz (só para o próprio GM)
      const f = path.join(app.getPath('userData'), 'voice', 'model.tar.gz');
      if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
      res.writeHead(200, { 'Content-Type': 'application/gzip', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      return fs.createReadStream(f).pipe(res);
    }
    if (url.pathname === '/transitions.js') {   // transições entre cenas (mesmo arquivo da prévia do GM)
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'overlay', 'transitions.js')));
    }
    if (url.pathname === '/songcard.js' || url.pathname === '/songcard.css') {   // card da música (camada das Cenas e /musica)
      const isCss = url.pathname.endsWith('.css');
      res.writeHead(200, { 'Content-Type': (isCss ? 'text/css' : 'text/javascript') + '; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'overlay', isCss ? 'songcard.css' : 'songcard.js')));
    }
    if (['/lastev.js', '/lastev.css', '/stthemes.js'].includes(url.pathname)) {   // últimos eventos e os temas do Estúdio
      const css = url.pathname.endsWith('.css');
      res.writeHead(200, { 'Content-Type': (css ? 'text/css' : 'text/javascript') + '; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'overlay', url.pathname.slice(1))));
    }
    if (/^\/cenas\/[\w-]+\.jpg$/.test(url.pathname)) {   // fotos das cenas realistas (fundo dos últimos eventos)
      const f = path.join(__dirname, 'overlay', 'cenas', path.basename(url.pathname));
      if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=3600' });
      return res.end(fs.readFileSync(f));
    }
    if (/^\/presets\/[\w-]+\.svg$/.test(url.pathname)) {   // imagens prontas (alertas e últimos eventos)
      const f = path.join(__dirname, 'overlay', 'presets', path.basename(url.pathname));
      if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(f));
    }
    if (url.pathname === '/frames.js') {   // caixas temáticas dos alertas
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'overlay', 'frames.js')));
    }
    if (url.pathname === '/alertbox.js' || url.pathname === '/alertbox.css') {   // alertas do GM (o mesmo arquivo da prévia do GM)
      const css = url.pathname.endsWith('.css');
      res.writeHead(200, { 'Content-Type': (css ? 'text/css' : 'text/javascript') + '; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'overlay', css ? 'alertbox.css' : 'alertbox.js')));
    }
    if (url.pathname.startsWith('/tts/')) {   // falas geradas para os alertas (a prévia do GM também usa, por isso o CORS)
      res.setHeader('Access-Control-Allow-Origin', '*');
      return serve(res, path.join(app.getPath('userData'), 'tts', path.basename(decodeURIComponent(url.pathname.slice(5)))), req);
    }
    if (url.pathname === '/chatbox.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'overlay', 'chatbox.css')));
    }
    if (url.pathname === '/chatbox.js') {   // desenho do chat (camada Chat), o mesmo usado na prévia do GM
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'overlay', 'chatbox.js')));
    }
    if (url.pathname === '/chat') {   // só o chat, para uma fonte Navegador separada no OBS (usa o estilo da primeira camada Chat)
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(CHAT_PAGE);
    }
    if (url.pathname === '/musica') {   // card da música sozinho, para um browser source separado no OBS
      const html = fs.readFileSync(path.join(__dirname, 'overlay', 'musica.html'), 'utf8').replace('__VERSION__', version());
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(html);
    }
    if (url.pathname === '/links-previa') {   // prévia ao vivo das camadas Link no Editor de cenas (só dentro do GM)
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(path.join(__dirname, 'overlay', 'linksprevia.html'), 'utf8'));
    }
    if (url.pathname === '/alertas') {   // só os alertas (links) posicionados no GM, para um browser source separado no OBS
      const html = fs.readFileSync(path.join(__dirname, 'overlay', 'alertas.html'), 'utf8').replace('__VERSION__', version());
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(html);
    }
    if (url.pathname === '/ultimos') {   // últimos eventos sozinho, para uma fonte Navegador separada no OBS
      const html = fs.readFileSync(path.join(__dirname, 'overlay', 'ultimos.html'), 'utf8').replace('__VERSION__', version());
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(html);
    }
    if (url.pathname === '/espectadores') {   // contador de espectadores para um browser source do OBS
      const html = fs.readFileSync(path.join(__dirname, 'overlay', 'espectadores.html'), 'utf8').replace('__VERSION__', version());
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(html);
    }
    if (url.pathname === '/viewers.json') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(require('./viewers').snapshot()));
    }
    if (url.pathname === '/alertas.json') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(cfg.get().alertWidgets || []));
    }
    if (url.pathname === '/ack') {   // o overlay confirma que recebeu a mídia
      const r = recent.find(x => x.payload.mid === url.searchParams.get('mid'));
      if (r) r.acked = true;
      res.statusCode = 204;
      return res.end();
    }
    if (req.method === 'POST' && url.pathname === '/report') {   // o overlay avisa quando uma mídia não carrega
      let body = '';
      req.on('data', c => { body += c; if (body.length > 4000) req.destroy(); });
      req.on('end', () => { try { onReport(JSON.parse(body)); } catch {} res.statusCode = 204; res.end(); });
      return;
    }
    if (routes.has(url.pathname)) return routes.get(url.pathname)(req, res, url);
    if (url.pathname.startsWith('/deck/')) {   // Stream Deck: /deck/<senha>/<ação>?parâmetros
      const host = String(req.headers.host || '').replace(/:\d+$/, '');
      if (host !== '127.0.0.1' && host !== 'localhost') return json(res, 403, { ok: false, error: 'Acesso negado.' });
      const [, , token = '', action = ''] = url.pathname.split('/');
      const want = Buffer.from(String(cfg.get().deckToken || '')), got = Buffer.from(decodeURIComponent(token));
      if (!want.length || want.length !== got.length || !crypto.timingSafeEqual(want, got)) return json(res, 403, { ok: false, error: 'Senha do Stream Deck incorreta.' });
      if (!deckHandler) return json(res, 503, { ok: false, error: 'Indisponível.' });
      Promise.resolve().then(() => deckHandler(decodeURIComponent(action), Object.fromEntries(url.searchParams)))
        .then(msg => json(res, 200, { ok: true, msg: msg || 'ok' }), e => json(res, 400, { ok: false, error: e.message }));
      return;
    }
    if (url.pathname === '/events') {
      req.socket.setKeepAlive(true, 10000); req.socket.setNoDelay(true);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write(': ok\n\n');
      res.write(`data: ${JSON.stringify({ type: 'hello', version: version() })}\n\n`);
      Object.values(last).forEach(m => res.write(`data: ${JSON.stringify(m)}\n\n`));
      const now = Date.now();   // entrega o que foi resgatado enquanto o OBS estava desconectado (até 2 minutos)
      recent.filter(r => !r.acked && now - r.at < 120000).forEach(r => res.write(`data: ${JSON.stringify(r.payload)}\n\n`));
      clients.add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clearInterval(ping); clients.delete(res); });
      return;
    }
    if (url.pathname.startsWith('/media/')) return serve(res, path.join(mediaDir(), path.basename(decodeURIComponent(url.pathname.slice(7)))), req);
    if (url.pathname.startsWith('/fonts/')) return serve(res, path.join(fontsDir(), path.basename(decodeURIComponent(url.pathname.slice(7)))));
    if (url.pathname === '/fonts.json') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify(listFonts()));
    }
    res.statusCode = 404;
    res.end();
  });
  server.on('error', e => { console.error('[Overlay]', e.message); if (onError) onError(e.code === 'EADDRINUSE' ? `Porta ${port()} ocupada. O overlay do OBS não vai funcionar.` : e.message); });
  server.listen(port(), '127.0.0.1');
  setInterval(() => {   // sinal a cada 5 s: o overlay sabe que está vivo e reconecta sozinho se o sinal parar
    const d = 'data: {"type":"ping"}\n\n';
    clients.forEach(c => { try { c.write(d); } catch { clients.delete(c); } });
  }, 5000);
}

function broadcast(payload) {
  if (['scene', 'nowplaying', 'preload', 'chatstyle', 'lastev'].includes(payload.type)) last[payload.type] = payload;
  if (payload.type === 'alert' || payload.type === 'media') {
    payload = { ...payload, mid: `${++midSeq}-${Date.now()}` };
    recent.push({ at: Date.now(), acked: false, payload });
    while (recent.length > 30 || (recent[0] && Date.now() - recent[0].at > 120000)) recent.shift();
  }
  if (payload.type === 'media-stop') recent.length = 0;
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  clients.forEach(c => c.write(data));
  return clients.size;
}

module.exports = {
  start, broadcast, mediaDir, setDeck, route: (p, fn) => routes.set(p, fn), port,
  count: () => clients.size,
  base: () => `http://127.0.0.1:${port()}`,
  url: () => `http://127.0.0.1:${port()}/overlay`
};

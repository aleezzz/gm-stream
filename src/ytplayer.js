const { spawn, execFile } = require('child_process');
const EventEmitter = require('events');
const path = require('path');
const os = require('os');
const fs = require('fs');
const net = require('net');

// Pasta de programas do usuário (%APPDATA%\\GM Stream\\bin no Windows): fica fora do app instalado,
// então o mpv e o yt-dlp colocados ali continuam no lugar depois de qualquer atualização ou reinstalação.
function userBinDir() {
  try { return path.join(require('electron').app.getPath('userData'), 'bin'); } catch { return ''; }
}
// Procura na pasta de programas do usuário, depois na bin/ do app (resources/bin no instalado) e por último no PATH.
function bin(name) {
  const exe = process.platform === 'win32' ? name + '.exe' : name;
  for (const d of [userBinDir(), path.join(process.resourcesPath || '', 'bin'), path.join(__dirname, '..', 'bin')]) {
    if (!d) continue;
    const p = path.join(d, exe);
    if (fs.existsSync(p)) return p;
  }
  return name;
}
// Diz onde cada programa foi achado (ou se não foi): usado em Configurações.
function binStatus() {
  const check = name => new Promise(resolve => {
    const p = bin(name);
    execFile(p, ['--version'], { timeout: 15000, windowsHide: true }, err => resolve(err && err.code === 'ENOENT' ? '' : (p === name ? 'instalado no sistema' : p)));
  });
  return Promise.all([check('mpv'), check('yt-dlp')]).then(([mpv, ytdlp]) => ({ dir: userBinDir(), mpv, ytdlp }));
}
const IPC = process.platform === 'win32' ? '\\\\.\\pipe\\livehub-mpv' : path.join(os.tmpdir(), 'livehub-mpv.sock');

function search(q) {
  const isUrl = /^https?:\/\//i.test(q);
  return new Promise((resolve, reject) => {
    execFile(bin('yt-dlp'), ['--no-playlist', '--no-warnings', '--skip-download', '-f', 'bestaudio/best', '--dump-single-json', isUrl ? q : 'ytsearch1:' + q],
      { maxBuffer: 50e6, timeout: 40000 }, (err, out) => {
        if (err) return reject(new Error(err.code === 'ENOENT' ? 'yt-dlp não encontrado (veja o README).' : 'Não consegui buscar essa música.'));
        try {
          let j = JSON.parse(out);
          if (j.entries) j = j.entries[0];
          const url = j.webpage_url || j.url;
          if (j.url && j.webpage_url && /^https?:\/\//.test(j.url)) remember(url, j.url);   // já deixa o endereço do áudio pronto: a música começa mais rápido
          resolve({ id: j.id, title: j.title, url, durationSec: j.duration || 0 });
        } catch { reject(new Error('Nada encontrado no YouTube.')); }
      });
  });
}

function playlist(url, max = 200) {   // lista os vídeos de uma playlist do YouTube
  return new Promise((resolve, reject) => {
    execFile(bin('yt-dlp'), ['--flat-playlist', '--no-warnings', '--dump-single-json', '--playlist-end', String(max), url],
      { maxBuffer: 100e6, timeout: 120000 }, (err, out) => {
        if (err) return reject(new Error(err.code === 'ENOENT' ? 'yt-dlp não encontrado (veja o README).' : 'Não consegui abrir essa playlist (ela precisa ser pública ou não listada).'));
        try {
          const j = JSON.parse(out);
          const items = (j.entries || []).filter(e => e && e.id && !/^\[(Private|Deleted) video\]$/i.test(e.title || ''))
            .map(e => ({ src: 'youtube', id: e.id, title: e.title || e.id, url: `https://www.youtube.com/watch?v=${e.id}`, durationSec: e.duration || 0 }));
          if (!items.length) return reject(new Error('Essa playlist está vazia.'));
          resolve({ title: j.title || '', items });
        } catch { reject(new Error('Não consegui ler essa playlist.')); }
      });
  });
}

// ---- Endereços de áudio já resolvidos (a música começa na hora em vez de esperar o yt-dlp) ----
const streams = new Map();     // página do vídeo -> { u: endereço do áudio, t: quando }
const pending = new Map();     // resoluções em andamento
const TTL = 2 * 3600 * 1000;   // os endereços do YouTube vencem em umas 6 horas; renovamos antes
function remember(url, u) { streams.set(url, { u, t: Date.now() }); if (streams.size > 40) streams.delete(streams.keys().next().value); }
function cached(url) { const c = streams.get(url); return c && Date.now() - c.t < TTL ? c.u : null; }
function prefetch(url) {
  if (!url || cached(url) || pending.has(url)) return pending.get(url) || Promise.resolve();
  const p = new Promise(resolve => {
    execFile(bin('yt-dlp'), ['--no-playlist', '--no-warnings', '-f', 'bestaudio/best', '-g', url], { timeout: 40000, maxBuffer: 5e6 }, (err, out) => {
      const u = String(out || '').split(/\r?\n/).find(l => /^https?:\/\//.test(l));
      if (!err && u) remember(url, u);
      resolve();
    });
  }).finally(() => pending.delete(url));
  pending.set(url, p);
  return p;
}

class Mpv extends EventEmitter {
  // ---- Modo rápido: um mpv fica aberto o tempo todo e só recebe o endereço da próxima música ----
  setFast(on) {
    on = !!on;
    if (on === !!this.fast) return;
    this.fast = on;
    if (!on) this.killFast();
  }
  killFast() {
    const p = this.fproc; this.fproc = null; this.fgen = (this.fgen || 0) + 1; this.playing = false;
    if (this.fsock) { try { this.fsock.destroy(); } catch {} this.fsock = null; }
    if (p) { try { p.kill(); } catch {} }
  }
  async fastReady(volume) {
    if (this.fproc && this.fsock && !this.fsock.destroyed) return true;
    this.killFast();
    const args = ['--idle=yes', '--force-window=no', '--no-video', '--no-terminal', '--ytdl=no', `--volume=${volume}`, `--input-ipc-server=${IPC}`, '--cache=yes', '--demuxer-readahead-secs=30'];
    const p = spawn(bin('mpv'), args);
    this.fproc = p;
    let failed = false;
    p.on('error', e => { failed = true; if (this.fproc === p) this.fproc = null; this.emit('error', e.code === 'ENOENT' ? 'mpv não encontrado (veja o README).' : e.message); });
    p.on('exit', () => {
      if (this.fproc !== p) return;
      const was = this.playing;
      this.killFast();
      if (was) this.emit('end');
    });
    for (let i = 0; i < 40 && !failed; i++) {   // espera o mpv abrir o canal de controle (até ~4s)
      const ok = await new Promise(res => {
        const s = net.connect(IPC);
        s.once('error', () => res(false));
        s.once('connect', () => {
          if (this.fproc !== p) { s.destroy(); return res(false); }
          this.fsock = s; let buf = '';
          s.on('data', d => {
            buf += d; let i;
            while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); try { this.fevent(JSON.parse(line)); } catch {} }
          });
          s.on('error', () => {}); s.on('close', () => { if (this.fsock === s) this.fsock = null; });
          res(true);
        });
      });
      if (ok) return true;
      await new Promise(r => setTimeout(r, 100));
    }
    this.killFast();
    return false;
  }
  fevent(e) {
    if (e.event !== 'end-file') return;
    const gen = this.fcur;
    if (!gen) return;
    if (e.reason === 'eof') { this.playing = false; this.emit('end'); }
    else if (e.reason === 'error') {
      this.playing = false;
      if (gen.direct && Date.now() - gen.t0 < 8000 && !gen.retried) {   // endereço vencido: resolve de novo e tenta uma vez
        streams.delete(gen.url);
        const g = gen; g.retried = true;
        prefetch(g.url).then(() => { if (this.fcur === g) this.fastPlay(g.url, g.volume, g); });
      } else this.emit('end');
    }
    // 'stop' (troca de música ou skip) e 'quit' não contam como fim
  }
  async fastPlay(url, volume, again) {
    const g = again || { url, volume, retried: false };
    this.fcur = g;
    if (!(await this.fastReady(volume)) || this.fcur !== g) {
      if (this.fcur === g) { this.fcur = null; this.playClassic(url, volume); }   // não deu: toca do jeito normal só desta vez
      return;
    }
    let direct = cached(url);
    if (!direct) { await prefetch(url); direct = cached(url); if (this.fcur !== g) return; }
    if (!direct) { this.fcur = null; this.playClassic(url, volume, true); return; }   // sem endereço direto: usa o jeito normal só desta vez
    g.direct = true; g.t0 = Date.now(); this.playing = true;
    this.fsend('set_property', 'volume', volume);
    this.fsend('set_property', 'pause', false);
    this.fsend('loadfile', direct, 'replace');
  }
  fsend(...command) { try { if (this.fsock && !this.fsock.destroyed) this.fsock.write(JSON.stringify({ command }) + '\n'); } catch {} }
  play(url, volume, forceHook) {
    if (this.fast && !forceHook) { this.stopClassic(); this.fastPlay(url, volume); return; }
    this.playClassic(url, volume, forceHook);
  }
  playClassic(url, volume, forceHook) {
    this.stopClassic();
    this.killFast();
    const direct = forceHook ? null : cached(url);
    const args = ['--no-video', '--no-terminal', `--volume=${volume}`, `--input-ipc-server=${IPC}`, '--cache=yes', '--demuxer-readahead-secs=30'];
    if (direct) args.push('--ytdl=no', direct);
    else args.push('--ytdl-format=bestaudio/best', `--script-opts=ytdl_hook-ytdl_path=${bin('yt-dlp')}`, url);
    const t0 = Date.now();
    const p = spawn(bin('mpv'), args);
    this.proc = p;
    p.on('error', e => { if (this.proc === p) this.proc = null; this.emit('error', e.code === 'ENOENT' ? 'mpv não encontrado (veja o README).' : e.message); });
    p.on('exit', code => {
      if (this.proc !== p) return;
      this.proc = null;
      // endereço vencido ou recusado: tenta de novo do jeito normal (mais lento, mas funciona)
      if (direct && code !== 0 && Date.now() - t0 < 8000) { streams.delete(url); return this.playClassic(url, volume, true); }
      this.emit('end');
    });
  }
  stopClassic() { const p = this.proc; this.proc = null; if (p) p.kill(); }
  stop() {
    this.stopClassic();
    if (this.fast) { this.fcur = null; this.playing = false; this.fsend('stop'); }   // o mpv continua aberto, só para a música
  }
  cmd(...command) {
    return new Promise(resolve => {
      const s = net.connect(IPC);
      s.on('error', () => resolve());
      s.on('connect', () => { s.write(JSON.stringify({ command }) + '\n'); setTimeout(() => { s.destroy(); resolve(); }, 120); });
    });
  }
  setVolume(v) { return this.cmd('set_property', 'volume', v); }
  pause(p) { return this.cmd('set_property', 'pause', p); }
}
function update() {
  return new Promise(resolve => execFile(bin('yt-dlp'), ['-U'], { timeout: 120000 }, (err, out, errOut) => resolve(err ? (errOut || err.message) : out)));
}
// Baixa o yt-dlp oficial (GitHub do yt-dlp) para a pasta de programas do usuário, que sobrevive às atualizações.
const YTDLP_URL = { win32: 'yt-dlp.exe', linux: 'yt-dlp_linux', darwin: 'yt-dlp_macos' };
async function downloadYtdlp() {
  const dir = userBinDir();
  if (!dir) throw new Error('Pasta de programas indisponível.');
  const asset = YTDLP_URL[process.platform] || YTDLP_URL.linux;
  const r = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/' + asset, { redirect: 'follow' });
  if (!r.ok) throw new Error('O site do yt-dlp respondeu ' + r.status + '. Tente de novo mais tarde.');
  const buf = Buffer.from(await r.arrayBuffer());
  const magic = process.platform === 'win32' ? buf.slice(0, 2).toString() === 'MZ' : process.platform === 'linux' ? buf.slice(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46])) : buf.length > 0;
  if (buf.length < 1024 * 1024 || !magic) throw new Error('O arquivo baixado não parece o yt-dlp. Tente de novo.');
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
  fs.writeFileSync(dest + '.part', buf);
  fs.renameSync(dest + '.part', dest);
  if (process.platform !== 'win32') fs.chmodSync(dest, 0o755);
  return dest;
}

module.exports = { search, playlist, update, prefetch, binStatus, userBinDir, downloadYtdlp, player: new Mpv() };

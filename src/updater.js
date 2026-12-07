// Atualizações pelo Google Drive: lê um arquivo de versão público (gm-versao.json), avisa quando tem versão nova,
// baixa o instalador, confere a assinatura (SHA-256) e instala sem precisar abrir o navegador.
const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app, net, shell } = require('electron');
const cfg = require('./config');

// Link público do gm-versao.json no Drive da alexa (vale para todo mundo que usa o GM).
const DEFAULT_URL = 'https://drive.google.com/file/d/1HymGRf1BbcNPaHtbVsmttG4xqPuY9LXc/view';
const EVERY = 6 * 60 * 60 * 1000;

const driveId = s => {
  s = String(s || '').trim();
  const m = s.match(/\/d\/([\w-]{20,})/) || s.match(/[?&]id=([\w-]{20,})/);
  if (m) return m[1];
  return /^[\w-]{20,}$/.test(s) ? s : '';
};
// Link que baixa o arquivo direto (sem a página do Drive nem o aviso de "arquivo grande").
const direct = s => {
  const id = driveId(s);
  if (id) return `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
  return /^https:\/\//i.test(String(s || '').trim()) ? String(s).trim() : '';
};
const page = s => { const id = driveId(s); return id ? `https://drive.google.com/file/d/${id}/view` : direct(s); };
const parts = v => String(v || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

class Updater extends EventEmitter {
  constructor() {
    super();
    this.state = { checking: false, checkedAt: 0, available: false, version: '', notes: [], date: '', size: 0, progress: 0, downloading: false, ready: false, error: '' };
    this.info = null; this.file = ''; this.timer = null; this.busy = null;
  }
  url() { const c = cfg.get(); return String(c.updateUrl || DEFAULT_URL || '').trim(); }
  view() {
    const c = cfg.get();
    return { ...this.state, current: app.getVersion(), url: c.updateUrl || '', builtIn: !!DEFAULT_URL, configured: !!this.url(), auto: c.updateAuto !== false, platform: process.platform };
  }
  push() { this.emit('state', this.view()); }
  set(p) { Object.assign(this.state, p); this.push(); }

  start() {
    clearTimeout(this.timer); clearInterval(this.loop);
    if (cfg.get().updateAuto === false) return;
    this.timer = setTimeout(() => this.check().catch(() => {}), 20000);
    this.loop = setInterval(() => this.check().catch(() => {}), EVERY);
  }

  async check() {
    const src = direct(this.url());
    if (!src) { this.set({ error: 'Falta o link do arquivo de versão.' }); return this.view(); }
    if (this.state.downloading) return this.view();
    this.set({ checking: true, error: '' });
    try {
      const r = await net.fetch(src + (src.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error(`O Drive respondeu ${r.status}. Confira se o arquivo está compartilhado com "Qualquer pessoa com o link".`);
      const txt = await r.text();
      let j;
      try { j = JSON.parse(txt.replace(/^﻿/, '')); }
      catch { throw new Error('O link não abriu o arquivo de versão. Confira se ele está compartilhado com "Qualquer pessoa com o link".'); }
      const version = String(j.versao || j.version || '').trim();
      if (!/^\d+\.\d+(\.\d+)?$/.test(version)) throw new Error('O arquivo de versão está sem o número da versão.');
      this.info = j;
      const has = newer(version, app.getVersion());
      const win = j.windows || {};
      if (!has) { this.file = ''; }
      this.set({ checking: false, checkedAt: Date.now(), available: has, version, notes: Array.isArray(j.notas) ? j.notas.map(String).slice(0, 30) : [], date: String(j.data || ''), size: Number(win.tamanho) || 0, ready: has && this.state.ready && this.state.version === version });
    } catch (e) {
      this.set({ checking: false, checkedAt: Date.now(), error: e.message || 'Não consegui procurar atualização.' });
    }
    return this.view();
  }

  // Windows: baixa o instalador e confere. Linux: abre o download no navegador.
  async download() {
    if (!this.state.available || !this.info) throw new Error('Não há versão nova para baixar.');
    if (process.platform !== 'win32') {
      const l = this.info.linux || {};
      const link = (process.env.APPIMAGE ? l.appimage : l.deb) || l.appimage || l.deb || l.pasta;
      if (!link) throw new Error('A versão nova ainda não tem download para Linux.');
      await shell.openExternal(page(link));
      return this.view();
    }
    if (this.busy) return this.busy;
    this.busy = this.fetchSetup().finally(() => { this.busy = null; });
    return this.busy;
  }
  async fetchSetup() {
    const w = this.info.windows || {};
    const src = direct(w.arquivo || w.link || w.id);
    const want = String(w.sha256 || '').toLowerCase();
    if (!src) throw new Error('A versão nova ainda não tem o instalador do Windows no arquivo de versão.');
    if (!/^[a-f0-9]{64}$/.test(want)) throw new Error('O arquivo de versão está sem a assinatura (sha256) do instalador.');
    const dir = path.join(app.getPath('temp'), 'gmstream-atualizacao');
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, `GMStream-Setup-${this.state.version}.exe`), part = out + '.parte';
    this.set({ downloading: true, progress: 0, error: '', ready: false });
    try {
      // Já baixado antes e conferido? Não baixa de novo.
      if (fs.existsSync(out) && await this.hash(out) === want) { this.file = out; this.set({ downloading: false, progress: 1, ready: true }); return this.view(); }
      const r = await net.fetch(src, { cache: 'no-store' });
      if (!r.ok || !r.body) throw new Error(`Não consegui baixar (o Drive respondeu ${r.status}).`);
      const total = Number(r.headers.get('content-length')) || Number(w.tamanho) || 0;
      const h = crypto.createHash('sha256'), fd = fs.openSync(part, 'w');
      let got = 0, first = null, last = 0;
      try {
        const rd = r.body.getReader();
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          const b = Buffer.from(value);
          if (!first) first = b.subarray(0, 2).toString('latin1');
          h.update(b); fs.writeSync(fd, b); got += b.length;
          if (total && Date.now() - last > 250) { last = Date.now(); this.set({ progress: Math.min(0.99, got / total) }); }
        }
      } finally { fs.closeSync(fd); }
      if (first !== 'MZ') throw new Error('O Drive devolveu uma página em vez do instalador. Confira se o instalador está compartilhado com "Qualquer pessoa com o link".');
      if (h.digest('hex') !== want) throw new Error('O instalador baixado não confere com a assinatura. Nada foi instalado; tente de novo.');
      fs.renameSync(part, out);
      this.file = out;
      this.set({ downloading: false, progress: 1, ready: true });
    } catch (e) {
      try { fs.unlinkSync(part); } catch {}
      this.set({ downloading: false, progress: 0, ready: false, error: e.message || 'Falha ao baixar.' });
      throw e;
    }
    return this.view();
  }
  hash(f) {
    return new Promise((res, rej) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', d => h.update(d)).on('end', () => res(h.digest('hex'))).on('error', rej); });
  }
  // Instala em silêncio e abre o GM de novo sozinho. As configurações e logins ficam (estão fora da pasta do programa).
  install() {
    if (process.platform !== 'win32' || !this.state.ready || !this.file || !fs.existsSync(this.file)) throw new Error('Baixe a atualização primeiro.');
    const { spawn } = require('child_process');
    const p = spawn(this.file, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' });
    p.unref();
    setTimeout(() => app.quit(), 400);
    return true;
  }
}

module.exports = new Updater();
module.exports.helpers = { driveId, direct, newer };

const EventEmitter = require('events');
const cfg = require('./config');
const spotify = require('./spotify');
const yt = require('./ytplayer');
const deezer = require('./deezer');
const playlists = require('./playlists');

const SPOTIFY_URL = /open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/|^spotify:track:/i;
const shuffled = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

class SongRequests extends EventEmitter {
  constructor() {
    super();
    this.queue = []; this.current = null; this.paused = false; this.seq = 1;
    this.pos0 = 0; this.posAt = Date.now();   // posição da música (para o overlay)
    this.plId = null; this.plQueue = [];      // próximas músicas da playlist de fundo
    this.history = [];                        // últimas músicas tocadas (botão "anterior")
    yt.player.on('end', () => this.next());
    yt.player.on('error', msg => { this.emit('error', msg); this.next(); });
  }

  // Descobre a música (YouTube ou Spotify) sem colocar na fila.
  async lookup(query) {
    const c = cfg.get();
    query = (query || '').trim();
    if (!query) throw new Error('diga o nome ou cole o link da música.');
    let src = SPOTIFY_URL.test(query) ? 'spotify' : deezer.isDeezerUrl(query) ? 'deezer' : /^https?:\/\//i.test(query) ? 'youtube' : (c.srProvider || 'youtube');
    const m = query.match(/^(yt|sp|dz)\s+(.+)/i); // "yt nome", "sp nome" ou "dz nome" força a fonte
    if (m) { src = { sp: 'spotify', dz: 'deezer', yt: 'youtube' }[m[1].toLowerCase()]; query = m[2]; }
    const NOME = { youtube: 'YouTube', spotify: 'Spotify', deezer: 'Deezer' };
    if (c.srOnly && src !== (c.srProvider || 'youtube')) throw new Error(`os pedidos aceitam só o ${NOME[c.srProvider || 'youtube']} no momento.`);
    const info = src === 'spotify' ? await spotify.search(query) : src === 'deezer' ? await deezer.search(query) : await yt.search(query);
    if (src === 'deezer') src = 'youtube';   // o áudio do Deezer toca pelo YouTube
    return { src, info };
  }

  async add(query, user, privileged = false, origin = 'chat') {
    const c = cfg.get();
    query = (query || '').trim();
    if (!query) throw new Error('diga o nome ou cole o link da música.');
    const mine = this.queue.filter(i => i.user === user).length + (this.current && this.current.user === user ? 1 : 0);
    if (!privileged && mine >= c.srMaxPerUser) throw new Error(`você já tem ${c.srMaxPerUser} música(s) na fila.`);

    const { src, info } = await this.lookup(query);
    if (c.srMaxMinutes && info.durationSec > c.srMaxMinutes * 60) throw new Error(`música muito longa (máximo ${c.srMaxMinutes} min).`);
    if ((c.blacklist || []).some(b => b && info.title.toLowerCase().includes(b.toLowerCase()))) throw new Error('essa música está bloqueada.');
    if ([this.current, ...this.queue].some(i => i && i.src === src && i.id === info.id)) throw new Error('essa música já está na fila.');

    const item = { uid: this.seq++, src, user, ...info };
    this.queue.push(item);
    this.emit('added', item, origin);
    this.emit('update');
    const pl = playlists.settings();
    if (!this.current) this.next();
    else if (this.current.fromPlaylist && pl.interrupt) this.next();   // a playlist é só "música de fundo": pedido do chat passa na frente
    return { item, position: this.current === item ? 0 : this.queue.indexOf(item) + 1 };
  }

  // ---- Playlist de fundo ----
  resetPlaylist() { this.plId = null; this.plQueue = []; this.emit('update'); setTimeout(() => this.warm(), 800); }
  // Deixa pronta a primeira música da playlist ativa (e a próxima da fila): a primeira música não precisa esperar o yt-dlp.
  warm() {
    this.prefetchNext();
    const s = playlists.settings();
    if (!s.active) return;
    const pl = playlists.find(s.active);
    if (!pl || !pl.items.length) return;
    if (this.plId !== pl.id || !this.plQueue.length) { this.plId = pl.id; this.plQueue = s.shuffle ? shuffled(pl.items) : [...pl.items]; }
    const e = this.plQueue[0];
    if (e && e.src === 'youtube' && e.url) yt.prefetch(e.url);
    else if (e && e.src === 'youtube' && e.q) this.resolve(e).then(r => yt.prefetch(r.url)).catch(() => {});
  }
  peekPlaylist() {
    const s = playlists.settings();
    if (!s.autoplay || !s.active) return null;
    const pl = playlists.find(s.active);
    if (!pl || !pl.items.length) return null;
    if (this.plId !== pl.id) { this.plId = pl.id; this.plQueue = []; }
    if (!this.plQueue.length) this.plQueue = s.shuffle ? shuffled(pl.items) : [...pl.items];
    return this.plQueue[0];
  }
  peekNext() {
    if (this.queue.length) return this.queue[0];
    const e = this.peekPlaylist();
    return e ? { ...e, user: 'Playlist', fromPlaylist: true } : null;
  }
  playPlaylist() {   // começa a playlist ativa agora (respeita "aleatória")
    const st = playlists.settings();
    if (!(st.shuffle && this.plId === st.active && this.plQueue.length)) { this.plId = null; this.plQueue = []; }   // aleatória: usa a ordem já sorteada (a primeira já está preparada)
    const e = this.peekPlaylist();
    if (!e) return null;
    this.plQueue.shift();
    return this.playNow(e);
  }
  playNow(entry) {   // toca uma música da playlist agora, sem perder a fila
    const it = { uid: this.seq++, user: 'Playlist', fromPlaylist: true, ...entry };
    this.queue.unshift(it);
    return this.next();
  }

  async next(opts) {
    if (this.current && !(opts && opts.noHistory)) { this.history.push(this.current); if (this.history.length > 30) this.history.shift(); }
    clearInterval(this.poll);
    yt.player.stop();
    this.paused = false;
    let item = this.queue.shift() || null;
    if (!item && this.peekPlaylist()) {
      const e = this.plQueue.shift();
      item = { uid: this.seq++, user: 'Playlist', fromPlaylist: true, ...e };
    }
    this.current = item;
    this.pos0 = 0; this.posAt = Date.now();
    this.emit('update');
    if (!item) return;
    this.started = Date.now(); this.misses = 0;
    setTimeout(() => this.prefetchNext(), 1500);   // já prepara a próxima enquanto esta toca
    try {
      if (item.src === 'youtube' && !item.url && item.q) {   // importada do Spotify: procura no YouTube agora
        const f = await this.resolve(item);
        if (this.current !== item) return;
        Object.assign(item, { url: f.url, durationSec: f.durationSec || item.durationSec });
        this.emit('update');
      }
      if (item.src === 'youtube') yt.player.play(item.url, cfg.get().volume);
      else { await spotify.play(item.uri); this.watchSpotify(item); }
      this.emit('now', item);
    } catch (e) {
      this.emit('error', `Não consegui tocar "${item.title}": ${e.message}`);
      if (this.current === item) this.next();
    }
  }

  // Música do Spotify tocando pelo YouTube: acha o vídeo pelo nome "Artista - Música" (guarda para não procurar de novo).
  async resolve(entry) {
    this.found = this.found || new Map();
    if (this.found.has(entry.q)) return this.found.get(entry.q);
    const r = await yt.search(entry.q + ' audio');
    this.found.set(entry.q, r);
    if (this.found.size > 300) this.found.delete(this.found.keys().next().value);
    return r;
  }
  prefetchNext() {   // resolve o áudio da próxima música (fila ou playlist) para ela começar na hora
    const n = this.peekNext();
    if (n && n.src === 'youtube' && n.url) yt.prefetch(n.url);
    else if (n && n.src === 'youtube' && n.q) this.resolve(n).then(r => yt.prefetch(r.url)).catch(() => {});
  }

  // O Spotify não avisa quando a faixa acaba; então consultamos o player a cada 2s.
  watchSpotify(item) {
    this.poll = setInterval(async () => {
      if (this.current !== item) return clearInterval(this.poll);
      if (Date.now() - this.started < 6000) return;
      try {
        const s = await spotify.state();
        this.misses = s && s.item ? 0 : this.misses + 1;
        if (s && s.item && s.item.id === item.id && s.is_playing && !this.paused && Number.isFinite(s.progress_ms)) { this.pos0 = s.progress_ms / 1000; this.posAt = Date.now(); }
        const other = s && s.item && s.item.id !== item.id;
        const done = s && s.item && s.item.id === item.id && !s.is_playing &&
          (s.progress_ms === 0 || s.progress_ms >= item.durationSec * 1000 - 2500);
        if (other || done || this.misses >= 3) this.next();
      } catch {}
    }, 2000);
  }

  position() {
    const d = this.current ? this.current.durationSec : 0;
    const p = this.paused ? this.pos0 : this.pos0 + (Date.now() - this.posAt) / 1000;
    return Math.max(0, d ? Math.min(d, p) : p);
  }

  skip() { return this.next(); }
  // Anterior: depois de 5 segundos de música volta ao começo dela; antes disso, toca a última que passou (a atual volta para o começo da fila).
  async previous() {
    if (!this.current && !this.history.length) return 'Não há música anterior.';
    const prev = this.history[this.history.length - 1];
    if (this.current && (this.position() > 5 || !prev)) {
      this.queue.unshift({ ...this.current, uid: this.seq++ });
      await this.next({ noHistory: true });
      return 'Música reiniciada.';
    }
    this.history.pop();
    if (this.current) this.queue.unshift({ ...this.current, uid: this.seq++ });
    this.queue.unshift({ ...prev, uid: this.seq++ });
    await this.next({ noHistory: true });
    return 'Música anterior.';
  }
  async togglePause() {
    if (!this.current) return;
    if (!this.paused) this.pos0 = this.position(); else this.posAt = Date.now();
    this.paused = !this.paused;
    if (this.current.src === 'youtube') await yt.player.pause(this.paused);
    else await (this.paused ? spotify.pause() : spotify.resume()).catch(e => this.emit('error', e.message));
    this.emit('update');
  }
  async setVolume(v) {
    cfg.set({ volume: v });
    await yt.player.setVolume(v);
    if (this.current && this.current.src === 'spotify') await spotify.setVolume(v).catch(() => {});
  }
  clear() { const n = this.queue.length; this.queue = []; this.emit('update'); return n; }
  remove(uid) { this.queue = this.queue.filter(i => i.uid !== uid); this.emit('update'); }
  removeLast(user) {
    const mine = this.queue.filter(i => i.user === user);
    if (!mine.length) return null;
    const last = mine[mine.length - 1];
    this.remove(last.uid);
    return last;
  }
  state() {
    const n = this.peekNext(), pl = playlists.settings(), cur = playlists.find(pl.active);
    return {
      current: this.current, queue: this.queue, paused: this.paused, volume: cfg.get().volume, position: this.position(),
      next: n ? { title: n.title, user: n.user, fromPlaylist: !!n.fromPlaylist } : null,
      playlist: { active: pl.active, name: cur ? cur.name : '', autoplay: pl.autoplay }
    };
  }
}
module.exports = new SongRequests();

// Resumo da live: enquanto a live está no ar, conta o que aconteceu (seguidores, subs, doações, bits, raids,
// chat, espectadores, músicas, clipes...). Quando a live acaba, monta o relatório e guarda no histórico.
// A sessão em andamento fica salva em disco: se o GM fechar no meio da live, ela continua de onde parou.
const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');

const MAX_HISTORY = 60;          // quantos resumos ficam guardados
const OFFLINE_CONFIRM = 2;       // quantas checagens seguidas "offline" (30 s cada) para considerar que a live acabou
const MIN_MINUTES = 3;           // lives com menos que isso (testes rápidos) não viram resumo

// "doou R$ 10,00", "doou BRL 10", "Super Chat de US$ 5.00", "doou 10.5 USD"
const CURRENCY = [
  [/R\$\s?/i, 'BRL'], [/US\$\s?|\$\s?/, 'USD'], [/€\s?/, 'EUR'], [/£\s?/, 'GBP'],
  [/\bBRL\b/i, 'BRL'], [/\bUSD\b/i, 'USD'], [/\bEUR\b/i, 'EUR'], [/\bGBP\b/i, 'GBP']
];
function parseNumber(s) {
  s = String(s).trim();
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');   // 1.234,56
  else s = s.replace(/,/g, '');                                            // 1,234.56
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}
function parseMoney(text) {
  const t = String(text || '');
  const num = t.match(/(\d[\d.,]*\d|\d)/);
  if (!num) return null;
  const amount = parseNumber(num[1]);
  if (amount == null) return null;
  let currency = '';
  for (const [re, cur] of CURRENCY) if (re.test(t)) { currency = cur; break; }
  return { amount, currency: currency || '?' };
}
const intIn = (text, re) => { const m = String(text || '').match(re); return m ? parseInt(m[1], 10) || 0 : 0; };

function fmtMoney(amount, currency) {
  if (currency && currency !== '?') {
    try { return amount.toLocaleString('pt-BR', { style: 'currency', currency }); } catch {}
  }
  return amount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtDuration(ms) {
  const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60);
  return h ? `${h}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
}

function newSession(info) {
  const startedAt = Date.parse(info.startedAt) || Date.now();
  return {
    id: info.startedAt || String(startedAt), startedAt, lastSeen: Date.now(), title: info.title || '', game: info.game || '',
    follows: [], subs: [], gifts: 0, giftUsers: {}, bits: 0, bitsUsers: {}, raids: [], donations: [],
    chat: { twitch: 0, youtube: 0, kick: 0, tiktok: 0 }, chatters: {}, names: {}, viewers: { peak: 0, peakAt: 0, sum: 0, n: 0, plat: {} },
    songs: [], clips: [], rewards: 0, mod: 0, titles: info.title ? [info.title] : [], games: info.game ? [info.game] : []
  };
}

class Summary extends EventEmitter {
  constructor() {
    super();
    this.session = null; this.history = []; this.offline = 0; this.dirty = false; this.dir = '';
  }

  init(dir) {
    this.dir = dir;
    try {
      const raw = JSON.parse(fs.readFileSync(this.file(), 'utf8'));
      this.history = Array.isArray(raw.history) ? raw.history : [];
      this.session = raw.session && raw.session.id ? raw.session : null;
    } catch {}
    setInterval(() => this.flush(), 30000);
  }
  file() { return path.join(this.dir, 'lives.json'); }
  flush(force) {
    if (!this.dir || (!this.dirty && !force)) return;
    this.dirty = false;
    try { fs.writeFileSync(this.file(), JSON.stringify({ session: this.session, history: this.history })); } catch {}
  }
  touch() { this.dirty = true; }

  // Chamado a cada checagem da Twitch (30 s).
  onLive(info) {
    if (!info) return;
    const s = this.session;
    if (info.live) {
      this.offline = 0;
      // live nova sem ter visto a anterior acabar (horário de início diferente em mais de 2 minutos)
      if (s && info.startedAt && s.id !== info.startedAt && Math.abs((Date.parse(info.startedAt) || 0) - s.startedAt) > 120000) this.finish();
      if (!this.session) { this.session = newSession(info); this.emit('started', this.session); }
      const cur = this.session;
      cur.lastSeen = Date.now();
      if (info.title && !cur.titles.includes(info.title)) cur.titles.push(info.title);
      if (info.game && !cur.games.includes(info.game)) cur.games.push(info.game);
      cur.title = info.title || cur.title; cur.game = info.game || cur.game;
      this.touch();
    } else if (s) {
      if (++this.offline >= OFFLINE_CONFIRM) this.finish();
    }
  }

  event(e) {
    const s = this.session;
    if (!s || !e || e.test || /\(teste\)/i.test(e.text || '')) return;
    const user = String(e.user || 'Anônimo').slice(0, 60), plat = e.platform || 'twitch';
    switch (e.kind) {
      case 'follow': if (s.follows.length < 500) s.follows.push({ user, plat }); break;
      case 'sub': if (s.subs.length < 500) s.subs.push({ user, plat, text: String(e.text || '').slice(0, 80) }); break;
      case 'gift': { const n = intIn(e.text, /(\d+)\s*sub/i) || 1; s.gifts += n; s.giftUsers[user] = (s.giftUsers[user] || 0) + n; break; }
      case 'bits': { const n = intIn(e.text, /(\d+)\s*bits/i); s.bits += n; s.bitsUsers[user] = (s.bitsUsers[user] || 0) + n; break; }
      case 'raid': s.raids.push({ user, viewers: intIn(e.text, /(\d+)\s*pessoa/i) }); break;
      case 'donation': {
        if (e.source === 'livepix') return;   // as do LivePix entram por donation() com o valor exato
        const m = /doou|super chat|tip/i.test(e.text || '') ? parseMoney(e.text) : null;
        if (s.donations.length < 500) s.donations.push({ user, plat, amount: m ? m.amount : null, currency: m ? m.currency : '', text: String(e.text || '').slice(0, 80) });
        break;
      }
      case 'clip': if (e.message && !s.clips.includes(e.message)) s.clips.push(e.message); break;
      case 'reward': s.rewards++; break;
      case 'mod': s.mod++; break;
      default: return;
    }
    this.touch();
  }

  // Doação do LivePix: já vem com valor e moeda.
  donation(d) {
    const s = this.session;
    if (!s || !d || d.flagged) return;
    if (s.donations.length < 500) s.donations.push({ user: String(d.user || 'Anônimo').slice(0, 60), plat: 'livepix', amount: Number(d.amount) || 0, currency: d.currency || 'BRL', text: 'LivePix' });
    this.touch();
  }

  chat(m) {
    const s = this.session;
    if (!s || !m) return;
    const plat = m.platform || 'twitch';
    s.chat[plat] = (s.chat[plat] || 0) + 1;
    const key = plat + ':' + String(m.login || m.user || '').toLowerCase();
    if (key.length > plat.length + 1 && (s.chatters[key] || Object.keys(s.chatters).length < 20000)) {
      s.chatters[key] = (s.chatters[key] || 0) + 1;
      if (!s.names) s.names = {};
      if (m.user && Object.keys(s.names).length < 20000) s.names[key] = String(m.user).slice(0, 60);
    }
    this.touch();
  }

  viewers(v) {
    const s = this.session;
    if (!s || !v || v.total == null) return;
    const w = s.viewers;
    if (v.total > w.peak) { w.peak = v.total; w.peakAt = Date.now(); }
    w.sum += v.total; w.n++;
    for (const p of ['twitch', 'youtube', 'kick']) if (v[p] != null && v[p] > (w.plat[p] || 0)) w.plat[p] = v[p];
    this.touch();
  }

  song(item) {
    const s = this.session;
    if (!s || !item || !item.title) return;
    const last = s.songs[s.songs.length - 1];
    if (last && last.title === item.title) return;
    if (s.songs.length < 300) s.songs.push({ title: String(item.title).slice(0, 120), user: item.user || '' });
    this.touch();
  }

  // Monta o relatório final a partir da sessão.
  build(s, endedAt) {
    const top = (obj, n) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ user: k, n: v }));
    const money = {};
    const byUser = {};
    for (const d of s.donations) {
      if (d.amount == null) continue;
      const cur = d.currency || '?';
      money[cur] = (money[cur] || 0) + d.amount;
      const k = d.user + '|' + cur;
      byUser[k] = (byUser[k] || 0) + d.amount;
    }
    const topDonors = Object.entries(byUser).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => { const [user, currency] = k.split('|'); return { user, amount: Math.round(v * 100) / 100, currency }; });
    const chatters = {};
    for (const [k, n] of Object.entries(s.chatters)) { const name = (s.names && s.names[k]) || k.slice(k.indexOf(':') + 1); chatters[name] = (chatters[name] || 0) + n; }
    const chatTotal = Object.values(s.chat).reduce((a, b) => a + b, 0);
    return {
      id: s.id, startedAt: s.startedAt, endedAt, durationMs: Math.max(0, endedAt - s.startedAt),
      title: s.title, titles: s.titles, game: s.game, games: s.games,
      viewers: { peak: s.viewers.peak, peakAt: s.viewers.peakAt, avg: s.viewers.n ? Math.round(s.viewers.sum / s.viewers.n) : 0, plat: s.viewers.plat },
      follows: s.follows.length, followers: s.follows.slice(0, 200).map(f => f.user),
      subs: s.subs.length, subUsers: s.subs.slice(0, 200).map(x => x.user),
      gifts: s.gifts, topGifters: top(s.giftUsers, 5),
      bits: s.bits, topBits: top(s.bitsUsers, 5),
      raids: s.raids,
      donations: s.donations.length, money: Object.entries(money).map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })), topDonors,
      chat: { total: chatTotal, plat: s.chat, people: Object.keys(chatters).length, top: top(chatters, 5) },
      songs: s.songs, clips: s.clips, rewards: s.rewards, mod: s.mod
    };
  }

  finish() {
    const s = this.session;
    this.session = null; this.offline = 0;
    if (!s) return null;
    const endedAt = Math.max(s.lastSeen || Date.now(), s.startedAt);
    const rep = this.build(s, endedAt);
    if (rep.durationMs < MIN_MINUTES * 60000 && !rep.follows && !rep.subs && !rep.donations && !rep.chat.total) { this.flush(true); return null; }
    this.history = [rep, ...this.history.filter(h => h.id !== rep.id)].slice(0, MAX_HISTORY);
    this.flush(true);
    this.emit('done', rep);
    return rep;
  }

  // Ao abrir o GM: se ficou uma sessão salva e a live já acabou, fecha ela.
  current() { return this.session ? this.build(this.session, Date.now()) : null; }
  list() { return this.history; }
  remove(id) { this.history = this.history.filter(h => h.id !== id); this.flush(true); return this.history; }
}

// Texto do resumo (para copiar ou mandar no Discord).
function toText(r, channel) {
  const d = new Date(r.startedAt);
  const lines = [];
  lines.push(`📊 **Resumo da live** · ${d.toLocaleDateString('pt-BR')} · ${fmtDuration(r.durationMs)} no ar`);
  if (r.title) lines.push(`🎬 ${r.title}${r.games && r.games.length ? ` (${r.games.join(', ')})` : ''}`);
  if (r.viewers.peak) lines.push(`👀 Pico de ${r.viewers.peak} espectadores · média de ${r.viewers.avg}`);
  const comm = [];
  if (r.follows) comm.push(`${r.follows} ${r.follows === 1 ? 'novo seguidor' : 'novos seguidores'}`);
  if (r.subs) comm.push(`${r.subs} ${r.subs === 1 ? 'inscrição' : 'inscrições'}`);
  if (r.gifts) comm.push(`${r.gifts} ${r.gifts === 1 ? 'sub presenteado' : 'subs presenteados'}`);
  if (r.bits) comm.push(`${r.bits} bits`);
  if (comm.length) lines.push('💜 ' + comm.join(' · '));
  if (r.money.length) lines.push(`💰 Doações: ${r.money.map(m => fmtMoney(m.amount, m.currency)).join(' + ')} (${r.donations} ${r.donations === 1 ? 'doação' : 'doações'})`);
  else if (r.donations) lines.push(`💰 ${r.donations} ${r.donations === 1 ? 'doação' : 'doações'}`);
  if (r.topDonors.length) lines.push(`🏆 Quem mais apoiou: ${r.topDonors.slice(0, 3).map(t => `${t.user} (${fmtMoney(t.amount, t.currency)})`).join(', ')}`);
  if (r.raids.length) lines.push(`🚀 Raids: ${r.raids.map(x => `${x.user}${x.viewers ? ` (${x.viewers})` : ''}`).join(', ')}`);
  if (r.chat.total) lines.push(`💬 ${r.chat.total} mensagens de ${r.chat.people} pessoas no chat${r.chat.top.length ? ` · mais ativo: ${r.chat.top[0].user}` : ''}`);
  if (r.songs.length) lines.push(`🎵 ${r.songs.length} ${r.songs.length === 1 ? 'música tocada' : 'músicas tocadas'}`);
  if (r.clips.length) lines.push(`🎞️ ${r.clips.length} ${r.clips.length === 1 ? 'clipe' : 'clipes'}:\n${r.clips.slice(0, 5).join('\n')}`);
  lines.push(channel ? `Obrigada a todo mundo que passou por lá! 💜 https://twitch.tv/${channel}` : 'Obrigada a todo mundo que passou por lá! 💜');
  return lines.join('\n');
}

module.exports = new Summary();
module.exports.toText = toText;
module.exports.parseMoney = parseMoney;
module.exports.fmtDuration = fmtDuration;

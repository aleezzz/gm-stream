// Alertas do próprio GM: follow, sub, re-sub, sub de presente, bits, raid e Super Chat, sem StreamElements/Streamlabs.
// Os eventos já chegam pelo GM (Twitch EventSub, YouTube, Kick); aqui eles viram uma fila de alertas para o overlay do OBS,
// com imagem/vídeo, som e a mensagem lida por uma voz do sistema (tts.js).
const EventEmitter = require('events');

const TYPES = {
  follow: { label: 'Novo follow', text: '{user} seguiu o canal!', tts: false, min: 0, minLabel: '' },
  sub: { label: 'Nova inscrição (sub)', text: '{user} se inscreveu!', tts: false, min: 0, minLabel: '' },
  resub: { label: 'Re-sub (renovação)', text: '{user} renovou por {months} meses!', tts: true, min: 0, minLabel: 'Meses mínimos' },
  gift: { label: 'Sub de presente', text: '{user} presenteou {amount} subs!', tts: false, min: 0, minLabel: 'Subs mínimos' },
  bits: { label: 'Bits', text: '{user} mandou {amount} bits!', tts: true, min: 0, minLabel: 'Bits mínimos' },
  raid: { label: 'Raid', text: '{user} chegou com uma raid de {amount} pessoas!', tts: false, min: 0, minLabel: 'Pessoas mínimas' },
  superchat: { label: 'Super Chat (YouTube)', text: '{user} mandou um Super Chat de {amount}!', tts: true, min: 0, minLabel: '' }
};
const ANIMS = ['fade', 'up', 'down', 'left', 'right', 'zoom', 'bounce'];
const EFFECTS = ['none', 'robot', 'echo', 'radio', 'cave'];
const PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok'];
const FRAMES = Object.keys(require('./overlay/frames').FRAMES);

const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const str = (v, max, d = '') => (typeof v === 'string' ? v.slice(0, max) : d);
const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
const media = v => (typeof v === 'string' && /^[\w.\-]{1,200}$/.test(v) ? v : '');

function norm(c) {
  c = c && typeof c === 'object' ? c : {};
  const t = c.types || {}, s = c.style || {}, v = c.voice || {}, p = c.platforms || {};
  const types = {};
  for (const [k, d] of Object.entries(TYPES)) {
    const x = t[k] || {};
    types[k] = {
      on: x.on !== false,
      text: str(x.text, 200, d.text) || d.text,
      image: media(x.image), sound: media(x.sound),
      volume: num(x.volume, 0, 100, 70),
      duration: num(x.duration, 2, 30, 7),
      anim: ANIMS.includes(x.anim) ? x.anim : 'up',
      tts: x.tts == null ? d.tts : !!x.tts,
      ttsAll: !!x.ttsAll,
      min: num(x.min, 0, 1e7, d.min)
    };
  }
  return {
    on: c.on === true,   // começa desligado: quem já usa StreamElements/Streamlabs não ganha alerta repetido
    output: c.output === 'alertas' ? 'alertas' : 'overlay',
    gap: num(c.gap, 0, 10, 1),
    platforms: Object.fromEntries(PLATFORMS.map(k => [k, p[k] == null ? k !== 'tiktok' : !!p[k]])),
    style: {
      x: num(s.x, 0, 95, 25), y: num(s.y, 0, 95, 8), w: num(s.w, 5, 100, 50), h: num(s.h, 5, 100, 45),
      layout: s.layout === 'side' ? 'side' : 'top',
      font: str(s.font, 80, 'Segoe UI') || 'Segoe UI',
      size: num(s.size, 16, 140, 52),
      color: color(s.color, '#ffffff'), accent: color(s.accent, '#a393ff'), msgColor: color(s.msgColor, '#ffffff'),
      frame: FRAMES.includes(s.frame) ? s.frame : (s.bg ? 'fundo' : 'none'),
      deco: num(s.deco, 50, 250, 100),
      shadow: s.shadow !== false, bold: s.bold !== false,
      bg: !!s.bg, bgColor: color(s.bgColor, '#16121f'), bgAlpha: num(s.bgAlpha, 0, 100, 70)
    },
    voice: {
      id: str(v.id, 200), rate: num(v.rate, -5, 5, 0), pitch: num(v.pitch, -8, 8, 0),
      effect: EFFECTS.includes(v.effect) ? v.effect : 'none',
      volume: num(v.volume, 0, 100, 90), delay: num(v.delay, 0, 10, 1.5),
      maxChars: num(v.maxChars, 20, 500, 200), block: str(v.block, 2000)
    },
    types
  };
}

// Mensagem do espectador: sem links, sem palavras bloqueadas e sem "kkkkkkkkk" infinito.
function cleanMessage(m, conf, kind) {
  let s = String(m || '').replace(/[\u0000-\u001f]/g, ' ');
  if (kind === 'bits') s = s.replace(/(^|\s)[A-Za-z]+\d+(?=\s|$)/g, ' ');   // Cheer100, BibleThump50...
  s = s.replace(/\b(?:https?:\/\/|www\.)\S+/gi, 'link').replace(/\b\S+\.(?:com|net|org|tv|gg|br|ly|io)(?:\/\S*)?\b/gi, 'link');
  const words = String(conf.voice.block || '').split(/[,\n]/).map(w => w.trim().toLowerCase()).filter(Boolean);
  for (const w of words) s = s.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '***');
  s = s.replace(/(.)\1{3,}/g, '$1$1$1').replace(/\s+/g, ' ').trim();
  return s.slice(0, conf.voice.maxChars);
}
const forSpeech = s => String(s || '').replace(/\*{3}/g, ' ').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ').replace(/\s+/g, ' ').trim();

// Evento do GM -> tipo de alerta (ou nada).
function typeOf(e, conf) {
  if (!e || e.via) return null;   // eventos que vieram do Streamlabs/StreamElements já têm alerta lá
  const plat = e.platform || 'twitch';
  if (!conf.platforms[plat]) return null;
  const d = e.data || {};
  if (e.kind === 'follow') return 'follow';
  if (e.kind === 'sub') return d.resub ? 'resub' : 'sub';
  if (e.kind === 'gift') return 'gift';
  if (e.kind === 'bits') return 'bits';
  if (e.kind === 'raid') return 'raid';
  if (e.kind === 'donation' && plat === 'youtube') return 'superchat';
  return null;   // doações do LivePix/Pix ficam com o alerta do próprio LivePix
}
const amountOf = (type, e) => {
  const d = e.data || {};
  if (type === 'resub') return Number(d.months) || 1;
  if (d.amount != null) return d.amount;
  const m = /(\d+)/.exec(e.text || '');
  return m ? Number(m[1]) : 0;
};

function fill(tpl, v) {
  // Texto em pedaços: o nome de quem fez o alerta vai separado para ganhar a cor de destaque.
  const parts = [];
  String(tpl).split(/(\{user\}|\{months\}|\{amount\}|\{tier\})/).forEach(p => {
    if (!p) return;
    if (p === '{user}') parts.push({ u: v.user });
    else if (p === '{months}') parts.push({ t: String(v.months) });
    else if (p === '{amount}') parts.push({ t: String(v.amount) });
    else if (p === '{tier}') parts.push({ t: String(v.tier) });
    else parts.push({ t: p });
  });
  return parts;
}

class GMAlerts extends EventEmitter {
  constructor() { super(); this.q = []; this.cur = null; this.paused = false; this.timer = null; this.seq = 0; }
  init({ getConf, broadcast, clients, mediaUrl, ttsUrl, speak, notify }) {
    Object.assign(this, { getConf, broadcast, clients, mediaUrl, ttsUrl, speak, notify });
  }
  conf() { return norm(this.getConf()); }
  state() { return { queue: this.q.length, current: this.cur ? { type: this.cur.type, user: this.cur.user } : null, paused: this.paused, next: this.q.slice(0, 8).map(x => ({ type: x.type, user: x.user })) }; }
  changed() { this.emit('state', this.state()); }

  onEvent(e, force) {
    const conf = this.conf();
    if (!conf.on && !force) return false;
    const type = force || typeOf(e, conf);
    if (!type) return false;
    const t = conf.types[type];
    if (!t.on && !force) return false;
    const amount = amountOf(type, e);
    if (!force && t.min && typeof amount === 'number' && amount < t.min) return false;
    if (this.q.length >= 60) this.q.shift();
    this.q.push({ type, user: String(e.user || 'Alguém').slice(0, 60), amount, months: (e.data && e.data.months) || amount || 1, tier: (e.data && e.data.tier) || 1, message: e.message || '', test: !!e.test });
    this.changed();
    this.next();
    return true;
  }
  test(type) {
    const sample = { follow: {}, sub: { tier: 1 }, resub: { resub: true, months: 7, tier: 1 }, gift: { amount: 5 }, bits: { amount: 500 }, raid: { amount: 42 }, superchat: { amount: 'R$ 20,00' } };
    const msg = { resub: 'Sete meses de live boa demais, obrigada por tudo!', bits: 'Cheer500 manda um salve pra mim!', superchat: 'Bora que hoje tem live até tarde!' };
    if (!TYPES[type]) throw new Error('Tipo de alerta desconhecido.');
    this.onEvent({ user: type === 'raid' ? 'CanalAmigo' : 'ContaTeste', message: msg[type] || '', data: sample[type], test: true }, type);
  }

  async next() {
    if (this.cur || this.paused || !this.q.length) return;
    const it = this.q.shift();
    const conf = this.conf(), t = conf.types[it.type];
    const id = `a${++this.seq}`;
    this.cur = { ...it, id };
    this.changed();
    const message = ['resub', 'bits', 'superchat'].includes(it.type) ? cleanMessage(it.message, conf, it.type) : '';
    const v = { user: it.user, months: it.months, amount: it.amount, tier: it.tier };
    const title = fill(t.text, v);
    let tts = null;
    if (t.tts) {
      const all = t.ttsAll || !['resub', 'bits', 'superchat'].includes(it.type);   // follow, raid...: não têm mensagem, lê o texto do alerta
      const said = forSpeech(all ? `${title.map(p => p.u || p.t).join('')} ${message}` : message);
      if (said) {
        try { const r = await this.speak(said, { voice: conf.voice.id, rate: conf.voice.rate }); tts = { url: this.ttsUrl(r.file), ms: r.ms }; }
        catch (e) { this.notify(`Alertas: a voz não funcionou (${e.message}).`); }
      }
    }
    if (!this.cur || this.cur.id !== id) return;   // pulado enquanto a voz era gerada
    const rate = Math.pow(2, conf.voice.pitch / 12);   // o tom muda junto a velocidade do áudio
    const ttsSec = tts ? conf.voice.delay + tts.ms / 1000 / rate + 0.6 : 0;
    const dur = Math.max(t.duration, ttsSec);
    const payload = {
      type: 'gmalert', id, target: conf.output, kind: it.type, title, message, user: it.user,
      image: this.mediaUrl(t.image), sound: this.mediaUrl(t.sound), volume: t.volume, anim: t.anim, duration: dur,
      style: conf.style,
      tts: tts && { url: tts.url, delay: conf.voice.delay, volume: conf.voice.volume, pitch: conf.voice.pitch, effect: conf.voice.effect }
    };
    const n = this.broadcast(payload);
    this.emit('shown', { ...it, message, obs: n });
    if (n) this.warned = false;
    if (!n && !this.warned) { this.warned = true; this.notify('Alertas do GM: o OBS não está conectado ao GM agora, então o alerta não apareceu na tela.', 'info'); }
    this.timer = setTimeout(() => this.done(id), (n ? dur + 0.7 + conf.gap : 0.2) * 1000);
  }
  done(id) {
    if (!this.cur || this.cur.id !== id) return;
    clearTimeout(this.timer); this.cur = null; this.changed(); this.next();
  }
  skip() {
    if (!this.cur) return false;
    const id = this.cur.id;
    this.broadcast({ type: 'gmalert-skip', id });
    this.done(id);
    return true;
  }
  pause(on) { this.paused = on == null ? !this.paused : !!on; this.changed(); if (!this.paused) this.next(); return this.paused; }
  clear() { const n = this.q.length; this.q = []; this.changed(); return n; }
}

module.exports = Object.assign(new GMAlerts(), { norm, TYPES, ANIMS, EFFECTS, PLATFORMS, cleanMessage, typeOf });

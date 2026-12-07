// Bot do GM: fala no chat da Twitch com uma conta própria, responde comandos (personalizados e de controle do GM),
// manda mensagens automáticas, agradece follows/subs/raids e avisa no Discord quando a live começa.
const EventEmitter = require('events');
const { shell } = require('electron');
const cfg = require('./config');
const twitch = require('./twitch');
const kick = require('./kick');
const ytchat = require('./youtube');

const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };
const BOT_SCOPES = ['user:write:chat'];
const PERMS = ['todos', 'subs', 'vips', 'mods', 'streamer'];
const PERM_LABEL = { todos: 'Todos', subs: 'Inscritos', vips: 'VIPs', mods: 'Moderadores', streamer: 'Só o streamer' };
// comandos que já existem no GM (song request etc.): o bot não pode criar outro com o mesmo nome
const RESERVED = ['sr', 'pedir', 'songrequest', 'clip', 'skip', 'pular', 'remover', 'musica', 'song', 'fila', 'queue'];
const EVENT_KINDS = {
  follow: { label: 'Novo follow', text: 'Valeu pelo follow, {user}! Seja bem-vindo(a) 💜' },
  sub: { label: 'Inscrição / renovação', text: 'Obrigado pela sub, {user}! 🎉' },
  gift: { label: 'Subs presenteadas', text: '{user} {detalhe}! Muito obrigado pela generosidade 🎁' },
  bits: { label: 'Bits', text: 'Valeu pelos bits, {user}! ({detalhe})' },
  raid: { label: 'Raid', text: 'Raid de {user}! {detalhe}. Sejam todos bem-vindos! 🚀' }
};
const DISCORD_DEFAULT = '🔴 {canal} está AO VIVO!\n**{titulo}**\n{link}';

// Comandos de controle do GM pelo chat. "run" devolve [ação do Stream Deck, parâmetros].
const CONTROLS = {
  cena: { desc: 'Troca a cena do OBS', usage: '!cena <nome da cena>', need: 1, run: a => ['cena', { nome: a.join(' ') }] },
  proximacena: { desc: 'Vai para a próxima cena', usage: '!proximacena', run: () => ['cena-proxima', {}] },
  camada: { desc: 'Mostra/esconde uma camada da cena', usage: '!camada <nome>', need: 1, run: a => ['camada', { nome: a.join(' ') }] },
  volume: { desc: 'Define o volume da música (0 a 100)', usage: '!volume 50', need: 1, run: a => ['musica-volume', { v: a[0] }] },
  pausar: { desc: 'Pausa a música', usage: '!pausar', run: () => ['musica-pausar', {}] },
  retomar: { desc: 'Retoma a música', usage: '!retomar', run: () => ['musica-retomar', {}] },
  limparfila: { desc: 'Limpa a fila do song request', usage: '!limparfila', run: () => ['musica-limpar', {}] },
  playlist: { desc: 'Liga/desliga a playlist de fundo', usage: '!playlist [on|off]', run: a => ['playlist-alternar', { v: (a[0] || '').toLowerCase() }] },
  tocarplaylist: { desc: 'Toca uma playlist pelo nome', usage: '!tocarplaylist <nome>', need: 1, run: a => ['playlist-tocar', { nome: a.join(' ') }] },
  lento: { desc: 'Modo lento (liga/desliga)', usage: '!lento [segundos]', run: a => ['chat-lento', a[0] ? { seg: a[0] } : {}] },
  subs: { desc: 'Modo só inscritos (liga/desliga)', usage: '!subs', run: () => ['chat-subs', {}] },
  emote: { desc: 'Modo só emotes (liga/desliga)', usage: '!emote', run: () => ['chat-emote', {}] },
  seguidores: { desc: 'Modo só seguidores (liga/desliga)', usage: '!seguidores', run: () => ['chat-seguidores', {}] },
  shield: { desc: 'Shield Mode (liga/desliga)', usage: '!shield', run: () => ['chat-shield', {}] },
  limparchat: { desc: 'Limpa o chat', usage: '!limparchat', run: () => ['chat-limpar', {}] },
  obscena: { desc: 'Troca a cena do OBS', usage: '!obscena <nome>', need: 1, run: a => ['obs-cena', { nome: a.join(' ') }] },
  obsmutar: { desc: 'Silencia/liga o microfone (ou desktop) no OBS', usage: '!obsmutar [mic|desktop]', run: a => ['obs-mutar', { nome: a.join(' ') || 'mic' }] },
  obsgravar: { desc: 'Inicia/para a gravação no OBS', usage: '!obsgravar', run: () => ['obs-gravar', {}] },
  obslive: { desc: 'Inicia/encerra a live no OBS (só o streamer)', usage: '!obslive', min: 'streamer', run: () => ['obs-live', {}] },
  comercial: { desc: 'Roda um comercial', usage: '!comercial [segundos]', run: a => ['comercial', { seg: a[0] || 30 }] }
};

const str = (v, max) => String(v == null ? '' : v).slice(0, max);
const int = (v, min, max, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d; };
const newId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const cmdName = v => String(v || '').trim().replace(/^[!\/.#]+/, '').toLowerCase();
const validName = n => /^[\p{L}\p{N}_]{1,24}$/u.test(n);
const DISCORD_RE = /^https:\/\/(?:[a-z]+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/i;

// Valida tudo o que vem da tela (ou de um backup) antes de guardar.
function clean(raw, old) {
  raw = raw || {};
  const prev = new Map(((old && old.commands) || []).map(c => [c.id, c]));
  const seen = new Set(), commands = [];
  for (const c of Array.isArray(raw.commands) ? raw.commands.slice(0, 60) : []) {
    const name = cmdName(c.name);
    if (!validName(name) || RESERVED.includes(name) || CONTROLS[name] || seen.has(name)) continue;
    seen.add(name);
    const id = str(c.id, 40) || newId();
    commands.push({
      id, name, text: str(c.text, 450), perm: PERMS.includes(c.perm) ? c.perm : 'todos',
      cooldown: int(c.cooldown, 0, 3600, 10), enabled: c.enabled !== false, uses: (prev.get(id) || {}).uses || 0
    });
  }
  const timers = (Array.isArray(raw.timers) ? raw.timers.slice(0, 12) : []).map(t => ({
    id: str(t.id, 40) || newId(), text: str(t.text, 450), every: int(t.every, 5, 720, 20), lines: int(t.lines, 0, 500, 5), enabled: t.enabled !== false
  }));
  const events = {};
  for (const [k, v] of Object.entries(EVENT_KINDS)) {
    const s = (raw.events || {})[k] || {};
    events[k] = { on: !!s.on, text: str(s.text, 450) || v.text };
  }
  const ctl = raw.controls || {};
  const off = (Array.isArray(ctl.off) ? ctl.off : []).filter(n => CONTROLS[n]);
  return {
    enabled: !!raw.enabled, commands, timers, events,
    controls: { enabled: !!ctl.enabled, perm: ctl.perm === 'streamer' ? 'streamer' : 'mods', off },
    discord: { enabled: !!(raw.discord || {}).enabled, text: str((raw.discord || {}).text, 900) || DISCORD_DEFAULT }
  };
}

const levelOf = badges => {
  const b = badges || [];
  if (b.includes('broadcaster')) return 4;
  if (b.includes('moderator')) return 3;
  if (b.includes('vip')) return 2;
  if (b.includes('subscriber') || b.includes('founder')) return 1;
  return 0;
};

class Bot extends EventEmitter {
  constructor() {
    super();
    this.lines = 0; this.cool = new Map(); this.q = []; this.sending = false;
    this.live = null; this.timerState = new Map(); this.lastSeenWrite = 0;
    this.ctx = { run: null, songs: null };
  }
  init(ctx) {
    this.ctx = ctx;
    setInterval(() => this.tick(), 20000);
  }
  conf() { return cfg.get().bot || clean({}); }
  account() { const c = cfg.get(); return { connected: !!c.botAccess, name: c.botUserName || '' }; }

  // ---- Conta do bot (login separado, "device code" como o da sua conta) ----
  async login() {
    const c = cfg.get();
    if (!c.twitchClientId) throw new Error('Informe o Client ID da Twitch nas configurações.');
    const r = await fetch('https://id.twitch.tv/oauth2/device', { method: 'POST', headers: FORM, body: new URLSearchParams({ client_id: c.twitchClientId, scopes: BOT_SCOPES.join(' ') }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.message || 'Falha ao iniciar o login do bot.');
    shell.openExternal(d.verification_uri);
    this.emit('login-code', d.user_code);
    const end = Date.now() + d.expires_in * 1000;
    while (Date.now() < end) {
      await new Promise(res => setTimeout(res, (d.interval || 5) * 1000));
      const t = await fetch('https://id.twitch.tv/oauth2/token', {
        method: 'POST', headers: FORM,
        body: new URLSearchParams({ client_id: c.twitchClientId, scopes: BOT_SCOPES.join(' '), device_code: d.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' })
      });
      const j = await t.json();
      if (t.ok) {
        this.saveTokens(j);
        const me = (await this.api('/users')).data[0];
        if (twitch.user && me.id === twitch.user.id) { this.logout(); throw new Error('Você entrou com a sua conta principal. Entre na conta do bot (use uma janela anônima do navegador).'); }
        cfg.set({ botUserId: me.id, botUserName: me.display_name });
        return me.display_name;
      }
      if (!/pending/i.test(j.message || '')) throw new Error(j.message || 'Login recusado.');
    }
    throw new Error('Tempo do login esgotado.');
  }
  logout() { cfg.set({ botAccess: '', botRefresh: '', botExpires: 0, botUserId: '', botUserName: '' }); }
  saveTokens(j) { cfg.set({ botAccess: j.access_token, botRefresh: j.refresh_token, botExpires: Date.now() + j.expires_in * 1000 - 60000 }); }
  async refresh() {
    const c = cfg.get();
    const r = await fetch('https://id.twitch.tv/oauth2/token', { method: 'POST', headers: FORM, body: new URLSearchParams({ client_id: c.twitchClientId, grant_type: 'refresh_token', refresh_token: c.botRefresh }) });
    const j = await r.json();
    if (!r.ok) { this.logout(); throw new Error('A sessão do bot expirou. Conecte a conta do bot de novo.'); }
    this.saveTokens(j);
  }
  async api(path, opts = {}, retry = true) {
    let c = cfg.get();
    if (c.botRefresh && Date.now() > c.botExpires) await this.refresh();
    c = cfg.get();
    const r = await fetch('https://api.twitch.tv/helix' + path, { ...opts, headers: { Authorization: 'Bearer ' + c.botAccess, 'Client-Id': c.twitchClientId, 'Content-Type': 'application/json' } });
    if (r.status === 401 && retry) { await this.refresh(); return this.api(path, opts, false); }
    const text = await r.text();
    let j = {};
    try { j = text ? JSON.parse(text) : {}; } catch {}
    if (!r.ok) throw new Error(j.message || 'Twitch API ' + r.status);
    return j;
  }
  // Deixa a conta do bot como moderadora do seu canal (menos limites de envio no chat).
  async makeMod() {
    const c = cfg.get();
    if (!c.botUserId) throw new Error('Conecte a conta do bot primeiro.');
    try { await twitch.api(`/moderation/moderators?broadcaster_id=${twitch.user.id}&user_id=${c.botUserId}`, { method: 'POST' }); }
    catch (e) {
      if (/already/i.test(e.message)) return 'O bot já é moderador.';
      if (/scope|permission/i.test(e.message)) e.message += ' Desconecte e conecte a Twitch de novo (Configurações) para liberar essa permissão.';
      throw e;
    }
    return 'Pronto, o bot agora é moderador do seu canal.';
  }

  // ---- Envio de mensagens ----
  // Com a conta do bot conectada a mensagem sai com o nome dele; senão sai pela sua conta (como era antes).
  // platform: onde responder ('twitch', 'kick', 'youtube'). Sem plataforma: na Twitch; sem Twitch, no Kick e no YouTube.
  say(text, platform) {
    text = str(text, 450).trim();
    if (!text) return Promise.resolve();
    if (platform === 'kick') return kick.say(text);
    if (platform === 'youtube') return ytchat.say(text);
    if (platform === 'tiktok') return Promise.resolve();   // o TikTok não deixa programas escreverem no chat
    if (!platform && !twitch.user) return Promise.all([kick.say(text), ytchat.say(text)]);
    if (!twitch.user) return Promise.resolve();
    if (!cfg.get().botAccess || !this.conf().enabled) return twitch.say(text);
    if (this.q.length >= 12) this.q.shift();
    return new Promise(res => { this.q.push({ text, res }); this.pump(); });
  }
  async pump() {
    if (this.sending) return;
    this.sending = true;
    while (this.q.length) {
      const { text, res } = this.q.shift();
      try {
        await this.api('/chat/messages', { method: 'POST', body: JSON.stringify({ broadcaster_id: twitch.user.id, sender_id: cfg.get().botUserId, message: text }) });
      } catch (e) { this.emit('error', 'Bot: ' + e.message); }
      res();
      await new Promise(r => setTimeout(r, 1300));   // respeita o limite de envio da Twitch
    }
    this.sending = false;
  }

  // ---- Variáveis das respostas ----
  fill(text, vars) {
    const s = this.ctx.songs, cur = s && s.current, nxt = s && s.peekNext && s.peekNext();
    const live = this.live || {};
    const up = live.startedAt ? Math.max(0, Date.now() - new Date(live.startedAt).getTime()) : 0;
    const h = Math.floor(up / 3600000), m = Math.floor(up % 3600000 / 60000);
    const all = {
      canal: twitch.user ? twitch.user.display_name : (cfg.get().kickUserName || cfg.get().kickChannel || cfg.get().ytChannel || ''), musica: cur ? cur.title : 'nenhuma música tocando',
      proxima: nxt ? nxt.title : 'nada na fila', fila: String(s ? s.queue.length : 0),
      uptime: live.live ? (h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`) : 'offline',
      titulo: live.title || '', jogo: live.game || '', viewers: String(live.viewers || 0), ...vars
    };
    return String(text).replace(/\{(\w+)\}/g, (x, k) => (k in all ? all[k] : x));
  }

  // ---- Chat ----
  onChat(m) {
    const b = this.conf();
    if (!b.enabled || !m || !m.text) return;
    const me = cfg.get().botUserId;
    if (me && m.userId === me) return;   // não responde às próprias mensagens
    this.lines++;
    const prefix = cfg.get().srPrefix || '!';
    if (!m.text.startsWith(prefix)) return;
    const [raw, ...args] = m.text.slice(prefix.length).trim().split(/\s+/);
    const name = cmdName(raw);
    if (!name || RESERVED.includes(name)) return;
    const level = levelOf(m.badges);
    const where = m.platform || 'twitch';
    const reply = t => this.say(`@${m.user} ${t}`, where);
    const ctl = CONTROLS[name];
    if (ctl) {
      if (!b.controls.enabled || b.controls.off.includes(name)) return;
      if (level < Math.max(PERMS.indexOf(b.controls.perm), PERMS.indexOf(ctl.min || 'todos'))) return;
      if (ctl.need && args.length < ctl.need) { reply(`use: ${ctl.usage}`); return; }
      const [action, params] = ctl.run(args);
      Promise.resolve().then(() => this.ctx.run(action, params))
        .then(msg => reply(typeof msg === 'string' && msg ? msg : 'feito.'))
        .catch(e => reply(e.message));
      return;
    }
    const c = b.commands.find(x => x.enabled && x.name === name);
    if (!c || !c.text) return;
    if (level < PERMS.indexOf(c.perm)) return;
    const now = Date.now(), last = this.cool.get(c.id) || 0;
    if (now - last < c.cooldown * 1000 && level < 3) return;   // moderadores ignoram a espera
    this.cool.set(c.id, now);
    c.uses = (c.uses || 0) + 1;
    cfg.set({ bot: { ...b, commands: b.commands.map(x => (x.id === c.id ? c : x)) } });
    const alvo = (args[0] || '').replace(/^@/, '') || m.user;
    this.say(this.fill(c.text, { user: m.user, alvo, args: args.join(' '), contagem: String(c.uses) }), where);
  }

  // ---- Eventos (follow, sub, raid...) ----
  onEvent(e) {
    const b = this.conf();
    if (!b.enabled || !e) return;
    const t = b.events[e.kind];
    if (!t || !t.on) return;
    this.say(this.fill(t.text, { user: e.user || '', detalhe: e.text || '', mensagem: e.message || '' }), e.platform || undefined);
  }

  // ---- Mensagens automáticas ----
  tick() {
    const b = this.conf();
    if (!b.enabled || !this.live || !this.live.live) return;
    const now = Date.now();
    for (const t of b.timers) {
      if (!t.enabled || !t.text) continue;
      let st = this.timerState.get(t.id);
      if (!st) { st = { at: now, lines: this.lines }; this.timerState.set(t.id, st); continue; }
      if (now - st.at < t.every * 60000) continue;
      if (this.lines - st.lines < t.lines) continue;   // chat parado: não manda
      st.at = now; st.lines = this.lines;
      this.say(this.fill(t.text, {}));
    }
  }

  // ---- Live no ar: guarda o estado e avisa no Discord ----
  // Cada transmissão da Twitch tem um horário de início próprio: o aviso sai uma vez por transmissão (mesmo que o GM seja aberto no meio dela).
  onLive(info) {
    this.live = info || { live: false };
    if (!this.live.live) return;
    const c = cfg.get(), b = this.conf();
    if (!b.discord.enabled || !c.discordWebhook) return;
    const sid = this.live.startedAt || '';
    if (!sid || c.discordLastStream === sid) return;
    if (this.discordRetry && Date.now() < this.discordRetry) return;
    cfg.set({ discordLastStream: sid, discordLastAt: Date.now() });
    this.announce().then(() => this.emit('info', 'Live avisada no Discord.')).catch(e => {
      cfg.set({ discordLastStream: '' });   // não deu certo: tenta de novo em 5 minutos
      this.discordRetry = Date.now() + 300000;
      this.emit('error', 'Discord: ' + e.message);
    });
  }
  async announce() {
    const c = cfg.get();
    if (!DISCORD_RE.test(c.discordWebhook || '')) throw new Error('O link do webhook do Discord não parece válido.');
    const live = this.live && this.live.live ? this.live : { live: true, title: 'Teste do GM Stream', game: '' };
    // link da live: Twitch; sem Twitch, o da plataforma que está ao vivo (Kick ou YouTube)
    const login = (twitch.user && twitch.user.login) || '';
    const kslug = String(c.kickChannel || '').trim().replace(/^.*kick\.com\//, '').replace(/[/?#].*$/, '');
    const ylink = /^https?:\/\//.test(c.youtubeLive || '') ? c.youtubeLive : c.youtubeLive ? `https://youtube.com/${String(c.youtubeLive).startsWith('@') ? c.youtubeLive : '@' + c.youtubeLive}/live` : '';
    const link = login ? `https://twitch.tv/${login}` : live.platform === 'youtube' ? ylink : kslug ? `https://kick.com/${kslug}` : ylink;
    const text = this.fill(this.conf().discord.text, { link, titulo: live.title || '' });
    const r = await fetch(c.discordWebhook, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.slice(0, 1900), username: 'GM Stream', allowed_mentions: { parse: ['everyone', 'roles'] } })
    });
    if (!r.ok) throw new Error('O Discord recusou a mensagem (código ' + r.status + '). Confira o link do webhook.');
    return 'Aviso enviado no Discord.';
  }
}

const bot = new Bot();
module.exports = bot;
module.exports.clean = clean;
module.exports.CONTROLS = CONTROLS;
module.exports.PERMS = PERMS;
module.exports.PERM_LABEL = PERM_LABEL;
module.exports.EVENT_KINDS = EVENT_KINDS;
module.exports.RESERVED = RESERVED;
module.exports.DISCORD_RE = DISCORD_RE;
module.exports.DISCORD_DEFAULT = DISCORD_DEFAULT;
module.exports.levelOf = levelOf;

const EventEmitter = require('events');
const WebSocket = require('ws');
const cfg = require('./config');

// Conexão pública (não oficial) que o próprio site do Kick usa para o chat. Pode mudar sem aviso.
// O Kick trocou a chave do Pusher em outubro de 2026 (a antiga dá erro 4001). O GM pergunta ao Kick qual é a chave atual e, se isso falhar, tenta as conhecidas.
const KNOWN = [{ key: '34bf7a0ff419a2a775b9', cluster: 'us2' }, { key: '32cbd69e4b950bf97679', cluster: 'us2' }];
const wsUrl = c => `wss://ws-${c.cluster}.pusher.com/app/${c.key}?protocol=7&client=js&version=8.4.0&flash=false`;
const find = (o, names, d = 0) => {   // procura um campo em qualquer nível da resposta
  if (!o || typeof o !== 'object' || d > 5) return '';
  for (const n of names) if (typeof o[n] === 'string' && o[n]) return o[n];
  for (const v of Object.values(o)) { const r = find(v, names, d + 1); if (r) return r; }
  return '';
};
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

// <kick>
const BADGE = { broadcaster: 'broadcaster', moderator: 'moderator', vip: 'vip', subscriber: 'subscriber', founder: 'subscriber', og: 'vip' };
function convert(event, raw) {
  let d;
  try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  if (!d) return null;
  if (event === 'App\\Events\\ChatMessageEvent') {
    const s = d.sender || {}, id = s.identity || {};
    const badges = (id.badges || []).map(b => BADGE[b.type]).filter(Boolean);
    const text = String(d.content || '').replace(/\[emote:\d+:([^\]]+)\]/g, '$1');
    return { chat: { platform: 'kick', id: String(d.id || ''), user: s.username || 'Anônimo', login: s.slug || s.username || '', userId: String(s.id || ''), text, color: /^#[0-9a-f]{6}$/i.test(id.color || '') ? id.color : '', badges } };
  }
  if (event === 'App\\Events\\SubscriptionEvent') return { event: { platform: 'kick', kind: 'sub', user: d.username || 'Anônimo', text: `se inscreveu${d.months > 1 ? ` (${d.months} meses)` : ''}`, data: d.months > 1 ? { resub: true, months: Number(d.months) } : {} } };
  if (event === 'App\\Events\\GiftedSubscriptionsEvent') {
    const n = Array.isArray(d.gifted_usernames) ? d.gifted_usernames.length : 1;
    return { event: { platform: 'kick', kind: 'gift', user: d.gifter_username || 'Anônimo', text: `presenteou ${n} sub(s)`, data: { amount: n } } };
  }
  return null;
}
// </kick>

class Kick extends EventEmitter {
  constructor() { super(); this.ws = null; this.timer = null; this.gen = 0; }
  disconnect() { this.gen++; clearTimeout(this.timer); if (this.ws) { try { this.ws.terminate(); } catch {} } this.ws = null; }

  async chatroomId() {
    const c = cfg.get();
    const manual = String(c.kickChatroomId || '').trim();
    if (/^\d+$/.test(manual)) return manual;
    const slug = String(c.kickChannel || '').trim().toLowerCase().replace(/^.*kick\.com\//, '').replace(/[/?#].*$/, '');
    if (!slug) return null;
    let j;
    try {
      const r = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`, { headers: { Accept: 'application/json', 'User-Agent': UA } });
      j = await r.json();
    } catch { throw new Error('Não consegui descobrir o chatroom do Kick automaticamente (o Kick costuma bloquear programas). Veja a ajuda do Kick para colocar o número do chatroom na mão.'); }
    const id = j && j.chatroom && j.chatroom.id;
    if (!id) throw new Error(`Canal "${slug}" não encontrado no Kick.`);
    return String(id);
  }

  // ---- Login oficial do Kick (só para o bot responder no chat) ----
  // App criado em kick.com/settings/developer: Client ID + Client Secret, endereço de retorno = redirectUri().
  // O Kick exige PKCE (S256) mesmo com o secret.
  redirectUri(port) { return `http://localhost:${port}/kick-callback`; }
  login(port) {
    const c = cfg.get();
    if (!c.kickClientId || !c.kickClientSecret) throw new Error('Preencha o Client ID e o Client Secret do app do Kick primeiro (Configurações > Kick).');
    const crypto = require('crypto');
    const b64 = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const verifier = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(16));
    const challenge = b64(crypto.createHash('sha256').update(verifier).digest());
    const redirect = this.redirectUri(port);
    this.pending = { verifier, state, redirect, at: Date.now() };
    const q = new URLSearchParams({ response_type: 'code', client_id: c.kickClientId, redirect_uri: redirect, scope: 'user:read chat:write', state, code_challenge: challenge, code_challenge_method: 'S256' });
    require('electron').shell.openExternal('https://id.kick.com/oauth/authorize?' + q);
  }
  async finishLogin(url) {
    const p = this.pending;
    if (!p || Date.now() - p.at > 10 * 60000) throw new Error('Esse login expirou. Clique de novo em "Conectar Kick" no GM.');
    if (url.searchParams.get('state') !== p.state) throw new Error('Login do Kick inválido (state diferente). Tente de novo pelo GM.');
    if (url.searchParams.get('error')) throw new Error('O Kick recusou: ' + (url.searchParams.get('error_description') || url.searchParams.get('error')));
    const code = url.searchParams.get('code');
    if (!code) throw new Error('O Kick não mandou o código de login.');
    this.pending = null;
    const c = cfg.get();
    await this.saveToken(await this.tokenCall({ grant_type: 'authorization_code', code, client_id: c.kickClientId, client_secret: c.kickClientSecret, redirect_uri: p.redirect, code_verifier: p.verifier }));
    const me = await this.api('/users');
    const u = me && me.data && me.data[0];
    if (!u) throw new Error('Não consegui ler a sua conta do Kick.');
    cfg.set({ kickUserId: String(u.user_id), kickUserName: u.name || '' });
    this.emit('login', u.name || '');
    return u.name || '';
  }
  async tokenCall(body) {
    const r = await fetch('https://id.kick.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body), signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error('O Kick recusou o login: ' + (j.error_description || j.message || j.error || r.status));
    return j;
  }
  saveToken(j) {
    const p = { kickAccess: j.access_token, kickExpires: Date.now() + (Number(j.expires_in) || 3600) * 1000 - 60000 };
    if (j.refresh_token) p.kickRefresh = j.refresh_token;   // o Kick troca o refresh a cada uso
    cfg.set(p);
  }
  logout() { cfg.set({ kickAccess: '', kickRefresh: '', kickExpires: 0, kickUserId: '', kickUserName: '' }); }
  loggedIn() { const c = cfg.get(); return !!(c.kickRefresh && c.kickUserId); }
  async token() {
    const c = cfg.get();
    if (!c.kickRefresh) throw new Error('Conecte a conta do Kick (Configurações > Kick) para o bot responder lá.');
    if (!c.kickAccess || Date.now() > (c.kickExpires || 0)) {
      try { this.saveToken(await this.tokenCall({ grant_type: 'refresh_token', refresh_token: c.kickRefresh, client_id: c.kickClientId, client_secret: c.kickClientSecret })); }
      catch (e) { this.logout(); throw new Error('O login do Kick expirou. Conecte de novo em Configurações > Kick.'); }
    }
    return cfg.get().kickAccess;
  }
  async api(path, opts = {}) {
    const r = await fetch('https://api.kick.com/public/v1' + path, { ...opts, headers: { Authorization: 'Bearer ' + await this.token(), Accept: 'application/json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }, signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Kick: ' + (j.message || r.status));
    return j;
  }
  // Fala no chat do Kick com a conta conectada (fila com 1 s entre mensagens).
  say(text) {
    text = String(text || '').trim().slice(0, 480);
    if (!text || !this.loggedIn()) return Promise.resolve(false);
    this.q = this.q || [];
    if (this.q.length >= 12) this.q.shift();
    return new Promise(res => { this.q.push({ text, res }); this.pump(); });
  }
  async pump() {
    if (this.sending) return;
    this.sending = true;
    while (this.q.length) {
      const { text, res } = this.q.shift();
      try { await this.api('/chat', { method: 'POST', body: JSON.stringify({ type: 'user', content: text, broadcaster_user_id: Number(cfg.get().kickUserId) }) }); res(true); }
      catch (e) { this.emit('error', e.message); res(false); }
      await new Promise(r => setTimeout(r, 1000));
    }
    this.sending = false;
  }

  // Espectadores ao vivo (API não oficial do Kick: pode ser bloqueada). null = offline.
  async viewerCount() {
    const slug = String(cfg.get().kickChannel || '').trim().toLowerCase().replace(/^.*kick\.com\//, '').replace(/[/?#].*$/, '');
    if (!slug) return null;
    const r = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`, { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(r.status === 403 ? 'o Kick bloqueou a consulta' : 'o Kick respondeu ' + r.status);
    const j = await r.json();
    const ls = j && j.livestream;
    const on = !!(ls && ls.is_live !== false);
    // guarda o estado da live (para o GM sem Twitch mostrar "Ao vivo" e o bot saber o título/categoria)
    this.info = on ? { live: true, platform: 'kick', title: ls.session_title || '', game: (ls.categories && ls.categories[0] && ls.categories[0].name) || '', startedAt: ls.start_time ? new Date(String(ls.start_time).replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(ls.start_time) ? '' : 'Z')).toISOString() : (ls.created_at || ''), viewers: Number(ls.viewer_count) || 0 } : { live: false };
    return on && ls.viewer_count != null ? Number(ls.viewer_count) : null;
  }

  async credentials() {   // lista de chaves para tentar, a mais provável primeiro
    const out = [];
    if (this.good) out.push(this.good);
    for (const body of [{ client: { id: require('crypto').randomUUID(), type: 'web' }, capabilities: { accepted_providers: [{ provider: 'pusher' }] } }, { provider: 'pusher' }]) {
      try {
        const r = await fetch('https://web.kick.com/api/v1/realtime/connection', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA, Origin: 'https://kick.com', Referer: 'https://kick.com/' }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000) });
        const j = await r.json();
        const key = find(j, ['app_key', 'appKey', 'key']), cluster = find(j, ['cluster']);
        if (/^[0-9a-f]{20}$/.test(key) && /^[a-z0-9-]{2,12}$/.test(cluster || 'us2')) { out.push({ key, cluster: cluster || 'us2' }); break; }
      } catch {}
    }
    for (const k of KNOWN) out.push(k);
    return out.filter((c, i) => out.findIndex(x => x.key === c.key && x.cluster === c.cluster) === i);
  }

  async connect() {
    this.disconnect();
    const gen = this.gen, c = cfg.get();
    if (!c.kickChannel && !c.kickChatroomId) { this.emit('status', 'off'); return; }
    this.emit('status', 'connecting');
    let id;
    try { id = await this.chatroomId(); } catch (e) { if (this.gen === gen) { this.emit('status', 'error'); this.emit('error', e.message); } return; }
    if (this.gen !== gen || !id) return;
    this.cands = await this.credentials();
    if (this.gen !== gen) return;
    this.open(id, gen, 0);
  }

  // Mostra o erro uma vez só (sem repetir a cada tentativa) e não fica tentando de novo quando o Kick recusa de vez.
  fail(msg, fatal, gen) {
    if (this.gen !== gen) return;
    this.emit('status', 'error', msg);
    if (this.lastErr !== msg || Date.now() - (this.lastErrAt || 0) > 120000) { this.lastErr = msg; this.lastErrAt = Date.now(); this.emit('error', msg); }
    if (fatal) { this.stop = true; try { this.ws && this.ws.terminate(); } catch {} }
  }

  open(id, gen, n = 0) {
    this.stop = false;
    const cred = this.cands[Math.min(n, this.cands.length - 1)];
    const ws = new WebSocket(wsUrl(cred));
    this.ws = ws;
    ws.on('message', raw => {
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (m.event === 'pusher:connection_established') ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { auth: '', channel: `chatrooms.${id}.v2` } }));
      else if (m.event === 'pusher_internal:subscription_succeeded') { this.good = cred; this.emit('status', 'connected'); }
      else if (m.event === 'pusher:ping') ws.send(JSON.stringify({ event: 'pusher:pong', data: {} }));
      else if (m.event === 'pusher:error') {
        let d = m.data; try { if (typeof d === 'string') d = JSON.parse(d); } catch {}
        const code = d && d.code, msg = d && d.message ? String(d.message).slice(0, 200) : '';
        if (code === 4001 && n + 1 < this.cands.length) {   // chave antiga: tenta a próxima
          this.stop = true; try { ws.terminate(); } catch {}
          return setTimeout(() => { if (this.gen === gen) this.open(id, gen, n + 1); }, 300);
        }
        this.good = null;
        this.fail(`O Kick recusou a conexão do chat (código ${code || '?'}${msg ? ': ' + msg : ''}). Id do chatroom usado: ${id}.`, code >= 4000 && code < 4100, gen);
      }
      else {
        const out = convert(m.event, m.data);
        if (out && out.chat) this.emit('chat', out.chat);
        if (out && out.event) this.emit('event', out.event);
      }
    });
    ws.on('error', e => this.fail('Falha de rede: ' + e.message, false, gen));
    ws.on('close', () => {
      if (this.gen !== gen || this.stop || this.ws !== ws) return;
      this.emit('status', 'reconnecting');
      this.timer = setTimeout(() => { if (this.gen === gen) this.open(id, gen, 0); }, 5000);
    });
  }
}
module.exports = new Kick();

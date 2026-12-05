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

  // Espectadores ao vivo (API não oficial do Kick: pode ser bloqueada). null = offline.
  async viewerCount() {
    const slug = String(cfg.get().kickChannel || '').trim().toLowerCase().replace(/^.*kick\.com\//, '').replace(/[/?#].*$/, '');
    if (!slug) return null;
    const r = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`, { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(r.status === 403 ? 'o Kick bloqueou a consulta' : 'o Kick respondeu ' + r.status);
    const j = await r.json();
    const ls = j && j.livestream;
    return ls && ls.is_live !== false && ls.viewer_count != null ? Number(ls.viewer_count) : null;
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

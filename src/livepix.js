// LivePix (API oficial): confere as doações recebidas e avisa o GM de cada uma nova.
// Autenticação "client credentials" (a sua própria conta), escopo messages:read. A API não manda aviso ao app: o GM pergunta de tempos em tempos.
const EventEmitter = require('events');
const cfg = require('./config');

const TOKEN_URL = 'https://oauth.livepix.gg/oauth2/token';
const API = 'https://api.livepix.gg/v2';
const EVERY = 15000;

class Livepix extends EventEmitter {
  constructor() { super(); this.timer = null; this.gen = 0; this.token = ''; this.exp = 0; this.seen = new Set(); this.primed = false; this.state = { state: 'off', detail: '' }; }

  setState(state, detail = '') {
    if (this.state.state === state && this.state.detail === detail) return;
    this.state = { state, detail };
    this.emit('status', this.state);
  }

  restart() {
    this.stop();
    const c = cfg.get();
    if (!c.srLivepix || !c.livepixClientId || !c.livepixClientSecret) { this.setState('off', c.srLivepix ? 'Preencha o ID e o segredo do LivePix.' : ''); return; }
    this.setState('connecting');
    const gen = ++this.gen;
    const loop = async () => {
      if (gen !== this.gen) return;
      let wait = EVERY;
      try { await this.poll(); this.setState('connected'); }
      catch (e) { this.setState('error', e.message); if (e.status === 429) wait = 60000; else if (e.fatal) return; }
      if (gen === this.gen) this.timer = setTimeout(loop, wait);
    };
    loop();
  }
  stop() { this.gen++; clearTimeout(this.timer); this.timer = null; this.token = ''; this.exp = 0; this.primed = false; this.seen.clear(); }

  async auth() {
    if (this.token && Date.now() < this.exp) return this.token;
    const c = cfg.get();
    const r = await fetch(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15000),
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: c.livepixClientId, client_secret: c.livepixClientSecret, scope: 'messages:read' }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) {
      const e = new Error(r.status === 401 || r.status === 400 ? 'O LivePix recusou o ID ou o segredo. Confira se copiou certo e se o aplicativo tem o escopo messages:read.' : (j.error_description || 'Não consegui entrar no LivePix (' + r.status + ').'));
      e.fatal = r.status === 400 || r.status === 401;
      throw e;
    }
    this.token = j.access_token; this.exp = Date.now() + Math.max(60, (j.expires_in || 3600) - 120) * 1000;   // reaproveita o token até perto de vencer
    return this.token;
  }

  async poll(retry = true) {
    const token = await this.auth();
    const r = await fetch(`${API}/messages?limit=20&page=1`, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (r.status === 401 && retry) { this.token = ''; return this.poll(false); }
    if (!r.ok) { const e = new Error(r.status === 429 ? 'O LivePix pediu para esperar um pouco (muitas consultas).' : 'O LivePix respondeu ' + r.status + '.'); e.status = r.status; throw e; }
    const j = await r.json();
    const list = (Array.isArray(j.data) ? j.data : []).filter(m => m && m.id).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    if (!this.primed) { list.forEach(m => this.seen.add(m.id)); this.primed = true; return; }   // a primeira consulta só marca o que já existia: não toca doações antigas
    for (const m of list) {
      if (this.seen.has(m.id)) continue;
      this.seen.add(m.id);
      this.emit('donation', { id: m.id, user: String(m.username || 'Anônimo').slice(0, 40), message: String(m.message || '').trim(), amount: Number(m.amount || 0) / 100, currency: String(m.currency || 'BRL'), flagged: !!m.flagged });
    }
    if (this.seen.size > 500) this.seen = new Set([...this.seen].slice(-200));
  }
}
module.exports = new Livepix();

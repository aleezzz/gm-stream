const EventEmitter = require('events');
const WebSocket = require('ws');
const { shell } = require('electron');
const cfg = require('./config');

const SCOPES = [
  'user:read:chat', 'user:write:chat', 'moderator:read:followers', 'channel:read:subscriptions',
  'bits:read', 'channel:read:redemptions', 'channel:manage:redemptions',
  'moderator:manage:banned_users', 'moderator:manage:chat_messages', 'moderator:manage:chat_settings', 'moderator:manage:shield_mode',
  'moderator:manage:announcements', 'moderator:manage:shoutouts', 'moderator:manage:warnings', 'channel:moderate',
  'channel:manage:moderators', 'channel:manage:vips', 'channel:manage:raids', 'channel:edit:commercial', 'clips:edit',
  'channel:manage:broadcast', 'channel:read:ads', 'channel:manage:ads', 'channel:manage:polls', 'channel:manage:predictions'
];
const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

class Twitch extends EventEmitter {
  constructor() { super(); this.user = null; this.ws = null; this.closed = false; }

  // Login por "device code": abre o navegador uma vez, sem precisar de servidor local nem client secret.
  async login() {
    const c = cfg.get();
    if (!c.twitchClientId) throw new Error('Informe o Client ID da Twitch nas configurações.');
    const r = await fetch('https://id.twitch.tv/oauth2/device', {
      method: 'POST', headers: FORM,
      body: new URLSearchParams({ client_id: c.twitchClientId, scopes: SCOPES.join(' ') })
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.message || 'Falha ao iniciar o login da Twitch.');
    shell.openExternal(d.verification_uri);
    this.emit('login-code', d.user_code);
    const end = Date.now() + d.expires_in * 1000;
    while (Date.now() < end) {
      await sleep((d.interval || 5) * 1000);
      const t = await fetch('https://id.twitch.tv/oauth2/token', {
        method: 'POST', headers: FORM,
        body: new URLSearchParams({
          client_id: c.twitchClientId, scopes: SCOPES.join(' '), device_code: d.device_code,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
        })
      });
      const j = await t.json();
      if (t.ok) { this.saveTokens(j); return this.connect(); }
      if (!/pending/i.test(j.message || '')) throw new Error(j.message || 'Login recusado.');
    }
    throw new Error('Tempo do login esgotado.');
  }

  saveTokens(j) {
    cfg.set({ twitchAccess: j.access_token, twitchRefresh: j.refresh_token, twitchExpires: Date.now() + j.expires_in * 1000 - 60000 });
  }

  async refresh() {
    const c = cfg.get();
    const r = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST', headers: FORM,
      body: new URLSearchParams({ client_id: c.twitchClientId, grant_type: 'refresh_token', refresh_token: c.twitchRefresh })
    });
    const j = await r.json();
    if (!r.ok) { this.logout(); throw new Error('Sessão da Twitch expirou. Conecte novamente.'); }
    this.saveTokens(j);
  }

  async api(path, opts = {}, retry = true) {
    let c = cfg.get();
    if (c.twitchRefresh && Date.now() > c.twitchExpires) await this.refresh();
    c = cfg.get();
    const r = await fetch('https://api.twitch.tv/helix' + path, {
      ...opts,
      headers: { Authorization: 'Bearer ' + c.twitchAccess, 'Client-Id': c.twitchClientId, 'Content-Type': 'application/json', ...opts.headers }
    });
    if (r.status === 401 && retry) { await this.refresh(); return this.api(path, opts, false); }
    const text = await r.text();
    let j = {};
    try { j = text ? JSON.parse(text) : {}; } catch {}
    if (!r.ok) throw new Error(j.message || 'Twitch API ' + r.status);
    return j;
  }

  async connect() {
    this.closed = false;
    const me = await this.api('/users');
    this.user = me.data[0];
    this.emit('status', 'connected', this.user.display_name);
    this.lastMsg = Date.now();
    clearInterval(this.watch);
    this.watch = setInterval(() => {   // a Twitch manda sinal a cada ~10 s; sem nada por 45 s a conexão morreu sem avisar
      if (!this.closed && this.ws && Date.now() - this.lastMsg > 45000) { this.emit('error', 'Conexão com a Twitch ficou parada. Reconectando...'); try { this.ws.terminate(); } catch {} this.lastMsg = Date.now(); }
    }, 15000);
    try { // avisa quando o login salvo ainda não tem as permissões novas
      const v = await (await fetch('https://id.twitch.tv/oauth2/validate', { headers: { Authorization: 'OAuth ' + cfg.get().twitchAccess } })).json();
      if (SCOPES.some(s => !(v.scopes || []).includes(s))) {
        this.emit('error', 'A Twitch precisa de novas permissões (Painel Twitch: anúncios, título, enquetes e palpites). Em Configurações, clique em Desconectar e depois em Conectar Twitch.');
      }
    } catch {}
    this.open('wss://eventsub.wss.twitch.tv/ws', false);
  }

  open(url, isReconnect) {
    const ws = new WebSocket(url);
    ws.isReconnect = isReconnect;
    ws.on('message', raw => { try { this.onMessage(ws, JSON.parse(raw)); } catch (e) { this.emit('error', e.message); } });
    ws.on('error', e => this.emit('error', 'EventSub: ' + e.message));
    ws.on('close', () => {
      if (this.ws !== ws || this.closed) return;
      this.emit('status', 'reconnecting');
      setTimeout(() => !this.closed && this.open('wss://eventsub.wss.twitch.tv/ws', false), 5000);
    });
    if (!this.ws) this.ws = ws;
  }

  onMessage(ws, m) {
    this.lastMsg = Date.now();
    const type = m.metadata.message_type;
    if (type === 'session_welcome') {
      if (ws.isReconnect) { const old = this.ws; this.ws = ws; if (old && old !== ws) old.close(); }
      else { this.ws = ws; this.subscribe(m.payload.session.id); }
    } else if (type === 'session_reconnect') {
      this.open(m.payload.session.reconnect_url, true);
    } else if (type === 'notification') {
      this.handle(m.metadata.subscription_type, m.payload.event);
    }
  }

  async subscribe(session) {
    const id = this.user.id;
    const b = { broadcaster_user_id: id };
    const subs = [
      ['channel.chat.message', '1', { ...b, user_id: id }],
      ['channel.follow', '2', { ...b, moderator_user_id: id }],
      ['channel.subscribe', '1', b],
      ['channel.subscription.gift', '1', b],
      ['channel.subscription.message', '1', b],
      ['channel.cheer', '1', b],
      ['channel.raid', '1', { to_broadcaster_user_id: id }],
      ['channel.chat.message_delete', '1', { ...b, user_id: id }],
      ['channel.chat.clear', '1', { ...b, user_id: id }],
      ['channel.chat.clear_user_messages', '1', { ...b, user_id: id }],
      ['channel.ban', '1', b],
      ['channel.unban', '1', b],
      ['channel.channel_points_custom_reward_redemption.add', '1', b]
    ];
    const results = [];
    for (const [type, version, condition] of subs) {
      try {
        await this.api('/eventsub/subscriptions', {
          method: 'POST',
          body: JSON.stringify({ type, version, condition, transport: { method: 'websocket', session_id: session } })
        });
        results.push({ type, ok: true });
      } catch (e) { results.push({ type, ok: false, error: e.message }); }
    }
    this.emit('subs', results);
  }

  handle(type, e) {
    const ev = (kind, user, text, message, data) => this.emit('event', { kind, user, text, message, data });   // data: números do evento (meses, bits...) para os alertas do GM
    switch (type) {
      case 'channel.chat.message':
        this.emit('chat', {
          id: e.message_id, user: e.chatter_user_name, login: e.chatter_user_login, userId: e.chatter_user_id,
          text: e.message.text, color: e.color,
          fragments: (e.message.fragments || []).map(f => (f.type === 'emote' && f.emote && /^[\w-]+$/.test(f.emote.id || '') ? { text: f.text, emote: f.emote.id } : { text: f.text })), badges: (e.badges || []).map(b => b.set_id)
        });
        break;
      case 'channel.follow': ev('follow', e.user_name, 'seguiu o canal', undefined, {}); break;
      case 'channel.subscribe':
        if (!e.is_gift) ev('sub', e.user_name, `se inscreveu (Tier ${parseInt(e.tier) / 1000})`, undefined, { tier: parseInt(e.tier) / 1000 || 1 });
        break;
      case 'channel.subscription.gift':
        ev('gift', e.is_anonymous ? 'Anônimo' : e.user_name, `presenteou ${e.total} sub(s)`, undefined, { amount: Number(e.total) || 1, tier: parseInt(e.tier) / 1000 || 1 }); break;
      case 'channel.subscription.message':
        ev('sub', e.user_name, `renovou a inscrição (${e.cumulative_months} meses)`, e.message && e.message.text, { resub: true, months: Number(e.cumulative_months) || 1, tier: parseInt(e.tier) / 1000 || 1 }); break;
      case 'channel.cheer':
        ev('bits', e.is_anonymous ? 'Anônimo' : e.user_name, `enviou ${e.bits} bits`, e.message, { amount: Number(e.bits) || 0 }); break;
      case 'channel.raid':
        ev('raid', e.from_broadcaster_user_name, `fez raid com ${e.viewers} pessoas`, undefined, { amount: Number(e.viewers) || 0 }); break;
      case 'channel.chat.message_delete': this.emit('chat-delete', { messageId: e.message_id, userId: e.target_user_id }); break;
      case 'channel.chat.clear_user_messages': this.emit('chat-delete', { userId: e.target_user_id }); break;
      case 'channel.chat.clear': this.emit('chat-clear'); break;
      case 'channel.ban': {
        const mins = e.ends_at && e.banned_at ? Math.max(1, Math.round((new Date(e.ends_at) - new Date(e.banned_at)) / 60000)) : 0;
        ev('mod', e.user_name, e.is_permanent ? `foi banido por ${e.moderator_user_name}` : `levou timeout de ${mins} min (${e.moderator_user_name})`, e.reason);
        break;
      }
      case 'channel.unban': ev('mod', e.user_name, `foi desbanido por ${e.moderator_user_name}`); break;
      case 'channel.channel_points_custom_reward_redemption.add':
        this.emit('redemption', {
          id: e.id, rewardId: e.reward.id, title: e.reward.title, cost: e.reward.cost,
          user: e.user_name, input: e.user_input, status: e.status
        });
        break;
    }
  }

  async isLive() {   // não precisa de permissão extra
    const r = await this.api('/streams?user_id=' + this.user.id);
    const s = r.data && r.data[0];
    return s ? { live: true, title: s.title, viewers: s.viewer_count, game: s.game_name || '', startedAt: s.started_at || '' } : { live: false };
  }

  // Cria o clipe (últimos segundos da live) e espera a Twitch terminar de processar para pegar o link.
  async createClip(duration) {
    let r;
    try { r = await this.api(`/clips?broadcaster_id=${this.user.id}&duration=${duration}`, { method: 'POST' }); }
    catch (e) {
      if (!/duration/i.test(e.message)) throw e;   // se a Twitch recusar a duração, cria com o padrão dela
      r = await this.api(`/clips?broadcaster_id=${this.user.id}`, { method: 'POST' });
    }
    const id = r.data[0].id;
    // A Twitch pede para conferir se o clipe existe (leva alguns segundos). Espera até ~25 s.
    for (let i = 0; i < 12; i++) {
      await new Promise(res => setTimeout(res, i < 2 ? 2000 : 2500));
      const c = await this.clipInfo(id);
      if (c) return { id, url: c.url, title: c.title, duration: c.duration, ready: true };
    }
    return { id, url: '', title: '', duration, ready: false };   // ainda processando (o GM continua conferindo em segundo plano)
  }

  // Diagnóstico: cria um clipe de teste e anota tudo o que a Twitch responde, para descobrir por que o clipe não aparece.
  async clipDiag(duration) {
    const out = [], log = t => out.push(t);
    const c = cfg.get();
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const raw = async (path, method = 'GET') => {
      const r = await fetch('https://api.twitch.tv/helix' + path, { method, headers: { Authorization: 'Bearer ' + cfg.get().twitchAccess, 'Client-Id': c.twitchClientId } });
      const text = await r.text();
      return { status: r.status, text, short: text.slice(0, 300) };
    };
    try {
      if (cfg.get().twitchRefresh && Date.now() > cfg.get().twitchExpires) await this.refresh();
      const v = await (await fetch('https://id.twitch.tv/oauth2/validate', { headers: { Authorization: 'OAuth ' + cfg.get().twitchAccess } })).json();
      log(`Conta: ${v.login || '?'} · permissão clips:edit: ${(v.scopes || []).includes('clips:edit') ? 'OK' : 'FALTA (desconecte e conecte a Twitch de novo)'}`);
      const st = await raw('/streams?user_id=' + this.user.id);
      let age = '';
      try { const d = JSON.parse(st.text).data[0]; if (d) age = ` · no ar há ${Math.round((Date.now() - new Date(d.started_at)) / 1000)} s · tipo: ${d.type} · jogo: ${d.game_name || '-'}`; else age = ' · A TWITCH DIZ QUE VOCÊ NÃO ESTÁ AO VIVO'; } catch (e) { age = ' · (não consegui ler a resposta)'; }
      log('Live: HTTP ' + st.status + age);
      // A transmissão atual está sendo guardada (VOD)? Sem isso a Twitch costuma não conseguir criar clipes.
      try {
        const vd = await raw(`/videos?user_id=${this.user.id}&type=archive&first=1`);
        const v0 = JSON.parse(vd.text).data[0];
        log(v0 ? `VOD (transmissão guardada) mais recente: criado há ${Math.round((Date.now() - new Date(v0.created_at)) / 60000)} min, duração ${v0.duration}` : 'VOD: NENHUMA transmissão guardada encontrada (verifique "Armazenar transmissões passadas" nas configurações de Stream)');
      } catch (e) { log('VOD: não consegui consultar (' + e.message + ')'); }
      for (const variant of [`&duration=${duration}`, '']) {
        log(`--- Criando clipe ${variant ? 'com duração ' + duration + ' s' : 'sem informar duração'} ---`);
        const r = await raw(`/clips?broadcaster_id=${this.user.id}${variant}`, 'POST');
        log(`POST /clips → HTTP ${r.status} ${r.short}`);
        let id = '';
        try { id = JSON.parse(r.text).data[0].id; } catch {}
        if (!id) continue;
        let found = false;
        for (let i = 1; i <= 8 && !found; i++) {
          await sleep(3000);
          const g = await raw('/clips?id=' + id);
          let n = 0; try { n = JSON.parse(g.text).data.length; } catch {}
          log(`  após ${i * 3} s: HTTP ${g.status}, ${n ? 'CLIPE ENCONTRADO' : 'ainda não existe'}`);
          found = n > 0;
        }
        if (found) { log('RESULTADO: o clipe foi criado' + (variant ? ' com duração.' : ' sem informar duração.')); return out; }
      }
      await sleep(20000);
      try {
        const since = new Date(Date.now() - 3 * 3600000).toISOString();
        const lst = await raw(`/clips?broadcaster_id=${this.user.id}&started_at=${encodeURIComponent(since)}&first=10`);
        const arr = JSON.parse(lst.text).data || [];
        log(`Clipes do seu canal nas últimas 3 h segundo a Twitch: ${arr.length}${arr.length ? ' → ' + arr.map(c => c.id.slice(0, 18)).join(', ') : ''}`);
      } catch (e) { log('Lista de clipes: erro ao consultar (' + e.message + ')'); }
      log('RESULTADO: a Twitch aceitou o pedido mas não criou o clipe em nenhuma tentativa.');
    } catch (e) { log('Erro: ' + e.message); }
    return out;
  }

  async clipInfo(id) {
    try { return (await this.api('/clips?id=' + encodeURIComponent(id))).data[0] || null; } catch { return null; }
  }

  async userByLogin(login) {
    login = String(login || '').replace(/^@/, '').trim().toLowerCase();
    if (!login) throw new Error('Informe o nome do usuário.');
    const r = await this.api('/users?login=' + encodeURIComponent(login));
    if (!r.data.length) throw new Error(`Usuário "${login}" não encontrado.`);
    return r.data[0];
  }

  // Todas as ações de moderação. Devolve uma frase de confirmação (ou os dados, no caso de "state").
  async mod(action, p = {}) {
    if (!this.user) throw new Error('Conecte a Twitch primeiro.');
    const me = this.user.id, q = `broadcaster_id=${me}&moderator_id=${me}`;
    const who = async () => (p.userId ? { id: p.userId, display_name: p.user || 'usuário' } : this.userByLogin(p.user));
    const body = o => JSON.stringify(o);
    const fmt = s => (s % 86400 === 0 ? `${s / 86400} dia(s)` : s % 3600 === 0 ? `${s / 3600} h` : s % 60 === 0 ? `${s / 60} min` : `${s} s`);
    try {
      switch (action) {
        case 'timeout': {
          const s = Math.round(Number(p.seconds) || 600);
          if (s < 1 || s > 1209600) throw new Error('O timeout vai de 1 segundo a 14 dias.');
          const u = await who();
          await this.api(`/moderation/bans?${q}`, { method: 'POST', body: body({ data: { user_id: u.id, duration: s, reason: p.reason || '' } }) });
          return `${u.display_name} ficou em timeout por ${fmt(s)}.`;
        }
        case 'ban': {
          const u = await who();
          await this.api(`/moderation/bans?${q}`, { method: 'POST', body: body({ data: { user_id: u.id, reason: p.reason || '' } }) });
          return `${u.display_name} foi banido.`;
        }
        case 'unban': {
          const u = await who();
          await this.api(`/moderation/bans?${q}&user_id=${u.id}`, { method: 'DELETE' });
          return `${u.display_name} foi desbanido.`;
        }
        case 'warn': {
          if (!p.reason) throw new Error('O aviso precisa de um motivo.');
          const u = await who();
          await this.api(`/moderation/warnings?${q}`, { method: 'POST', body: body({ data: { user_id: u.id, reason: p.reason } }) });
          return `Aviso enviado para ${u.display_name}.`;
        }
        case 'delete':
          if (!p.messageId) throw new Error('Informe o ID da mensagem.');
          await this.api(`/moderation/chat?${q}&message_id=${encodeURIComponent(p.messageId)}`, { method: 'DELETE' });
          return 'Mensagem apagada.';
        case 'clear':
          await this.api(`/moderation/chat?${q}`, { method: 'DELETE' });
          return 'Chat limpo.';
        case 'settings':
          await this.api(`/chat/settings?${q}`, { method: 'PATCH', body: body(p.settings) });
          return 'Modo do chat atualizado.';
        case 'state': {
          const settings = (await this.api(`/chat/settings?${q}`)).data[0];
          let shield = false;
          try { shield = (await this.api(`/moderation/shield_mode?${q}`)).data[0].is_active; } catch {}
          return { settings, shield };
        }
        case 'shield':
          await this.api(`/moderation/shield_mode?${q}`, { method: 'PUT', body: body({ is_active: !!p.active }) });
          return `Shield Mode ${p.active ? 'ativado' : 'desativado'}.`;
        case 'announce':
          if (!p.message) throw new Error('Digite o anúncio.');
          await this.api(`/chat/announcements?${q}`, { method: 'POST', body: body({ message: String(p.message).slice(0, 500), color: p.color || 'primary' }) });
          return 'Anúncio enviado.';
        case 'shoutout': {
          const u = await who();
          await this.api(`/chat/shoutouts?from_broadcaster_id=${me}&to_broadcaster_id=${u.id}&moderator_id=${me}`, { method: 'POST' });
          return `Shoutout enviado para ${u.display_name}.`;
        }
        case 'raid': {
          const u = await who();
          await this.api(`/raids?from_broadcaster_id=${me}&to_broadcaster_id=${u.id}`, { method: 'POST' });
          return `Raid para ${u.display_name} iniciado. Acontece em cerca de 90 segundos, a menos que você cancele.`;
        }
        case 'unraid':
          await this.api(`/raids?broadcaster_id=${me}`, { method: 'DELETE' });
          return 'Raid cancelado.';
        case 'mod': case 'unmod': case 'vip': case 'unvip': {
          const u = await who();
          const path = action.endsWith('mod') ? '/moderation/moderators' : '/channels/vips';
          await this.api(`${path}?broadcaster_id=${me}&user_id=${u.id}`, { method: action.startsWith('un') ? 'DELETE' : 'POST' });
          return `${u.display_name}: ${{ mod: 'agora é moderador', unmod: 'não é mais moderador', vip: 'agora é VIP', unvip: 'não é mais VIP' }[action]}.`;
        }
        case 'commercial': {
          const len = Math.round(Number(p.seconds) || 30);
          if (![30, 60, 90, 120, 150, 180].includes(len)) throw new Error('O comercial dura 30, 60, 90, 120, 150 ou 180 segundos.');
          await this.api('/channels/commercial', { method: 'POST', body: body({ broadcaster_id: me, length: len }) });
          return `Comercial de ${len} segundos iniciado.`;
        }
      }
    } catch (e) {
      if (/scope|permission/i.test(e.message)) e.message += ' Desconecte e conecte a Twitch de novo (Configurações) para liberar as permissões de moderação.';
      throw e;
    }
    throw new Error('Ação desconhecida: ' + action);
  }

  say(text) {
    if (!this.user) return Promise.resolve();
    return this.api('/chat/messages', {
      method: 'POST',
      body: JSON.stringify({ broadcaster_id: this.user.id, sender_id: this.user.id, message: String(text).slice(0, 480) })
    }).catch(e => this.emit('error', 'Chat: ' + e.message));
  }

  setRedemption(rewardId, id, status) {
    return this.api(`/channel_points/custom_rewards/redemptions?id=${id}&broadcaster_id=${this.user.id}&reward_id=${rewardId}`, {
      method: 'PATCH', body: JSON.stringify({ status })
    });
  }

  rewardBody(o) {
    const b = { title: o.title, cost: o.cost, prompt: o.prompt || '', is_user_input_required: !!o.input, is_enabled: true, is_global_cooldown_enabled: o.cooldown > 0 };
    if (o.cooldown > 0) b.global_cooldown_seconds = o.cooldown;
    return b;
  }
  async createReward(o) {
    const r = await this.api(`/channel_points/custom_rewards?broadcaster_id=${this.user.id}`, { method: 'POST', body: JSON.stringify(this.rewardBody(o)) });
    return r.data[0].id;
  }
  updateReward(id, o) {
    return this.api(`/channel_points/custom_rewards?broadcaster_id=${this.user.id}&id=${id}`, { method: 'PATCH', body: JSON.stringify(this.rewardBody(o)) });
  }
  async listRewards() {   // todas as recompensas do canal; 'mine' = criadas por este app
    const b = `broadcaster_id=${this.user.id}`;
    const all = (await this.api(`/channel_points/custom_rewards?${b}`)).data;
    const mine = new Set((await this.api(`/channel_points/custom_rewards?${b}&only_manageable_rewards=true`)).data.map(r => r.id));
    return all.map(r => ({ id: r.id, title: r.title, cost: r.cost, input: !!r.is_user_input_required, mine: mine.has(r.id) }));
  }
  deleteReward(id) {
    return this.api(`/channel_points/custom_rewards?broadcaster_id=${this.user.id}&id=${id}`, { method: 'DELETE' });
  }

  // ---- Painel Twitch: anúncios, título/categoria, marcador, enquetes e palpites ----
  async channel(action, p = {}) {
    if (!this.user) throw new Error('Conecte a Twitch primeiro.');
    const me = this.user.id, body = o => JSON.stringify(o);
    const when = v => { if (v == null || v === '') return 0; const n = Number(v); return Number.isFinite(n) && n > 0 ? (n < 1e12 ? n * 1000 : n) : (Date.parse(v) || 0); };
    try {
      switch (action) {
        case 'info': {
          const c = (await this.api(`/channels?broadcaster_id=${me}`)).data[0] || {};
          return { title: c.title || '', gameId: c.game_id || '', gameName: c.game_name || '', tags: c.tags || [] };
        }
        case 'update': {
          const b = {};
          if (p.title != null) { const t = String(p.title).trim(); if (!t) throw new Error('O título não pode ficar vazio.'); b.title = t.slice(0, 140); }
          if (p.gameId != null) b.game_id = String(p.gameId);
          if (Array.isArray(p.tags)) b.tags = p.tags.map(t => String(t).replace(/[^\p{L}\p{N}]/gu, '').slice(0, 25)).filter(Boolean).slice(0, 10);
          await this.api(`/channels?broadcaster_id=${me}`, { method: 'PATCH', body: body(b) });
          return 'Canal atualizado.';
        }
        case 'categories': {
          const q = String(p.query || '').trim();
          if (q.length < 2) return [];
          return ((await this.api(`/search/categories?first=8&query=${encodeURIComponent(q)}`)).data || [])
            .map(g => ({ id: g.id, name: g.name, art: /^https:\/\/static-cdn\.jtvnw\.net\//.test(g.box_art_url || '') ? g.box_art_url.replace('{width}', '52').replace('{height}', '72').replace(/-\d+x\d+\./, '-52x72.') : '' }));
        }
        case 'marker': {
          const d = String(p.description || '').slice(0, 140);
          const m = (await this.api('/streams/markers', { method: 'POST', body: body(d ? { user_id: me, description: d } : { user_id: me }) })).data[0] || {};
          const s = Number(m.position_seconds) || 0, hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
          return `Marcador criado em ${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} da live.`;
        }
        case 'ads': {
          const a = (await this.api(`/channels/ads?broadcaster_id=${me}`)).data[0] || {};
          return { nextAt: when(a.next_ad_at), lastAt: when(a.last_ad_at), duration: Number(a.duration) || 0, prerollFree: Number(a.preroll_free_time) || 0, snoozes: Number(a.snooze_count) || 0, snoozeRefreshAt: when(a.snooze_refresh_at) };
        }
        case 'snooze': {
          const a = (await this.api(`/channels/ads/schedule/snooze?broadcaster_id=${me}`, { method: 'POST' })).data[0] || {};
          return { nextAt: when(a.next_ad_at), snoozes: Number(a.snooze_count) || 0, snoozeRefreshAt: when(a.snooze_refresh_at) };
        }
        case 'poll': {
          const x = ((await this.api(`/polls?broadcaster_id=${me}&first=1`)).data || [])[0];
          return x ? { id: x.id, title: x.title, status: x.status, duration: x.duration, startedAt: Date.parse(x.started_at) || 0, choices: (x.choices || []).map(c => ({ id: c.id, title: c.title, votes: c.votes || 0 })) } : null;
        }
        case 'poll-start': {
          const title = String(p.title || '').trim(), choices = (p.choices || []).map(c => String(c).trim()).filter(Boolean);
          if (!title) throw new Error('Escreva a pergunta da enquete.');
          if (choices.length < 2 || choices.length > 5) throw new Error('A enquete precisa de 2 a 5 opções.');
          const duration = Math.min(1800, Math.max(15, Math.round(Number(p.duration) || 120)));
          await this.api('/polls', { method: 'POST', body: body({ broadcaster_id: me, title: title.slice(0, 60), choices: choices.map(t => ({ title: t.slice(0, 25) })), duration }) });
          return 'Enquete iniciada.';
        }
        case 'poll-end':
          await this.api('/polls', { method: 'PATCH', body: body({ broadcaster_id: me, id: p.id, status: p.hide ? 'ARCHIVED' : 'TERMINATED' }) });
          return p.hide ? 'Enquete encerrada e escondida.' : 'Enquete encerrada. O resultado fica na tela do chat por alguns instantes.';
        case 'prediction': {
          const x = ((await this.api(`/predictions?broadcaster_id=${me}&first=1`)).data || [])[0];
          return x ? { id: x.id, title: x.title, status: x.status, window: x.prediction_window, createdAt: Date.parse(x.created_at) || 0, winner: x.winning_outcome_id || '', outcomes: (x.outcomes || []).map(o => ({ id: o.id, title: o.title, users: o.users || 0, points: o.channel_points || 0 })) } : null;
        }
        case 'prediction-start': {
          const title = String(p.title || '').trim(), outcomes = (p.outcomes || []).map(c => String(c).trim()).filter(Boolean);
          if (!title) throw new Error('Escreva a pergunta do palpite.');
          if (outcomes.length < 2 || outcomes.length > 10) throw new Error('O palpite precisa de 2 a 10 resultados.');
          const win = Math.min(1800, Math.max(30, Math.round(Number(p.window) || 120)));
          await this.api('/predictions', { method: 'POST', body: body({ broadcaster_id: me, title: title.slice(0, 45), outcomes: outcomes.map(t => ({ title: t.slice(0, 25) })), prediction_window: win }) });
          return 'Palpite aberto.';
        }
        case 'prediction-lock':
          await this.api('/predictions', { method: 'PATCH', body: body({ broadcaster_id: me, id: p.id, status: 'LOCKED' }) });
          return 'Palpites fechados. Agora escolha o resultado certo.';
        case 'prediction-resolve':
          if (!p.outcomeId) throw new Error('Escolha o resultado certo.');
          await this.api('/predictions', { method: 'PATCH', body: body({ broadcaster_id: me, id: p.id, status: 'RESOLVED', winning_outcome_id: p.outcomeId }) });
          return 'Resultado definido. Os pontos foram entregues a quem acertou.';
        case 'prediction-cancel':
          await this.api('/predictions', { method: 'PATCH', body: body({ broadcaster_id: me, id: p.id, status: 'CANCELED' }) });
          return 'Palpite cancelado. Os pontos voltaram para todo mundo.';
      }
    } catch (e) {
      if (/scope|permission|missing/i.test(e.message)) e.message += ' Em Configurações, clique em Desconectar e depois em Conectar Twitch para liberar as permissões do Painel Twitch.';
      else if (/affiliate|partner/i.test(e.message)) e.message = 'A Twitch só libera isso para canais Afiliados ou Parceiros.';
      else if (/no ads|not live|offline|must be live/i.test(e.message)) e.message += ' (precisa estar ao vivo)';
      throw e;
    }
    throw new Error('Ação desconhecida: ' + action);
  }

  logout() {
    this.closed = true;
    clearInterval(this.watch);
    cfg.set({ twitchAccess: '', twitchRefresh: '', twitchExpires: 0 });
    if (this.ws) this.ws.close();
    this.ws = null; this.user = null;
    this.emit('status', 'disconnected');
  }
}
module.exports = new Twitch();

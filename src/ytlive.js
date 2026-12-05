// Abertura de live no YouTube pelo GM: login Google por código (sem servidor local) e criação da transmissão pela API oficial.
const EventEmitter = require('events');
const fs = require('fs');
const { shell } = require('electron');
const cfg = require('./config');

const API = 'https://www.googleapis.com/youtube/v3';
const SCOPE = 'https://www.googleapis.com/auth/youtube';
const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CATEGORIES = { '20': 'Jogos', '24': 'Entretenimento', '22': 'Pessoas e blogs', '10': 'Música', '27': 'Educação', '28': 'Ciência e tecnologia', '23': 'Comédia', '26': 'Como fazer e estilo', '17': 'Esportes', '25': 'Notícias e política' };

const two = n => String(n).padStart(2, '0');
// {data} vira 21/11 e {ano} vira 2026 no título e na descrição.
function fill(text, d = new Date()) {
  return String(text || '').replace(/\{data\}/gi, `${two(d.getDate())}/${two(d.getMonth() + 1)}`).replace(/\{ano\}/gi, String(d.getFullYear()));
}

// Valida e normaliza um modelo vindo da tela.
function cleanPreset(p) {
  p = p && typeof p === 'object' ? p : {};
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const tags = (Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(','))
    .map(t => String(t).trim().replace(/[<>]/g, '')).filter(Boolean).slice(0, 30);
  while (tags.join(',').length > 480) tags.pop();   // a API aceita cerca de 500 caracteres no total
  return {
    name: str(p.name, 60).trim() || 'Modelo',
    title: str(p.title, 100).replace(/[<>]/g, ''),
    description: str(p.description, 5000).replace(/[<>]/g, ''),
    category: CATEGORIES[p.category] ? p.category : '20',
    tags,
    privacy: ['public', 'unlisted', 'private'].includes(p.privacy) ? p.privacy : 'public',
    latency: ['normal', 'low', 'ultraLow'].includes(p.latency) ? p.latency : 'low',
    dvr: p.dvr !== false,
    autoStart: p.autoStart !== false,
    autoStop: p.autoStop !== false,
    thumb: str(p.thumb, 500),
    useInChat: !!p.useInChat
  };
}

class YtLive extends EventEmitter {
  async login() {
    const c = cfg.get();
    if (!c.ytClientId || !c.ytClientSecret) throw new Error('Preencha o ID do cliente e o segredo do Google primeiro.');
    const r = await fetch('https://oauth2.googleapis.com/device/code', { method: 'POST', headers: FORM, body: new URLSearchParams({ client_id: c.ytClientId, scope: SCOPE }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error_description || d.error || 'O Google recusou iniciar o login.');
    shell.openExternal(d.verification_url || 'https://www.google.com/device');
    this.emit('code', d.user_code);
    const end = Date.now() + d.expires_in * 1000;
    let wait = (d.interval || 5) * 1000;
    while (Date.now() < end) {
      await sleep(wait);
      const t = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: FORM, body: new URLSearchParams({
        client_id: c.ytClientId, client_secret: c.ytClientSecret, device_code: d.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }) });
      const j = await t.json();
      if (t.ok) { this.save(j); return this.channel(); }
      if (j.error === 'slow_down') wait += 5000;
      else if (j.error !== 'authorization_pending') throw new Error(j.error === 'access_denied' ? 'Login recusado.' : (j.error_description || j.error || 'Falha no login.'));
    }
    throw new Error('Tempo do login esgotado.');
  }
  save(j) {
    const p = { ytAccess: j.access_token, ytExpires: Date.now() + (j.expires_in || 3600) * 1000 - 60000 };
    if (j.refresh_token) p.ytRefresh = j.refresh_token;
    cfg.set(p);
  }
  logout() { cfg.set({ ytAccess: '', ytRefresh: '', ytExpires: 0, ytChannel: '' }); }
  async refresh() {
    const c = cfg.get();
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: FORM, body: new URLSearchParams({
      client_id: c.ytClientId, client_secret: c.ytClientSecret, refresh_token: c.ytRefresh, grant_type: 'refresh_token' }) });
    const j = await r.json();
    if (!r.ok) { this.logout(); throw new Error('O login do Google expirou. Conecte de novo.' + (j.error === 'invalid_grant' ? ' (Se isso se repetir a cada 7 dias, publique o app no Google Cloud, em Tela de permissão OAuth.)' : '')); }
    this.save(j);
  }
  async token() {
    let c = cfg.get();
    if (!c.ytRefresh) throw new Error('Conecte sua conta do Google primeiro.');
    if (!c.ytAccess || Date.now() > c.ytExpires) await this.refresh();
    return cfg.get().ytAccess;
  }
  async call(path, opts = {}, retry = true) {
    const url = path.startsWith('http') ? path : API + path;
    const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + await this.token(), ...(opts.body && typeof opts.body === 'string' ? { 'Content-Type': 'application/json' } : {}), ...opts.headers }, signal: AbortSignal.timeout(30000) });
    if (r.status === 401 && retry) { await this.refresh(); return this.call(path, opts, false); }
    const text = await r.text(); let j = {};
    try { j = text ? JSON.parse(text) : {}; } catch {}
    if (!r.ok) throw new Error(explain(j, r.status));
    return j;
  }
  async channel() {
    const j = await this.call('/channels?part=snippet&mine=true');
    const it = j.items && j.items[0];
    if (!it) throw new Error('Essa conta do Google não tem canal do YouTube.');
    cfg.set({ ytChannel: it.snippet.title });
    return it.snippet.title;
  }
  // Usa a chave de transmissão que você já tem no OBS (a primeira da lista), para não trocar nada lá.
  async stream() {
    const j = await this.call('/liveStreams?part=id,snippet,cdn,status&mine=true&maxResults=10');
    const list = j.items || [];
    if (!list.length) throw new Error('Seu canal não tem uma chave de transmissão. Abra o YouTube Studio > Transmitir ao vivo uma vez para ativar a transmissão (pode levar até 24 horas na primeira vez).');
    return list.find(s => s.cdn && s.cdn.resolution === 'variable') || list[0];
  }
  async create(preset, o = {}) {
    const p = cleanPreset(preset);
    const now = new Date();
    const title = fill(p.title, now).slice(0, 100).trim();
    if (!title) throw new Error('Escreva um título para a live.');
    const description = fill(p.description, now);
    let start = new Date(Date.now() + 60000);
    if (o.start) { const d = new Date(o.start); if (isNaN(d)) throw new Error('Data de agendamento inválida.'); if (d.getTime() > Date.now()) start = d; }
    let thumb = null;
    if (p.thumb) {   // confere a miniatura antes de criar qualquer coisa no YouTube
      const st = fs.existsSync(p.thumb) && fs.statSync(p.thumb);
      if (!st) throw new Error('A miniatura escolhida não foi encontrada. Escolha de novo.');
      if (st.size > 2 * 1024 * 1024) throw new Error('A miniatura passa de 2 MB. O YouTube só aceita até 2 MB.');
      const ext = p.thumb.toLowerCase().match(/\.(png|jpe?g)$/);
      if (!ext) throw new Error('A miniatura precisa ser PNG ou JPG.');
      thumb = { buf: fs.readFileSync(p.thumb), type: ext[1] === 'png' ? 'image/png' : 'image/jpeg' };
    }
    const stream = await this.stream();
    const b = await this.call('/liveBroadcasts?part=snippet,status,contentDetails', { method: 'POST', body: JSON.stringify({
      snippet: { title, description, scheduledStartTime: start.toISOString() },
      status: { privacyStatus: p.privacy, selfDeclaredMadeForKids: false },
      contentDetails: { enableAutoStart: p.autoStart, enableAutoStop: p.autoStop, enableDvr: p.dvr, latencyPreference: p.latency, enableClosedCaptions: false, monitorStream: { enableMonitorStream: false } }
    }) });
    const warnings = [];
    try { await this.call(`/liveBroadcasts/bind?part=id,contentDetails&id=${b.id}&streamId=${stream.id}`, { method: 'POST' }); }
    catch (e) { warnings.push('Não consegui ligar a transmissão à sua chave: ' + e.message); }
    try {   // categoria, tags e idioma ficam no vídeo da transmissão
      await this.call('/videos?part=snippet', { method: 'PUT', body: JSON.stringify({ id: b.id, snippet: { title, description, categoryId: p.category, tags: p.tags, defaultLanguage: 'pt', defaultAudioLanguage: 'pt' } }) });
    } catch (e) { warnings.push('Categoria e tags não foram aplicadas: ' + e.message); }
    if (thumb) {
      try { await this.call(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${b.id}&uploadType=media`, { method: 'POST', body: thumb.buf, headers: { 'Content-Type': thumb.type } }); }
      catch (e) { warnings.push('Miniatura não aplicada: ' + e.message); }
    }
    if (p.useInChat) cfg.set({ youtubeLive: 'https://www.youtube.com/watch?v=' + b.id });
    return { id: b.id, title, privacy: p.privacy, start: start.toISOString(), autoStart: p.autoStart, watchUrl: 'https://www.youtube.com/watch?v=' + b.id, studioUrl: 'https://studio.youtube.com/video/' + b.id + '/livestreaming', warnings };
  }
}

function explain(j, status) {
  const e = j && j.error, reason = e && e.errors && e.errors[0] && e.errors[0].reason;
  const map = {
    liveStreamingNotEnabled: 'O seu canal ainda não está habilitado para transmitir ao vivo. Ative em YouTube Studio > Transmitir ao vivo (a verificação por celular pode levar até 24 horas).',
    quotaExceeded: 'O limite diário da API do YouTube acabou. Tente de novo amanhã.',
    insufficientPermissions: 'Falta permissão. Desconecte e conecte o Google de novo.',
    forbidden: 'O YouTube recusou. Confira se a conta é a dona do canal e se a API está ativada no Google Cloud.',
    accessNotConfigured: 'A "YouTube Data API v3" não está ativada no seu projeto do Google Cloud.',
    invalidTitle: 'O título não é aceito pelo YouTube.',
    invalidDescription: 'A descrição não é aceita pelo YouTube.',
    liveBroadcastScheduledStartTimeRequired: 'O horário de início é obrigatório.',
    userRequestsExceedRateLimit: 'Muitas tentativas seguidas. Espere um pouco.',
    channelNotVerified: 'Para usar miniatura própria, verifique seu canal por celular no YouTube.'
  };
  return map[reason] || (e && e.message) || 'YouTube API ' + status;
}

module.exports = new YtLive();
module.exports.fill = fill;
module.exports.cleanPreset = cleanPreset;
module.exports.CATEGORIES = CATEGORIES;

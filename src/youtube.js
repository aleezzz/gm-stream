const EventEmitter = require('events');
const cfg = require('./config');

const API = 'https://www.googleapis.com/youtube/v3';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// <ytparse>
// Aceita: link do vídeo da live, id do vídeo (11 caracteres), @canal ou link do canal.
function parseTarget(s) {
  s = String(s || '').trim();
  if (!s) return null;
  if (/^[\w-]{11}$/.test(s)) return { video: s };
  if (/^@[\w.-]+$/.test(s)) return { handle: s };
  let u;
  try { u = new URL(/^https?:/i.test(s) ? s : 'https://' + s); } catch { return null; }
  const host = u.hostname.replace(/^(www|m)\./, '');
  if (host === 'youtu.be') { const v = u.pathname.slice(1).split('/')[0]; return /^[\w-]{11}$/.test(v) ? { video: v } : null; }
  if (host === 'youtube.com') {
    const v = u.searchParams.get('v');
    if (v && /^[\w-]{11}$/.test(v)) return { video: v };
    const m = u.pathname.match(/^\/(?:live|embed|shorts)\/([\w-]{11})/);
    if (m) return { video: m[1] };
    const h = u.pathname.match(/^\/(@[\w.-]+)/);
    if (h) return { handle: h[1] };
    const c = u.pathname.match(/^\/channel\/(UC[\w-]{20,})/);
    if (c) return { channelId: c[1] };
  }
  return null;
}
// </ytparse>

// <ytmsg>
function convert(it) {
  const sn = it.snippet || {}, a = it.authorDetails || {};
  const user = a.displayName || 'Anônimo';
  if (sn.type === 'textMessageEvent') {
    const badges = [];
    if (a.isChatOwner) badges.push('broadcaster');
    if (a.isChatModerator) badges.push('moderator');
    if (a.isChatSponsor) badges.push('subscriber');
    return { chat: { platform: 'youtube', id: it.id, user, login: a.channelId || '', userId: a.channelId || '', text: sn.displayMessage || '', color: '', badges } };
  }
  if (sn.type === 'superChatEvent' && sn.superChatDetails) {
    const d = sn.superChatDetails;
    return { event: { platform: 'youtube', kind: 'donation', user, text: `enviou um Super Chat de ${d.amountDisplayString || ''}`.trim(), message: d.userComment || '', data: { amount: d.amountDisplayString || '' } } };
  }
  if (sn.type === 'superStickerEvent' && sn.superStickerDetails) {
    return { event: { platform: 'youtube', kind: 'donation', user, text: `enviou um Super Sticker de ${sn.superStickerDetails.amountDisplayString || ''}`.trim(), data: { amount: sn.superStickerDetails.amountDisplayString || '' } } };
  }
  if (sn.type === 'newSponsorEvent') return { event: { platform: 'youtube', kind: 'sub', user, text: 'virou membro do canal', data: {} } };
  return null;
}
// </ytmsg>

class YouTube extends EventEmitter {
  constructor() { super(); this.gen = 0; }
  disconnect() { this.gen++; this.videoId = ''; this.liveChatId = ''; this.info = { live: false }; }

  async get(path, params) {
    const q = new URLSearchParams({ ...params, key: cfg.get().youtubeApiKey });
    let r;
    try { r = await fetch(`${API}${path}?${q}`); } catch { const e = new Error('Sem conexão com o YouTube.'); e.transient = true; throw e; }
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    const reason = (j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || '';
    const e = new Error(
      reason === 'quotaExceeded' || reason === 'dailyLimitExceeded' ? 'A cota diária da API do YouTube acabou. Ela renova à meia-noite (horário do Pacífico).'
      : reason === 'liveChatEnded' ? 'A live do YouTube terminou.'
      : reason === 'liveChatNotFound' ? 'Chat ao vivo do YouTube não encontrado.'
      : /keyInvalid|badRequest/.test(reason) ? 'Chave da API do YouTube inválida. Confira se ela foi copiada inteira e se a YouTube Data API v3 está ativada.'
      : (j.error && j.error.message) || 'Erro do YouTube ' + r.status);
    e.fatal = r.status < 500 && r.status !== 429;
    e.transient = !e.fatal;
    throw e;
  }

  async resolveChatId(t) {
    let videoId = t.video;
    if (!videoId) {
      let channelId = t.channelId;
      if (!channelId) {
        const c = await this.get('/channels', { part: 'id', forHandle: t.handle });
        channelId = c.items && c.items[0] && c.items[0].id;
        if (!channelId) throw Object.assign(new Error(`Canal ${t.handle} não encontrado no YouTube.`), { fatal: true });
      }
      const s = await this.get('/search', { part: 'id', channelId, type: 'video', eventType: 'live', maxResults: 1 });   // custa 100 da cota, só 1 vez por conexão
      videoId = s.items && s.items[0] && s.items[0].id && s.items[0].id.videoId;
      if (!videoId) throw Object.assign(new Error('Nenhuma live ativa nesse canal do YouTube agora. Quando começar, clique em Reconectar.'), { fatal: true });
    }
    this.videoId = videoId;
    const v = await this.get('/videos', { part: 'liveStreamingDetails', id: videoId });
    const id = v.items && v.items[0] && v.items[0].liveStreamingDetails && v.items[0].liveStreamingDetails.activeLiveChatId;
    if (!id) throw Object.assign(new Error('Esse vídeo não tem chat ao vivo ativo (a live acabou ou o chat está desligado).'), { fatal: true });
    return id;
  }

  // Quantas pessoas assistem agora (1 unidade da cota por consulta). null se não há live ou ela acabou.
  // Guarda também o estado da live (this.info) para o GM sem Twitch.
  async viewerCount() {
    if (!this.videoId || !cfg.get().youtubeApiKey) { this.info = { live: false }; return null; }
    const v = await this.get('/videos', { part: 'liveStreamingDetails,snippet', id: this.videoId });
    const it = v.items && v.items[0], d = it && it.liveStreamingDetails;
    if (!d || d.actualEndTime || !d.actualStartTime) { this.info = { live: false }; return null; }
    const n = d.concurrentViewers != null ? Number(d.concurrentViewers) : null;
    this.info = { live: true, platform: 'youtube', title: (it.snippet && it.snippet.title) || '', game: '', startedAt: d.actualStartTime, viewers: n || 0 };
    return n;
  }
  // Fala no chat da live com a conta Google conectada em "Live no YouTube" (precisa da live aberta).
  canSay() { const c = cfg.get(); return !!(c.ytRefresh && this.liveChatId); }
  async say(text) {
    text = String(text || '').trim().slice(0, 200);
    if (!text || !this.canSay()) return false;
    try {
      await require('./ytlive').call('/liveChat/messages?part=snippet', { method: 'POST', body: JSON.stringify({ snippet: { liveChatId: this.liveChatId, type: 'textMessageEvent', textMessageDetails: { messageText: text } } }) });
      return true;
    } catch (e) { this.emit('error', 'não consegui responder no chat: ' + e.message); return false; }
  }

  async connect() {
    this.disconnect();
    const gen = this.gen;
    const c = cfg.get();
    const target = parseTarget(c.youtubeLive);
    if (!c.youtubeApiKey || !c.youtubeLive) { this.emit('status', 'off'); return; }
    if (!target) { this.emit('status', 'error'); this.emit('error', 'Link do YouTube não reconhecido. Use o link da live, ou @seucanal.'); return; }
    this.emit('status', 'connecting');
    const started = Date.now();
    try {
      const liveChatId = await this.resolveChatId(target);
      this.liveChatId = liveChatId;
      let token = '', announced = false;
      while (this.gen === gen) {
        let j;
        try { j = await this.get('/liveChat/messages', { liveChatId, part: 'snippet,authorDetails', pageToken: token, maxResults: 200 }); }
        catch (e) {
          if (e.fatal) throw e;
          if (this.gen === gen) this.emit('status', 'reconnecting');
          await sleep(15000);
          continue;
        }
        if (this.gen !== gen) return;
        if (!announced) { announced = true; this.emit('status', 'connected'); }
        token = j.nextPageToken || '';
        for (const it of j.items || []) {
          if (Date.parse((it.snippet || {}).publishedAt) < started - 5000) continue;   // ignora o histórico antigo
          const m = convert(it);
          if (m && m.chat) this.emit('chat', m.chat);
          if (m && m.event) this.emit('event', m.event);
        }
        await sleep(Math.max(10000, j.pollingIntervalMillis || 0));   // 10 s no mínimo: poupa a cota diária
      }
    } catch (e) {
      if (this.gen !== gen) return;
      this.emit('status', 'error');
      this.emit('error', e.message);
    }
  }
}
module.exports = new YouTube();

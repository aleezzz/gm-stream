const { app, BrowserWindow, ipcMain, shell, dialog, globalShortcut } = require('electron');
const fs = require('fs');
const path = require('path');
const userDir = path.join(app.getPath('appData'), 'GM Stream');
const oldDir = path.join(app.getPath('appData'), 'Live Hub');
try { // traz configurações, logins e mídia da versão antiga, quando o app ainda se chamava Live Hub
  if (!fs.existsSync(path.join(userDir, 'config.json')) && fs.existsSync(path.join(oldDir, 'config.json'))) fs.cpSync(oldDir, userDir, { recursive: true });
} catch {}
app.setPath('userData', userDir);
const cfg = require('./config');
const twitch = require('./twitch');
const streamlabs = require('./streamlabs');
const streamelements = require('./streamelements');
const spotify = require('./spotify');
const songs = require('./songrequest');
const overlay = require('./overlay');
const yt = require('./ytplayer');
const commands = require('./commands');
const bot = require('./bot');
const triggers = require('./triggers');
const remote = require('./remote');
const obs = require('./obs');
const crypto = require('crypto');
const playlists = require('./playlists');
const ytchat = require('./youtube');
const kick = require('./kick');
const tiktok = require('./tiktok');

let win;
const status = { twitch: { state: 'disconnected' }, streamlabs: { state: 'disconnected' }, streamelements: { state: 'disconnected' }, spotify: { state: 'disconnected' }, youtube: { state: 'off' }, kick: { state: 'off' }, tiktok: { state: 'off' } };
let loaded = false;
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');
const backlog = []; // guarda mensagens enviadas antes da janela terminar de carregar
const summary = require('./summary');
const gmAlerts = require('./gmalerts');
const lastEv = require('./lastevents');
const STUDIO_THEMES = require('./overlay/stthemes');
const tts = require('./tts');
const obscam = require('./obscam');
const chatbox = require('./overlay/chatbox');
const transitions = require('./overlay/transitions');
// transição efetiva ao entrar numa cena: a da cena, senão a geral
function sceneTransition(c, scene) {
  const t = transitions.norm((scene && scene.transition) || c.sceneTransition || transitions.DEF);
  return { ...t, videoUrl: t.type === 'stinger' && t.video ? mediaUrl(t.video) : '' };
}
const obsfx = require('./obsfx');
const voicemodel = require('./voicemodel');
// Chat na tela (camada Chat): a mensagem vai ao overlay já com os emotes trocados por imagens
function chatForOverlay(m) {
  const map = cfg.get().chatEmotes !== false ? emotes.map || {} : {};
  const parts = [];
  const words = t => String(t || '').split(/(\s+)/).forEach(w => {
    const e = Object.prototype.hasOwnProperty.call(map, w) ? map[w] : null;
    if (e && e.u) parts.push({ e: e.u, n: w }); else if (w) parts.push({ t: w });
  });
  if (cfg.get().chatEmotes !== false && Array.isArray(m.fragments) && m.fragments.length) {
    for (const f of m.fragments) {
      if (f.emote && /^[\w-]+$/.test(f.emote)) parts.push({ e: `https://static-cdn.jtvnw.net/emoticons/v2/${f.emote}/default/dark/2.0`, n: f.text });
      else words(f.text);
    }
  } else words(m.text);
  return { type: 'chat', id: m.id, user: m.user, login: m.login, userId: m.userId, color: m.color, platform: m.platform || 'twitch', text: m.text, parts: parts.slice(0, 200) };
}
const remoteRecent = [];   // últimas mensagens do chat, para o celular abrir já com o chat preenchido
function remoteChat(d) {
  if (!d || !d.text) return;
  const m = { user: String(d.user || '').slice(0, 40), color: /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : '', platform: d.platform || 'twitch', text: String(d.text).slice(0, 500), at: Date.now() };
  remoteRecent.push(m); if (remoteRecent.length > 60) remoteRecent.shift();
  remote.push('chat', { m });
}
const send = (ch, d) => {
  if (ch === 'event') summary.event(d); else if (ch === 'chat') summary.chat(d);   // o Resumo da live conta tudo o que passa por aqui
  if (ch === 'event') { try { gmAlerts.onEvent(d); } catch (e) { console.error('[Alertas]', e.message); } }   // alertas do próprio GM
  if (ch === 'event') { try { lastEv.onEvent(d); } catch (e) { console.error('[Últimos eventos]', e.message); } }   // overlay de últimos eventos
  if (ch === 'chat') { try { overlay.broadcast(chatForOverlay(d)); } catch {} remoteChat(d); }
  else if (ch === 'chat-delete') overlay.broadcast({ type: 'chat-delete', messageId: d && d.messageId, userId: d && d.userId });
  else if (ch === 'chat-clear') overlay.broadcast({ type: 'chat-clear' });
  if (!win || win.isDestroyed()) return;
  if (!loaded) backlog.push([ch, d]); else win.webContents.send(ch, d);
};
// essential: serviços marcados como "essencial" em Configurações (aparecem sempre no topo, verde ou vermelho)
const ESS = ['twitch', 'streamlabs', 'streamelements', 'youtube', 'kick', 'tiktok', 'spotify'];
const essentialList = () => { const c = cfg.get(); return ESS.filter(k => c['ess_' + k]); };
const pushStatus = () => { status.spotify.state = spotify.loggedIn() ? 'connected' : 'disconnected'; send('status', { ...status, essential: essentialList() }); };
const notify = (msg, kind = 'error') => send('toast', { msg, kind });
const withTime = e => ({ ...e, time: Date.now() });

// Ícone do app: no instalado vem de fora do pacote (resources/icon.ico), que o Windows lê sem problema;
// no modo pasta (npm start) vem de src/renderer.
function iconFile() {   // caminho real do .ico (fora do pacote .asar, que o Windows não consegue ler)
  const names = process.platform === 'win32' ? ['icon.ico', 'icon.png'] : ['icon.png'];
  const dirs = [process.resourcesPath, path.join(__dirname, 'renderer')].filter(d => d && !/\.asar/i.test(d));
  for (const d of dirs) for (const n of names) { const f = path.join(d, n); try { if (fs.existsSync(f)) return f; } catch {} }
  return '';
}
function appIcon() {
  const { nativeImage } = require('electron');
  const f = iconFile();
  if (f) { try { const img = nativeImage.createFromPath(f); if (!img.isEmpty()) return img; } catch {} }
  try { const img = nativeImage.createFromPath(path.join(__dirname, 'renderer', 'icon.png')); if (!img.isEmpty()) return img; } catch {}
  return undefined;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 860, minWidth: 760, minHeight: 480, backgroundColor: '#17181d', title: 'GM Stream', icon: appIcon(),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, webviewTag: true, backgroundThrottling: false }   // sem pausar com a janela minimizada (comandos de voz)
  });
  win.removeMenu();
  const ic = appIcon(); if (ic) win.setIcon(ic);
  const ico = iconFile();
  // Diz ao Windows, de forma explícita, qual é o ícone da barra de tarefas (evita voltar ao ícone do Electron ao reabrir)
  if (process.platform === 'win32' && ico.endsWith('.ico')) { try { win.setAppDetails({ appId: AUMID, appIconPath: ico, appIconIndex: 0 }); } catch {} }
  win.on('show', () => { const i = appIcon(); if (i && !win.isDestroyed()) win.setIcon(i); });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('closed', () => { if (voiceWin && !voiceWin.isDestroyed()) voiceWin.destroy(); });   // a janela escondida da voz não segura o app aberto
  // Painéis de link: páginas da web dentro do GM. Libera a exibição em moldura (o site pode proibir) só para o que está dentro do app,
  // e impede que uma dessas páginas leve a janela do GM para outro endereço ou abra janelas.
  win.webContents.session.webRequest.onHeadersReceived({ urls: ['http://*/*', 'https://*/*'] }, (d, cb) => {
    const h = d.responseHeaders || {};
    if (d.resourceType === 'subFrame' && win && !win.isDestroyed() && d.webContentsId === win.webContents.id) {
      for (const k of Object.keys(h)) {
        const lk = k.toLowerCase();
        if (lk === 'x-frame-options') delete h[k];
        else if (lk === 'content-security-policy') h[k] = h[k].map(v => String(v).replace(/(^|;)\s*frame-ancestors[^;]*/gi, '$1'));
      }
    }
    cb({ responseHeaders: h });
  });
  // Painéis de link usam <webview>: a página abre como site de verdade (login, cookies e janelas de entrada com Twitch funcionam e ficam salvos).
  win.webContents.on('will-attach-webview', (e, prefs, params) => {
    if (!/^https?:\/\//i.test(params.src || '')) return e.preventDefault();
    delete prefs.preload; delete prefs.preloadURL;
    prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.sandbox = true; prefs.webSecurity = true;
    params.partition = 'persist:gmlinks';
  });
  win.webContents.on('did-attach-webview', (e, contents) => {
    contents.setUserAgent(contents.getUserAgent().replace(/\s?Electron\/\S+/i, '').replace(/\s?gm-stream\/\S+/i, ''));   // alguns sites de login recusam "Electron"
    contents.setWindowOpenHandler(({ url }) => /^https?:\/\//i.test(url)
      ? { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 740, autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true } } }
      : { action: 'deny' });
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('did-finish-load', () => {
    loaded = true;
    backlog.splice(0).forEach(([c, d]) => win.webContents.send(c, d));
    pushStatus(); send('songs', songs.state());
  });
}

// ---- Twitch ----
twitch.on('status', (state, detail) => { status.twitch = { state, detail }; pushStatus(); if (state === 'connected') setTimeout(pollLive, 1000); });
twitch.on('error', m => notify(m));
twitch.on('subs', r => send('subs', r));
twitch.on('login-code', code => notify(`Autorize no navegador. Código: ${code}`, 'info'));
twitch.on('event', e => { send('event', withTime(e)); bot.onEvent(e); });
twitch.on('redemption', r => {
  if (triggers.onRedemption(r)) return;   // ações na tela ligadas a um resgate
  if (r.rewardId && r.rewardId === cfg.get().srRewardId) {
    // O app finaliza esse resgate sozinho, então ele não entra na lista de pendentes.
    send('event', withTime({ kind: 'music', user: r.user, text: 'pediu uma música por resgate', message: r.input }));
    handleRewardSong(r);
  } else if ((cfg.get().rewards || []).some(x => x.id === r.rewardId)) handleMediaReward(r);
  else send('redemption', withTime(r));
});
twitch.on('chat-delete', d => send('chat-delete', d));
twitch.on('chat-clear', () => send('chat-clear'));
const emotes = require('./emotes');
emotes.on('ready', (n, problems) => { send('emotes'); if (problems.length) notify('Emotes: ' + problems.join('; ')); });
twitch.on('status', st => { if (st === 'connected' && twitch.user) emotes.load(twitch.user.id).catch(() => {}); });
// Chat de qualquer plataforma (Twitch, Kick, YouTube, TikTok): Ações na tela, comandos do GM e do bot.
// A resposta volta para a mesma plataforma (m.platform; sem plataforma = Twitch).
function onAnyChat(m) { if (triggers.onChat(m)) return; handleCommand(m); bot.onChat(m); }
twitch.on('chat', m => { send('chat', m); onAnyChat(m); });
bot.on('error', m => notify(m));
bot.on('info', m => notify(m, 'info'));
bot.on('login-code', code => notify(`Entre na conta do BOT no navegador e autorize. Código: ${code}`, 'info'));

// ---- Streamlabs ----
streamlabs.on('status', s => { status.streamlabs = { state: s }; pushStatus(); });
streamlabs.on('event', e => send('event', withTime({ ...e, via: 'streamlabs' })));   // via: o alerta desse evento já é do streamlabs

// ---- StreamElements ----
streamelements.on('status', s => { status.streamelements = { state: s }; pushStatus(); });
streamelements.on('event', e => send('event', withTime({ ...e, via: 'streamelements' })));   // via: o alerta desse evento já é do streamelements
streamelements.on('problem', m => notify(m));
// Chats de outras plataformas (só leitura): entram no mesmo painel de chat, com etiqueta da plataforma
const PLATFORMS = { youtube: [ytchat, 'YouTube'], kick: [kick, 'Kick'], tiktok: [tiktok, 'TikTok'] };
for (const [key, [mod, label]] of Object.entries(PLATFORMS)) {
  mod.on('status', (state, detail) => { status[key] = { state, detail }; pushStatus(); });
  mod.on('chat', m => { send('chat', m); try { onAnyChat(m); } catch (e) { console.error('[chat ' + key + ']', e.message); } });
  mod.on('event', e => send('event', withTime(e)));
  mod.on('error', m => notify(`${label}: ${m.replace(new RegExp('^' + label + ':\\s*'), '')}`));
}
const PLAT_KEYS = { youtube: ['youtubeApiKey', 'youtubeLive'], kick: ['kickChannel', 'kickChatroomId'], tiktok: ['tiktokUser'] };
const connectPlatforms = only => Object.entries(PLATFORMS).forEach(([k, [mod]]) => { if (!only || only.includes(k)) mod.connect().catch(e => notify(`${k}: ${e.message}`)); });

// ---- Song request ----
// Capa pequena da música: miniatura do YouTube (pelo id do vídeo) ou capa do álbum no Spotify
function thumbOf(it) {
  if (it.src === 'spotify') return /^https:\/\/i\.scdn\.co\//.test(it.image || '') ? it.image : '';
  const m = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/)([\w-]{11})/.exec(it.url || '') || (/^[\w-]{11}$/.test(it.id || '') ? [0, it.id] : null);
  return m ? `https://i.ytimg.com/vi/${m[1]}/mqdefault.jpg` : '';
}
function nowMsg() {   // o que o overlay precisa: música, tempo, quem pediu e a próxima
  const cur = songs.current, nx = songs.peekNext();
  return {
    type: 'nowplaying', title: cur ? cur.title : '', user: cur ? cur.user : '', fromPlaylist: !!(cur && cur.fromPlaylist),
    duration: cur ? cur.durationSec || 0 : 0, pos: cur ? songs.position() : 0, paused: songs.paused, src: cur ? cur.src : '',
    thumb: cur ? thumbOf(cur) : '',
    next: nx ? { title: nx.title, user: nx.user, fromPlaylist: !!nx.fromPlaylist } : null
  };
}
songs.on('update', () => { send('songs', songs.state()); overlay.broadcast(nowMsg()); });
setInterval(() => { if (songs.current) overlay.broadcast(nowMsg()); }, 10000);   // mantém o relógio do overlay certinho
// pedidos do chat podem ser guardados direto na playlist escolhida
songs.on('added', (item, origin) => {
  const s = playlists.settings();
  if (origin === 'panel' || !s.saveRequests || !s.active || !playlists.find(s.active)) return;
  try { if (playlists.add(s.active, { ...item, by: item.user })) send('playlists', playlists.state()); } catch (e) { notify(e.message); }
});
songs.on('error', m => notify(m));
songs.on('now', item => summary.song(item));
songs.on('now', item => send('event', withTime({ kind: 'music', user: item.user, text: `tocando agora: ${item.title}` })));

// ---- Recompensas com imagem e som no OBS ----
const mediaUrl = f => (f ? `${overlay.base()}/media/${encodeURIComponent(f)}` : null);
// ---- Alertas do GM (follow, sub, re-sub, presente, bits, raid, Super Chat) ----
gmAlerts.init({
  getConf: () => cfg.get().gmAlerts,
  broadcast: p => overlay.broadcast(p), clients: () => overlay.count(),
  mediaUrl, ttsUrl: f => `${overlay.base()}/tts/${encodeURIComponent(f)}`,
  speak: (text, o) => tts.speak(text, o),
  notify: (m, k) => notify(m, k)
});
gmAlerts.on('state', st => send('gmalerts-state', st));
// ---- Últimos eventos (overlay com o último seguidor, sub, bits...) ----
lastEv.init(app.getPath('userData'));
lastEv.on('update', d => { overlay.broadcast({ type: 'lastev', data: d }); send('lastev', d); });
overlay.broadcast({ type: 'lastev', data: lastEv.state() });   // fica guardado: o OBS recebe ao conectar
function overlayPayload(rw, user, input) {
  const text = (rw.text || '').replace(/\{user\}/g, user).replace(/\{reward\}/g, rw.title).replace(/\{input\}/g, input || '');
  return { type: 'alert', image: mediaUrl(rw.image), sound: mediaUrl(rw.sound), duration: rw.duration || 6, volume: rw.volume == null ? 80 : rw.volume, text };
}
async function handleMediaReward(r) {
  const rw = cfg.get().rewards.find(x => x.id === r.rewardId);
  const n = overlay.broadcast(overlayPayload(rw, r.user, r.input));
  if (!n) notify('O OBS não está conectado ao GM Stream agora. A mídia fica guardada por 2 minutos e aparece assim que ele conectar.', 'info');
  const trace = `OBS conectados: ${n} | imagem/som da recompensa: ${rw.image || rw.sound ? 'sim' : 'não'}`;
  send('event', withTime({ kind: 'reward', user: r.user, text: `resgatou ${rw.title}`, message: trace }));
  if (!rw.image && !rw.sound && !rw.text) notify(`"${rw.title}" foi resgatada, mas não tem imagem, som nem texto para mostrar.`, 'info');
  if (rw.external) send('redemption', withTime(r));   // a Twitch só deixa o app dono da recompensa concluí-la: conclua na fila
  else await twitch.setRedemption(r.rewardId, r.id, 'FULFILLED').catch(e => notify(e.message));
}

async function handleRewardSong(r) {
  if (cfg.get().srDonationOnly) {
    await twitch.setRedemption(r.rewardId, r.id, 'CANCELED').catch(() => {});
    bot.say(`@${r.user} os pedidos de música agora são só por doação no LivePix. Seus pontos foram devolvidos.`);
    return;
  }
  try {
    const { item } = await songs.add(r.input, r.user, true);
    await twitch.setRedemption(r.rewardId, r.id, 'FULFILLED').catch(e => notify(e.message));
    bot.say(`@${r.user} sua música entrou na fila: ${item.title}`);
  } catch (e) {
    await twitch.setRedemption(r.rewardId, r.id, 'CANCELED').catch(() => {}); // devolve os pontos
    bot.say(`@${r.user} ${e.message} Seus pontos foram devolvidos.`);
  }
}

async function handleCommand(m) {
  const c = cfg.get();
  if (!m.text.startsWith(c.srPrefix)) return;
  const [cmd, ...rest] = m.text.slice(c.srPrefix.length).trim().split(/\s+/);
  const mod = m.badges.includes('broadcaster') || m.badges.includes('moderator');
  const say = t => bot.say(`@${m.user} ${t}`, m.platform || 'twitch');
  switch (cmd.toLowerCase()) {
    case 'sr': case 'pedir': case 'songrequest':
      if (!c.srChatEnabled) return;
      if (c.srDonationOnly && !m.badges.includes('broadcaster')) { say('os pedidos de música agora são só por doação no LivePix: escreva o nome da música na mensagem da doação.'); return; }
      try {
        const { item, position } = await songs.add(rest.join(' '), m.user, m.badges.includes('broadcaster'));
        say(position ? `adicionada na posição ${position}: ${item.title}` : `tocando agora: ${item.title}`);
      } catch (e) { say(e.message); }
      break;
    case 'clip':
      if (mod && c.clipChatCmd) makeClip('chat', m.user, url => say(`clipe pronto: ${url}`)).then(r => { if (r.ready) say(`clipe criado: ${r.url}`); else say('clipe criado, a Twitch ainda está processando. Aviso quando o link estiver pronto.'); }).catch(e => say(e.message));
      break;
    case 'skip': case 'pular': if (mod) songs.skip(); break;
    case 'remover': { const i = songs.removeLast(m.user); say(i ? `removida: ${i.title}` : 'você não tem músicas na fila.'); break; }
    case 'musica': case 'song': {
      const cur = songs.current;
      say(cur ? `tocando: ${cur.title} (pedida por ${cur.user})` : 'nenhuma música tocando.');
      break;
    }
    case 'fila': case 'queue': {
      const q = songs.queue;
      say(q.length ? `próximas (${q.length}): ` + q.slice(0, 3).map((i, n) => `${n + 1}. ${i.title}`).join(' | ') : 'a fila está vazia.');
      break;
    }
  }
}

// ---- IPC ----
const handle = (name, fn) => ipcMain.handle(name, async (_, ...a) => {
  try { return { ok: true, data: await fn(...a) }; } catch (e) { return { ok: false, error: e.message }; }
});
const hidden = ['obsPassword', 'botAccess', 'botRefresh', 'botExpires', 'twitchAccess', 'twitchRefresh', 'twitchExpires', 'spotifyAccess', 'spotifyRefresh', 'spotifyExpires', 'ytClientSecret', 'ytAccess', 'ytRefresh', 'ytExpires', 'kickAccess', 'kickRefresh', 'kickExpires'];
const EDITABLE = ['kickClientId', 'kickClientSecret', 'livePlatforms', 'ess_twitch', 'ess_streamlabs', 'ess_streamelements', 'ess_youtube', 'ess_kick', 'ess_tiktok', 'ess_spotify', 'summaryAutoOpen', 'summaryDiscord', 'srFastMode', 'mediaKeys', 'chatEmotes', 'setupDone', 'viewersShow', 'srLivepix', 'srLivepixMin', 'srDonationOnly', 'livepixClientId', 'livepixClientSecret', 'clipDuration', 'clipHotkey', 'clipAnnounce', 'clipChatCmd', 'twitchClientId', 'spotifyClientId', 'streamlabsToken', 'streamelementsToken', 'youtubeApiKey', 'youtubeLive', 'kickChannel', 'kickChatroomId', 'tiktokUser', 'srProvider', 'srOnly', 'srPrefix', 'srMaxPerUser', 'srMaxMinutes', 'chatEmotes', 'srChatEnabled', 'srRewardCost', 'blacklist'];

handle('cfg:get', () => { const c = { ...cfg.get() }; hidden.forEach(k => delete c[k]); return c; });
handle('cfg:set', patch => {
  const p = {};
  EDITABLE.forEach(k => { if (k in patch) p[k] = patch[k]; });
  const before = { ...cfg.get() };
  cfg.set(p);
  const changed = Object.keys(PLAT_KEYS).filter(n => PLAT_KEYS[n].some(k => k in p && String(p[k]) !== String(before[k] || '')));
  if (changed.length) connectPlatforms(changed);
  if (['mediaKeys'].some(k => k in p)) registerClipKey();
  if (['clipHotkey'].some(k => k in p) && !registerClipKey()) notify('Atalho do clipe inválido ou já usado por outro programa. Ex.: CommandOrControl+Alt+C');
  streamlabs.connect();
  streamelements.connect();
  if ('srFastMode' in p) yt.player.setFast(!!p.srFastMode);
  if (ESS.some(k => 'ess_' + k in p)) pushStatus();
  if (['srLivepix', 'livepixClientId', 'livepixClientSecret'].some(k => k in p)) livepix.restart();
});
// Login do Kick (para o bot responder no chat do Kick). O retorno do navegador cai no servidor local do GM.
const kickPage = (ok, msg) => `<!doctype html><meta charset="utf-8"><title>GM Stream</title><body style="font:18px system-ui;background:#17181d;color:#e8e6e1;display:grid;place-items:center;height:90vh"><div style="text-align:center"><h2 style="color:${ok ? '#5fd39a' : '#ee6b6e'}">${ok ? 'Kick conectado!' : 'Não deu certo'}</h2><p>${String(msg).replace(/[<>&]/g, '')}</p><p>Pode fechar esta aba e voltar para o GM Stream.</p></div>`;
overlay.route('/kick-callback', (req, res, url) => {
  kick.finishLogin(url).then(name => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(kickPage(true, `Conta: ${name}. O bot do GM já pode responder no chat do Kick.`)); notify(`Kick conectado (${name}). O bot já responde no chat do Kick.`, 'ok'); send('kick-login', kickView()); })
    .catch(e => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(kickPage(false, e.message)); notify(e.message); });
});
const kickView = () => ({ loggedIn: kick.loggedIn(), name: cfg.get().kickUserName || '', redirect: kick.redirectUri(overlay.port()) });
handle('kick:view', () => kickView());
handle('kick:login', () => { kick.login(overlay.port()); return kickView(); });
handle('kick:logout', () => { kick.logout(); return kickView(); });
handle('platform:reconnect', name => { if (!PLATFORMS[name]) throw new Error('Plataforma desconhecida.'); connectPlatforms([name]); });
handle('twitch:login', () => twitch.login());
handle('twitch:logout', () => twitch.logout());
handle('twitch:say', t => (String(t).startsWith('/') ? commands.run(twitch, String(t)) : twitch.say(t)));
handle('mod:do', (action, params) => twitch.mod(action, params));
// Painel Twitch
const CHANNEL_ACTIONS = ['info', 'update', 'categories', 'marker', 'ads', 'snooze', 'poll', 'poll-start', 'poll-end', 'prediction', 'prediction-start', 'prediction-lock', 'prediction-resolve', 'prediction-cancel'];
handle('channel:do', (action, params) => {
  if (!CHANNEL_ACTIONS.includes(action)) throw new Error('Ação desconhecida.');
  return twitch.channel(action, params || {});
});
handle('channel:presets', list => {   // modelos de título + categoria (sem argumento: só lê)
  if (Array.isArray(list)) cfg.set({ channelPresets: list.slice(0, 30).map(x => ({ name: String(x.name || '').slice(0, 40), title: String(x.title || '').slice(0, 140), gameId: String(x.gameId || '').slice(0, 20), gameName: String(x.gameName || '').slice(0, 80), tags: Array.isArray(x.tags) ? x.tags.slice(0, 10).map(t => String(t).slice(0, 25)) : [] })) });
  return cfg.get().channelPresets || [];
});
handle('spotify:login', async () => { await spotify.login(); pushStatus(); });
handle('spotify:logout', () => { spotify.logout(); pushStatus(); });
handle('reward:create', async () => {
  const id = await twitch.createReward({ title: 'Song Request', cost: Number(cfg.get().srRewardCost) || 300, input: true, prompt: 'Digite o nome da música ou cole um link (YouTube/Spotify)' });
  cfg.set({ srRewardId: id });
});
handle('test:alerts', () => {
  [
    { kind: 'follow', user: 'ContaTeste', text: 'seguiu o canal' },
    { kind: 'sub', user: 'ContaTeste', text: 'se inscreveu (Tier 1)' },
    { kind: 'gift', user: 'ContaTeste', text: 'presenteou 5 sub(s)' },
    { kind: 'bits', user: 'ContaTeste', text: 'enviou 100 bits', message: 'Cheer100 boa live!' },
    { kind: 'raid', user: 'CanalAmigo', text: 'fez raid com 42 pessoas' },
    { kind: 'donation', user: 'ContaTeste', text: 'doou R$ 10,00', message: 'Mensagem de teste' }
  ].forEach(e => send('event', withTime({ ...e, test: true })));
});
handle('gmalerts:get', () => ({ conf: gmAlerts.norm(cfg.get().gmAlerts), types: gmAlerts.TYPES, state: gmAlerts.state(), url: overlay.base() + '/alertas', base: overlay.base() }));
handle('gmalerts:save', c => { const conf = gmAlerts.norm(c); cfg.set({ gmAlerts: conf }); return conf; });
handle('gmalerts:preset', id => {   // imagem/som pronto: copia para a pasta de mídias (entra no backup e funciona igual a um arquivo escolhido)
  const it = require('./overlay/presets').find(String(id));
  if (!it) throw new Error('Item pronto não encontrado.');
  const name = 'gm-' + it.file;
  fs.mkdirSync(overlay.mediaDir(), { recursive: true });
  fs.writeFileSync(path.join(overlay.mediaDir(), name), fs.readFileSync(path.join(__dirname, 'overlay', 'presets', it.file)));
  return name;
});
handle('gmalerts:test', type => { gmAlerts.test(String(type)); });
handle('lastev:get', () => lastEv.state());
handle('lastev:clear', () => { lastEv.clear(); });
handle('lastev:test', type => { overlay.broadcast({ type: 'lastev-test', kind: lastEv.KINDS.includes(type) ? type : '' }); });
handle('lastev:to-scene', o => {   // Estúdio: coloca o overlay de últimos eventos na cena atual
  const c = cfg.get();
  if (!(c.scenes || []).some(s => s.id === c.activeScene)) throw new Error('Crie e selecione uma cena primeiro (Editor de cenas).');
  const layer = cleanLayer({ ...(o || {}), id: newId(), type: 'lastev', name: 'Últimos eventos', x: 2, y: 3, w: Number(o && o.w) || 26, h: Number(o && o.h) || 9, visible: true, opacity: 100 });
  saveScenes({ scenes: c.scenes.map(s => (s.id === c.activeScene ? { ...s, layers: [...s.layers, layer] } : s)), globalLayers: c.globalLayers, active: c.activeScene });
});
handle('gmalerts:skip', () => gmAlerts.skip());
handle('gmalerts:pause', on => gmAlerts.pause(on));
handle('gmalerts:clear', () => gmAlerts.clear());
handle('tts:voices', refresh => tts.voices(!!refresh));
handle('tts:say', async ({ text, voice, rate }) => {   // "Ouvir" na tela de configuração
  const r = await tts.speak(String(text || '').slice(0, 300), { voice: String(voice || ''), rate: Number(rate) || 0 });
  return { url: `${overlay.base()}/tts/${encodeURIComponent(r.file)}`, ms: r.ms };
});
handle('overlay:info', () => ({ url: overlay.url(), musicUrl: overlay.base() + '/musica', lastUrl: overlay.base() + '/ultimos', alertsUrl: overlay.base() + '/alertas', viewersUrl: overlay.base() + '/espectadores', alertsDebugUrl: overlay.base() + '/alertas?debug=1', base: overlay.base(), clients: overlay.count() }));
handle('media:pick', async kind => {
  const filters = kind === 'image'
    ? [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }]
    : kind === 'video' ? [{ name: 'Vídeos', extensions: ['webm', 'mp4'] }]
    : [{ name: 'Sons', extensions: ['mp3', 'wav', 'ogg', 'm4a'] }];
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters });
  if (r.canceled || !r.filePaths.length) return null;
  const src = r.filePaths[0];
  if (fs.statSync(src).size > (kind === 'video' ? 200 : 30) * 1024 * 1024) throw new Error(`Arquivo muito grande (máximo ${kind === 'video' ? 200 : 30} MB).`);
  const name = `${Date.now()}_${path.basename(src).replace(/[^\w.\-]+/g, '_')}`;
  fs.mkdirSync(overlay.mediaDir(), { recursive: true });
  fs.copyFileSync(src, path.join(overlay.mediaDir(), name));
  return name;
});
const cleanReward = rw => ({
  id: rw.id || '', title: String(rw.title || '').trim(), cost: Math.round(Number(rw.cost)),
  prompt: String(rw.prompt || '').slice(0, 200), input: !!rw.input, cooldown: Math.max(0, Math.round(Number(rw.cooldown) || 0)),
  image: rw.image ? path.basename(rw.image) : '', sound: rw.sound ? path.basename(rw.sound) : '',
  duration: Math.min(60, Math.max(1, Number(rw.duration) || 6)), volume: Math.min(100, Math.max(0, Number(rw.volume == null ? 80 : rw.volume))),
  text: String(rw.text || '').slice(0, 200),
  external: !!rw.external
});
handle('rewards:save', async rw => {
  const c = cleanReward(rw);
  if (!c.title || c.title.length > 45) throw new Error('O título precisa ter de 1 a 45 caracteres.');
  if (!(c.cost >= 1)) throw new Error('Informe o custo em pontos (mínimo 1).');
  if (!twitch.user) throw new Error('Conecte a Twitch primeiro.');
  if (c.external) { if (!c.id) throw new Error('Recompensa inválida.'); }   // criada fora do app: só guardamos o que mostrar; a Twitch não deixa editar
  else if (c.id) await twitch.updateReward(c.id, c); else c.id = await twitch.createReward(c);
  const list = (cfg.get().rewards || []).slice();
  const i = list.findIndex(x => x.id === c.id);
  if (i >= 0) list[i] = c; else list.push(c);
  cfg.set({ rewards: list });
  return c;
});
handle('rewards:delete', async id => {
  const own = (cfg.get().rewards || []).find(x => x.id === id);
  if (!(own && own.external)) try { await twitch.deleteReward(id); } catch (e) { if (!/not\s*found|exist/i.test(e.message)) throw e; }
  cfg.set({ rewards: (cfg.get().rewards || []).filter(x => x.id !== id) });
});
handle('rewards:list-twitch', async () => {
  if (!twitch.user) throw new Error('Conecte a Twitch primeiro.');
  const have = new Set((cfg.get().rewards || []).map(r => r.id));
  return (await twitch.listRewards()).filter(r => !have.has(r.id) && r.id !== cfg.get().srRewardId);
});
handle('rewards:adopt', r => {
  const base = cleanReward({ id: r.id, title: r.title, cost: r.cost, input: r.input, text: '{user} resgatou {reward}!', external: !r.mine });
  const list = (cfg.get().rewards || []).filter(x => x.id !== base.id).concat(base);
  cfg.set({ rewards: list });
  return base;
});
handle('rewards:test', rw => {
  const c = cleanReward(rw);
  if (!overlay.broadcast(overlayPayload(c, 'Teste', 'texto de exemplo'))) throw new Error('Nenhum overlay conectado. Adicione a Browser Source no OBS (URL em Recompensas).');
});
// ---- Backup (para formatar o PC ou usar em outro computador) ----
// Logins da Twitch e do Spotify ficam de fora de propósito: são presos ao computador e se refazem com um clique.
const BACKUP_KEYS = ['gmAlerts', 'triggers', 'remotePort', 'voice', 'twitchClientId', 'spotifyClientId', 'streamlabsToken', 'streamelementsToken', 'youtubeApiKey', 'youtubeLive', 'kickChannel', 'kickChatroomId', 'tiktokUser', 'deckToken', 'obsEnabled', 'obsHost', 'obsPort', 'obsPassword', 'bot', 'discordWebhook', 'alertWidgets', 'hotkeys', 'studio', 'about', 'playlists', 'srPlaylist', 'chatEmotes', 'viewersShow', 'ytClientId', 'ytClientSecret', 'ytPresets', 'ytLast', 'srLivepix', 'srLivepixMin', 'srDonationOnly', 'livepixClientId', 'livepixClientSecret', 'srProvider', 'srOnly', 'srPrefix', 'srMaxPerUser', 'srMaxMinutes',
  'camFx', 'summaryAutoOpen', 'summaryDiscord', 'channelPresets', 'srFastMode', 'srChatEnabled', 'srRewardId', 'srRewardCost', 'volume', 'blacklist', 'rewards', 'overlayPort', 'ui', 'scenes', 'globalLayers', 'activeScene'];
handle('backup:export', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha onde salvar o backup', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths.length) return null;
  const dir = path.join(r.filePaths[0], 'GMStream-backup');
  fs.mkdirSync(dir, { recursive: true });
  const c = cfg.get(), out = {};
  BACKUP_KEYS.forEach(k => { out[k] = c[k]; });
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(out, null, 2));
  if (fs.existsSync(overlay.mediaDir())) fs.cpSync(overlay.mediaDir(), path.join(dir, 'media'), { recursive: true });
  if (fs.existsSync(fontsDir())) fs.cpSync(fontsDir(), path.join(dir, 'fonts'), { recursive: true });
  return dir;
});
handle('backup:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta GMStream-backup', properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths.length) return null;
  const dir = r.filePaths[0];
  const file = path.join(dir, 'config.json');
  if (!fs.existsSync(file)) throw new Error('Essa pasta não tem um backup do GM Stream (config.json não encontrado).');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const patch = {};
  BACKUP_KEYS.forEach(k => { if (k in data) patch[k] = data[k]; });
  if ('alertWidgets' in patch) patch.alertWidgets = cleanAlerts(patch.alertWidgets);
  if ('hotkeys' in patch) patch.hotkeys = cleanHotkeys(patch.hotkeys);
  cfg.set(patch);
  saveScenes({ scenes: cfg.get().scenes, globalLayers: cfg.get().globalLayers, active: cfg.get().activeScene }); // revalida o que veio do backup
  const media = path.join(dir, 'media');
  if (fs.existsSync(media)) { fs.mkdirSync(overlay.mediaDir(), { recursive: true }); fs.cpSync(media, overlay.mediaDir(), { recursive: true }); }
  const fonts = path.join(dir, 'fonts');
  if (fs.existsSync(fonts)) { fs.mkdirSync(fontsDir(), { recursive: true }); fs.cpSync(fonts, fontsDir(), { recursive: true }); }
  streamlabs.connect();
  streamelements.connect();
  connectPlatforms();
  return true;
});
handle('ytdlp:update', () => yt.update());
handle('bin:status', () => yt.binStatus());
handle('bin:get-ytdlp', () => yt.downloadYtdlp());
handle('bin:open', async () => { const d = yt.userBinDir(); fs.mkdirSync(d, { recursive: true }); const err = await shell.openPath(d); if (err) throw new Error(err); return d; });
const ALLOWED_LINKS = [
  'https://dev.twitch.tv/', 'https://dashboard.twitch.tv/', 'https://clips.twitch.tv/', 'https://www.twitch.tv/', 'https://www.twitch.tv/settings/', 'http://127.0.0.1:', 'https://streamlabs.com/', 'https://fonts.google.com/', 'https://streamelements.com/', 'https://console.cloud.google.com/', 'https://kick.com/', 'https://developers.google.com/youtube/', 'https://discord.com/', 'https://support.discord.com/', 'https://obsproject.com/', 'https://www.nvidia.com/',
  'https://developer.spotify.com/', 'https://github.com/yt-dlp/yt-dlp/', 'https://github.com/shinchiro/mpv-winbuild-cmake/', 'https://widget.livepix.gg/', 'https://livepix.gg/', 'https://studio.youtube.com/', 'https://www.youtube.com/watch?v=', 'https://console.cloud.google.com/'
];
handle('open:url', u => {
  u = String(u);
  new URL(u);
  if (!ALLOWED_LINKS.some(p => u.startsWith(p))) throw new Error('Link não permitido.');
  return shell.openExternal(u);
});
// ---- Alertas por link (saída própria /alertas para o OBS) ----
// Corte feito no editor (Alt + borda, como no OBS): fração do conteúdo cortada de cada lado. Sem corte = sem a chave.
function cleanCrop(c) {
  if (!c || typeof c !== 'object') return undefined;
  const f = v => { v = Number(v); return Number.isFinite(v) ? Math.min(0.95, Math.max(0, v)) : 0; };
  let l = f(c.l), t = f(c.t), r = f(c.r), b = f(c.b);
  if (l + r > 0.95) r = Math.max(0, 0.95 - l);
  if (t + b > 0.95) b = Math.max(0, 0.95 - t);
  return l + t + r + b > 0.0005 ? { l, t, r, b } : undefined;
}
const cleanAlerts = list => (Array.isArray(list) ? list : []).slice(0, 20).map(w => {
  w = w || {};
  const url = String(w.url || '').trim().slice(0, 2000);
  const n = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  return {
    id: /^[a-z0-9]{1,12}$/.test(w.id || '') ? w.id : Math.random().toString(36).slice(2, 10),
    name: String(w.name || '').trim().slice(0, 40) || 'Alerta',
    url: /^https?:\/\//i.test(url) ? url : '',
    on: w.on !== false,
    x: n(w.x, -50, 150, 25), y: n(w.y, -50, 150, 5), w: n(w.w, 0.5, 200, 50), h: n(w.h, 0.5, 200, 40),
    z: n(w.z, 20, 400, 100), ox: n(w.ox, -3840, 3840, 0), oy: n(w.oy, -2160, 2160, 0),   // zoom (%) e deslocamento do conteúdo, em pixels da tela de 1920 x 1080
    ...(cleanCrop(w.crop) ? { crop: cleanCrop(w.crop) } : {})
  };
});
handle('links:open', url => {   // só abre links que são de um painel de link do GM
  const hit = (((cfg.get().ui || {}).links) || []).find(q => q.url === String(url));
  if (!hit) throw new Error('Link não encontrado nos painéis.');
  return shell.openExternal(hit.url);
});
handle('app:version', () => app.getVersion());
const updater = require('./updater');
updater.on('state', v => send('update', v));
handle('update:get', () => updater.view());
handle('update:check', () => updater.check());
handle('update:set', patch => {
  const out = {};
  if (patch && 'url' in patch) {
    const u = String(patch.url || '').trim().slice(0, 400);
    if (u && !updater.helpers.direct(u)) throw new Error('Cole o link de compartilhamento do Drive (ou um link https).');
    out.updateUrl = u;
  }
  if (patch && 'auto' in patch) out.updateAuto = !!patch.auto;
  cfg.set(out); updater.start();
  return updater.view();
});
handle('update:download', () => updater.download());
handle('update:install', () => updater.install());
handle('alerts:get', () => cfg.get().alertWidgets || []);
handle('alerts:save', list => {
  const items = cleanAlerts(list);
  cfg.set({ alertWidgets: items });
  overlay.broadcast({ type: 'alertwidgets' });
  return items;
});
handle('alerts:open', url => {   // só abre links que estão na lista de alertas
  const hit = (cfg.get().alertWidgets || []).find(w => w.url === String(url));
  if (!hit) throw new Error('Link não encontrado na lista de alertas.');
  return shell.openExternal(hit.url);
});
handle('ui:profile-missing', n => notify('Perfil não encontrado: ' + n));
handle('ui:save', u => {
  if (u && typeof u === 'object' && JSON.stringify(u).length < 90000) cfg.set({ ui: u });
});
// ---- Fontes adicionadas pelo usuário (TTF, OTF, WOFF, WOFF2) ----
const fontsDir = () => path.join(app.getPath('userData'), 'fonts');
const FONT_EXT = ['.ttf', '.otf', '.woff', '.woff2'];
const WEIGHTS = { thin: 100, extralight: 200, ultralight: 200, light: 300, regular: 400, normal: 400, medium: 500, semibold: 600, demibold: 600, bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900 };
// <parsefont>
function parseFont(file) {
  const base = path.basename(file, path.extname(file));
  const variable = /\[.*\]/.test(base);
  const clean = base.replace(/\[.*\]/, '');
  const m = /^(.*?)[-_]([A-Za-z]+)$/.exec(clean);
  const family = (m ? m[1] : clean).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_+/g, ' ').trim().slice(0, 60);
  const style = m ? m[2] : 'Regular';
  const italic = /italic/i.test(style) || /italic/i.test(base);
  const w = style.replace(/italic/i, '').toLowerCase() || 'regular';
  return { file, family, weight: variable ? '100 900' : String(WEIGHTS[w] || 400), style: italic ? 'italic' : 'normal' };
}
// </parsefont>
function listFonts() {
  if (!fs.existsSync(fontsDir())) return [];
  return fs.readdirSync(fontsDir()).filter(f => FONT_EXT.includes(path.extname(f).toLowerCase())).map(parseFont);
}
handle('fonts:list', listFonts);
handle('fonts:read', file => {
  const f = path.join(fontsDir(), path.basename(String(file)));
  if (!FONT_EXT.includes(path.extname(f).toLowerCase()) || !fs.existsSync(f)) throw new Error('Fonte não encontrada.');
  return fs.readFileSync(f);
});
handle('fonts:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha os arquivos de fonte', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Fontes', extensions: ['ttf', 'otf', 'woff', 'woff2'] }] });
  if (r.canceled || !r.filePaths.length) return 0;
  fs.mkdirSync(fontsDir(), { recursive: true });
  let n = 0;
  for (const src of r.filePaths) {
    if (fs.statSync(src).size > 20 * 1024 * 1024) continue;
    fs.copyFileSync(src, path.join(fontsDir(), path.basename(src).replace(/[^\w.\-\[\],]+/g, '_')));
    n++;
  }
  return n;
});
handle('fonts:remove', files => { (files || []).forEach(f => fs.rmSync(path.join(fontsDir(), path.basename(String(f))), { force: true })); });
// ---- Cenas do OBS ----
// <clean>
const newId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cleanId = v => String(v || '').replace(/[^\w-]/g, '').slice(0, 40) || newId();
function cleanLayer(l) {
  l = l || {};
  const n = (v, min, max, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d; };
  const col = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
  const type = ['web', 'image', 'video', 'text', 'nowplaying', 'songcard', 'camera', 'chat', 'lastev'].includes(l.type) ? l.type : 'text';
  const out = {
    id: cleanId(l.id), type, name: String(l.name || '').slice(0, 60),
    x: n(l.x, -50, 150, 5), y: n(l.y, -50, 150, 5), w: n(l.w, 0.5, 200, 30), h: n(l.h, 0.5, 200, 20),
    visible: l.visible !== false, opacity: n(l.opacity, 0, 100, 100),
    group: String(l.group || '').trim().slice(0, 40), locked: !!l.locked
  };
  const crop = cleanCrop(l.crop);
  if (crop) out.crop = crop;
  if (type === 'chat') {
    out.style = chatbox.norm(l.style);
  } else if (type === 'camera') {   // a webcam é mostrada pelo OBS (obscam.js): aqui só fica qual fonte, como encaixar e a ordem
    out.source = String(l.source || '').slice(0, 120);
    out.fit = l.fit === 'fit' ? 'fit' : 'fill';
    out.front = !!l.front;
    out.kind = l.kind === 'src' ? 'src' : 'cam';   // src: captura de tela/janela/jogo ou outra fonte/cena do OBS (sem câmera automática)
    out.want = ['camera', 'screen', 'window', 'game', 'other'].includes(l.want) ? l.want : (out.kind === 'src' ? 'other' : 'camera');
  } else if (type === 'web') {
    const url = String(l.url || '').trim().slice(0, 2000);
    out.url = /^https?:\/\//i.test(url) ? url : '';   // só http(s): nada de javascript: ou file:
    out.refresh = Math.round(n(l.refresh, 0, 86400, 0));
    // scale: a página do link tem tamanho fixo (pageW x pageH) e encolhe/aumenta junto com a caixa, como no OBS (sem cortar)
    out.scale = !!l.scale;
    out.pageW = Math.round(n(l.pageW, 50, 7680, 1920)); out.pageH = Math.round(n(l.pageH, 50, 4320, 1080));
  } else if (type === 'image') {
    out.image = l.image ? path.basename(String(l.image)) : '';
  } else if (type === 'video') {
    out.video = l.video ? path.basename(String(l.video)) : '';
  } else if (type === 'lastev') {   // últimos eventos: tema do Estúdio, o que mostrar e como
    out.theme = [...Object.keys(STUDIO_THEMES), ...lastEv.SCENE_THEMES].includes(l.theme) ? l.theme : 'neon';
    out.accent = col(l.accent, '');
    out.font = /^[\p{L}\p{N} .()_-]{1,60}$/u.test(l.font || '') ? l.font : '';
    const ts = Array.isArray(l.types) ? lastEv.KINDS.filter(k => l.types.includes(k)) : lastEv.KINDS.slice();
    out.types = ts.length ? ts : lastEv.KINDS.slice();
    out.mode = ['rotate', 'list', 'row', 'single'].includes(l.mode) ? l.mode : 'rotate';
    out.iconStyle = l.iconStyle === 'flat' ? 'flat' : 'anim';
    out.interval = Math.round(n(l.interval, 3, 120, 8));
    ['showLabel', 'showDetail', 'showIcon'].forEach(k => { out[k] = l[k] !== false; });
  } else if (type === 'songcard') {
    out.color = col(l.color, '#ffffff'); out.bg = col(l.bg, ''); out.accent = col(l.accent, '#a393ff');
    out.size = n(l.size, 8, 200, 30);
    out.font = /^[\p{L}\p{N} .()_-]{1,60}$/u.test(l.font || '') ? l.font : 'Segoe UI';
    ['showBy', 'showBar', 'hideIdle', 'showCover'].forEach(k => { out[k] = l[k] !== false; });
    out.showNext = !!l.showNext;   // a próxima música é opcional (desligada no card novo)
  } else {
    out.text = String(l.text || '').slice(0, 500);
    out.color = col(l.color, '#ffffff');
    out.bg = col(l.bg, '');
    out.size = n(l.size, 8, 300, 48);
    out.font = /^[\p{L}\p{N} .()_-]{1,60}$/u.test(l.font || '') ? l.font : 'Segoe UI';
    out.align = ['left', 'center', 'right'].includes(l.align) ? l.align : 'left';
    out.bold = !!l.bold;
  }
  return out;
}
// </clean>
function sceneMessage() {
  const c = cfg.get();
  const scene = (c.scenes || []).find(s => s.id === c.activeScene);
  const map = l => ({ ...l, src: l.type === 'image' ? mediaUrl(l.image) : l.type === 'video' ? mediaUrl(l.video) : undefined });
  const layers = [...(scene ? scene.layers : []), ...(c.globalLayers || []).map(l => ({ ...l, g: true }))].map(map).filter(l => l.visible !== false && l.type !== 'camera');
  return { type: 'scene', id: scene ? scene.id : '', name: scene ? scene.name : '', layers, transition: sceneTransition(c, scene) };
}
// Câmera: o OBS mostra a webcam no lugar da camada "Câmera" da cena ativa
function camSync() {
  const c = cfg.get();
  const scene = (c.scenes || []).find(s => s.id === c.activeScene);
  const isCam = l => l.type === 'camera';
  const all = [...(c.scenes || []).flatMap(s => s.layers), ...(c.globalLayers || [])].filter(isCam);
  const active = [...(scene ? scene.layers : []), ...(c.globalLayers || [])].filter(l => isCam(l) && l.visible !== false);
  obscam.sync(obs, active, all, msg => notify(msg), c.camFx || {});
}
obs.on('ready', camSync);
// Cena trocada no OBS: se ela estiver ligada a uma cena do GM (pelo nome, ou escolhida no Editor de cenas),
// o GM troca junto. Assim a câmera e as camadas seguem a cena do OBS (ex.: câmera grande na conversa, pequena no jogo).
const normName = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
function gmSceneForObs(name) {
  const scenes = cfg.get().scenes || [], n = normName(name);
  if (!n) return null;
  return scenes.find(s => s.obsScene && s.obsScene !== '-' && normName(s.obsScene) === n) || scenes.find(s => !s.obsScene && normName(s.name) === n) || null;
}
obs.on('program', name => {
  const hit = gmSceneForObs(name), c = cfg.get();
  if (hit && hit.id !== c.activeScene) { cfg.set({ activeScene: hit.id }); pushScene(); return; }
  camSync();
});
let lastPushed = null, camTimer = null;
function pushScene() {
  const msg = sceneMessage();
  overlay.broadcast(msg);
  const changed = lastPushed !== null && lastPushed !== msg.id;
  lastPushed = msg.id;
  clearTimeout(camTimer);
  const t = msg.transition;
  const wait = changed && t.type !== 'cut' ? (t.type === 'stinger' ? 1500 * t.cut / 100 : t.type === 'bars' ? t.ms * 0.62 : t.ms / 2) : 0;
  if (wait) camTimer = setTimeout(camSync, wait); else camSync();
  {   // estilo do chat para a página só de chat (/chat): a camada Chat da cena ativa, senão a primeira que existir
    const c = cfg.get(), sc = (c.scenes || []).find(s => s.id === c.activeScene);
    const all = [...(sc ? sc.layers : []), ...(c.globalLayers || []), ...(c.scenes || []).flatMap(s => s.layers)];
    const chatL = all.find(l => l.type === 'chat');
    overlay.broadcast({ type: 'chatstyle', style: chatbox.norm(chatL && chatL.style) });
  }
  const c = cfg.get();
  send('scenes', { scenes: c.scenes || [], globalLayers: c.globalLayers || [], active: c.activeScene || '' });
}
function saveScenes(st) {
  st = st || {};
  const scenes = (Array.isArray(st.scenes) ? st.scenes : []).slice(0, 30).map(s => ({
    id: cleanId(s && s.id), name: String((s && s.name) || 'Cena').slice(0, 60),
    obsScene: String((s && s.obsScene) || '').slice(0, 100),   // '' = cena do OBS com o mesmo nome; '-' = não ligar
    transition: s && s.transition ? transitions.norm(s.transition) : null,   // null = usa a transição geral
    layers: (Array.isArray(s && s.layers) ? s.layers : []).slice(0, 60).map(cleanLayer)
  }));
  const globalLayers = (Array.isArray(st.globalLayers) ? st.globalLayers : []).slice(0, 60).map(cleanLayer);
  let active = String(st.active || '');
  if (!scenes.some(s => s.id === active)) active = scenes[0] ? scenes[0].id : '';
  const patch = { scenes, globalLayers, activeScene: active };
  if (st.transition) patch.sceneTransition = transitions.norm(st.transition);
  cfg.set(patch);
  pushScene();
}
// Liga/desliga camadas direto do painel (como o olhinho do OBS), sem abrir o editor
handle('scenes:toggle', (ids, visible) => {
  const c = cfg.get(), set = new Set(Array.isArray(ids) ? ids : []);
  const apply = l => (set.has(l.id) ? { ...l, visible: !!visible } : l);
  cfg.set({
    scenes: (c.scenes || []).map(s => (s.id === c.activeScene ? { ...s, layers: s.layers.map(apply) } : s)),
    globalLayers: (c.globalLayers || []).map(apply)
  });
  pushScene();
});

// ---- Importar as fontes Navegador de uma coleção de cenas do OBS ----
// <obs>
function parseObs(json, W = 1920, H = 1080) {
  const sources = Array.isArray(json && json.sources) ? json.sources : [];
  const byName = new Map(sources.map(s => [s.name, s]));
  const num = (v, d) => (v !== null && v !== '' && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : d);
  const r2 = v => Math.round(v * 100) / 100;
  const stats = { local: 0, other: 0 };
  function geom(it, st, t) {
    const sw = num(st.width, 800), sh = num(st.height, 600);
    const bx = num(it.bounds && it.bounds.x, 0), by = num(it.bounds && it.bounds.y, 0);
    const bounded = num(it.bounds_type, 0) !== 0 && bx > 0 && by > 0;
    const w = (bounded ? bx : sw * num(it.scale && it.scale.x, 1)) * t.sx;
    const h = (bounded ? by : sh * num(it.scale && it.scale.y, 1)) * t.sy;
    const al = num(it.align, 5);   // 5 = canto superior esquerdo (padrão do OBS)
    let x = t.x + num(it.pos && it.pos.x, 0) * t.sx, y = t.y + num(it.pos && it.pos.y, 0) * t.sy;
    x -= al & 1 ? 0 : al & 2 ? w : w / 2;
    y -= al & 4 ? 0 : al & 8 ? h : h / 2;
    return { x, y, w, h };
  }
  function walk(items, t, group, layers) {
    for (const it of items || []) {
      if (!it || it.group_item_backup) continue;
      const src = byName.get(it.name);
      if (!src) continue;
      if (src.id === 'browser_source') {
        const st = src.settings || {};
        if (st.is_local_file) { stats.local++; continue; }
        const url = String(st.url || '').trim();
        if (!/^https?:\/\//i.test(url)) { stats.other++; continue; }
        const g = geom(it, st, t);
        if (!(g.w > 0 && g.h > 0)) continue;
        layers.push({ type: 'web', name: String(it.name), url, group, x: r2(g.x / W * 100), y: r2(g.y / H * 100), w: r2(g.w / W * 100), h: r2(g.h / H * 100), visible: it.visible !== false, locked: !!it.locked, opacity: 100 });
      } else if (src.id === 'group') {
        const t2 = { x: t.x + num(it.pos && it.pos.x, 0) * t.sx, y: t.y + num(it.pos && it.pos.y, 0) * t.sy, sx: t.sx * num(it.scale && it.scale.x, 1), sy: t.sy * num(it.scale && it.scale.y, 1) };
        walk((src.settings || {}).items, t2, String(it.name), layers);
      } else stats.other++;   // imagens, textos, capturas e outras fontes não são importadas
    }
  }
  const scenes = [];
  for (const s of sources.filter(x => x.id === 'scene')) {
    const layers = [];
    walk((s.settings || {}).items, { x: 0, y: 0, sx: 1, sy: 1 }, '', layers);
    if (layers.length) scenes.push({ name: String(s.name), layers });
  }
  return { scenes, skippedLocal: stats.local, skippedOther: stats.other };
}
// </obs>
handle('scenes:import-obs', async () => {
  const start = path.join(app.getPath('appData'), 'obs-studio', 'basic', 'scenes');
  const r = await dialog.showOpenDialog(win, {
    title: 'Escolha o arquivo de cenas do OBS (.json)', defaultPath: fs.existsSync(start) ? start : undefined,
    properties: ['openFile'], filters: [{ name: 'Coleção de cenas do OBS', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePaths.length) return null;
  let json;
  try { json = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')); } catch { throw new Error('Não consegui ler esse arquivo. Escolha o .json da coleção de cenas do OBS.'); }
  const res = parseObs(json);
  if (!res.scenes.length) throw new Error('Não encontrei fontes Navegador com link nesse arquivo.');
  const c = cfg.get(), names = new Set((c.scenes || []).map(s => s.name));
  const added = res.scenes.map(s => {
    let name = s.name;
    if (names.has(name)) name += ' (OBS)';
    names.add(name);
    return { id: newId(), name, layers: s.layers.map(l => ({ ...l, id: newId() })) };
  });
  saveScenes({ scenes: [...(c.scenes || []), ...added], globalLayers: c.globalLayers, active: c.activeScene });
  return { scenes: added.length, layers: added.reduce((n, s) => n + s.layers.length, 0), skippedLocal: res.skippedLocal, skippedOther: res.skippedOther, firstId: added[0].id };
});
handle('scenes:get', () => { const c = cfg.get(); return { scenes: c.scenes || [], globalLayers: c.globalLayers || [], active: c.activeScene || '', transition: transitions.norm(c.sceneTransition || transitions.DEF) }; });
handle('scenes:save', st => saveScenes(st));
handle('scenes:activate', id => {
  if (!(cfg.get().scenes || []).some(s => s.id === id)) throw new Error('Cena não encontrada.');
  cfg.set({ activeScene: id });
  pushScene();
});
// ---- Stream Deck: ações por endereço local com senha ----
const deckToken = () => {
  if (!cfg.get().deckToken) cfg.set({ deckToken: crypto.randomBytes(12).toString('hex') });
  return cfg.get().deckToken;
};
const normTxt = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toggled = (v, cur) => (['on', '1', 'ligar', 'true'].includes(v) ? true : ['off', '0', 'desligar', 'false'].includes(v) ? false : !cur);
const findScene = p => {
  const list = cfg.get().scenes || [];
  const q = normTxt(p.nome || p.id);
  return list.find(s => s.id === p.id) || list.find(s => normTxt(s.name) === q);
};
async function chatMode(key, label, p, extra) {
  const { settings: s } = await twitch.mod('state');
  const on = toggled(p.v, !!s[key]);
  await twitch.mod('settings', { settings: { [key]: on, ...(on ? extra(p) : {}) } });
  return `${label} ${on ? 'ligado' : 'desligado'}.`;
}
const DECK = {
  'chat-limpar': () => twitch.mod('clear'),
  'alerta-pular'() { return gmAlerts.skip() ? 'Alerta pulado.' : 'Nenhum alerta na tela.'; },
  'alerta-pausar'(p) { const on = gmAlerts.pause(p.v == null ? undefined : toggled(p.v, gmAlerts.paused)); return on ? 'Alertas pausados (ficam na fila).' : 'Alertas retomados.'; },
  'alerta-limpar'() { return `Fila de alertas limpa (${gmAlerts.clear()}).`; },
  'chat-subs': p => chatMode('subscriber_mode', 'Modo só inscritos', p, () => ({})),
  'chat-emote': p => chatMode('emote_mode', 'Modo só emotes', p, () => ({})),
  'chat-lento': p => chatMode('slow_mode', 'Modo lento', p, q => ({ slow_mode_wait_time: clamp(Math.round(Number(q.seg) || 30), 3, 120) })),
  'chat-seguidores': p => chatMode('follower_mode', 'Modo só seguidores', p, () => ({ follower_mode_duration: 0 })),
  async 'chat-shield'(p) {
    const st = await twitch.mod('state');
    return twitch.mod('shield', { active: toggled(p.v, st.shield) });
  },
  async 'chat-mensagem'(p) {
    if (!p.texto) throw new Error('Faltou o texto da mensagem.');
    if (!twitch.user) throw new Error('Conecte a Twitch primeiro.');
    await bot.say(p.texto);
    return 'Mensagem enviada.';
  },
  comercial: p => twitch.mod('commercial', { seconds: p.seg || 30 }),
  async 'anuncio-adiar'() { const r = await twitch.channel('snooze'); return `Anúncio adiado. Adiamentos restantes: ${r.snoozes}.`; },
  marcador: p => twitch.channel('marker', { description: p.texto || '' }),
  async clipe() { const r = await makeClip('streamdeck', null); return 'Clipe criado: ' + r.url; },
  async 'clipe-aviso'(p) { const on = toggled(p.v, cfg.get().clipAnnounce); cfg.set({ clipAnnounce: on }); return `Aviso do clipe no chat ${on ? 'ligado' : 'desligado'}.`; },
  async 'musica-pular'() { await songs.skip(); return 'Música pulada.'; },
  async 'musica-anterior'() { return songs.previous(); },
  async 'musica-pausar'() { if (!songs.state().paused) await songs.togglePause(); return 'Música pausada.'; },
  async 'musica-retomar'() { if (songs.state().paused) await songs.togglePause(); return 'Música retomada.'; },
  async 'musica-alternar'() { await songs.togglePause(); return songs.state().paused ? 'Música pausada.' : 'Música retomada.'; },
  async 'musica-volume-mais'(p) { const v = clamp(cfg.get().volume + (Number(p.passo) || 5), 0, 100); await songs.setVolume(v); return `Volume ${v}.`; },
  async 'musica-volume-menos'(p) { const v = clamp(cfg.get().volume - (Number(p.passo) || 5), 0, 100); await songs.setVolume(v); return `Volume ${v}.`; },
  async 'playlist-alternar'(p) {
    const s = playlists.settings();
    if (!s.active) throw new Error('Escolha uma playlist ativa em Playlists.');
    const on = toggled(p.v, s.autoplay);
    playlists.setSettings({ autoplay: on }); plChanged();
    if (on && !songs.current) songs.next();
    return `Playlist de fundo ${on ? 'ligada' : 'desligada'}.`;
  },
  async 'musica-volume'(p) {
    const n = Number(p.v);
    if (!Number.isFinite(n)) throw new Error('Informe o volume de 0 a 100.');
    const v = clamp(Math.round(n), 0, 100);
    await songs.setVolume(v);
    return `Volume ${v}.`;
  },
  async 'playlist-tocar'(p) {
    const q = normTxt(p.nome || p.id);
    const pl = playlists.state().playlists.find(x => x.id === p.id || normTxt(x.name) === q) || playlists.state().playlists.find(x => normTxt(x.name).includes(q) && q);
    if (!pl) throw new Error('Playlist não encontrada: ' + (p.nome || ''));
    return playlistPlay(pl.id);
  },
  'perfil'(p) {
    const q = normTxt(p.nome || p.id);
    const list = ((cfg.get().ui || {}).profiles || {}).list || [];
    const hit = list.find(x => normTxt(x.name) === q) || list.find(x => q && normTxt(x.name).includes(q));
    if (!hit) throw new Error('Perfil não encontrado: ' + (p.nome || ''));
    send('profile:switch', hit.id);
    return 'Perfil: ' + hit.name;
  },
  'obs-cena': p => obs.setScene(p.nome || p.id),
  'obs-live': p => obs.stream(['on', '1', 'ligar', 'true'].includes(p.v) ? true : ['off', '0', 'desligar', 'false'].includes(p.v) ? false : undefined),
  'obs-gravar': p => obs.record(['on', '1', 'ligar', 'true'].includes(p.v) ? true : ['off', '0', 'desligar', 'false'].includes(p.v) ? false : undefined),
  'obs-pausar-gravacao': () => obs.pauseRecord(),
  'obs-mutar': p => obs.mute(p.nome || 'mic', ['on', '1', 'ligar', 'true'].includes(p.v) ? true : ['off', '0', 'desligar', 'false'].includes(p.v) ? false : undefined),
  'obs-replay': () => obs.saveReplay(),
  'musica-limpar': () => `Fila limpa (${songs.clear()} músicas).`,
  async cena(p) {
    const s = findScene(p);
    if (!s) throw new Error('Cena não encontrada: ' + (p.nome || p.id || ''));
    cfg.set({ activeScene: s.id }); pushScene();
    return 'Cena: ' + s.name;
  },
  async 'cena-proxima'() {
    const list = cfg.get().scenes || [];
    if (!list.length) throw new Error('Não há cenas.');
    const s = list[(list.findIndex(x => x.id === cfg.get().activeScene) + 1) % list.length];
    cfg.set({ activeScene: s.id }); pushScene();
    return 'Cena: ' + s.name;
  },
  async camada(p) {
    const c = cfg.get(), q = normTxt(p.nome);
    const active = (c.scenes || []).find(s => s.id === c.activeScene);
    const match = l => (p.id ? l.id === p.id : normTxt(l.name) === q);
    const hits = [...(active ? active.layers : []), ...(c.globalLayers || [])].filter(match);
    if (!hits.length) throw new Error(`Camada "${p.nome || p.id || ''}" não encontrada na cena atual.`);
    const on = toggled(p.v, hits[0].visible);
    const apply = l => (match(l) ? { ...l, visible: on } : l);
    cfg.set({ scenes: (c.scenes || []).map(s => (s.id === c.activeScene ? { ...s, layers: s.layers.map(apply) } : s)), globalLayers: (c.globalLayers || []).map(apply) });
    pushScene();
    return `${hits[0].name || 'Camada'} ${on ? 'visível' : 'escondida'}.`;
  },
  async 'resgate-testar'(p) {
    const q = normTxt(p.nome);
    const rw = (cfg.get().rewards || []).find(r => r.id === p.id || normTxt(r.title) === q);
    if (!rw) throw new Error('Recompensa não encontrada: ' + (p.nome || ''));
    if (!overlay.broadcast(overlayPayload(rw, 'Teste', 'texto de exemplo'))) throw new Error('Nenhum overlay conectado no OBS.');
    return 'Teste enviado: ' + rw.title;
  }
};
// ---- Ações na tela (o público faz algo aparecer no OBS pelo chat ou por pontos do canal) ----
const triggerReserved = () => [...bot.RESERVED, ...Object.keys(bot.CONTROLS), ...((cfg.get().bot || {}).commands || []).map(c => c.name)];
triggers.init({
  pushScene: () => pushScene(), overlay, mediaUrl, notify,
  say: (t, platform) => bot.say(t, platform),
  log: e => send('event', withTime(e)),
  finish: (r, ok) => Promise.resolve().then(() => twitch.setRedemption(r.rewardId, r.id, ok ? 'FULFILLED' : 'CANCELED')).catch(() => send('redemption', withTime(r)))   // resgate de recompensa criada fora do GM: fica na fila para concluir
});
function triggersView() {
  const c = cfg.get();
  const layers = [
    ...(c.globalLayers || []).filter(l => l.type !== 'camera').map(l => ({ id: l.id, label: `Todas as cenas › ${l.name || l.type}` })),
    ...(c.scenes || []).flatMap(s => s.layers.filter(l => l.type !== 'camera').map(l => ({ id: l.id, label: `${s.name} › ${l.name || l.type}` })))
  ];
  return { triggers: triggers.clean(c.triggers, triggerReserved()), prefix: c.srPrefix || '!', perms: bot.PERMS.map(id => ({ id, label: bot.PERM_LABEL[id] })),
    scenes: (c.scenes || []).map(s => ({ id: s.id, label: s.name })), layers, twitch: !!twitch.user };
}
handle('triggers:get', () => triggersView());
handle('triggers:set', t => {
  const next = triggers.clean(t, triggerReserved());
  const old = new Map(((cfg.get().triggers || {}).list || []).map(x => [x.id, x.uses || 0]));   // a contagem de usos é do GM, não da tela
  next.list.forEach(x => { x.uses = old.get(x.id) || 0; });
  cfg.set({ triggers: next }); return triggersView();
});
handle('triggers:test', id => triggers.test(String(id)));
handle('triggers:rewards', async () => { if (!twitch.user) throw new Error('Conecte a Twitch primeiro.'); return twitch.listRewards(); });
// ---- Controle pelo celular (rede de casa) ----
const REMOTE_ACTIONS = new Set(['cena', 'cena-proxima', 'camada', 'chat-limpar', 'chat-subs', 'chat-emote', 'chat-lento', 'chat-seguidores', 'chat-shield', 'chat-mensagem',
  'alerta-pular', 'alerta-pausar', 'alerta-limpar', 'comercial', 'marcador', 'clipe', 'musica-pular', 'musica-anterior', 'musica-alternar', 'musica-volume', 'musica-limpar',
  'playlist-alternar', 'obs-cena', 'obs-live', 'obs-gravar', 'obs-pausar-gravacao', 'obs-mutar', 'obs-replay']);
function remoteState() {
  const c = cfg.get(), active = (c.scenes || []).find(s => s.id === c.activeScene);
  const lay = (l, g) => ({ id: l.id, name: l.name || l.type, visible: l.visible !== false, g });
  const sr = songs.state(), cur = sr.current, o = obs.state || {};
  return {
    scenes: (c.scenes || []).map(s => ({ id: s.id, name: s.name })), active: c.activeScene || '',
    layers: [...(active ? active.layers : []).filter(l => l.type !== 'camera').map(l => lay(l, false)), ...(c.globalLayers || []).filter(l => l.type !== 'camera').map(l => lay(l, true))],
    actions: triggers.conf().list.filter(t => t.enabled).map(t => ({ id: t.id, name: t.name, cmd: t.cmd })),
    music: { title: cur ? cur.title : '', user: cur ? cur.user : '', fromPlaylist: !!(cur && cur.fromPlaylist), duration: cur ? cur.durationSec || 0 : 0, position: sr.position || 0,
      paused: !!sr.paused, volume: sr.volume == null ? 60 : sr.volume, queue: sr.queue.slice(0, 20).map(i => ({ uid: i.uid, title: i.title, user: i.user })), playlist: sr.playlist,
      playlists: (() => { const P = playlists.state(); return P.playlists.map(x => ({ id: x.id, name: x.name, count: x.items.length, active: x.id === P.settings.active })); })() },
    alerts: gmAlerts.state(),
    obs: { connected: !!o.connected, streaming: !!o.streaming, recording: !!o.recording, paused: !!o.paused, scene: o.scene || '', scenes: o.scenes || [], audio: (o.audio || []).map(a => ({ key: a.key, label: a.label, muted: !!a.muted })) },
    live: lastLive ? { live: !!lastLive.live, startedAt: lastLive.startedAt || '', title: lastLive.title || '' } : { live: false },
    viewers: viewers.snapshot().total, twitch: !!twitch.user, prefix: c.srPrefix || '!'
  };
}
async function remoteRun(action, p) {
  if (action === 'acao') { triggers.test(String(p.id || ''), 'Celular'); return 'Ação na tela!'; }
  if (action === 'musica-remover') { songs.remove(String(p.uid || '')); return 'Música removida.'; }
  if (action === 'playlist-play') return playlistPlay(String(p.id || ''));
  if (action === 'musica-pedir') { const r = await songs.add(String(p.q || '').slice(0, 300), twitch.user ? twitch.user.display_name : 'Você', true, 'panel'); return 'Na fila: ' + r.item.title; }
  if (action === 'playlist-adicionar') {
    const q = String(p.q || '').slice(0, 500);
    if (!p.id) return (await plAddNew(q)).msg;
    if (!playlists.find(String(p.id))) throw new Error('Playlist não encontrada.');
    return plAdd(String(p.id), q);
  }
  if (!REMOTE_ACTIONS.has(action) || !DECK[action]) throw new Error('Ação não liberada no controle.');
  const msg = await DECK[action](p || {});
  return typeof msg === 'string' ? msg : 'Feito.';
}
const remoteToken = () => { if (!cfg.get().remoteToken) cfg.set({ remoteToken: crypto.randomBytes(18).toString('base64url') }); return cfg.get().remoteToken; };
const remotePort = () => { const p = Number(cfg.get().remotePort); return Number.isInteger(p) && p >= 1024 && p <= 65535 ? p : 7790; };
function remoteApply() {
  if (!cfg.get().remoteEnabled) { remote.stop(); return; }
  remote.start({ port: remotePort(), token: remoteToken, state: remoteState, run: remoteRun, recentChat: () => remoteRecent, onError: m => notify(m) });
}
function remoteView() {
  const ips = remote.lanAddresses(), t = remoteToken(), port = remotePort();
  return { enabled: !!cfg.get().remoteEnabled, running: remote.running(), port, phones: remote.clients(),
    addresses: ips.map(a => ({ address: a.address, name: a.name, url: `http://${a.address}:${port}/#k=${t}` })) };
}
handle('remote:get', () => remoteView());
handle('remote:set', o => {
  const patch = {};
  if (o && 'enabled' in o) patch.remoteEnabled = !!o.enabled;
  if (o && 'port' in o) { const p = Number(o.port); if (!(Number.isInteger(p) && p >= 1024 && p <= 65535)) throw new Error('Porta inválida (use de 1024 a 65535).'); patch.remotePort = p; }
  cfg.set(patch); remoteApply(); return remoteView();
});
handle('remote:new-token', () => { cfg.set({ remoteToken: crypto.randomBytes(18).toString('base64url') }); remoteApply(); return remoteView(); });
bot.init({
  songs,
  run: async (action, params) => { const fn = DECK[action]; if (!fn) throw new Error('Ação desconhecida: ' + action); return fn(params || {}); }
});
overlay.setDeck(async (action, params) => {
  const fn = DECK[action];
  if (!fn) throw new Error('Ação desconhecida: ' + action);
  try {
    const msg = await fn(params || {});
    const text = typeof msg === 'string' ? msg : 'Feito.';
    notify('Stream Deck: ' + text, 'info');
    return text;
  } catch (e) { notify('Stream Deck: ' + e.message); throw e; }
});
handle('deck:list', () => {
  const c = cfg.get(), enc = encodeURIComponent;
  const g = (name, items) => ({ name, items });
  const act = (label, path, extra = {}) => ({ label, path, ...extra });
  const groups = [
    g('Chat da Twitch', [
      act('Limpar chat', '/chat-limpar'), act('Modo só inscritos (liga/desliga)', '/chat-subs'), act('Modo lento 30s (liga/desliga)', '/chat-lento?seg=30'),
      act('Modo só emotes (liga/desliga)', '/chat-emote'), act('Modo só seguidores (liga/desliga)', '/chat-seguidores'), act('Shield Mode (liga/desliga)', '/chat-shield'),
      act('Comercial de 30 segundos', '/comercial?seg=30'), act('Comercial de 60 segundos', '/comercial?seg=60'), act('Comercial de 90 segundos', '/comercial?seg=90'),
      act('Adiar o próximo anúncio (5 min)', '/anuncio-adiar'), act('Marcador na live (para achar no VOD)', '/marcador', { param: 'texto', placeholder: 'Descrição (opcional)' }), act('Mensagem pronta no chat', '/chat-mensagem', { param: 'texto', placeholder: 'Ex.: já volto!' })
    ]),
    g('OBS (controle direto)', [
      act('Iniciar/parar a live (alterna)', '/obs-live'), act('Iniciar gravação/parar (alterna)', '/obs-gravar'), act('Pausar/retomar gravação', '/obs-pausar-gravacao'),
      act('Silenciar/ligar microfone', '/obs-mutar?nome=mic'), act('Silenciar/ligar áudio do desktop', '/obs-mutar?nome=desktop'), act('Salvar replay', '/obs-replay'),
      ...(obs.state.scenes || []).map(n => act('Cena do OBS: ' + n, '/obs-cena?nome=' + enc(n)))
    ]),
    g('Alertas do GM', [act('Pular o alerta da tela', '/alerta-pular'), act('Pausar/retomar os alertas', '/alerta-pausar'), act('Limpar a fila de alertas', '/alerta-limpar')]),
    g('Clipe', [act('Criar clipe agora', '/clipe'), act('Avisar clipe no chat (liga/desliga)', '/clipe-aviso')]),
    g('Música', [
      act('Pular música', '/musica-pular'), act('Música anterior', '/musica-anterior'), act('Pausar/retomar (alterna)', '/musica-alternar'), act('Pausar', '/musica-pausar'), act('Retomar', '/musica-retomar'),
      act('Playlist de fundo (liga/desliga)', '/playlist-alternar'), act('Volume +5', '/musica-volume-mais'), act('Definir volume', '/musica-volume', { param: 'v', placeholder: '0 a 100' }), act('Tocar playlist pelo nome', '/playlist-tocar', { param: 'nome', placeholder: 'Nome da playlist' }), act('Trocar de perfil de layout', '/perfil', { param: 'nome', placeholder: 'Nome do perfil' }), act('Volume -5', '/musica-volume-menos'), act('Limpar fila', '/musica-limpar')
    ]),
    g('Cenas', [act('Próxima cena', '/cena-proxima'), ...(c.scenes || []).map(s => act('Ir para: ' + s.name, '/cena?id=' + enc(s.id)))]),
    g('Camadas (cena atual e globais)', [
      ...[...(((c.scenes || []).find(s => s.id === c.activeScene) || {}).layers || []), ...(c.globalLayers || [])]
        .filter(l => l.name).map(l => act('Mostrar/esconder: ' + l.name, '/camada?id=' + enc(l.id)))
    ]),
    g('Testar resgates no OBS', (c.rewards || []).map(r => act('Testar: ' + r.title, '/resgate-testar?id=' + enc(r.id))))
  ].filter(x => x.items.length);
  return { base: `${overlay.base()}/deck/${deckToken()}`, groups };
});
// ---- OBS (controle direto) ----
const obsView = () => { const c = obs.conf(); return { config: { enabled: c.enabled, host: c.host, port: c.port, hasPassword: !!c.password }, state: obs.state }; };
obs.on('state', () => send('obs', obsView()));
handle('obs:get', () => obsView());
handle('obs:set', patch => {
  patch = patch || {};
  const out = {};
  if ('enabled' in patch) out.obsEnabled = !!patch.enabled;
  if ('host' in patch) { const h = String(patch.host || '').trim() || '127.0.0.1'; if (!/^[\w.\-]{1,100}$/.test(h)) throw new Error('Endereço inválido. Use 127.0.0.1 se o OBS está neste computador.'); out.obsHost = h; }
  if ('port' in patch) { const n = Math.round(Number(patch.port)); if (!(n >= 1 && n <= 65535)) throw new Error('Porta inválida (normalmente 4455).'); out.obsPort = n; }
  if ('password' in patch && patch.password !== null) out.obsPassword = String(patch.password).slice(0, 200);
  cfg.set(out);
  obs.start();
  return obsView();
});
handle('obs:scene', n => obs.setScene(n));
handle('channels:names', () => ({ twitch: (twitch.user && twitch.user.login) || '', kick: cfg.get().kickChannel || '' }));
// ---- Som e imagem (filtros do OBS) ----
const fxOn = () => { if (!obs.state || !obs.state.connected) throw new Error('Conecte o OBS primeiro (painel OBS > Configurar).'); };
let meterInput = '', meterLast = 0, calib = null;
obs.on('meters', inputs => {
  const pick = name => {
    const i = inputs.find(x => x.inputName === name);
    if (!i || !Array.isArray(i.inputLevelsMul) || !i.inputLevelsMul.length) return null;
    let m = 0, p = 0;
    for (const ch of i.inputLevelsMul) { m = Math.max(m, ch[0] || 0); p = Math.max(p, ch[1] || 0); }
    return [obsfx.db(m), obsfx.db(p)];
  };
  if (calib) { const v = pick(calib.name); if (v) calib.samples.push(v); }
  if (meterInput && Date.now() - meterLast > 60) { const v = pick(meterInput); if (v) { meterLast = Date.now(); send('fx:level', { mag: v[0], peak: v[1] }); } }
});
handle('fx:meter', name => { meterInput = String(name || ''); obs.meters(!!meterInput || !!calib); return true; });
handle('fx:audio-list', () => { fxOn(); return obsfx.audioInputs(obs); });
handle('fx:cam-list', async () => { fxOn(); return (await obscam.listInputs(obs)).filter(i => i.camera); });
handle('fx:voice-get', name => { fxOn(); return obsfx.readVoice(obs, String(name)); });
handle('fx:voice-set', (name, v) => { fxOn(); return obsfx.applyVoice(obs, String(name), v); });
handle('fx:remove', name => { fxOn(); return obsfx.removeOurs(obs, String(name)); });
handle('fx:cam-get', name => { fxOn(); return obsfx.readCam(obs, String(name)); });
handle('fx:cam-set', (name, c) => { fxOn(); return obsfx.applyCam(obs, String(name), c); });
handle('fx:shot', name => { fxOn(); return obsfx.shot(obs, String(name)); });
// efeitos da câmera (espelhar, formato, enquadrar, fundo): guardados por fonte em camFx
handle('fx:effects-get', async name => { fxOn(); name = String(name); return obsfx.readEffects(obs, name, (cfg.get().camFx || {})[name]); });
handle('fx:effects-set', async (name, fx) => {
  fxOn(); name = String(name);
  const r = await obsfx.applyEffects(obs, name, fx, overlay.mediaDir());
  cfg.set({ camFx: { ...(cfg.get().camFx || {}), [name]: r.fx } });
  return r;
});
handle('fx:check', () => { fxOn(); return obsfx.check(obs); });
handle('fx:calibrate', async name => {
  fxOn();
  name = String(name);
  if (calib) throw new Error('Já estou calibrando.');
  const cur = (await obsfx.readVoice(obs, name)).settings;
  // só a remoção de ruído ligada enquanto escuta
  await obsfx.applyVoice(obs, name, { ...cur, noise: cur.noise === 'off' ? 'strong' : cur.noise, gain: 0, gate: false, comp: 'off', limiter: false });
  const vol = await obs.request('GetInputVolume', { inputName: name }).catch(() => ({ inputVolumeDb: 0 }));
  const mute = await obs.request('GetInputMute', { inputName: name }).catch(() => ({ inputMuted: false }));
  if (mute.inputMuted) { await obsfx.applyVoice(obs, name, cur); throw new Error('Esse microfone está mudo no OBS. Tire o mudo e tente de novo.'); }
  calib = { name, samples: [] };
  obs.meters(true);
  try {
    for (let s = 10; s > 0; s--) { send('fx:cal', { left: s }); await new Promise(r => setTimeout(r, 1000)); }
    const res = obsfx.calibrate(calib.samples, Number(vol.inputVolumeDb) || 0);
    const settings = await obsfx.applyVoice(obs, name, { ...cur, noise: cur.noise === 'off' ? 'strong' : cur.noise, gain: res.gain, gate: true, gateOpen: res.gateOpen, comp: cur.comp === 'off' ? 'medium' : cur.comp, limiter: true });
    return { ...res, settings };
  } catch (e) {
    await obsfx.applyVoice(obs, name, cur).catch(() => {});
    throw e;
  } finally {
    calib = null; send('fx:cal', { left: 0 });
    obs.meters(!!meterInput);
  }
});
handle('obs:video-inputs', () => obscam.listInputs(obs));
handle('obs:cam-status', () => ({ obs: !!(obs.state && obs.state.connected), last: obscam.status() }));
handle('obs:cam-sync', () => new Promise(res => { camSync(); setTimeout(() => res({ obs: !!(obs.state && obs.state.connected), last: obscam.status() }), 1200); }));
handle('obs:cam-create', what => obscam.create(obs, ['camera', 'screen', 'window', 'game'].includes(what) ? what : 'camera'));
handle('obs:cam-devices', name => obscam.devices(obs, String(name || '')));
handle('obs:cam-device', (name, value) => obscam.setDevice(obs, String(name || ''), value).then(() => camSync()));
handle('obs:stream', () => obs.stream());
handle('obs:record', () => obs.record());
handle('obs:pause', () => obs.pauseRecord());
handle('obs:mute', k => obs.mute(k));
// ---- Bot do GM ----
const botView = () => ({
  bot: cfg.get().bot || bot.clean({}), discordWebhook: cfg.get().discordWebhook || '', account: bot.account(), twitchOn: !!twitch.user,
  controls: Object.entries(bot.CONTROLS).map(([name, c]) => ({ name, desc: c.desc, usage: c.usage })),
  perms: bot.PERMS.map(id => ({ id, label: bot.PERM_LABEL[id] })),
  eventKinds: Object.entries(bot.EVENT_KINDS).map(([id, e]) => ({ id, label: e.label, text: e.text })),
  discordLast: cfg.get().discordLastAt || 0, reserved: bot.RESERVED, prefix: cfg.get().srPrefix || '!', discordDefault: bot.DISCORD_DEFAULT
});
handle('bot:get', () => botView());
handle('bot:set', patch => {
  const next = bot.clean(patch && patch.bot, cfg.get().bot);
  const out = { bot: next };
  if (patch && 'discordWebhook' in patch) {
    const w = String(patch.discordWebhook || '').trim();
    if (w && !bot.DISCORD_RE.test(w)) throw new Error('Esse link não parece um webhook do Discord (começa com https://discord.com/api/webhooks/).');
    out.discordWebhook = w;
  }
  cfg.set(out);
  return botView();
});
handle('bot:login', async () => { await bot.login(); return botView(); });
handle('bot:logout', () => { bot.logout(); return botView(); });
handle('bot:mod', () => bot.makeMod());
handle('bot:test', async () => {
  if (!twitch.user) throw new Error('Conecte a Twitch primeiro.');
  await bot.say(cfg.get().botAccess ? 'Olá! O bot do GM Stream está funcionando. 🤖' : 'Teste do bot (ainda sem conta separada: saiu pela sua conta).');
  return 'Mensagem de teste enviada no chat.';
});
handle('bot:discord-test', () => bot.announce());
handle('deck:newtoken', () => { cfg.set({ deckToken: crypto.randomBytes(12).toString('hex') }); return true; });

// ---- Estúdio de telas: salvar escolhas, exportar PNG, adicionar à cena ----
const pngBuf = b64 => {
  const buf = Buffer.from(String(b64 || ''), 'base64');
  if (buf.length < 100 || buf.length > 20 * 1024 * 1024 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('Imagem inválida.');
  return buf;
};
handle('studio:save', st => {
  if (!st || typeof st !== 'object' || JSON.stringify(st).length > 60000) throw new Error('Dados do estúdio inválidos.');
  cfg.set({ studio: JSON.parse(JSON.stringify(st)) });
});
handle('studio:export', async o => {
  const buf = pngBuf(o && o.png);
  const name = String((o && o.name) || 'tela.png').replace(/[^\w.\-]+/g, '_');
  const r = await dialog.showSaveDialog(win, { title: 'Salvar imagem', defaultPath: path.join(app.getPath('pictures'), name), filters: [{ name: 'Imagem PNG', extensions: ['png'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, buf);
  return r.filePath;
});
handle('capture:windows', async () => {   // janelas abertas, para o Retorno do OBS capturar o projetor do OBS
  const { desktopCapturer } = require('electron');
  const src = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false });
  return src.filter(x => x.name && x.name.trim()).map(x => ({ id: x.id, name: x.name.slice(0, 120) }));
});
handle('emotes:get', () => ({ enabled: cfg.get().chatEmotes !== false, map: emotes.map }));
// ---- LivePix: pedido de música por doação ----
const livepix = require('./livepix');
livepix.on('status', st => send('livepix', st));
handle('livepix:get', () => livepix.state);
livepix.on('donation', async d => {
  summary.donation(d);
  const c = cfg.get();
  if (!c.srLivepix) return;
  const money = d.currency === 'BRL' ? d.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : `${d.amount} ${d.currency}`;
  if (d.flagged) { notify(`LivePix: a doação de ${d.user} (${money}) foi marcada pela moderação do LivePix e não entrou na fila.`); return; }
  if (!d.message) { notify(`LivePix: ${d.user} doou ${money} sem escrever o nome de uma música.`, 'info'); return; }
  if (d.currency === 'BRL' && d.amount < (Number(c.srLivepixMin) || 0)) {
    notify(`LivePix: ${d.user} doou ${money} (o mínimo para pedir música é ${(Number(c.srLivepixMin) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}): "${d.message}"`, 'info');
    bot.say(`💜 ${d.user}, obrigada pela doação! Para pedir música o valor mínimo é ${(Number(c.srLivepixMin) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`);
    return;
  }
  try {
    const { item } = await songs.add(d.message, d.user, true, 'livepix');   // quem doou não conta no limite de pedidos por pessoa
    send('event', withTime({ kind: 'music', user: d.user, text: `pediu uma música com doação de ${money}`, message: item.title }));
    bot.say(`💜 ${d.user} pediu uma música com doação e ela entrou na fila: ${item.title} 💜`);
  } catch (e) {
    notify(`LivePix: ${d.user} doou ${money}, mas não consegui adicionar "${d.message}": ${e.message}`);
    bot.say(`💜 ${d.user}, obrigada pela doação! Não consegui adicionar "${d.message}" (${e.message}). Fale com a streamer para resolver.`);
  }
});

// ---- Live no YouTube ----
const ytlive = require('./ytlive');
ytlive.on('code', code => notify(`Entre no Google e digite este código: ${code}`, 'info'));
handle('ytlive:get', () => {
  const c = cfg.get();
  return { clientId: c.ytClientId || '', hasSecret: !!c.ytClientSecret, connected: !!c.ytRefresh, channel: c.ytChannel || '', presets: c.ytPresets || [], last: c.ytLast || null, categories: ytlive.CATEGORIES };
});
handle('ytlive:setup', o => {
  o = o || {};
  const p = { ytClientId: String(o.clientId || '').trim().slice(0, 200) };
  if (o.clientSecret && String(o.clientSecret).trim()) p.ytClientSecret = String(o.clientSecret).trim().slice(0, 200);
  if (p.ytClientId !== cfg.get().ytClientId) { p.ytAccess = ''; p.ytRefresh = ''; p.ytChannel = ''; }
  cfg.set(p);
});
handle('ytlive:login', () => ytlive.login());
handle('ytlive:logout', () => { ytlive.logout(); });
handle('ytlive:save', o => {
  o = o || {};
  const presets = (Array.isArray(o.presets) ? o.presets : []).slice(0, 20).map(ytlive.cleanPreset);
  const p = { ytPresets: presets };
  if (o.last) p.ytLast = ytlive.cleanPreset(o.last);
  cfg.set(p);
});
handle('ytlive:thumb', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha a miniatura da live', properties: ['openFile'], filters: [{ name: 'Imagem (PNG ou JPG, até 2 MB)', extensions: ['png', 'jpg', 'jpeg'] }] });
  return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
});
handle('ytlive:create', async o => {
  o = o || {};
  const res = await ytlive.create(o.preset, { start: o.start });
  if (cleanFlag(o.preset)) connectPlatforms(['youtube']);
  return res;
});
const cleanFlag = p => !!(p && p.useInChat);
handle('about:save', st => {
  if (!st || typeof st !== 'object' || JSON.stringify(st).length > 60000) throw new Error('Dados inválidos.');
  cfg.set({ about: JSON.parse(JSON.stringify(st)) });
});
handle('about:export-all', async o => {   // salva todos os painéis numa pasta escolhida
  const files = ((o && o.files) || []).slice(0, 30);
  if (!files.length) throw new Error('Nada para salvar.');
  const bufs = files.map(f => ({ name: String(f.name || 'painel.png').replace(/[^\w.\-]+/g, '_'), buf: pngBuf(f.png) }));
  const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta para salvar os painéis', defaultPath: app.getPath('pictures'), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths.length) return null;
  for (const f of bufs) fs.writeFileSync(path.join(r.filePaths[0], f.name), f.buf);
  return r.filePaths[0];
});
handle('studio:to-scene', o => {
  const buf = pngBuf(o && o.png);
  const c = cfg.get();
  if (!(o && o.saveOnly) && !(c.scenes || []).some(s => s.id === c.activeScene)) throw new Error('Crie e selecione uma cena primeiro (Editor de cenas).');
  const file = `tela_${Date.now()}.png`;
  fs.mkdirSync(overlay.mediaDir(), { recursive: true });
  fs.writeFileSync(path.join(overlay.mediaDir(), file), buf);
  if (o && o.saveOnly) return { file };   // o Editor de cenas aberto põe a tela na cena que está editando
  const layer = { id: newId(), type: 'image', name: String((o && o.name) || 'Tela').slice(0, 60), x: 0, y: 0, w: 100, h: 100, visible: true, opacity: 100, image: file };
  const add = [layer];
  const cam = o && o.cam;
  const cur = c.scenes.find(s => s.id === c.activeScene);
  if (cam && !cur.layers.some(l => l.type === 'camera')) {   // a tela tem janela para a webcam: já põe a câmera no lugar
    const known = [...c.scenes.flatMap(s => s.layers), ...(c.globalLayers || [])].find(l => l.type === 'camera' && l.source);
    add.push({ id: newId(), type: 'camera', name: 'Câmera', x: cam.x, y: cam.y, w: cam.w, h: cam.h, visible: true, opacity: 100, source: known ? known.source : '', fit: 'fill', front: false });
  }
  // a tela (fundo/moldura) entra por baixo das camadas que já existem (chat, alertas...)
  saveScenes({ scenes: c.scenes.map(s => (s.id === c.activeScene ? { ...s, layers: [...add, ...s.layers] } : s)), globalLayers: c.globalLayers, active: c.activeScene });
  return { camera: add.length > 1 };
});

const webmBuf = b64 => {
  const buf = Buffer.from(String(b64 || ''), 'base64');
  if (buf.length < 1000 || buf.length > 120 * 1024 * 1024 || buf.readUInt32BE(0) !== 0x1a45dfa3) throw new Error('Vídeo inválido.');
  return buf;
};
handle('studio:video-export', async o => {
  const buf = webmBuf(o && o.webm);
  const name = String((o && o.name) || 'tela.webm').replace(/[^\w.\-]+/g, '_');
  const r = await dialog.showSaveDialog(win, { title: 'Salvar vídeo', defaultPath: path.join(app.getPath('videos'), name), filters: [{ name: 'Vídeo WebM', extensions: ['webm'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, buf);
  return r.filePath;
});
handle('studio:video-to-scene', o => {
  const buf = webmBuf(o && o.webm);
  const c = cfg.get();
  if (!(o && o.saveOnly) && !(c.scenes || []).some(s => s.id === c.activeScene)) throw new Error('Crie e selecione uma cena primeiro (Editor de cenas).');
  const file = `tela_${Date.now()}.webm`;
  fs.mkdirSync(overlay.mediaDir(), { recursive: true });
  fs.writeFileSync(path.join(overlay.mediaDir(), file), buf);
  const layer = { id: newId(), type: 'video', name: String((o && o.name) || 'Tela animada').slice(0, 60), x: 0, y: 0, w: 100, h: 100, visible: true, opacity: 100, video: file };
  saveScenes({ scenes: c.scenes.map(s => (s.id === c.activeScene ? { ...s, layers: [...s.layers, layer] } : s)), globalLayers: c.globalLayers, active: c.activeScene });
});

// ---- Clipes da live ----
let clipBusy = false, lastClip = 0;
let lastLive = null;
async function pollLive() {
  if (!twitch.user) {
    // Sem Twitch: o "Ao vivo" vem do Kick ou do YouTube (atualizados junto com os espectadores, de minuto em minuto)
    const info = [kick.info, ytchat.info].find(i => i && i.live) || { live: false };
    if (JSON.stringify(info) === JSON.stringify(lastLive)) return;
    lastLive = info; send('live', info); bot.onLive(info); summary.onLive(info);
    return;
  }
  try { const info = await twitch.isLive(); lastLive = info; send('live', info); bot.onLive(info); summary.onLive(info); viewers.set('twitch', info.live ? info.viewers : null); } catch {}
}
const viewers = require('./viewers');
viewers.on('change', s => { send('viewers', s); summary.viewers(s); });
async function pollViewers() {   // YouTube e Kick: de minuto em minuto (poupa a cota do YouTube)
  try { viewers.set('youtube', await ytchat.viewerCount()); } catch { /* mantém o último número */ }
  try { viewers.set('kick', await kick.viewerCount()); }
  catch (e) { viewers.set('kick', null, e.message || 'indisponível'); }
  if (!twitch.user) pollLive();
}
handle('viewers:get', () => ({ ...viewers.snapshot(), show: cfg.get().viewersShow !== false }));
const sleepMs = ms => new Promise(r => setTimeout(r, ms));
// Clipe que a Twitch ainda não terminou de criar: confere de 5 em 5 segundos (até ~2 min). Só mostra e anuncia o link quando ele existe de verdade.
async function finishClip(id, onReady) {
  for (let i = 0; i < 24; i++) {
    await sleepMs(5000);
    const c = await twitch.clipInfo(id);
    if (!c) continue;
    const list = (cfg.get().clips || []).map(x => (x.id === id ? { ...x, url: c.url, title: c.title, duration: c.duration, ready: true, failed: false } : x));
    cfg.set({ clips: list });
    send('clips', list);
    notify('Clipe pronto! Veja em Clipes.', 'ok');
    if (onReady) onReady(c.url);
    return;
  }
  const list = (cfg.get().clips || []).map(x => (x.id === id && !x.ready ? { ...x, failed: true } : x));
  cfg.set({ clips: list });
  send('clips', list);
  notify('A Twitch não terminou de criar o clipe. Isso acontece quando a live acabou de começar ou o clipe foi bloqueado; tente de novo em um minuto.');
}
async function makeClip(source, who, onReady) {
  if (!twitch.user) throw new Error('Conecte a Twitch primeiro.');
  if (clipBusy) throw new Error('Já estou criando um clipe. Aguarde alguns segundos.');
  if (Date.now() - lastClip < 8000) throw new Error('Aguarde alguns segundos entre um clipe e outro.');
  clipBusy = true;
  try {
    const live = await twitch.isLive();
    send('live', live);
    if (!live.live) throw new Error('Você não está ao vivo. O clipe só pode ser criado durante a transmissão.');
    const dur = Math.min(60, Math.max(5, Math.round(Number(cfg.get().clipDuration) || 30)));
    let clip;
    try { clip = await twitch.createClip(dur); }
    catch (e) {
      if (/scope|permission|missing/i.test(e.message)) e.message += ' Em Configurações, clique em Desconectar e depois em Conectar Twitch para liberar a criação de clipes.';
      throw e;
    }
    lastClip = Date.now();
    const rec = { ...clip, at: Date.now(), by: who || 'painel', source };
    const list = [rec, ...(cfg.get().clips || [])].slice(0, 50);
    cfg.set({ clips: list });
    send('clips', list);
    send('event', withTime({ kind: 'clip', user: who || 'Você', text: rec.ready ? 'criou um clipe' : 'criou um clipe (ainda processando)', message: rec.url }));
    const announce = url => { if (cfg.get().clipAnnounce) bot.say(`Clipe criado: ${url}`); };
    if (rec.ready) announce(rec.url);
    else finishClip(rec.id, url => { announce(url); if (onReady) onReady(url); });
    return rec;
  } finally { clipBusy = false; }
}
let hotkeyFails = [], mediaFail = false;
// Atalhos de teclado que executam as mesmas ações do Stream Deck (para controles que só apertam teclas, como o Rise Mode Controller).
function runHotkey(h) {
  try {
    const u = new URL('http://x' + h.path), action = u.pathname.slice(1), params = Object.fromEntries(u.searchParams);
    if (h.param && h.value) params[h.param] = h.value;
    const fn = DECK[action];
    if (!fn) return notify('Atalho ' + h.key + ': ação desconhecida.');
    Promise.resolve().then(() => fn(params)).then(m => notify('Atalho: ' + (typeof m === 'string' ? m : 'Feito.'), 'info'), e => notify('Atalho ' + h.key + ': ' + e.message));
  } catch (e) { notify('Atalho ' + h.key + ': ' + e.message); }
}
function registerClipKey() {
  globalShortcut.unregisterAll();
  let ok = true;
  const key = String(cfg.get().clipHotkey || '').trim();
  if (key) {
    try {
      ok = globalShortcut.register(key, () => {
        makeClip('atalho', null).then(r => notify(r.ready ? 'Clipe criado! Veja em Clipes.' : 'Clipe criado, a Twitch ainda está processando. Veja em Clipes.', 'ok')).catch(e => notify(e.message));
      });
    } catch { ok = false; }
  }
  // Teclas de mídia do teclado: anterior, pausar/continuar e próxima controlam o song request do GM.
  mediaFail = false;
  if (cfg.get().mediaKeys !== false) {
    const media = { MediaPlayPause: () => songs.togglePause(), MediaNextTrack: () => songs.skip(), MediaPreviousTrack: () => songs.previous() };
    for (const [k, fn] of Object.entries(media)) {
      let reg = false;
      try { reg = globalShortcut.register(k, () => { Promise.resolve().then(fn).catch(e => notify('Teclas de mídia: ' + e.message)); }); } catch {}
      if (!reg) mediaFail = true;
    }
  }
  hotkeyFails = [];
  for (const h of cfg.get().hotkeys || []) {
    let reg = false;
    try { reg = globalShortcut.register(h.key, () => runHotkey(h)); } catch {}
    if (!reg) hotkeyFails.push(h.id);
  }
  return ok;
}
const cleanHotkeys = list => (Array.isArray(list) ? list : []).slice(0, 30).map(h => {
  h = h || {};
  const key = String(h.key || '').trim();
  const path = String(h.path || '');
  if (!/^[A-Za-z0-9+]{1,40}$/.test(key) || !/^\/[\w-]{1,40}(\?.{0,400})?$/.test(path)) return null;
  const action = path.slice(1).split('?')[0];
  if (!DECK[action]) return null;
  return { id: /^[a-z0-9]{1,12}$/.test(h.id || '') ? h.id : Math.random().toString(36).slice(2, 10), key, path, label: String(h.label || action).slice(0, 80), param: h.param ? String(h.param).replace(/\W/g, '').slice(0, 20) : '', value: String(h.value || '').slice(0, 300) };
}).filter(Boolean).filter((h, i, a) => a.findIndex(x => x.key.toLowerCase() === h.key.toLowerCase()) === i);
handle('media:status', () => ({ on: cfg.get().mediaKeys !== false, fail: mediaFail }));
handle('hk:get', () => ({ list: cfg.get().hotkeys || [], fails: hotkeyFails }));
// ---- Comandos de voz (o reconhecimento roda na janela do GM; aqui ficam a config, o modelo e as ações) ----
const VOICE_DEF = {
  enabled: false, wake: 'computador', mic: '', conf: 0.6, beep: true, scenes: true,
  commands: [
    { phrase: 'clipe', path: '/clipe', label: 'Criar clipe agora' },
    { phrase: 'marcador', path: '/marcador', label: 'Marcador na live' },
    { phrase: 'anúncio', path: '/comercial?seg=30', label: 'Comercial de 30 segundos' },
    { phrase: 'próxima cena', path: '/cena-proxima', label: 'Próxima cena' },
    { phrase: 'pula música', path: '/musica-pular', label: 'Pular música' },
    { phrase: 'pausa música', path: '/musica-alternar', label: 'Pausar/retomar música' },
    { phrase: 'silencia microfone', path: '/obs-mutar?nome=mic', label: 'Silenciar/ligar microfone' }
  ]
};
const voiceWords = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
function voiceConf() {
  const v = { ...VOICE_DEF, ...(cfg.get().voice || {}) };
  return {
    enabled: !!v.enabled, wake: voiceWords(v.wake) || VOICE_DEF.wake, mic: String(v.mic || '').slice(0, 200),
    conf: Math.min(0.99, Math.max(0.3, Number(v.conf) || VOICE_DEF.conf)), beep: v.beep !== false, scenes: v.scenes !== false,
    commands: (Array.isArray(v.commands) ? v.commands : []).slice(0, 40).map(c => {
      const pth = String((c && c.path) || '');
      const action = pth.slice(1).split('?')[0];
      if (!voiceWords(c.phrase) || !/^\/[\w-]{1,40}(\?.{0,400})?$/.test(pth) || !DECK[action]) return null;
      return { phrase: voiceWords(c.phrase), path: pth, label: String(c.label || action).slice(0, 80), param: c.param ? String(c.param).replace(/\W/g, '').slice(0, 20) : '', value: String(c.value || '').slice(0, 300) };
    }).filter(Boolean)
  };
}
handle('voice:get', () => {
  const v = voiceConf(), c = cfg.get();
  // "cena <nome>" para cada cena do GM (se ligado)
  const sceneCmds = v.scenes ? (c.scenes || []).map(s => ({ phrase: voiceWords('cena ' + s.name), path: '/cena?id=' + encodeURIComponent(s.id), label: 'Ir para: ' + s.name, auto: true })).filter(x => x.phrase.length > 5) : [];
  return { ...v, sceneCmds, model: voicemodel.status(app.getPath('userData')), modelUrl: overlay.base() + '/voice-model.tar.gz' };
});
handle('voice:set', patch => { cfg.set({ voice: { ...voiceConf(), ...(patch || {}) } }); cfg.set({ voice: voiceConf() }); return voiceConf(); });
handle('voice:model-download', () => voicemodel.download(app.getPath('userData'), p => send('voice:dl', p)));
handle('voice:model-import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Modelo de voz do Vosk (.zip)', filters: [{ name: 'Zip', extensions: ['zip'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  return voicemodel.install(app.getPath('userData'), fs.readFileSync(r.filePaths[0]));
});
// O reconhecedor roda numa janela escondida e isolada (voice/voice.html): o Vosk precisa de eval, que a janela principal proíbe.
let voiceWin = null, voiceMode = 'stop', voiceReady = false, voiceStatus = { type: 'status', text: 'Comandos de voz desligados.', running: false };
function voiceEngine(mode) {
  voiceMode = mode;
  if (mode === 'stop') {
    if (voiceWin && !voiceWin.isDestroyed()) voiceWin.destroy();
    voiceWin = null; voiceReady = false;
    voiceStatus = { type: 'status', text: 'Comandos de voz desligados.', kind: '', running: false };
    send('voice:event', voiceStatus);
    return voiceStatus;
  }
  if (!voiceWin || voiceWin.isDestroyed()) {
    voiceReady = false;
    voiceWin = new BrowserWindow({ show: false, width: 320, height: 200, skipTaskbar: true, webPreferences: { preload: path.join(__dirname, 'voice', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
    voiceWin.loadURL(overlay.base() + '/voz');   // servida pelo servidor local: o reconhecedor guarda o modelo no IndexedDB, que não funciona em file://
    voiceWin.on('closed', () => { voiceWin = null; voiceReady = false; });
  } else if (voiceReady) voiceWin.webContents.send('voice:mode', mode);
  return voiceStatus;
}
ipcMain.on('voice:event', (e, d) => {
  if (!voiceWin || voiceWin.isDestroyed() || e.sender !== voiceWin.webContents || !d) return;
  if (d.type === 'ready') { voiceReady = true; e.sender.send('voice:mode', voiceMode); return; }
  if (d.type === 'status') voiceStatus = d;
  send('voice:event', d);
  if (d.toast) notify(d.toast, d.ok ? 'ok' : 'error');
});
handle('voice:engine', mode => voiceEngine(['on', 'free', 'stop'].includes(mode) ? mode : 'stop'));
handle('voice:state', () => voiceStatus);
handle('voice:run', async cmd => {
  const u = new URL('http://x' + String((cmd && cmd.path) || '')), action = u.pathname.slice(1), params = Object.fromEntries(u.searchParams);
  if (cmd.param && cmd.value) params[cmd.param] = cmd.value;
  const fn = DECK[action];
  if (!fn) throw new Error('Ação desconhecida.');
  const m = await fn(params);
  return typeof m === 'string' ? m : 'Feito.';
});
handle('hk:save', list => {
  cfg.set({ hotkeys: cleanHotkeys(list) });
  registerClipKey();
  return { list: cfg.get().hotkeys, fails: hotkeyFails };
});
handle('clip:diag', async () => {
  if (!twitch.user) throw new Error('Conecte a Twitch primeiro.');
  const live = await twitch.isLive();
  if (!live.live) throw new Error('Você não está ao vivo. O teste precisa ser feito com a live no ar.');
  return (await twitch.clipDiag(Math.min(60, Math.max(5, Math.round(Number(cfg.get().clipDuration) || 30))))).join('\n');
});
handle('clip:create', () => makeClip('painel', null));
handle('clip:recheck', async id => {   // botão "Verificar": a Twitch já terminou de criar?
  const c = await twitch.clipInfo(id);
  if (!c) throw new Error('A Twitch ainda não tem esse clipe. Se passou de 2 minutos, ele provavelmente não foi criado: tente de novo.');
  const list = (cfg.get().clips || []).map(x => (x.id === id ? { ...x, url: c.url, title: c.title, duration: c.duration, ready: true, failed: false } : x));
  cfg.set({ clips: list });
  return list;
});
handle('clips:get', () => cfg.get().clips || []);
handle('clips:remove', id => { const list = (cfg.get().clips || []).filter(c => c.id !== id); cfg.set({ clips: list }); return list; });
handle('live:get', async () => { await pollLive(); });
handle('open:queue', () => shell.openExternal('https://dashboard.twitch.tv/viewer-rewards/channel-points/reward-queue'));
handle('redemption:set', (reward, id, st) => twitch.setRedemption(reward, id, st));
handle('songs:add', q => songs.add(q, twitch.user ? twitch.user.display_name : 'streamer', true, 'panel').then(r => r.item.title));
// ---- Playlists ----
const plChanged = () => { songs.resetPlaylist(); send('playlists', playlists.state()); return playlists.state(); };
handle('pl:get', () => playlists.state());
handle('pl:create', name => { const id = playlists.create(name); const s = playlists.settings(); if (!s.active) playlists.setSettings({ active: id }); plChanged(); return id; });
handle('pl:rename', (id, name) => { playlists.rename(id, name); return plChanged(); });
handle('pl:delete', id => { playlists.remove(id); return plChanged(); });
handle('pl:clear', id => { playlists.clear(id); return plChanged(); });
handle('pl:remove-item', (id, key) => { playlists.removeItem(id, key); return plChanged(); });
handle('pl:move', (id, key, dir) => { playlists.move(id, key, dir); return plChanged(); });
handle('pl:settings', patch => {
  playlists.setSettings(patch || {});
  plChanged();
  const s = playlists.settings();
  if (s.autoplay && s.active && (!songs.current)) songs.next();   // ligou a playlist com a fila parada: começa a tocar
  return playlists.state();
});
// Playlist do Spotify: via = 'youtube' (toca pelo YouTube, sem Premium; procura cada música na hora de tocar)
// ou 'spotify' (toca no app do Spotify, precisa de Premium e do Spotify aberto).
async function importSpotify(id, link, via) {
  const r = await spotify.playlist(link, 500);
  const items = r.items.map(i => via === 'spotify'
    ? { src: 'spotify', ...i, by: 'Spotify' }
    : { src: 'youtube', id: 'sp-' + i.id, title: i.title, url: '', q: i.title, durationSec: i.durationSec, by: 'Spotify' });
  const n = playlists.add(id, items);
  plChanged();
  return `${n} música(s) importadas de "${r.title}"${r.skipped ? ` (${r.skipped} ignorada(s): arquivos locais ou podcasts)` : ''}${n < r.items.length ? `; ${r.items.length - n} já estavam na playlist` : ''}.`;
}
handle('pl:spotify-list', () => spotify.myPlaylists());
handle('pl:spotify-import', (id, link, via) => importSpotify(id, String(link || ''), via === 'spotify' ? 'spotify' : 'youtube'));
async function plAdd(id, query, out) {   // música ou playlist inteira (YouTube ou Spotify) por link ou nome
  query = String(query || '').trim();
  if (!query) throw new Error('Cole o link ou escreva o nome da música.');
  if (spotify.isPlaylistLink(query)) {
    const r = await spotify.playlist(query, 500);
    if (out) out.title = r.title;
    const items = r.items.map(i => ({ src: 'youtube', id: 'sp-' + i.id, title: i.title, url: '', q: i.title, durationSec: i.durationSec, by: 'Spotify' }));
    const n = playlists.add(id, items); plChanged();
    return `${n} música(s) importadas de "${r.title}"${r.skipped ? ` (${r.skipped} ignorada(s))` : ''}.`;
  }
  if (/^https?:\/\/(www\.|music\.|m\.)?youtube\.com\/playlist\?/i.test(query)) {   // link de playlist inteira do YouTube
    const r = await yt.playlist(query, 200);
    if (out) out.title = r.title;
    const n = playlists.add(id, r.items.map(i => ({ ...i, by: 'Importada' })));
    plChanged();
    return `${n} música(s) importadas de "${r.title || 'playlist'}".`;
  }
  const { src, info } = await songs.lookup(query);
  if (out) out.title = info.title;
  const n = playlists.add(id, { src, ...info, by: 'Você' });
  plChanged();
  return n ? `Adicionada: ${info.title}` : 'Essa música já está na playlist.';
}
async function plAddNew(query) {   // cria uma playlist nova com o nome do link (ou da música) e já adiciona
  const id = playlists.create('Nova playlist'), out = {};
  try {
    const msg = await plAdd(id, query, out);
    if (out.title) playlists.rename(id, String(out.title).slice(0, 60));
    if (!playlists.settings().active) playlists.setSettings({ active: id });
    plChanged();
    return { id, msg: `Playlist "${out.title || 'Nova playlist'}" criada. ${msg}` };
  } catch (e) { playlists.remove(id); plChanged(); throw e; }
}
handle('pl:add', (id, query) => plAdd(id, query));
handle('pl:add-new', query => plAddNew(query));
handle('pl:add-from-queue', (id, uid) => {   // salva uma música da fila (ou a que está tocando) na playlist
  const it = uid === 'current' ? songs.current : [songs.current, ...songs.queue].find(i => i && i.uid === uid);
  if (!it) throw new Error('Essa música não está mais na fila.');
  const n = playlists.add(id, { ...it, by: it.user });
  plChanged();
  return n ? `Salva na playlist: ${it.title}` : 'Essa música já está na playlist.';
});
async function playlistPlay(id) {   // playlist vira a ativa, liga e começa a tocar
  const pl = playlists.find(id);
  if (!pl) throw new Error('Playlist não encontrada.');
  if (!pl.items.length) throw new Error('Essa playlist está vazia. Adicione músicas em Gerenciar.');
  playlists.setSettings({ active: id, autoplay: true });
  send('playlists', playlists.state());
  await songs.playPlaylist();
  return `Tocando a playlist "${pl.name}".`;
}
handle('pl:play-list', id => playlistPlay(id));
handle('pl:play-item', (id, key) => {
  const pl = playlists.find(id), it = pl && pl.items.find(i => playlists.keyOf(i) === key);
  if (!it) throw new Error('Música não encontrada.');
  return songs.playNow(it);
});
handle('songs:skip', () => songs.skip());
handle('songs:previous', () => songs.previous());
handle('songs:pause', () => songs.togglePause());
handle('songs:volume', v => songs.setVolume(Number(v)));
handle('songs:remove', uid => songs.remove(uid));

// ---- Resumo da live ----
const DISCORD_HOOK = /^https:\/\/(?:[a-z]+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/i;
async function summaryToDiscord(rep) {
  const c = cfg.get();
  if (!DISCORD_HOOK.test(c.discordWebhook || '')) throw new Error('Cole o link do webhook do Discord em Bot do GM > Discord primeiro.');
  const r = await fetch(c.discordWebhook, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: summary.toText(rep, (twitch.user && twitch.user.login) || '').slice(0, 1990), username: 'GM Stream', allowed_mentions: { parse: [] } })
  });
  if (!r.ok) throw new Error('O Discord recusou a mensagem (código ' + r.status + '). Confira o link do webhook.');
}
summary.on('done', rep => {
  send('summary:done', rep);
  if (cfg.get().summaryDiscord) summaryToDiscord(rep).then(() => notify('Resumo da live enviado ao Discord.', 'ok')).catch(e => notify('Resumo no Discord: ' + e.message));
});
const findSummary = id => { const r = summary.list().find(h => h.id === id); if (!r) throw new Error('Esse resumo não existe mais.'); return r; };
handle('summary:list', () => ({ history: summary.list(), current: summary.current(), channel: (twitch.user && twitch.user.login) || '' }));
handle('summary:remove', id => summary.remove(String(id)));
handle('summary:text', id => summary.toText(findSummary(String(id)), (twitch.user && twitch.user.login) || ''));
handle('summary:discord', id => summaryToDiscord(findSummary(String(id))));
handle('summary:finish', () => { const r = summary.finish(); if (!r) throw new Error('Nenhuma live em andamento (ou ela durou menos de 3 minutos, sem nada para resumir).'); return r; });

const single = app.requestSingleInstanceLock();
if (!single) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
// Rodando pela pasta (npm start / atalho) usa outro identificador: assim o Windows não confunde com o programa instalado e mostra o ícone certo.
const AUMID = app.isPackaged ? 'com.livehub.app' : 'com.livehub.app.dev';
app.setAppUserModelId(AUMID);
// Ao abrir: depois de dar tempo de conectar, avisa o que está configurado e não conectou.
// TikTok fica de fora: ele só conecta quando você está ao vivo lá.
function startupCheck() {
  const c = cfg.get(), off = [], ess = essentialList();
  const NAME = { twitch: 'Twitch', streamlabs: 'Streamlabs', streamelements: 'StreamElements', spotify: 'Spotify', youtube: 'YouTube', kick: 'Kick', tiktok: 'TikTok' };
  const not = k => k === 'spotify' ? !spotify.loggedIn() : (!status[k] || status[k].state !== 'connected');
  const setUp = { twitch: true, streamlabs: !!c.streamlabsToken, streamelements: !!c.streamelementsToken, spotify: !!c.spotifyRefresh,
    youtube: !!(status.youtube && status.youtube.state !== 'off'), kick: !!(status.kick && status.kick.state !== 'off'), tiktok: false };
  for (const k of ESS) if (not(k) && (ess.includes(k) || setUp[k])) off.push(NAME[k] + (ess.includes(k) ? ' (essencial)' : ''));
  if (!off.length) return;
  send('toast', { msg: `Não conectado: ${off.join(', ')}. Confira em Configurações.`, kind: 'error' });
}
app.whenReady().then(() => {
  setTimeout(startupCheck, 20000);
  if (!single) return;
  summary.init(app.getPath('userData'));
  setTimeout(() => { if (voiceConf().enabled) voiceEngine('on'); }, 6000);   // comandos de voz ligados: começa a ouvir
  setTimeout(() => songs.warm(), 8000);   // deixa a primeira música pronta para tocar
  deckToken();
  createWindow();
  registerClipKey();
  setInterval(pollLive, 30000);
  livepix.restart();
  yt.player.setFast(!!cfg.get().srFastMode);
  setTimeout(pollViewers, 15000); setInterval(pollViewers, 60000);
  obs.start();
  updater.start();
  try { require('electron').powerMonitor.on('resume', () => obs.wake()); } catch {}
  remoteApply();
  overlay.start(m => notify(m), listFonts, r => (r && r.info ? send('event', withTime({ kind: 'music', user: 'OBS', text: String(r.what || '').slice(0, 120), message: r.name || '' })) : notify('OBS' + (r && r.name ? ` (${String(r.name).slice(0, 60)})` : '') + ': ' + String((r && r.what) || 'erro') + (r && r.url ? ' (' + String(r.url).slice(0, 120) + ')' : ''))));
  if (!(cfg.get().scenes || []).length) saveScenes({ scenes: [{ id: newId(), name: 'Cena 1', layers: [] }], globalLayers: [], active: '' });
  else pushScene();
  if (cfg.get().twitchAccess) twitch.connect().catch(e => notify(e.message));
  streamlabs.connect();
  streamelements.connect();
  connectPlatforms();
});
app.on('will-quit', () => { summary.flush(true); globalShortcut.unregisterAll(); try { yt.player.setFast(false); yt.player.stop(); } catch {} });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { if (voiceWin && !voiceWin.isDestroyed()) voiceWin.destroy(); });

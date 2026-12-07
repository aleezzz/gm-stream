const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const SECRET = ['twitchAccess', 'twitchRefresh', 'spotifyAccess', 'spotifyRefresh', 'streamlabsToken', 'streamelementsToken', 'youtubeApiKey', 'deckToken', 'botAccess', 'botRefresh', 'discordWebhook', 'obsPassword', 'ytClientSecret', 'ytAccess', 'ytRefresh', 'livepixClientSecret', 'kickClientSecret', 'kickAccess', 'kickRefresh'];
const defaults = {
  twitchClientId: '', spotifyClientId: '', streamlabsToken: '', streamelementsToken: '',
  deckToken: '', ess_twitch: true, kickClientId: '', kickClientSecret: '', kickAccess: '', kickRefresh: '', kickExpires: 0, kickUserId: '', kickUserName: '', livePlatforms: null, updateUrl: '', updateAuto: true, obsEnabled: false, obsHost: '127.0.0.1', obsPort: 4455, obsPassword: '', bot: null, discordWebhook: '', botAccess: '', botRefresh: '', botExpires: 0, botUserId: '', botUserName: '', discordLastAt: 0, discordLastSeen: 0, discordLastStream: '', studio: null, about: null, playlists: [], srPlaylist: { active: '', autoplay: false, shuffle: true, saveRequests: false, interrupt: true }, youtubeApiKey: '', youtubeLive: '', kickChannel: '', kickChatroomId: '', tiktokUser: '',
  twitchAccess: '', twitchRefresh: '', twitchExpires: 0,
  spotifyAccess: '', spotifyRefresh: '', spotifyExpires: 0,
  srProvider: 'youtube', srOnly: false, srFastMode: false, srPrefix: '!', srMaxPerUser: 2, srMaxMinutes: 8,
  srChatEnabled: true, srRewardId: '', srRewardCost: 300, volume: 60, blacklist: [], rewards: [], overlayPort: 7777, ui: null, scenes: [], globalLayers: [], activeScene: '', clips: [], alertWidgets: [], hotkeys: [], mediaKeys: true, ytClientId: '', ytClientSecret: '', ytAccess: '', ytRefresh: '', ytExpires: 0, ytChannel: '', ytPresets: [], ytLast: null, chatEmotes: true, setupDone: false, srLivepix: false, srLivepixMin: 5, srDonationOnly: false, livepixClientId: '', livepixClientSecret: '', viewersShow: true, clipDuration: 30, clipHotkey: 'CommandOrControl+Alt+C', clipAnnounce: false, clipChatCmd: false, summaryAutoOpen: true, summaryDiscord: false, channelPresets: [], library: []
};
let data = null;
const file = () => path.join(app.getPath('userData'), 'config.json');

// O cofre do sistema (safeStorage) só funciona depois que o app fica pronto. Se a configuração for lida antes disso,
// os segredos (login da Twitch, senha do OBS...) ficam guardados como estão no arquivo e só são abertos depois;
// assim nunca são trocados por vazio nem gravados em branco.
const enc = v => (!v ? '' : safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(v).toString('base64') : v);
const dec = v => {
  if (v && v.startsWith('enc:')) {
    try { return safeStorage.decryptString(Buffer.from(v.slice(4), 'base64')); } catch { return ''; }
  }
  return v || '';
};
let raw = {}, secretsOpen = false;
const ready = () => { try { return app.isReady(); } catch { return false; } };

function get() {
  if (!data) {
    let disk = {};
    try { disk = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch {}
    data = { ...defaults, ...disk };
    for (const k of SECRET) { raw[k] = disk[k] || ''; data[k] = ''; }
  }
  if (!secretsOpen && ready()) {
    for (const k of SECRET) if (!data[k]) data[k] = dec(raw[k]);   // um segredo novo definido antes de abrir prevalece
    secretsOpen = true;
  }
  return data;
}
function set(patch) {
  get();
  Object.assign(data, patch);
  const out = { ...data };
  for (const k of SECRET) {
    if (secretsOpen) { out[k] = enc(out[k]); raw[k] = out[k]; }
    else out[k] = k in (patch || {}) ? patch[k] : raw[k];   // ainda fechado: mantém o que estava no arquivo
  }
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(out, null, 2));
}
module.exports = { get, set };

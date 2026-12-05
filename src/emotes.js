// Emotes de terceiros (BetterTTV e FrankerFaceZ), globais e do canal. Os emotes da própria Twitch já vêm dentro da mensagem.
const EventEmitter = require('events');

const get = async url => {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(url.split('/')[2] + ' respondeu ' + r.status);
  return r.json();
};
const https = u => (u && u.startsWith('//') ? 'https:' + u : u);
const safe = u => (typeof u === 'string' && /^https:\/\/(cdn\.betterttv\.net|cdn\.frankerfacez\.com|[a-z0-9-]+\.frankerfacez\.com)\//.test(u) ? u : '');

function bttv(list, out) {
  for (const e of list || []) if (e && e.code && e.id && /^[a-f0-9]+$/i.test(e.id)) out[e.code] = { u: `https://cdn.betterttv.net/emote/${e.id}/2x`, s: 'bttv' };
}
function ffz(j, out) {
  for (const set of Object.values((j && j.sets) || {})) for (const e of (set && set.emoticons) || []) {
    const u = safe(https((e.urls && (e.urls['2'] || e.urls['1'])) || ''));
    if (e.name && u) out[e.name] = { u, s: 'ffz' };
  }
}

class Emotes extends EventEmitter {
  constructor() { super(); this.map = {}; this.timer = null; }
  async load(channelId) {
    const out = {}, problems = [];
    // 404 nos emotes do canal só quer dizer que o canal não tem conta/emotes no FFZ ou no BTTV: não é erro, não avisa.
    const step = async (name, fn, quiet404) => { try { await fn(); } catch (e) { if (!(quiet404 && /\b404\b/.test(e.message))) problems.push(`${name}: ${e.message}`); } };
    await Promise.all([
      step('FFZ global', async () => ffz(await get('https://api.frankerfacez.com/v1/set/global'), out)),
      step('BTTV global', async () => bttv(await get('https://api.betterttv.net/3/cached/emotes/global'), out))
    ]);
    if (channelId) await Promise.all([
      step('FFZ canal', async () => ffz(await get('https://api.frankerfacez.com/v1/room/id/' + encodeURIComponent(channelId)), out), true),
      step('BTTV canal', async () => { const j = await get('https://api.betterttv.net/3/cached/users/twitch/' + encodeURIComponent(channelId)); bttv(j.channelEmotes, out); bttv(j.sharedEmotes, out); }, true)
    ]);   // os do canal vêm por último e vencem os globais de mesmo nome
    if (Object.keys(out).length || !Object.keys(this.map).length) this.map = out;
    this.emit('ready', Object.keys(this.map).length, problems);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(channelId).catch(() => {}), 30 * 60 * 1000);
    this.timer.unref && this.timer.unref();
    return problems;
  }
}
module.exports = new Emotes();
module.exports.bttv = bttv; module.exports.ffz = ffz;

// Ações na tela: o público faz algo aparecer no OBS por um tempo, por comando no chat (!qrcode) ou por resgate
// com pontos do canal da Twitch. Cada ação mostra uma camada das Cenas, troca para uma cena ou mostra uma
// imagem com som; depois do tempo, tudo volta como estava.
const EventEmitter = require('events');
const cfg = require('./config');

const PERMS = ['todos', 'subs', 'vips', 'mods', 'streamer'];
const ACTIONS = ['camada', 'cena', 'midia'];
const str = (v, max) => String(v == null ? '' : v).slice(0, max);
const int = (v, min, max, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d; };
const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const cmdName = v => String(v || '').trim().replace(/^[!\/.#]+/, '').toLowerCase();
const file = v => String(v || '').replace(/[\\/]/g, '').slice(0, 200);

function clean(raw, reserved) {
  raw = raw || {};
  const seen = new Set(), list = [];
  for (const t of Array.isArray(raw.list) ? raw.list.slice(0, 40) : []) {
    let cmd = cmdName(t.cmd);
    if (cmd && (!/^[\p{L}\p{N}_]{1,24}$/u.test(cmd) || (reserved || []).includes(cmd) || seen.has(cmd))) cmd = '';
    if (cmd) seen.add(cmd);
    list.push({
      id: str(t.id, 40) || newId(), name: str(t.name, 40) || 'Ação', enabled: t.enabled !== false,
      cmd, perm: PERMS.includes(t.perm) ? t.perm : 'todos',
      rewardId: str(t.rewardId, 80), rewardTitle: str(t.rewardTitle, 60),
      action: ACTIONS.includes(t.action) ? t.action : 'camada',
      layerId: str(t.layerId, 40), sceneId: str(t.sceneId, 40),
      image: file(t.image), sound: file(t.sound), text: str(t.text, 200), volume: int(t.volume, 0, 100, 80),
      duration: int(t.duration, 3, 600, 15), cooldown: int(t.cooldown, 0, 3600, 30), userCooldown: int(t.userCooldown, 0, 3600, 0),
      reply: str(t.reply, 300), uses: int(t.uses, 0, 1e9, 0)
    });
  }
  return { enabled: raw.enabled !== false, list };
}

const levelOf = badges => {
  const b = badges || [];
  if (b.includes('broadcaster')) return 4;
  if (b.includes('moderator')) return 3;
  if (b.includes('vip')) return 2;
  if (b.includes('subscriber') || b.includes('founder')) return 1;
  return 0;
};

class Triggers extends EventEmitter {
  constructor() { super(); this.ctx = null; this.last = new Map(); this.lastUser = new Map(); this.layerTimers = new Map(); this.temp = null; }
  init(ctx) {
    this.ctx = ctx;
    // se o GM fechou com uma camada aparecendo, ela volta a ficar escondida
    const ids = new Set(this.conf().list.filter(t => t.action === 'camada' && t.layerId).map(t => t.layerId));
    if (ids.size) this.setLayers(ids, false);
  }
  conf() { return clean(cfg.get().triggers); }

  // ---- Camadas e cenas ----
  setLayers(ids, visible) {
    const c = cfg.get();
    const apply = l => (ids.has(l.id) ? { ...l, visible } : l);
    let hit = false;
    const scenes = (c.scenes || []).map(s => ({ ...s, layers: s.layers.map(l => { if (ids.has(l.id)) hit = true; return apply(l); }) }));
    const globalLayers = (c.globalLayers || []).map(l => { if (ids.has(l.id)) hit = true; return apply(l); });
    if (!hit) return false;
    cfg.set({ scenes, globalLayers });
    this.ctx.pushScene();
    return true;
  }
  showLayer(t) {
    if (!t.layerId) throw new Error(`"${t.name}": escolha qual camada mostrar.`);
    if (!this.setLayers(new Set([t.layerId]), true)) throw new Error(`"${t.name}": a camada escolhida não existe mais.`);
    clearTimeout(this.layerTimers.get(t.layerId));   // se usarem de novo enquanto aparece, o tempo recomeça
    this.layerTimers.set(t.layerId, setTimeout(() => { this.layerTimers.delete(t.layerId); this.setLayers(new Set([t.layerId]), false); }, t.duration * 1000));
  }
  showScene(t) {
    const c = cfg.get();
    if (!(c.scenes || []).some(s => s.id === t.sceneId)) throw new Error(`"${t.name}": a cena escolhida não existe mais.`);
    const back = this.temp ? this.temp.back : c.activeScene;   // volta para a cena de antes da primeira troca
    if (this.temp) clearTimeout(this.temp.timer);
    cfg.set({ activeScene: t.sceneId }); this.ctx.pushScene();
    const timer = setTimeout(() => {
      const now = cfg.get();
      if (now.activeScene === t.sceneId && (now.scenes || []).some(s => s.id === back)) { cfg.set({ activeScene: back }); this.ctx.pushScene(); }
      this.temp = null;
    }, t.duration * 1000);
    this.temp = { back, timer };
  }
  showMedia(t, user, input) {
    const text = t.text.replace(/\{user\}/g, user).replace(/\{input\}/g, input || '');
    if (!t.image && !t.sound && !text) throw new Error(`"${t.name}": escolha uma imagem, um som ou um texto.`);
    this.ctx.overlay.broadcast({ type: 'alert', image: this.ctx.mediaUrl(t.image), sound: this.ctx.mediaUrl(t.sound), duration: Math.min(60, t.duration), volume: t.volume, text });
  }

  // ---- Disparo ----
  fire(t, user, input, test, platform) {
    if (!this.ctx.overlay.count()) this.ctx.notify('O OBS não está conectado ao GM Stream agora: a ação aparece quando ele conectar (camadas e cenas) ou fica guardada por 2 minutos (imagem e som).', 'info');
    if (t.action === 'camada') this.showLayer(t);
    else if (t.action === 'cena') this.showScene(t);
    else this.showMedia(t, user, input);
    if (!test) {
      const list = cfg.get().triggers;
      if (list && Array.isArray(list.list)) cfg.set({ triggers: { ...list, list: list.list.map(x => (x.id === t.id ? { ...x, uses: (x.uses || 0) + 1 } : x)) } });
      if (t.reply) this.ctx.say(t.reply.replace(/\{user\}/g, user).replace(/\{tempo\}/g, String(t.duration)), platform);
      this.ctx.log({ kind: 'reward', user, text: `ativou ${t.name}`, message: t.cmd ? '!' + t.cmd : (t.rewardTitle || '') });
    }
  }
  test(id, who) {
    const t = this.conf().list.find(x => x.id === id);
    if (!t) throw new Error('Ação não encontrada.');
    this.fire(t, who || 'Teste', who ? '' : 'texto de exemplo', true);
  }

  // Comando no chat. Devolve true se era uma ação (para ninguém mais tratar).
  onChat(m) {
    const T = this.conf();
    if (!T.enabled || !m || !m.text) return false;
    const prefix = cfg.get().srPrefix || '!';
    if (!m.text.startsWith(prefix)) return false;
    const [raw, ...args] = m.text.slice(prefix.length).trim().split(/\s+/);
    const name = cmdName(raw);
    const t = name && T.list.find(x => x.enabled && x.cmd === name);
    if (!t) return false;
    const level = levelOf(m.badges);
    if (level < PERMS.indexOf(t.perm)) return true;
    const now = Date.now(), staff = level >= 3;   // moderadores e o streamer não esperam
    const wait = t.cooldown * 1000 - (now - (this.last.get(t.id) || 0));
    if (!staff && wait > 0) { this.ctx.say(`@${m.user} ${t.name} volta em ${Math.ceil(wait / 1000)} s.`, m.platform || 'twitch'); return true; }
    const key = t.id + '|' + (m.userId || m.user);
    const uwait = t.userCooldown * 1000 - (now - (this.lastUser.get(key) || 0));
    if (!staff && uwait > 0) { this.ctx.say(`@${m.user} você pode usar ${prefix}${t.cmd} de novo em ${Math.ceil(uwait / 1000)} s.`, m.platform || 'twitch'); return true; }
    this.last.set(t.id, now); this.lastUser.set(key, now);
    try { this.fire(t, m.user, args.join(' '), false, m.platform || 'twitch'); } catch (e) { this.ctx.notify(e.message); }
    return true;
  }
  // Resgate com pontos do canal. Devolve true se esse resgate é de uma ação.
  onRedemption(r) {
    const T = this.conf();
    if (!T.enabled || !r || !r.rewardId) return false;
    const t = T.list.find(x => x.enabled && x.rewardId === r.rewardId);
    if (!t) return false;
    let ok = true;
    try { this.fire(t, r.user, r.input); } catch (e) { ok = false; this.ctx.notify(e.message); }
    this.ctx.finish(r, ok);
    return true;
  }
}

const triggers = new Triggers();
module.exports = triggers;
module.exports.clean = clean;
module.exports.PERMS = PERMS;

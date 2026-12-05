const EventEmitter = require('events');
const io = require('socket.io-client');
const cfg = require('./config');

// O Streamlabs manda também avisos internos (alertPlaying, streamlabels...): só os eventos reais viram alerta.
const KNOWN = ['donation', 'merch', 'follow', 'subscription', 'resub', 'bits', 'raid', 'host', 'superchat', 'sponsor', 'membership', 'tip'];
const PLATS = { twitch: 'twitch', youtube: 'youtube', kick: 'kick', tiktok: 'tiktok' };
function toEvents(e) {
  if (!e || !KNOWN.includes(e.type)) return [];
  const pm = String(e.for || '').match(/^([a-z]+)_account$/);
  const platform = pm ? PLATS[pm[1]] || '' : '';
  const list = (Array.isArray(e.message) ? e.message : e.message ? [e.message] : []).filter(m => m && typeof m === 'object');
  const out = [];
  for (const m of list) {
    const test = !!(m.isTest || m.test);
    // A Twitch já manda follow, sub, bits e raid direto (sem atraso): só repete se for um teste do Streamlabs.
    if (platform === 'twitch' && ['follow', 'subscription', 'resub', 'bits', 'raid', 'host'].includes(e.type) && !test) continue;
    const amount = m.formatted_amount || (m.amount != null ? `${m.currency || ''} ${m.amount}`.trim() : '');
    let kind = 'donation', text;
    switch (e.type) {
      case 'donation': case 'tip': text = `doou ${amount}`.trim(); break;
      case 'merch': text = `comprou ${m.product || 'um item'}`; break;
      case 'superchat': text = `enviou um Super Chat ${m.displayString || amount}`.trim(); break;
      case 'follow': kind = 'follow'; text = 'seguiu o canal'; break;
      case 'subscription': case 'resub':
        if (platform === 'youtube' && e.type === 'subscription') { kind = 'follow'; text = 'se inscreveu no canal'; }
        else { kind = 'sub'; text = e.type === 'resub' ? `renovou a inscrição${m.months ? ` (${m.months} meses)` : ''}` : 'se inscreveu'; }
        break;
      case 'sponsor': case 'membership': kind = 'sub'; text = 'virou membro'; break;
      case 'bits': kind = 'bits'; text = `enviou ${m.amount || ''} bits`.replace('  ', ' '); break;
      case 'raid': case 'host': kind = 'raid'; text = `fez ${e.type === 'host' ? 'host' : 'raid'}${m.raiders || m.viewers ? ` com ${m.raiders || m.viewers} pessoas` : ''}`; break;
      default: continue;
    }
    if (test) text += ' (teste)';
    const ev = { kind, user: m.name || m.from || m.username || 'Anônimo', text, message: m.message };
    if (platform) ev.platform = platform;
    out.push(ev);
  }
  return out;
}

class Streamlabs extends EventEmitter {
  connect() {
    this.disconnect();
    const token = cfg.get().streamlabsToken;
    if (!token) return;
    this.s = io('https://sockets.streamlabs.com?token=' + token, { transports: ['websocket'] });
    this.s.on('connect', () => this.emit('status', 'connected'));
    this.s.on('disconnect', () => this.emit('status', 'disconnected'));
    this.s.on('connect_error', () => this.emit('status', 'error'));
    this.s.on('event', e => {
      console.log('[Streamlabs] evento recebido:', JSON.stringify(e)); // aparece no terminal do npm start
      for (const ev of toEvents(e)) this.emit('event', ev);
    });
  }
  disconnect() {
    if (this.s) this.s.close();
    this.s = null;
    this.emit('status', 'disconnected');
  }
}
module.exports = new Streamlabs();
module.exports.toEvents = toEvents;

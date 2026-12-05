const EventEmitter = require('events');
const cfg = require('./config');

// Usa a biblioteca da comunidade "tiktok-live-connector" (não oficial, instalada à parte). Só funciona com a live no ar.
class TikTok extends EventEmitter {
  constructor() { super(); this.conn = null; this.gen = 0; }
  disconnect() {
    this.gen++;
    if (this.conn) { try { this.conn.disconnect(); } catch {} }
    this.conn = null;
  }

  async connect() {
    this.disconnect();
    const gen = this.gen;
    const user = String(cfg.get().tiktokUser || '').replace(/^.*tiktok\.com\/@?/, '').replace(/^@/, '').replace(/[/?#].*$/, '').trim();
    if (!user) { this.emit('status', 'off'); return; }
    let lib;
    try { lib = require('tiktok-live-connector'); }
    catch { this.emit('status', 'error'); this.emit('error', 'Falta instalar o módulo do TikTok. No terminal, na pasta do projeto, rode: npm install tiktok-live-connector'); return; }
    const Conn = lib.TikTokLiveConnection || lib.WebcastPushConnection;
    if (!Conn) { this.emit('status', 'error'); this.emit('error', 'Versão do módulo do TikTok não reconhecida.'); return; }
    this.emit('status', 'connecting');
    const conn = new Conn(user);
    this.conn = conn;
    const who = d => { const u = (d && d.user) || d || {}; return { name: u.nickname || u.uniqueId || 'Anônimo', login: u.uniqueId || '' }; };
    conn.on('chat', d => {
      const w = who(d);
      if (d && d.comment) this.emit('chat', { platform: 'tiktok', id: String(d.msgId || `${Date.now()}${Math.random()}`), user: w.name, login: w.login, userId: w.login, text: String(d.comment), color: '', badges: [] });
    });
    conn.on('gift', d => {
      const type = d.giftType != null ? d.giftType : d.giftDetails && d.giftDetails.giftType;
      if (type === 1 && !d.repeatEnd) return;   // presentes em sequência: só conta no fim
      const name = d.giftName || (d.giftDetails && d.giftDetails.giftName) || 'presente';
      this.emit('event', { platform: 'tiktok', kind: 'donation', user: who(d).name, text: `enviou ${d.repeatCount && d.repeatCount > 1 ? d.repeatCount + 'x ' : ''}${name}` });
    });
    conn.on('follow', d => this.emit('event', { platform: 'tiktok', kind: 'follow', user: who(d).name, text: 'seguiu no TikTok' }));
    conn.on('streamEnd', () => { if (this.gen === gen) this.emit('status', 'disconnected'); });
    conn.on('disconnected', () => { if (this.gen === gen) this.emit('status', 'disconnected'); });
    try {
      await conn.connect();
      if (this.gen === gen) this.emit('status', 'connected');
    } catch (e) {
      if (this.gen !== gen) return;
      const msg = String((e && e.message) || e);
      this.emit('status', 'error');
      this.emit('error', /offline|not live|ended|room id|LIVE/i.test(msg) ? `@${user} não está ao vivo no TikTok agora. Quando começar, clique em Reconectar.` : 'TikTok: ' + msg.slice(0, 160));
    }
  }
}
module.exports = new TikTok();

const EventEmitter = require('events');
const io = require('socket.io-client');
const cfg = require('./config');

// Só doações e itens da loja: follows, subs, bits e raids já vêm direto da Twitch.
const SHOW = ['tip', 'charityCampaignDonation', 'merch', 'redemption', 'purchase'];

function money(amount, currency) {
  const n = Number(amount);
  if (!isFinite(n)) return String(amount == null ? '' : amount);
  try {
    return currency
      ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(n)
      : n.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
  } catch { return `${currency || ''} ${n}`.trim(); }
}

class StreamElements extends EventEmitter {
  connect() {
    this.disconnect();
    const token = cfg.get().streamelementsToken;
    if (!token) return;
    this.s = io('https://realtime.streamelements.com', { transports: ['websocket'] });
    this.s.on('connect', () => this.s.emit('authenticate', { method: 'jwt', token })); // também reautentica ao reconectar
    this.s.on('authenticated', () => this.emit('status', 'connected'));
    this.s.on('unauthorized', () => {
      this.emit('status', 'error');
      this.emit('problem', 'StreamElements: token recusado. Confira o JWT Token nas Configurações.');
    });
    this.s.on('disconnect', () => this.emit('status', 'disconnected'));
    this.s.on('connect_error', () => this.emit('status', 'error'));

    this.s.on('event', e => {
      console.log('[StreamElements] evento recebido:', JSON.stringify(e)); // aparece no terminal do npm start
      if (!SHOW.includes(e.type)) return;
      const d = e.data || {};
      const text = e.type === 'tip' || e.type === 'charityCampaignDonation'
        ? `doou ${money(d.amount, d.currency)}`
        : `fez uma compra na loja do StreamElements (${e.type})`;
      this.emit('event', { kind: 'donation', user: d.displayName || d.username || d.name || 'Anônimo', text, message: d.message });
    });

    // Botão "Emulate" do painel do StreamElements
    this.s.on('event:test', e => {
      console.log('[StreamElements] teste recebido:', JSON.stringify(e));
      if (e.listener !== 'tip-latest') return;
      const d = e.event || {};
      this.emit('event', { kind: 'donation', user: d.name || d.username || 'Teste', text: `doou ${money(d.amount, d.currency)} (teste)`, message: d.message });
    });
  }
  disconnect() {
    if (this.s) this.s.close();
    this.s = null;
    this.emit('status', 'disconnected');
  }
}
module.exports = new StreamElements();

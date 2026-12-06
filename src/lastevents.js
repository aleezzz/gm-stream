// Últimos eventos (seguidor, sub, presente, bits, raid, doação) para o overlay "Últimos eventos".
// Guarda o último de cada tipo num arquivo, para continuar aparecendo depois de reabrir o GM.
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

const KINDS = ['follow', 'sub', 'gift', 'bits', 'raid', 'donation'];
const MONEY = /(R\$|US\$|\$|€|£)\s?[\d.,]+/;
const num = (d, text) => { if (d && Number(d.amount)) return Number(d.amount); const m = /(\d+)/.exec(text || ''); return m ? Number(m[1]) : 0; };

function describe(e) {   // o que aparece ao lado do título: "7 meses", "5 subs", "500 bits", "42 pessoas", "R$ 10,00"
  const d = e.data || {}, t = String(e.text || '');
  if (e.kind === 'follow') return { type: 'follow', detail: '' };
  if (e.kind === 'sub') {
    const m = Number(d.months) || 0;
    if (e.platform === 'youtube') return { type: 'sub', detail: 'Membro' };
    return { type: 'sub', detail: m > 1 ? `${m} meses` : (d.tier ? `Tier ${d.tier}` : '') };
  }
  if (e.kind === 'gift') { const n = num(d, t) || 1; return { type: 'gift', detail: n === 1 ? '1 sub' : `${n} subs` }; }
  if (e.kind === 'bits') { const n = num(d, t); return { type: 'bits', detail: n ? `${n} bits` : '' }; }
  if (e.kind === 'raid') { const n = num(d, t); return { type: 'raid', detail: n ? `${n} ${n === 1 ? 'pessoa' : 'pessoas'}` : '' }; }
  if (e.kind === 'donation') {
    const m = (typeof d.amount === 'string' && d.amount) || (MONEY.exec(t) || [])[0] || t.replace(/^(enviou|doou)\s+(um\s+)?/i, '');
    return { type: 'donation', detail: String(m || '').trim().slice(0, 24) };
  }
  return null;
}

class LastEvents extends EventEmitter {
  constructor() { super(); this.data = {}; this.file = ''; }
  init(dir) {
    this.file = path.join(dir, 'ultimos-eventos.json');
    try {
      const j = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      for (const k of KINDS) if (j[k] && j[k].user) this.data[k] = { user: String(j[k].user).slice(0, 60), detail: String(j[k].detail || '').slice(0, 30), at: Number(j[k].at) || 0 };
    } catch {}
  }
  state() { return { ...this.data }; }
  onEvent(e) {
    if (!e || e.test || !KINDS.includes(e.kind)) return;   // os testes não ficam guardados
    const r = describe(e);
    if (!r) return;
    this.data[r.type] = { user: String(e.user || 'Anônimo').slice(0, 60), detail: r.detail, at: Date.now() };
    this.save(); this.emit('update', this.state());
  }
  clear() { this.data = {}; this.save(); this.emit('update', this.state()); }
  save() { try { fs.writeFileSync(this.file, JSON.stringify(this.data)); } catch (e) { console.error('[Últimos eventos]', e.message); } }
}
module.exports = new LastEvents();
module.exports.KINDS = KINDS;
module.exports.describe = describe;
module.exports.SCENE_THEMES = ['dragao', 'gato', 'cachorro', 'ceifador', 'lobo'];   // temas das cenas realistas (lastev.js)

// Espectadores ao vivo: Twitch, YouTube e Kick. Guarda o último número de cada plataforma e avisa quando muda.
const EventEmitter = require('events');

class Viewers extends EventEmitter {
  constructor() { super(); this.v = { twitch: null, youtube: null, kick: null }; this.err = {}; this.at = 0; }
  // n = número, ou null quando a plataforma não está ao vivo / indisponível; err = motivo opcional
  set(plat, n, err) {
    n = Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
    const same = this.v[plat] === n && (this.err[plat] || '') === (err || '');
    this.v[plat] = n; this.err[plat] = err || ''; this.at = Date.now();
    if (!same) this.emit('change', this.snapshot());
  }
  snapshot() {
    const nums = Object.values(this.v).filter(x => x != null);
    return { ...this.v, total: nums.length ? nums.reduce((a, b) => a + b, 0) : null, errors: { ...this.err }, at: this.at };
  }
}
module.exports = new Viewers();

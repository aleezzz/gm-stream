// Cenários animados em loop perfeito (fase p de 0 a 1) para o Estúdio de telas.
(() => {
  const W = 1920, H = 1080, TAU = Math.PI * 2;
  const rng = seed => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rgba = (h, a) => { const n = parseInt(String(h).slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const mod = (a, b) => ((a % b) + b) % b;
  const lin = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const rad = (c, x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const blob = (c, x, y, r, col, a) => { c.fillStyle = rad(c, x, y, 0, r, [[0, rgba(col, a)], [1, rgba(col, 0)]]); c.fillRect(x - r, y - r, r * 2, r * 2); };
  const blink = (p, at) => { const d = mod(p - at, 1); return d < .05 ? 1 - Math.sin(d / .05 * Math.PI) * .95 : 1; };   // 1 = olho aberto
  function rising(c, p, T, n, seed, col, k) {   // partículas subindo, sem emendas no loop
    const r = rng(seed), Hp = H + 120;
    for (let i = 0; i < n; i++) {
      const x0 = r() * W, y0 = r() * Hp, s = 2 + r() * 4, sp = 1 + Math.floor(r() * 2) * (k || 1), sw = 1 + Math.floor(r() * 2), ph = r() * TAU, fl = 1 + Math.floor(r() * 3);
      const x = x0 + Math.sin(p * TAU * sw + ph) * 40, y = mod(y0 - p * Hp * sp, Hp) - 60;
      blob(c, x, y, s * 5, col, .35 + .35 * Math.sin(p * TAU * fl + ph));
      c.fillStyle = rgba('#ffffff', .8); c.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }
  function stars(c, p, n, seed, maxY) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * maxY, s = .8 + r() * 2.2, ph = r() * TAU, fl = 1 + Math.floor(r() * 3);
      c.fillStyle = rgba('#ffffff', .25 + .6 * (.5 + .5 * Math.sin(p * TAU * fl + ph)));
      c.fillRect(x, y, s, s);
    }
  }
  function drift(c, p, T, seed, n, col, a, y0, y1, rmin, rmax) {   // neblina / nuvens andando de lado
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const rd = rmin + r() * (rmax - rmin), y = y0 + r() * (y1 - y0), sp = 1 + Math.floor(r() * 2), x0 = r() * (W + 800);
      blob(c, mod(x0 + p * (W + 800) * sp, W + 800) - 400, y, rd, col, a);
    }
  }
  function vignette(c) { c.fillStyle = rad(c, W / 2, H / 2, H * .45, H * .95, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]); c.fillRect(0, 0, W, H); }

  // ---------- Relevo (linhas de nível em movimento) ----------
  const EDGE = [[], [[3, 2]], [[2, 1]], [[3, 1]], [[0, 1]], [[0, 3], [2, 1]], [[0, 2]], [[0, 3]], [[0, 3]], [[0, 2]], [[0, 1], [3, 2]], [[0, 1]], [[3, 1]], [[2, 1]], [[3, 2]], []];
  function relevo(c, p, T) {
    const ph = p * TAU;
    c.fillStyle = lin(c, 0, 0, W, H, [[0, '#050505'], [1, T.bg1]]); c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (let x = 40; x < W; x += 80) for (let y = 40; y < H; y += 80) c.fillRect(x, y, 3, 3);
    c.strokeStyle = rgba(T.accent, .35); c.lineWidth = 2;
    for (let x = 360; x < W; x += 360) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 180; y < H; y += 360) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    const cols = 96, rows = 54, cw = W / cols, ch = H / rows, f = new Float32Array((cols + 1) * (rows + 1));
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const x = i * cw, y = j * ch;
      f[j * (cols + 1) + i] = Math.sin(x * .0042 + ph) + Math.sin(y * .0068 - ph) + Math.sin((x + y) * .0029 + 2 * ph) + .6 * Math.sin(x * .011 - y * .008 + ph) + .4 * Math.sin(x * .002 + y * .013 - 2 * ph);
    }
    c.lineCap = 'round';
    for (let k = -4; k <= 4; k++) {
      const L = k * .6; c.beginPath();
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = f[j * (cols + 1) + i], b = f[j * (cols + 1) + i + 1], cc = f[(j + 1) * (cols + 1) + i + 1], d = f[(j + 1) * (cols + 1) + i];
        const idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (cc > L ? 2 : 0) | (d > L ? 1 : 0);
        const segs = EDGE[idx]; if (!segs.length) continue;
        const x = i * cw, y = j * ch, pt = e => {
          if (e === 0) return [x + cw * (L - a) / (b - a), y];
          if (e === 1) return [x + cw, y + ch * (L - b) / (cc - b)];
          if (e === 2) return [x + cw * (L - d) / (cc - d), y + ch];
          return [x, y + ch * (L - a) / (d - a)];
        };
        for (const [s, e] of segs) { const q = pt(s), z = pt(e); c.moveTo(q[0], q[1]); c.lineTo(z[0], z[1]); }
      }
      c.strokeStyle = rgba(T.accent, k % 2 ? .45 : .8); c.lineWidth = k % 2 ? 2.5 : 5; c.stroke();
    }
    c.lineCap = 'butt';
    blob(c, 1500, 540, 700, T.accent, .12 + .05 * Math.sin(ph));
  }

  // ---------- Dragão ----------
  function dragao(c, p, T) {
    const ph = p * TAU, cx = 1330, cy = 500;
    c.fillStyle = rad(c, cx, cy, 0, 1200, [[0, '#3d0b06'], [.5, '#170404'], [1, '#050101']]); c.fillRect(0, 0, W, H);
    const S = 96; c.strokeStyle = rgba(T.accent, .09); c.lineWidth = 3;
    for (let row = -2; row < H / (S / 2) + 3; row++) {
      const y = row * S / 2 - p * S;
      for (let x = (row % 2 ? S / 2 : 0) - S; x < W + S; x += S) { c.beginPath(); c.arc(x, y, S / 2, 0, Math.PI); c.stroke(); }
    }
    blob(c, cx, cy, 760 + 70 * Math.sin(ph), T.accent, .45);
    const e = blink(p, .78);
    c.save(); c.translate(cx, cy); c.scale(1, e);
    const eye = () => { c.beginPath(); c.moveTo(-390, 0); c.bezierCurveTo(-220, -240, 220, -240, 390, 0); c.bezierCurveTo(220, 190, -220, 190, -390, 0); c.closePath(); };
    eye(); c.fillStyle = '#0b0301'; c.fill();
    c.save(); eye(); c.clip();
    c.fillStyle = rad(c, 0, 0, 20, 230, [[0, '#fff3b0'], [.35, T.accent], [.8, '#7a1305'], [1, '#2a0602']]); c.beginPath(); c.arc(0, -4, 200, 0, TAU); c.fill();
    c.strokeStyle = rgba('#000', .35); c.lineWidth = 2;
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 50, Math.sin(a) * 50); c.lineTo(Math.cos(a) * 200, Math.sin(a) * 200); c.stroke(); }
    const pw = 22 + 12 * (.5 + .5 * Math.sin(ph));   // pupila dilata e contrai
    c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, -4, pw, 175, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(-78, -78, 22, 0, TAU); c.fill(); c.beginPath(); c.arc(70, 60, 9, 0, TAU); c.fill();
    c.fillStyle = lin(c, 0, -240, 0, -40, [[0, 'rgba(0,0,0,.85)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(-400, -240, 800, 200);
    c.restore();
    eye(); c.lineWidth = 16; c.strokeStyle = '#120302'; c.stroke(); c.lineWidth = 4; c.strokeStyle = rgba(T.accent, .9); c.stroke();
    c.restore();
    drift(c, p, T, 11, 7, '#000000', .35, 600, 1100, 260, 420);
    rising(c, p, T, 70, 5, T.accent, 1);
    vignette(c);
  }

  // ---------- Gato na lua ----------
  function gato(c, p, T) {
    const ph = p * TAU;
    c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#070b24'], [.6, '#1b1240'], [1, '#2a1650']]); c.fillRect(0, 0, W, H);
    stars(c, p, 110, 21, 760);
    const mx = 1380, my = 470;
    blob(c, mx, my, 560 + 30 * Math.sin(ph), T.accent, .35);
    c.fillStyle = rad(c, mx - 60, my - 60, 20, 260, [[0, '#fffbe6'], [1, '#f3e3a1']]); c.beginPath(); c.arc(mx, my, 250, 0, TAU); c.fill();
    c.fillStyle = 'rgba(150,130,80,.25)'; [[-90, -40, 50], [70, 70, 70], [30, -110, 34], [-30, 110, 40]].forEach(([x, y, r]) => { c.beginPath(); c.arc(mx + x, my + y, r, 0, TAU); c.fill(); });
    drift(c, p, T, 3, 6, '#8e7cc3', .22, 200, 760, 200, 330);
    c.fillStyle = '#05040d';   // telhados
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, 900); c.lineTo(260, 900); c.lineTo(260, 820); c.lineTo(420, 760); c.lineTo(580, 820); c.lineTo(580, 880); c.lineTo(900, 880); c.lineTo(900, 960); c.lineTo(1100, 960); c.lineTo(1100, 1010); c.lineTo(W, 1010); c.lineTo(W, H); c.closePath(); c.fill();
    const r = rng(8); for (let i = 0; i < 9; i++) { const x = 40 + r() * 800, y = 800 + r() * 220; if (y < 920 && x > 260 && x < 900) { c.fillStyle = rgba('#ffd479', .35 + .45 * Math.sin(ph * (1 + i % 2) + i)); c.fillRect(x, y, 22, 30); } }
    // gato sentado
    const bx = 1380, by = 1010;
    c.fillStyle = '#05040d'; c.strokeStyle = '#05040d'; c.lineCap = 'round';
    const sway = Math.sin(ph) * 60, sway2 = Math.sin(ph - .6) * 90;
    c.lineWidth = 44; c.beginPath(); c.moveTo(bx + 90, by - 40); c.bezierCurveTo(bx + 250, by - 20, bx + 300 + sway, by - 220, bx + 230 + sway2, by - 360); c.stroke();
    c.beginPath(); c.ellipse(bx, by - 150, 125, 175, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(bx - 55, by - 15, 70, 30, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(bx + 55, by - 15, 70, 30, 0, 0, TAU); c.fill();
    const hy = by - 380;
    c.beginPath(); c.arc(bx, hy, 95, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(bx - 92, hy - 20); c.lineTo(bx - 78, hy - 120); c.lineTo(bx - 20, hy - 82); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(bx + 92, hy - 20); c.lineTo(bx + 78, hy - 120); c.lineTo(bx + 20, hy - 82); c.closePath(); c.fill();
    const eo = blink(p, .55);
    [-38, 38].forEach(dx => {
      blob(c, bx + dx, hy - 4, 40, T.accent, .5);
      c.fillStyle = T.accent; c.beginPath(); c.ellipse(bx + dx, hy - 4, 17, 20 * eo, 0, 0, TAU); c.fill();
      c.fillStyle = '#05040d'; c.beginPath(); c.ellipse(bx + dx, hy - 4, 4.5, 18 * eo, 0, 0, TAU); c.fill();
    });
    c.strokeStyle = rgba('#fff', .45); c.lineWidth = 2;
    [[-1, -8], [-1, 6], [1, -8], [1, 6]].forEach(([s, dy]) => { c.beginPath(); c.moveTo(bx + s * 60, hy + 26 + dy); c.lineTo(bx + s * 150, hy + 22 + dy * 2.2); c.stroke(); });
    c.lineCap = 'butt';
    rising(c, p, T, 26, 9, '#ffe9a0', 1);
    vignette(c);
  }

  // ---------- Cachorro no pôr do sol ----------
  function cachorro(c, p, T) {
    const ph = p * TAU;
    c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#3b1f5e'], [.45, '#d9534f'], [.75, T.accent], [1, '#ffd89b']]); c.fillRect(0, 0, W, H);
    const sx = 1330, sy = 690;
    blob(c, sx, sy, 800 + 40 * Math.sin(ph), '#fff1c1', .55);
    c.fillStyle = '#fff6d6'; c.beginPath(); c.arc(sx, sy, 150, 0, TAU); c.fill();
    drift(c, p, T, 6, 7, '#ffffff', .15, 120, 520, 150, 280);
    c.fillStyle = '#2a1230'; c.beginPath(); c.moveTo(0, 860); c.bezierCurveTo(500, 820, 900, 900, 1300, 880); c.bezierCurveTo(1600, 870, 1800, 840, W, 870); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
    // cachorro sentado olhando o sol
    const bx = 1390, by = 905;
    c.fillStyle = '#12061a'; c.strokeStyle = '#12061a'; c.lineCap = 'round';
    c.save(); c.translate(bx + 130, by - 45); c.rotate(Math.sin(ph * 2) * .45 - .35); c.lineWidth = 32; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(80, -10, 130, -100); c.stroke(); c.restore();   // rabo abanando
    c.beginPath(); c.ellipse(bx + 10, by - 150, 92, 150, -.12, 0, TAU); c.fill();           // peito e costas
    c.beginPath(); c.ellipse(bx + 70, by - 62, 100, 70, 0, 0, TAU); c.fill();              // anca
    c.lineWidth = 36; c.beginPath(); c.moveTo(bx - 42, by - 220); c.lineTo(bx - 46, by - 14); c.stroke();   // pata da frente
    c.lineWidth = 14; c.beginPath(); c.moveTo(bx - 72, by - 6); c.lineTo(bx - 20, by - 6); c.stroke();
    const hx = bx - 52, hy = by - 335;
    c.lineWidth = 70; c.beginPath(); c.moveTo(bx - 10, by - 250); c.lineTo(hx + 8, hy + 24); c.stroke();   // pescoço
    c.beginPath(); c.arc(hx, hy, 66, 0, TAU); c.fill();
    c.save(); c.translate(hx - 62, hy + 26); c.rotate(.18); c.beginPath(); c.ellipse(0, 0, 52, 28, 0, 0, TAU); c.fill(); c.restore();
    c.beginPath(); c.arc(hx - 112, hy + 20, 13, 0, TAU); c.fill();
    c.save(); c.translate(hx + 42, hy - 26); c.rotate(-.25 + Math.sin(ph * 2 + 1) * .1); c.beginPath(); c.ellipse(0, 46, 24, 56, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-18, -4); c.lineTo(8, -40); c.lineTo(26, 0); c.closePath(); c.fill(); c.restore();
    c.fillStyle = '#ffd89b'; c.beginPath(); c.arc(hx - 42, hy - 6, 6, 0, TAU); c.fill();
    c.lineCap = 'butt';
    const r = rng(14);   // patinhas flutuando
    for (let i = 0; i < 14; i++) {
      const x = r() * W, y0 = r() * H, sp = 1, s = 14 + r() * 16, y = mod(y0 - p * H * sp, H);
      c.save(); c.translate(x + Math.sin(ph + i) * 24, y); c.rotate(Math.sin(ph + i) * .3); c.fillStyle = rgba('#ffffff', .35);
      c.beginPath(); c.ellipse(0, 0, s, s * .8, 0, 0, TAU); c.fill();
      [[-1.2, -1.1], [-.4, -1.7], [.4, -1.7], [1.2, -1.1]].forEach(([dx, dy]) => { c.beginPath(); c.ellipse(dx * s * .6, dy * s * .75, s * .3, s * .38, 0, 0, TAU); c.fill(); });
      c.restore();
    }
    vignette(c);
  }

  // ---------- Ceifador ----------
  function ceifador(c, p, T) {
    const ph = p * TAU;
    c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#04100f'], [.6, '#0b1f1c'], [1, '#07100f']]); c.fillRect(0, 0, W, H);
    stars(c, p, 60, 4, 500);
    const mx = 1660, my = 250;
    blob(c, mx, my, 420, '#bfe9e0', .22 + .05 * Math.sin(ph));
    c.fillStyle = '#e8f5f0'; c.beginPath(); c.arc(mx, my, 130, 0, TAU); c.fill();
    c.fillStyle = 'rgba(100,140,130,.3)'; [[-40, -20, 30], [30, 40, 42]].forEach(([x, y, r]) => { c.beginPath(); c.arc(mx + x, my + y, r, 0, TAU); c.fill(); });
    c.fillStyle = '#030a09';   // árvore seca
    c.lineCap = 'round'; c.strokeStyle = '#030a09';
    [[1750, 1000, 1700, 640, 26], [1700, 640, 1580, 520, 14], [1700, 640, 1820, 500, 14], [1730, 780, 1840, 700, 12]].forEach(([a, b, x, y, w]) => { c.lineWidth = w; c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    drift(c, p, T, 2, 9, '#7fb8a8', .08, 600, 1000, 240, 380);
    // lápides
    c.fillStyle = '#030a09';
    [[900, 960, 70, 90], [1020, 990, 60, 70], [1900, 960, 70, 100], [720, 1000, 60, 60]].forEach(([x, y, w, h]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h + w / 2); c.arc(x + w / 2, y - h + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y); c.closePath(); c.fill(); });
    c.fillRect(0, 1000, W, 80);
    // ceifador
    const bx = 1300, top = 300, sw = Math.sin(ph) * 14;
    c.save(); c.translate(1520, 560); c.rotate(Math.sin(ph) * .035);   // foice
    c.strokeStyle = '#2b1d14'; c.lineWidth = 14; c.beginPath(); c.moveTo(0, -330); c.lineTo(0, 470); c.stroke();
    c.fillStyle = '#d9e6e3'; c.beginPath(); c.moveTo(14, -330); c.bezierCurveTo(-230, -380, -360, -250, -370, -80); c.bezierCurveTo(-310, -215, -180, -290, 14, -290); c.closePath(); c.fill();
    c.strokeStyle = rgba(T.accent, .85); c.lineWidth = 3; c.beginPath(); c.moveTo(-370, -80); c.bezierCurveTo(-360, -250, -230, -380, 14, -330); c.stroke();
    c.restore();
    const cloak = () => {
      c.beginPath(); c.moveTo(bx, top);
      c.bezierCurveTo(bx + 90, top + 6, bx + 130, top + 120, bx + 140, top + 260);
      c.bezierCurveTo(bx + 160, top + 420, bx + 200, top + 580, bx + 215 + sw, 1000);
      for (let i = 0; i <= 8; i++) { const x = bx + 215 + sw - i * 53.75, y = 1000 + Math.sin(ph + i * .9) * 26 + (i % 2 ? 30 : 0); c.lineTo(x, y); }
      c.bezierCurveTo(bx - 200, top + 580, bx - 160, top + 420, bx - 140, top + 260);
      c.bezierCurveTo(bx - 130, top + 120, bx - 90, top + 6, bx, top); c.closePath();
    };
    cloak(); c.fillStyle = '#020605'; c.fill(); c.strokeStyle = rgba(T.accent, .35); c.lineWidth = 4; c.stroke();
    c.fillStyle = '#000'; c.beginPath(); c.ellipse(bx, top + 105, 68, 86, 0, 0, TAU); c.fill();   // capuz
    const eo = .75 + .25 * Math.sin(ph * 2);
    [-26, 26].forEach(dx => { blob(c, bx + dx, top + 100, 44, T.accent, .75 * eo); c.fillStyle = T.accent; c.beginPath(); c.ellipse(bx + dx, top + 100, 10, 6.5, 0, 0, TAU); c.fill(); });
    c.strokeStyle = '#020605'; c.lineWidth = 24; c.lineCap = 'round'; c.beginPath(); c.moveTo(bx + 110, top + 230); c.lineTo(1520, 590); c.stroke();   // braço
    c.fillStyle = '#d9d2c0'; c.beginPath(); c.arc(1520, 592, 14, 0, TAU); c.fill();
    c.lineCap = 'butt';
    // almas
    const r = rng(19);
    for (let i = 0; i < 16; i++) {
      const x0 = r() * W, y0 = r() * H, sw2 = 1 + Math.floor(r() * 2), ph0 = r() * TAU, y = mod(y0 - p * H, H), x = x0 + Math.sin(p * TAU * sw2 + ph0) * 60;
      blob(c, x, y, 60, T.accent, .45); c.fillStyle = rgba('#e6fff6', .85); c.beginPath(); c.ellipse(x, y, 7, 11, 0, 0, TAU); c.fill();
    }
    drift(c, p, T, 7, 5, '#a8d8cb', .10, 700, 1060, 260, 420);
    vignette(c);
  }

  let noise = null;
  function grain(c, p) {   // ruído fino: esconde as faixas dos degradês
    if (!noise) {
      noise = document.createElement('canvas'); noise.width = noise.height = 256;
      const x = noise.getContext('2d'), im = x.createImageData(256, 256), r = rng(77);
      for (let i = 0; i < im.data.length; i += 4) { const v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      x.putImageData(im, 0, 0);
    }
    const pat = c.createPattern(noise, 'repeat'), k = Math.floor(p * 24);
    c.save(); c.globalAlpha = .07; c.globalCompositeOperation = 'overlay'; c.translate((k * 97) % 256, (k * 61) % 256); c.fillStyle = pat; c.fillRect(-256, -256, W + 512, H + 512); c.restore();
  }

  window.gmMotifs = {
    grain,
    relevo: { name: 'Relevo', accent: '#ff3b30', bg1: '#2a0606', draw: relevo },
    dragao: { name: 'Dragão', accent: '#ff7a18', bg1: '#2a0606', draw: dragao },
    gato: { name: 'Gato', accent: '#ffd166', bg1: '#1b1240', draw: gato },
    cachorro: { name: 'Cachorro', accent: '#ff9f43', bg1: '#3b1f5e', draw: cachorro },
    ceifador: { name: 'Ceifador', accent: '#7cffb2', bg1: '#0b1f1c', draw: ceifador }
  };
})();

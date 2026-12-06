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
  const cache = {};
  function cached(key, w, h, paint) {   // partes paradas desenhadas uma vez só (o vídeo grava em tempo real)
    if (cache[key]) return cache[key];
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d')); return (cache[key] = cv);
  }
  function rimFill(c, shape, rim, body, dy) {   // contraluz: a silhueta ganha uma borda acesa do lado da luz
    c.save(); c.fillStyle = rim; shape(); c.fill(); c.translate(0, dy || 5); c.fillStyle = body; shape(); c.fill(); c.restore();
  }
  function moon(c, x, y, r, light, dark, seed) {   // lua com crateras e sombra
    c.fillStyle = rad(c, x - r * .35, y - r * .35, r * .1, r * 1.1, [[0, light], [1, dark]]); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    const q = rng(seed);
    for (let i = 0; i < 9; i++) {
      const a = q() * TAU, d = Math.sqrt(q()) * r * .78, cr = r * (.05 + q() * .16), cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
      c.fillStyle = rad(c, cx + cr * .25, cy + cr * .25, 0, cr, [[0, 'rgba(90,75,50,.16)'], [.75, 'rgba(90,75,50,.09)'], [1, 'rgba(255,255,255,.14)']]);
      c.beginPath(); c.arc(cx, cy, cr, 0, TAU); c.fill();
    }
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
    c.fillStyle = rad(c, x - r * .5, y - r * .5, r * .9, r * 1.9, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(10,10,30,.55)']]); c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }
  function shooting(c, p, at, x0, y0, col) {   // estrela cadente uma vez por volta
    const d = mod(p - at, 1); if (d > .06) return;
    const k = d / .06, x = x0 - k * 700, y = y0 + k * 260, a = Math.sin(k * Math.PI);
    c.strokeStyle = lin(c, x, y, x + 260, y - 96, [[0, rgba(col, .9 * a)], [1, rgba(col, 0)]]); c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 260, y - 96); c.stroke(); c.lineCap = 'butt';
    blob(c, x, y, 26, col, .8 * a);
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
      if (k % 2 === 0) { c.strokeStyle = rgba(T.accent, .16); c.lineWidth = 16; c.stroke(); }   // brilho em volta das linhas principais
      c.strokeStyle = rgba(T.accent, k % 2 ? .45 : .85); c.lineWidth = k % 2 ? 2.5 : 5; c.stroke();
      if (k % 2 === 0) { c.strokeStyle = rgba('#ffffff', .35); c.lineWidth = 1.5; c.stroke(); }
    }
    c.lineCap = 'butt';
    blob(c, 1500, 540, 700, T.accent, .12 + .05 * Math.sin(ph));
    const sx = mod(p * 1.0, 1) * (W + 1600) - 800;   // faixa de luz atravessando o mapa
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = lin(c, sx - 300, 0, sx + 300, 0, [[0, rgba(T.accent, 0)], [.5, rgba(T.accent, .12)], [1, rgba(T.accent, 0)]]); c.fillRect(sx - 300, 0, 600, H);
    c.restore();
    vignette(c);
  }

  // ---------- Dragão ----------
  function dragao(c, p, T) {
    const ph = p * TAU, cx = 1330, cy = 500;
    c.fillStyle = rad(c, cx, cy, 0, 1200, [[0, '#3d0b06'], [.5, '#170404'], [1, '#050101']]); c.fillRect(0, 0, W, H);
    const S = 96;
    const tile = cached('scales' + T.accent, W + 2 * S, H + 3 * S, x => {   // escamas com volume: cada uma clara em cima e escura embaixo
      for (let row = -1; row < (H + 3 * S) / (S / 2); row++) {
        const y = row * S / 2;
        for (let sx = (row % 2 ? S / 2 : 0); sx < W + 2 * S; sx += S) {
          x.fillStyle = lin(x, 0, y - S / 2, 0, y + S / 2, [[0, rgba(T.accent, .16)], [.55, 'rgba(20,4,2,.5)'], [1, 'rgba(0,0,0,.7)']]);
          x.beginPath(); x.arc(sx, y, S / 2, 0, Math.PI); x.closePath(); x.fill();
          x.strokeStyle = rgba(T.accent, .2); x.lineWidth = 2; x.beginPath(); x.arc(sx, y, S / 2 - 3, .25, Math.PI - .25); x.stroke();
        }
      }
    });
    c.drawImage(tile, -S, -p * S - S);
    c.fillStyle = rad(c, cx, cy, 0, 1100, [[0, 'rgba(0,0,0,0)'], [.45, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,.8)']]); c.fillRect(0, 0, W, H);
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
    c.save(); c.translate(cx, cy);   // sobrancelha e pálpebra de baixo, com a borda acesa pelo brilho do olho
    const brow = () => { c.beginPath(); c.moveTo(-520, -40); c.bezierCurveTo(-300, -330, 260, -340, 560, -150); c.bezierCurveTo(300, -250, -200, -270, -430, -20); c.closePath(); };
    const lid = () => { c.beginPath(); c.moveTo(-430, 30); c.bezierCurveTo(-220, 250, 230, 250, 460, 40); c.bezierCurveTo(240, 200, -200, 205, -430, 30); c.closePath(); };
    rimFill(c, brow, rgba(T.accent, .55), '#140302', 7); rimFill(c, lid, rgba(T.accent, .35), '#140302', -6);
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
    shooting(c, p, .3, 900, 160, '#ffffff');
    const mx = 1380, my = 470;
    blob(c, mx, my, 620 + 30 * Math.sin(ph), T.accent, .3);
    blob(c, mx, my, 330, '#fff6d8', .35);
    moon(c, mx, my, 250, '#fffbea', '#d9c88a', 31);
    drift(c, p, T, 3, 6, '#8e7cc3', .22, 200, 760, 200, 330);
    const far = cached('cityfar', W, 420, x => {   // cidade ao longe, mais clara
      const q = rng(41); x.fillStyle = '#1a1338';
      let px = 0; while (px < W) { const w = 60 + q() * 120, h = 90 + q() * 230; x.fillRect(px, 420 - h, w - 6, h); if (q() > .7) x.fillRect(px + w / 2 - 4, 420 - h - 40, 8, 40); px += w; }
      x.fillStyle = 'rgba(255,212,121,.35)';
      for (let i = 0; i < 160; i++) { const wx = q() * W, wy = 160 + q() * 250; x.fillRect(wx, wy, 6, 9); }
    });
    c.drawImage(far, 0, 600);
    c.fillStyle = lin(c, 0, 760, 0, 1020, [[0, 'rgba(60,40,110,0)'], [1, 'rgba(60,40,110,.45)']]); c.fillRect(0, 760, W, 260);   // neblina entre as camadas
    c.fillStyle = '#05040d';   // telhados de perto
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, 900); c.lineTo(260, 900); c.lineTo(260, 820); c.lineTo(420, 760); c.lineTo(580, 820); c.lineTo(580, 880); c.lineTo(900, 880); c.lineTo(900, 960); c.lineTo(1100, 960); c.lineTo(1100, 1010); c.lineTo(W, 1010); c.lineTo(W, H); c.closePath(); c.fill();
    c.fillRect(470, 700, 46, 90);   // chaminé
    for (let i = 0; i < 4; i++) { const k = mod(p * 2 + i / 4, 1); blob(c, 493 + Math.sin(k * TAU + i) * 30 + k * 60, 690 - k * 260, 40 + k * 70, '#8e7cc3', .22 * (1 - k)); }
    c.strokeStyle = rgba('#fff6d8', .25); c.lineWidth = 3; c.beginPath(); c.moveTo(260, 820); c.lineTo(420, 760); c.lineTo(580, 820); c.stroke();
    const r = rng(8); for (let i = 0; i < 9; i++) { const x = 40 + r() * 800, y = 800 + r() * 220; if (y < 920 && x > 260 && x < 900) { c.fillStyle = rgba('#ffd479', .35 + .45 * Math.sin(ph * (1 + i % 2) + i)); c.fillRect(x, y, 22, 30); } }
    // gato sentado (com contraluz da lua)
    const drawCat = (col, dy) => { c.save(); c.translate(0, dy); c.fillStyle = col; c.strokeStyle = col;
    c.lineCap = 'round';
    const sway = Math.sin(ph) * 60, sway2 = Math.sin(ph - .6) * 90;
    c.lineWidth = 44; c.beginPath(); c.moveTo(bx + 90, by - 40); c.bezierCurveTo(bx + 250, by - 20, bx + 300 + sway, by - 220, bx + 230 + sway2, by - 360); c.stroke();
    c.beginPath(); c.ellipse(bx, by - 150, 125, 175, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(bx - 55, by - 15, 70, 30, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(bx + 55, by - 15, 70, 30, 0, 0, TAU); c.fill();
    const hy = by - 380;
    c.beginPath(); c.arc(bx, hy, 95, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(bx - 92, hy - 20); c.lineTo(bx - 78, hy - 120); c.lineTo(bx - 20, hy - 82); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(bx + 92, hy - 20); c.lineTo(bx + 78, hy - 120); c.lineTo(bx + 20, hy - 82); c.closePath(); c.fill();
      c.restore(); };
    const bx = 1380, by = 1010, hy = by - 380;
    drawCat(rgba('#fff3c4', .85), -5); drawCat('#05040d', 0);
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
    c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#2c1650'], [.38, '#a23b5e'], [.62, '#f0734a'], [.8, T.accent], [1, '#ffe0a3']]); c.fillRect(0, 0, W, H);
    const sx = 1330, sy = 700;
    c.save(); c.translate(sx, sy); c.rotate(p * TAU / 6);   // raios de sol girando devagar (1/6 de volta: o desenho repete a cada 60°)
    for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.fillStyle = lin(c, 0, 0, 0, -900, [[0, 'rgba(255,240,200,.16)'], [1, 'rgba(255,240,200,0)']]); c.beginPath(); c.moveTo(-40, 0); c.lineTo(-130, -900); c.lineTo(130, -900); c.lineTo(40, 0); c.fill(); }
    c.restore();
    blob(c, sx, sy, 820 + 40 * Math.sin(ph), '#fff1c1', .5);
    c.fillStyle = rad(c, sx, sy, 60, 170, [[0, '#fffbe8'], [1, '#ffe2a0']]); c.beginPath(); c.arc(sx, sy, 165, 0, TAU); c.fill();
    drift(c, p, T, 6, 7, '#ffd6c0', .14, 120, 520, 150, 280);
    for (let i = 0; i < 5; i++) {   // pássaros atravessando
      const k = mod(p + i * .2, 1), x = W + 120 - k * (W + 240), y = 260 + i * 46 + Math.sin(k * TAU * 2 + i) * 30, f = Math.sin(ph * 12 + i * 2) * 14;
      c.strokeStyle = 'rgba(40,14,40,.7)'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 22, y - f); c.quadraticCurveTo(x - 8, y - 4, x, y); c.quadraticCurveTo(x + 8, y - 4, x + 22, y - f); c.stroke();
    }
    const hill = (col, y0, amp, fr, off) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 40) c.lineTo(x, y0 + Math.sin(x * fr + off) * amp + Math.sin(x * fr * 2.3 + off * 2) * amp * .35); c.lineTo(W, H); c.closePath(); c.fill(); };
    hill('rgba(122,45,92,.85)', 790, 40, .0021, 1);
    hill('rgba(70,24,66,.95)', 840, 34, .0034, 3);
    hill('#24102c', 905, 18, .0018, 5);
    c.strokeStyle = '#24102c'; c.lineWidth = 3;   // capim balançando
    const gr = rng(52);
    for (let i = 0; i < 160; i++) { const x = gr() * W, h = 20 + gr() * 40, y = 905 + Math.sin(x * .0018 + 5) * 18 + Math.sin(x * .0018 * 2.3 + 10) * 6.3 + 6, sw = Math.sin(ph + x * .01) * 9; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sw * .3, y - h * .6, x + sw, y - h); c.stroke(); }
    // cachorro sentado, de perfil, olhando o sol (com contraluz)
    const bx = 1420, by = 912;
    const dog = col => {
      c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
      c.save(); c.translate(bx + 120, by - 40); c.rotate(Math.sin(ph * 4) * .35 - .5); c.lineWidth = 26; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(60, -10, 92, -88); c.stroke(); c.restore();   // rabo abanando
      c.beginPath(); c.ellipse(bx + 60, by - 70, 96, 72, 0, 0, TAU); c.fill();                         // anca
      c.beginPath(); c.moveTo(bx - 70, by - 250); c.bezierCurveTo(bx - 110, by - 160, bx - 90, by - 70, bx - 40, by - 30);
      c.lineTo(bx + 70, by - 30); c.bezierCurveTo(bx + 60, by - 150, bx + 20, by - 240, bx - 20, by - 280); c.closePath(); c.fill();   // peito e costas
      c.lineWidth = 34; c.beginPath(); c.moveTo(bx - 62, by - 160); c.lineTo(bx - 66, by - 14); c.stroke();   // patas da frente
      c.beginPath(); c.moveTo(bx - 22, by - 150); c.lineTo(bx - 26, by - 14); c.stroke();
      c.beginPath(); c.ellipse(bx - 78, by - 6, 30, 13, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(bx - 38, by - 6, 30, 13, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(bx + 100, by - 8, 46, 16, 0, 0, TAU); c.fill();                       // pata de trás
      const hx = bx - 60, hy = by - 322, tilt = Math.sin(ph * 2) * .05;
      c.save(); c.translate(hx, hy); c.rotate(tilt);
      c.beginPath(); c.ellipse(0, 0, 66, 58, 0, 0, TAU); c.fill();                                   // cabeça
      c.beginPath(); c.moveTo(-40, -22); c.bezierCurveTo(-90, -24, -128, -8, -132, 14); c.bezierCurveTo(-134, 34, -100, 44, -40, 40); c.closePath(); c.fill();   // focinho
      c.beginPath(); c.ellipse(-130, 8, 15, 12, 0, 0, TAU); c.fill();                               // nariz
      c.save(); c.translate(26, -30); c.rotate(.35 + Math.sin(ph * 4 + 1) * .08); c.beginPath(); c.ellipse(0, 52, 26, 62, 0, 0, TAU); c.fill(); c.restore();   // orelha caída
      c.restore();
      c.lineWidth = 60; c.beginPath(); c.moveTo(bx - 40, by - 250); c.lineTo(hx + 14, hy + 30); c.stroke();   // pescoço
    };
    c.save(); c.translate(0, -5); dog(rgba('#ffe8b0', .9)); c.restore(); dog('#160818');
    c.strokeStyle = T.accent; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(bx - 70, by - 262); c.quadraticCurveTo(bx - 34, by - 236, bx + 2, by - 262); c.stroke();   // coleira
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(bx - 34, by - 236, 10, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,240,200,.9)'; c.beginPath(); c.arc(bx - 100, by - 336, 5, 0, TAU); c.fill();   // brilho no olho
    c.lineCap = 'butt'; c.lineJoin = 'miter';
    const r = rng(14);   // sementes de dente-de-leão voando
    for (let i = 0; i < 22; i++) {
      const x0 = r() * W, y0 = r() * H, s = 6 + r() * 8, x = mod(x0 + p * W, W), y = mod(y0 - p * H, H) + Math.sin(ph + i) * 20;
      c.strokeStyle = 'rgba(255,248,230,.55)'; c.lineWidth = 1.5;
      for (let j = 0; j < 8; j++) { const a = j / 8 * TAU + ph; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); c.stroke(); }
      c.fillStyle = 'rgba(255,248,230,.8)'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill();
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
    moon(c, mx, my, 130, '#f2fff9', '#9fc4b8', 12);
    shooting(c, p, .62, 1200, 120, '#d8fff0');
    c.fillStyle = '#030a09';   // árvore seca
    c.lineCap = 'round'; c.strokeStyle = '#030a09';
    [[1750, 1000, 1700, 640, 26], [1700, 640, 1580, 520, 14], [1700, 640, 1820, 500, 14], [1730, 780, 1840, 700, 12]].forEach(([a, b, x, y, w]) => { c.lineWidth = w; c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    drift(c, p, T, 2, 9, '#7fb8a8', .08, 600, 1000, 240, 380);
    // lápides
    c.fillStyle = '#030a09';
    [[900, 960, 70, 90], [1020, 990, 60, 70], [1900, 960, 70, 100], [720, 1000, 60, 60]].forEach(([x, y, w, h]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h + w / 2); c.arc(x + w / 2, y - h + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y); c.closePath(); c.fill(); });
    c.fillRect(0, 1000, W, 80);
    [[600, 1000, 130], [1120, 1000, 110]].forEach(([x, y, h]) => { c.fillRect(x - 9, y - h, 18, h); c.fillRect(x - 40, y - h + 28, 80, 16); });   // cruzes
    // ceifador
    const bx = 1300, top = 300, sw = Math.sin(ph) * 14;
    c.save(); c.translate(1520, 560); c.rotate(Math.sin(ph) * .035);   // foice
    c.strokeStyle = '#2b1d14'; c.lineWidth = 14; c.beginPath(); c.moveTo(0, -330); c.lineTo(0, 470); c.stroke();
    c.fillStyle = lin(c, -370, -330, 14, -80, [[0, '#9fb3ae'], [.5, '#f4fffc'], [1, '#7d918c']]); c.beginPath(); c.moveTo(14, -330); c.bezierCurveTo(-230, -380, -360, -250, -370, -80); c.bezierCurveTo(-310, -215, -180, -290, 14, -290); c.closePath(); c.fill();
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
    cloak(); c.fillStyle = '#020605'; c.fill();
    c.save(); cloak(); c.clip();   // dobras do manto, iluminadas de leve pela lua
    for (let i = -3; i <= 3; i++) { const x = bx + i * 52 + Math.sin(ph + i) * 6; c.fillStyle = lin(c, x - 26, 0, x + 26, 0, [[0, 'rgba(0,0,0,0)'], [.5, rgba('#7fb8a8', .07)], [1, 'rgba(0,0,0,0)']]); c.fillRect(x - 26, top + 200, 52, 900); }
    c.fillStyle = lin(c, bx + 140, 0, bx - 140, 0, [[0, rgba('#bfe9e0', .12)], [.35, 'rgba(0,0,0,0)']]); c.fillRect(bx - 260, top, 520, 800);
    c.restore();
    cloak(); c.strokeStyle = rgba(T.accent, .35); c.lineWidth = 4; c.stroke();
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
      for (let t = 1; t <= 6; t++) { const ty = y + t * 14, tx = x0 + Math.sin((p - t * .012) * TAU * sw2 + ph0) * 60; c.fillStyle = rgba(T.accent, .22 * (1 - t / 7)); c.beginPath(); c.arc(tx, ty, 7 - t * .8, 0, TAU); c.fill(); }   // rastro
      blob(c, x, y, 60, T.accent, .45); c.fillStyle = rgba('#e6fff6', .85); c.beginPath(); c.ellipse(x, y, 7, 11, 0, 0, TAU); c.fill();
    }
    drift(c, p, T, 7, 5, '#a8d8cb', .10, 700, 1060, 260, 420);
    drift(c, p, T, 15, 6, '#cfeee6', .12, 960, 1080, 220, 320);   // neblina rente ao chão, na frente
    vignette(c);
  }

  // ---------- Cenários realistas: foto e vídeo em loop gerados com IA (pasta cenarios/) ----------
  // O vídeo começa e termina no mesmo quadro, então repete sem corte. Enquanto ele carrega (ou se faltar), aparece a foto;
  // sem os dois, cai no desenho antigo. O lobo é só foto, com neve feita aqui por cima.
  const media = {};
  function realMedia(id, video) {
    if (media[id]) return media[id];
    const img = new Image(); img.src = `cenarios/${id}.jpg`;
    let v = null;
    if (video) {
      v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.addEventListener('error', () => { v.failed = true; });
      v.src = `cenarios/${id}.mp4`; v.play().catch(() => {});
    }
    return (media[id] = { img, v });
  }
  function cover(c, src, sw, sh) { const k = Math.max(W / sw, H / sh), w = sw * k, h = sh * k; c.drawImage(src, (W - w) / 2, (H - h) / 2, w, h); }
  function real(id, video, fallback, extra) {
    return (c, p, T) => {
      const m = realMedia(id, video);
      if (m.v && !m.v.failed && m.v.readyState >= 2) { if (m.v.paused) m.v.play().catch(() => {}); cover(c, m.v, m.v.videoWidth, m.v.videoHeight); }
      else if (m.img.complete && m.img.naturalWidth) cover(c, m.img, m.img.naturalWidth, m.img.naturalHeight);
      else return fallback(c, p, T);
      if (extra) extra(c, p, T);
    };
  }
  function snow(c, p) {   // neve caindo em loop perfeito (cada floco anda um número inteiro de telas por volta)
    const r = rng(61);
    for (let i = 0; i < 140; i++) {
      const x0 = r() * W, y0 = r() * H, s = 1.5 + r() * 3.5, sp = 1 + Math.floor(r() * 2), ph = r() * TAU;
      const y = mod(y0 + p * H * sp, H + 20) - 10, x = x0 + Math.sin(p * TAU * sp + ph) * 30;
      c.fillStyle = rgba('#ffffff', .35 + s / 10); c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
    }
  }
  const loopMs = id => () => { const m = media[id]; return m && m.v && !m.v.failed && m.v.duration ? m.v.duration * 1000 : 0; };
  const restart = id => async () => {   // para gravar: volta o vídeo ao começo e espera ele estar pronto
    const m = realMedia(id, true), v = m.v;
    if (!v || v.failed) return;
    v.currentTime = 0;
    await new Promise(res => { if (v.readyState >= 2 && !v.seeking) return res(); v.addEventListener('seeked', res, { once: true }); setTimeout(res, 1500); });
    await v.play().catch(() => {});
  };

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
    dragao: { name: 'Dragão', accent: '#ff7a18', bg1: '#2a0606', draw: real('dragao', true, dragao), loopMs: loopMs('dragao'), restart: restart('dragao') },
    gato: { name: 'Gato', accent: '#ffd166', bg1: '#1b1240', draw: real('gato', true, gato), loopMs: loopMs('gato'), restart: restart('gato') },
    cachorro: { name: 'Cachorro', accent: '#ff9f43', bg1: '#3b1f5e', draw: real('cachorro', true, cachorro), loopMs: loopMs('cachorro'), restart: restart('cachorro') },
    ceifador: { name: 'Ceifador', accent: '#7cffb2', bg1: '#0b1f1c', draw: real('ceifador', true, ceifador), loopMs: loopMs('ceifador'), restart: restart('ceifador') },
    lobo: { name: 'Lobo', accent: '#9fd8ff', bg1: '#0a1426', draw: real('lobo', false, gato, snow) }
  };
})();

// Mover, redimensionar e cortar como no OBS. Usado pelo editor de Cenas, pelos Alertas por link e pelos Alertas do GM.
// Tudo em % da tela 1920x1080: { x, y, w, h, crop: { l, t, r, b } } (corte em fração do conteúdo inteiro, 0..1).
//   Arrastar o meio: mover (encaixa nas bordas, no centro e nas outras camadas; Ctrl desliga o encaixe).
//   Cantos: redimensiona mantendo a proporção. Shift: livre. Bordas: estica só um lado.
//   Alt + puxar uma borda ou canto: cortar (o conteúdo fica parado e a caixa recorta).
//   Setas: 1 px (Shift: 10 px). Ctrl+R: tamanho original/tela toda e sem corte. Ctrl+F: caber na tela. Ctrl+S: esticar na tela. Ctrl+D: centralizar.
(() => {
  const PXW = 19.2, PXH = 10.8;   // 1% da tela em pixels
  const MIN = 0.6;                // tamanho mínimo (%)
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  const r2 = v => Math.round(v * 100) / 100;
  const noCrop = () => ({ l: 0, t: 0, r: 0, b: 0 });
  const cropOf = r => { const c = (r && r.crop) || {}; return { l: +c.l || 0, t: +c.t || 0, r: +c.r || 0, b: +c.b || 0 }; };
  const hasCrop = c => !!c && (c.l > 0.0005 || c.t > 0.0005 || c.r > 0.0005 || c.b > 0.0005);

  // Posição do conteúdo dentro da caixa cortada (para o editor e o overlay usarem igual).
  function cropStyle(c) {
    c = c || noCrop();
    const fw = Math.max(0.05, 1 - c.l - c.r), fh = Math.max(0.05, 1 - c.t - c.b);
    return { left: (-c.l / fw * 100) + '%', top: (-c.t / fh * 100) + '%', width: (100 / fw) + '%', height: (100 / fh) + '%' };
  }

  function guides(stage) {
    let box = stage.querySelector(':scope > .xf-guides');
    if (!box) { box = document.createElement('div'); box.className = 'xf-guides'; stage.appendChild(box); }
    return box;
  }
  function showGuides(stage, list, label, at) {
    const g = guides(stage);
    g.replaceChildren();
    for (const [axis, v] of list) {
      const d = document.createElement('i');
      d.className = 'xf-g ' + axis;
      if (axis === 'v') d.style.left = v + '%'; else d.style.top = v + '%';
      g.appendChild(d);
    }
    if (label) {
      const t = document.createElement('b');
      t.className = 'xf-tip'; t.textContent = label;
      t.style.left = cl(at.x, 0, 82) + '%'; t.style.top = cl(at.y, 0, 94) + '%';
      g.appendChild(t);
    }
  }
  const clearGuides = stage => { const g = stage.querySelector(':scope > .xf-guides'); if (g) g.remove(); };

  // Procura o ponto de encaixe mais próximo para algum dos valores (em %).
  function snapAxis(values, targets, tol) {
    let best = null;
    for (const v of values) for (const t of targets) {
      const d = t - v;
      if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t };
    }
    return best;
  }
  function targetsOf(others) {
    const tx = [0, 50, 100], ty = [0, 50, 100];
    for (const o of others || []) { tx.push(o.x, o.x + o.w / 2, o.x + o.w); ty.push(o.y, o.y + o.h / 2, o.y + o.h); }
    return { tx, ty };
  }
  const px = (r) => `${Math.round(r.w * PXW)} × ${Math.round(r.h * PXH)} px`;

  // Começa um arraste. opt: { stage, rect (cópia é feita), others, allowCrop, keepRatio (padrão: só cantos), onChange(rect), onEnd(rect) }
  function drag(e, mode, opt) {
    e.preventDefault(); e.stopPropagation();
    const stage = opt.stage, B = stage.getBoundingClientRect();
    const s = { x: opt.rect.x, y: opt.rect.y, w: opt.rect.w, h: opt.rect.h, crop: cropOf(opt.rect) };
    const crop = mode !== 'move' && e.altKey && opt.allowCrop;
    const sx = e.clientX, sy = e.clientY;
    const tol = 8 / B.width * 100, tolY = 8 / B.height * 100;   // 8 px na tela do editor
    const { tx, ty } = targetsOf(opt.others);
    const tgt = e.currentTarget || e.target;
    try { tgt.setPointerCapture(e.pointerId); } catch {}
    const mv = ev => {
      const dx = (ev.clientX - sx) / B.width * 100, dy = (ev.clientY - sy) / B.height * 100;
      const snap = !ev.ctrlKey, lines = [];
      let r = { x: s.x, y: s.y, w: s.w, h: s.h, crop: { ...s.crop } }, label = '';
      if (mode === 'move') {
        r.x = s.x + dx; r.y = s.y + dy;
        if (snap) {
          const a = snapAxis([r.x, r.x + r.w / 2, r.x + r.w], tx, tol); if (a) { r.x += a.d; lines.push(['v', a.t]); }
          const b = snapAxis([r.y, r.y + r.h / 2, r.y + r.h], ty, tolY); if (b) { r.y += b.d; lines.push(['h', b.t]); }
        }
        r.x = cl(r.x, -50, 150 - r.w); r.y = cl(r.y, -50, 150 - r.h);
        label = `X ${Math.round(r.x * PXW)}  Y ${Math.round(r.y * PXH)}`;
      } else if (crop) {
        // Cortar: o conteúdo inteiro (F) fica parado; a caixa encolhe/cresce do lado puxado.
        const c = s.crop, Fw = s.w / Math.max(0.05, 1 - c.l - c.r), Fh = s.h / Math.max(0.05, 1 - c.t - c.b);
        if (mode.includes('w')) { const d = cl(dx, -c.l * Fw, s.w - MIN); r.x = s.x + d; r.w = s.w - d; r.crop.l = c.l + d / Fw; }
        if (mode.includes('e')) { const d = cl(dx, -(s.w - MIN), c.r * Fw); r.w = s.w + d; r.crop.r = c.r - d / Fw; }
        if (mode.includes('n')) { const d = cl(dy, -c.t * Fh, s.h - MIN); r.y = s.y + d; r.h = s.h - d; r.crop.t = c.t + d / Fh; }
        if (mode.includes('s')) { const d = cl(dy, -(s.h - MIN), c.b * Fh); r.h = s.h + d; r.crop.b = c.b - d / Fh; }
        for (const k of ['l', 't', 'r', 'b']) r.crop[k] = Math.max(0, r.crop[k]);
        const k = r.crop;
        label = `Corte  E ${Math.round(k.l * Fw * PXW)}  C ${Math.round(k.t * Fh * PXH)}  D ${Math.round(k.r * Fw * PXW)}  B ${Math.round(k.b * Fh * PXH)} px`;
      } else {
        let L = s.x, T = s.y, R = s.x + s.w, Bt = s.y + s.h;
        if (mode.includes('w')) L = s.x + dx;
        if (mode.includes('e')) R = s.x + s.w + dx;
        if (mode.includes('n')) T = s.y + dy;
        if (mode.includes('s')) Bt = s.y + s.h + dy;
        if (snap) {   // a borda puxada encaixa
          if (mode.includes('w')) { const a = snapAxis([L], tx, tol); if (a) { L += a.d; lines.push(['v', a.t]); } }
          if (mode.includes('e')) { const a = snapAxis([R], tx, tol); if (a) { R += a.d; lines.push(['v', a.t]); } }
          if (mode.includes('n')) { const a = snapAxis([T], ty, tolY); if (a) { T += a.d; lines.push(['h', a.t]); } }
          if (mode.includes('s')) { const a = snapAxis([Bt], ty, tolY); if (a) { Bt += a.d; lines.push(['h', a.t]); } }
        }
        const corner = mode.length === 2;
        const keep = (opt.keepRatio == null ? corner : opt.keepRatio && corner) && !ev.shiftKey;
        if (mode.includes('w')) L = Math.min(L, R - MIN); else R = Math.max(R, L + MIN);
        if (mode.includes('n')) T = Math.min(T, Bt - MIN); else Bt = Math.max(Bt, T + MIN);
        if (keep) {   // proporção da caixa no começo do arraste, em pixels reais
          const ratio = (s.w * PXW) / (s.h * PXH);
          let w = R - L, h = Bt - T;
          if (Math.abs(w / s.w) >= Math.abs(h / s.h)) h = (w * PXW / ratio) / PXH; else w = (h * PXH * ratio) / PXW;
          if (mode.includes('w')) L = R - w; else R = L + w;
          if (mode.includes('n')) T = Bt - h; else Bt = T + h;
        }
        r.x = L; r.y = T; r.w = R - L; r.h = Bt - T;
        label = px(r) + (keep ? '' : '  (livre)');
      }
      r = { x: r2(r.x), y: r2(r.y), w: r2(r.w), h: r2(r.h), crop: r.crop };
      last = r;
      showGuides(stage, lines, label, { x: r.x, y: r.y + r.h + 1 });
      opt.onChange(r);
    };
    let last = null;
    const up = () => {
      tgt.removeEventListener('pointermove', mv); tgt.removeEventListener('pointerup', up); tgt.removeEventListener('pointercancel', up);
      clearGuides(stage);
      if (opt.onEnd) opt.onEnd(last);
    };
    tgt.addEventListener('pointermove', mv); tgt.addEventListener('pointerup', up); tgt.addEventListener('pointercancel', up);
  }

  // Atalhos do OBS. Devolve o novo retângulo, ou null se a tecla não é de transformação.
  // natural: { w, h } em pixels do conteúdo (imagem/vídeo), se souber.
  function key(e, rect, natural) {
    const k = e.key.toLowerCase();
    const r = { x: rect.x, y: rect.y, w: rect.w, h: rect.h, crop: cropOf(rect) };
    const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (arrows && !e.ctrlKey && !e.altKey) {
      const step = e.shiftKey ? 10 : 1;
      r.x = r2(cl(r.x + arrows[0] * step / PXW, -50, 150 - r.w)); r.y = r2(cl(r.y + arrows[1] * step / PXH, -50, 150 - r.h));
      return r;
    }
    if (!e.ctrlKey || e.altKey) return null;
    const ratio = natural && natural.w && natural.h ? natural.w / natural.h : (r.w * PXW) / (r.h * PXH);
    if (k === 'r') {   // redefinir: tamanho original (imagem/vídeo) ou tela toda, sem corte
      if (natural && natural.w && natural.h) { r.w = r2(Math.min(100, natural.w / PXW)); r.h = r2(Math.min(100, natural.h / PXH)); }
      else { r.w = 100; r.h = 100; }
      r.x = 0; r.y = 0; r.crop = noCrop();
      return r;
    }
    if (k === 'f') {   // caber na tela mantendo a proporção
      let w = 100, h = (w * PXW / ratio) / PXH;
      if (h > 100) { h = 100; w = (h * PXH * ratio) / PXW; }
      return { ...r, w: r2(w), h: r2(h), x: r2((100 - w) / 2), y: r2((100 - h) / 2) };
    }
    if (k === 's') return { ...r, x: 0, y: 0, w: 100, h: 100 };
    if (k === 'd') return { ...r, x: r2((100 - r.w) / 2), y: r2((100 - r.h) / 2) };
    return null;
  }

  const HELP = 'Arrastar: mover (encaixa nas bordas; Ctrl desliga) · Cantos: tamanho mantendo a proporção · Shift: livre · Alt + borda: cortar · Setas: 1 px (Shift: 10 px) · Ctrl+R redefinir · Ctrl+F caber · Ctrl+S esticar · Ctrl+D centralizar';
  window.GMXform = { drag, key, cropStyle, hasCrop, cropOf, noCrop, HELP };
})();

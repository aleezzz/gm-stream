// Estúdio de telas: cria imagens 1920x1080 para o OBS (iniciando, volto já, encerrando, moldura de gameplay, conversa).
(() => {
  const W = 1920, H = 1080, DUR0 = 8000;
  let DUR = DUR0;   // vídeos realistas: a gravação tem o tamanho exato do loop do vídeo, para repetir sem corte
  const M = window.gmMotifs;

  HELP.studio = {
    steps: [
      'Escolha o tipo de tela (Stream iniciando, Já volto, Encerrando, Gameplay ou Só conversando).',
      'Troque os textos à esquerda. A prévia atualiza na hora. Escolha um tema nas miniaturas, a fonte e, se quiser, uma cor de destaque só sua.',
      'Baixar PNG salva a imagem no seu PC, para usar em qualquer programa. Adicionar à cena atual coloca a imagem direto numa cena do GM Stream, que já aparece no OBS pelo link único.',
      'Gameplay e Só conversando têm áreas transparentes (webcam, jogo e chat). Ao clicar em "Adicionar à cena atual", o GM já cria a camada Câmera na janela da webcam e o OBS mostra a sua câmera ali. O jogo (captura de jogo do OBS) fica ATRÁS da fonte do GM no OBS.',
      'Vídeo em loop: troque o formato para "Vídeo em loop", escolha um cenário (Relevo, Dragão, Gato, Cachorro, Ceifador, Lobo) e clique em gravar. O vídeo repete sem corte. Dragão, Gato, Cachorro e Ceifador são cenas realistas que se mexem de verdade; o Lobo é uma foto com neve caindo. Ele entra na cena como uma camada de vídeo.',
      'Overlay ao vivo: mostra o último seguidor, sub, presente, bits, raid e doação no tema escolhido. O nome entra animado e se ajusta sozinho ao tamanho. "Adicionar à cena atual" coloca na cena do GM; "Copiar link para o OBS" serve para uma fonte Navegador separada. Também dá para adicionar pelo Editor de cenas (+ Últimos eventos).'
    ],
    note: 'Tudo fica salvo: ao reabrir, seus textos e escolhas estão lá. A imagem é estática; para trocar o texto, edite aqui e adicione de novo.'
  };

  // ---------- Temas ----------
  const THEMES = window.GMStudioThemes;   // os temas ficam em overlay/stthemes.js (o overlay de últimos eventos usa os mesmos)

  // ---------- Modelos ----------
  const TPL = {
    iniciando: { name: 'Stream iniciando', kind: 'card', layout: 'center', fields: [['badge', 'Etiqueta'], ['title', 'Título'], ['subtitle', 'Subtítulo'], ['detail', 'Detalhe']],
      defaults: { badge: 'AO VIVO EM BREVE', title: 'STREAM INICIANDO', subtitle: 'Já já a gente começa', detail: 'Pega uma bebida e fica por aqui' } },
    pausa: { name: 'Já volto', kind: 'card', layout: 'left', fields: [['badge', 'Etiqueta'], ['title', 'Título'], ['subtitle', 'Subtítulo'], ['detail', 'Detalhe']],
      defaults: { badge: 'PAUSA', title: 'JÁ VOLTO', subtitle: 'Uma pausa rápida', detail: 'Não saia daí, volto em alguns minutos' } },
    encerrando: { name: 'Encerrando', kind: 'card', layout: 'center', fields: [['badge', 'Etiqueta'], ['title', 'Título'], ['subtitle', 'Subtítulo'], ['detail', 'Detalhe']],
      defaults: { badge: 'FIM DE LIVE', title: 'OBRIGADO POR ASSISTIR', subtitle: 'Até a próxima live', detail: 'Próxima live: amanhã às 20h' } },
    gameplay: { name: 'Gameplay', kind: 'game', fields: [['goal', 'Meta ou frase (opcional)']], flags: [['cam', 'Moldura da webcam'], ['chat', 'Moldura do chat']],
      defaults: { goal: 'Meta: 100 seguidores' } },
    conversa: { name: 'Só conversando', kind: 'talk', fields: [['badge', 'Etiqueta'], ['title', 'Título'], ['subtitle', 'Subtítulo']],
      defaults: { badge: 'AO VIVO', title: 'SÓ CONVERSANDO', subtitle: 'Bate-papo com a comunidade' } }
  };

  // ---------- Desenho ----------
  const FF = f => `"${String(f || 'Segoe UI').replace(/["\\]/g, '')}", "Segoe UI", Arial, sans-serif`;
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const lin = (c, x0, y0, x1, y1, a, b) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  function fit(c, txt, weight, size, font, maxW, min = 24) {
    let s = size;
    c.font = `${weight} ${s}px ${font}`;
    while (c.measureText(txt).width > maxW && s > min) { s -= 2; c.font = `${weight} ${s}px ${font}`; }
    return s;
  }
  const DECO = {
    grid(c, T) {
      c.save(); c.globalAlpha = .1; c.strokeStyle = T.accent; c.lineWidth = 2;
      for (let x = 0; x <= W; x += 80) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = 0; y <= H; y += 80) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.restore();
      const g = c.createRadialGradient(W / 2, H * .45, 50, W / 2, H * .45, 800);
      g.addColorStop(0, T.accent + '33'); g.addColorStop(1, T.accent + '00');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    },
    stripes(c, T) {
      c.save(); c.globalAlpha = .05; c.fillStyle = '#fff';
      for (let i = -H; i < W; i += 90) { c.beginPath(); c.moveTo(i, H); c.lineTo(i + 40, H); c.lineTo(i + 40 + H, 0); c.lineTo(i + H, 0); c.closePath(); c.fill(); }
      c.restore();
      c.fillStyle = T.accent; c.beginPath(); c.moveTo(0, 0); c.lineTo(260, 0); c.lineTo(0, 260); c.fill();
      c.fillStyle = T.accent2; c.beginPath(); c.moveTo(W, H); c.lineTo(W - 260, H); c.lineTo(W, H - 260); c.fill();
    },
    circles(c, T) {
      c.save(); c.globalAlpha = .13; c.fillStyle = T.accent2;
      [[200, 150, 420], [1760, 960, 520], [1560, 90, 190], [120, 940, 150]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
      c.restore();
    },
    waves(c, T) {
      for (let k = 0; k < 4; k++) {
        c.save(); c.globalAlpha = .07 + k * .03; c.fillStyle = k % 2 ? T.accent2 : T.accent;
        c.beginPath(); c.moveTo(0, H);
        for (let x = 0; x <= W; x += 20) c.lineTo(x, H * .72 + k * 70 + Math.sin(x / 170 + k) * 42);
        c.lineTo(W, H); c.closePath(); c.fill(); c.restore();
      }
    },
    dots(c, T) {
      c.save(); c.globalAlpha = .14; c.fillStyle = T.accent;
      for (let x = W * .55; x < W; x += 36) for (let y = 20; y < H; y += 36) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
      c.restore();
      c.fillStyle = T.accent; c.fillRect(0, 0, 24, H);
    },
    none(c, T) {
      c.fillStyle = T.accent; c.fillRect(0, 0, 420, 16); c.fillRect(W - 420, H - 16, 420, 16);
      c.fillStyle = T.accent2; c.fillRect(0, 16, 140, 16); c.fillRect(W - 140, H - 32, 140, 16);
    }
  };
  function background(c, T) {
    c.fillStyle = lin(c, 0, 0, W, H, T.bg[0], T.bg[1]); c.fillRect(0, 0, W, H);
    DECO[T.deco](c, T);
  }
  function pill(c, T, font, txt, x, y, align) {   // etiqueta arredondada; y = centro vertical
    if (!txt) return;
    c.save(); c.font = `700 34px ${font}`; c.letterSpacing = '5px';
    const w = c.measureText(txt).width + 64, h = 64, px = align === 'center' ? x - w / 2 : x;
    c.fillStyle = T.accent; rr(c, px, y - h / 2, w, h, 32); c.fill();
    c.fillStyle = T.onAccent; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(txt, px + 32, y + 2);
    c.restore();
  }
  function footer(c, T, font, f, x0, x1, y) {
    c.save();
    c.strokeStyle = T.accent; c.globalAlpha = .5; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, y - 62); c.lineTo(x1, y - 62); c.stroke(); c.globalAlpha = 1;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left'; c.fillStyle = T.accent; const s = fit(c, f.channel || '', 800, 48, font, (x1 - x0) * .55); c.font = `800 ${s}px ${font}`; c.fillText(f.channel || '', x0, y);
    c.textAlign = 'right'; c.fillStyle = T.muted; c.font = `600 38px ${font}`; c.fillText(f.social || '', x1, y);
    c.restore();
  }
  function card(c, T, font, f, layout) {
    const center = layout === 'center', x = center ? W / 2 : 150;
    c.textAlign = center ? 'center' : 'left'; c.textBaseline = 'alphabetic';
    pill(c, T, font, f.badge, x, 330, center ? 'center' : 'left');
    const title = String(f.title || '').toUpperCase(), maxW = center ? 1600 : 1300;
    const ts = fit(c, title, 900, center ? 160 : 200, font, maxW, 40);
    c.font = `900 ${ts}px ${font}`; c.fillStyle = T.text; c.letterSpacing = '2px'; c.fillText(title, x, 330 + 70 + ts * .8); c.letterSpacing = '0px';
    const by = 330 + 70 + ts * .8 + 38;
    c.fillStyle = lin(c, x - 130, 0, x + 130, 0, T.accent, T.accent2);
    rr(c, center ? x - 130 : x, by, 260, 14, 7); c.fill();
    c.fillStyle = T.text; c.globalAlpha = .95; fit(c, f.subtitle || '', 600, 68, font, maxW); c.fillText(f.subtitle || '', x, by + 110);
    c.globalAlpha = 1; c.fillStyle = T.muted; fit(c, f.detail || '', 500, 42, font, maxW); c.fillText(f.detail || '', x, by + 190);
    footer(c, T, font, f, 150, W - 150, 1000);
  }
  function game(c, T, font, f, fl) {   // fundo transparente: só molduras
    c.textBaseline = 'middle';
    const top = [f.channel, f.social].filter(Boolean);
    if (top.length) {
      c.font = `800 44px ${font}`; const w1 = c.measureText(f.channel || '').width;
      c.font = `600 34px ${font}`; const w2 = f.social ? c.measureText(f.social).width : 0;
      const w = w1 + (w2 ? w2 + 50 : 0) + 64;
      c.globalAlpha = .88; c.fillStyle = T.panel; rr(c, 40, 30, w, 80, 40); c.fill(); c.globalAlpha = 1;
      c.strokeStyle = T.accent; c.lineWidth = 5; rr(c, 40, 30, w, 80, 40); c.stroke();
      c.textAlign = 'left'; c.fillStyle = T.accent; c.font = `800 44px ${font}`; c.fillText(f.channel || '', 72, 72);
      if (f.social) { c.fillStyle = T.muted; c.font = `600 34px ${font}`; c.fillText(f.social, 72 + w1 + 50, 73); }
    }
    if (fl.cam !== false) { c.strokeStyle = T.accent; c.lineWidth = 8; rr(c, 40, H - 40 - 324, 576, 324, 24); c.stroke(); }
    if (fl.chat !== false) {
      const x = W - 40 - 520, y = 140, h = H - 140 - 40;
      c.globalAlpha = .6; c.fillStyle = T.panel; rr(c, x, y, 520, h, 24); c.fill(); c.globalAlpha = 1;
      c.strokeStyle = T.accent2; c.lineWidth = 6; rr(c, x, y, 520, h, 24); c.stroke();
      c.fillStyle = T.accent2; c.font = `800 30px ${font}`; c.textAlign = 'center'; c.letterSpacing = '6px'; c.fillText('CHAT', x + 260, y + 42); c.letterSpacing = '0px';
    }
    if (f.goal) {
      c.font = `700 40px ${font}`; const w = c.measureText(f.goal).width + 80, x = (W - w) / 2;   // meta: chip no topo, no centro
      c.globalAlpha = .88; c.fillStyle = T.panel; rr(c, x, 34, w, 72, 36); c.fill(); c.globalAlpha = 1;
      c.strokeStyle = T.accent2; c.lineWidth = 4; rr(c, x, 34, w, 72, 36); c.stroke();
      c.fillStyle = T.text; c.textAlign = 'center'; c.fillText(f.goal, x + w / 2, 72);
    }
  }
  function talk(c, T, font, f) {
    background(c, T);
    const x = 288, y = 40, w = 1344, h = 756;
    c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; rr(c, x, y, w, h, 36); c.fill(); c.restore();   // janela vazada para a webcam
    c.strokeStyle = lin(c, x, y, x + w, y + h, T.accent, T.accent2); c.lineWidth = 12; rr(c, x, y, w, h, 36); c.stroke();
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    pill(c, T, font, f.badge, x, 862, 'left');
    const title = String(f.title || '').toUpperCase();
    const ts = fit(c, title, 900, 72, font, 900, 30); c.font = `900 ${ts}px ${font}`; c.fillStyle = T.text; c.fillText(title, x, 970);
    c.fillStyle = T.muted; fit(c, f.subtitle || '', 500, 34, font, 900); c.fillText(f.subtitle || '', x, 1030);
    c.textAlign = 'right'; c.fillStyle = T.accent; c.font = `800 44px ${font}`; c.fillText(f.channel || '', x + w, 970);
    c.fillStyle = T.muted; c.font = `600 34px ${font}`; c.fillText(f.social || '', x + w, 1030);
  }
  function draw(c, tpl, T, font, f, fl) {
    c.clearRect(0, 0, W, H);
    c.save(); c.letterSpacing = '0px';
    const t = TPL[tpl];
    if (t.kind === 'card') { background(c, T); card(c, T, font, f, t.layout); }
    else if (t.kind === 'game') game(c, T, font, f, fl);
    else talk(c, T, font, f);
    c.restore();
  }

  // ---------- Estado ----------
  let S = { mode: 'img', tpl: 'iniciando', common: { channel: 'SeuCanal', social: '@seucanal' }, st: { theme: 'neon', motif: 'relevo', font: '', accent: '' }, per: {} };
  const cur = () => {
    const p = S.per[S.tpl] || (S.per[S.tpl] = {});
    const st = S.st || (S.st = {});   // tema, cenário, fonte e cor valem para todas as telas
    st.theme = THEMES[st.theme] ? st.theme : 'neon';
    st.motif = M[st.motif] && M[st.motif].draw ? st.motif : 'relevo';
    st.font = st.font || ''; st.accent = st.accent || '';
    for (const k of ['theme', 'motif', 'font', 'accent']) Object.defineProperty(p, k, { get: () => S.st[k], set: v => { S.st[k] = v; }, enumerable: false, configurable: true });
    p.fields = { ...TPL[S.tpl].defaults, ...(p.fields || {}) };
    p.flags = p.flags || {};
    return p;
  };
  const dlg = $('studio-dlg'), canvas = $('studio-canvas'), ctx = canvas.getContext('2d');
  const off = document.createElement('canvas'); off.width = W; off.height = H;
  let saveTimer = 0, thumbTimer = 0;
  const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => call('studio:save', S), 500); };
  const theme = (id, accent) => ({ ...THEMES[id], accent: /^#[0-9a-f]{6}$/i.test(accent || '') ? accent : THEMES[id].accent });
  const fontOf = (p, T) => FF(p.font || T.font);
  const allFields = p => ({ ...p.fields, ...S.common });
  const fieldsFor = id => { const q = S.per[id] || {}; return { ...TPL[id].defaults, ...(q.fields || {}), ...S.common }; };
  const flagsFor = id => (S.per[id] && S.per[id].flags) || {};

  function render() {
    if (S.mode === 'live') return renderLive();
    if (S.mode === 'video') { startLoop(); clearTimeout(thumbTimer); thumbTimer = setTimeout(thumbs, 120); return; }
    const p = cur(), T = theme(p.theme, p.accent);
    draw(ctx, S.tpl, T, fontOf(p, T), allFields(p), p.flags);
    clearTimeout(thumbTimer); thumbTimer = setTimeout(thumbs, 120);
  }
  const thumbEls = {};
  function thumbs() {
    const p = cur(), o = off.getContext('2d');
    const put = (key, on) => { const cv = thumbEls[key]; if (!cv) return; const t = cv.getContext('2d'); t.clearRect(0, 0, 192, 108); t.drawImage(off, 0, 0, 192, 108); cv.parentElement.classList.toggle('on', !!on); };
    if (S.mode === 'video') {
      for (const id of Object.keys(M)) { if (!M[id].draw) continue; o.clearRect(0, 0, W, H); M[id].draw(o, .25, motifT(id, '')); M.grain(o, .25); put(id, id === p.motif); }
      for (const id of Object.keys(TPL)) { if (TPL[id].kind !== 'card') continue; drawVideo(o, .25, id); put('tpl:' + id, id === S.tpl); }
      return;
    }
    for (const id of Object.keys(THEMES)) {
      const T = theme(id, ''); draw(o, S.tpl, T, FF(p.font || T.font), allFields(p), p.flags); put(id, id === p.theme);
    }
    const T = theme(p.theme, p.accent);
    for (const id of Object.keys(TPL)) { draw(o, id, T, FF(p.font || T.font), fieldsFor(id), flagsFor(id)); put('tpl:' + id, id === S.tpl); }
  }

  // ---------- Vídeo em loop ----------
  const motifT = (id, accent) => ({ ...M[id], accent: /^#[0-9a-f]{6}$/i.test(accent || '') ? accent : M[id].accent, text: '#ffffff', muted: '#d6d6d6', onAccent: '#111111' });
  function wrapTitle(c, txt, maxW, font) {
    c.font = `900 140px ${font}`;
    const words = txt.split(/\s+/).filter(Boolean);
    if (words.length < 2 || c.measureText(txt).width <= maxW) return [txt];
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const w = Math.max(c.measureText(a).width, c.measureText(b).width);
      if (!best || w < best.w) best = { w, l: [a, b] };
    }
    return best.l;
  }
  function motifCard(c, T, font, f) {
    const x = 120;
    c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 20;
    pill(c, T, font, f.badge, x, 290, 'left');
    const lines = wrapTitle(c, String(f.title || '').toUpperCase(), 900, font);
    let ts = 140; lines.forEach(l => { ts = Math.min(ts, fit(c, l, 900, 140, font, 900, 40)); });
    c.font = `900 ${ts}px ${font}`; c.fillStyle = T.text; c.letterSpacing = '2px';
    let y = 330 + ts * .85; lines.forEach((l, i) => { c.fillText(l, x, y + i * ts * .98); }); c.letterSpacing = '0px';
    y += (lines.length - 1) * ts * .98 + 40;
    c.fillStyle = lin(c, x, 0, x + 260, 0, T.accent, T.accent); rr(c, x, y, 260, 14, 7); c.fill();
    c.fillStyle = T.text; fit(c, f.subtitle || '', 600, 64, font, 900); c.fillText(f.subtitle || '', x, y + 105);
    c.fillStyle = T.muted; fit(c, f.detail || '', 500, 40, font, 900); c.fillText(f.detail || '', x, y + 180);
    footer(c, T, font, f, x, W - x, 1000);
    c.restore();
  }
  function drawVideo(c, p, id) {
    const per = cur(), T = motifT(per.motif, per.accent);
    c.clearRect(0, 0, W, H);
    M[per.motif].draw(c, p, T); M.grain(c, p);
    c.fillStyle = lin(c, 0, 0, 1200, 0, 'rgba(0,0,0,.82)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, 1200, H);
    c.save(); c.letterSpacing = '0px'; motifCard(c, T, FF(per.font || 'Segoe UI'), fieldsFor(id)); c.restore();
  }
  let running = false, recording = false, recStart = 0, lastT = 0;
  function loop(now) {
    if (!dlg.open || S.mode !== 'video') { running = false; return; }
    requestAnimationFrame(loop);
    if (now - lastT < 30) return;
    lastT = now;
    const p = recording ? Math.min(.9999, (performance.now() - recStart) / DUR) : (now % DUR) / DUR;
    drawVideo(ctx, p, S.tpl);
  }
  function startLoop() { if (!running) { running = true; requestAnimationFrame(loop); } }
  async function record(label) {
    const mo = M[cur().motif];
    DUR = (mo && mo.loopMs && mo.loopMs()) || DUR0;
    if (mo && mo.restart && DUR !== DUR0) await mo.restart();
    return new Promise((resolve, reject) => {
      if (!window.MediaRecorder) return reject(new Error('Este computador não consegue gravar vídeo.'));
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 12000000 });
      const chunks = [];
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      rec.onerror = e => reject((e && e.error) || new Error('Falha ao gravar.'));
      recording = true; recStart = performance.now(); rec.start(250);
      const iv = setInterval(() => label(Math.max(0, Math.ceil((DUR - (performance.now() - recStart)) / 1000))), 250);
      setTimeout(() => { clearInterval(iv); recording = false; if (rec.state !== 'inactive') rec.stop(); }, DUR + 150);
    });
  }
  async function toB64(blob) {
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  }
  let busy = false;
  async function videoAction(channel, okMsg) {
    if (busy) return; busy = true;
    const b1 = $('studio-export'), b2 = $('studio-scene'), t1 = b1.textContent, t2 = b2.textContent;
    b1.disabled = b2.disabled = true;
    try {
      const blob = await record(n => { b1.textContent = b2.textContent = `Gravando... ${n}s`; });
      b1.textContent = b2.textContent = 'Salvando...';
      const r = await call(channel, { webm: await toB64(blob), name: `GM-${cur().motif}.webm` });
      if (r.ok && (r.data || channel.endsWith('scene'))) toast(typeof r.data === 'string' ? okMsg + r.data : okMsg, 'info');
    } catch (e) { toast(e.message || 'Não consegui gravar.'); }
    b1.disabled = b2.disabled = false; b1.textContent = t1; b2.textContent = t2; busy = false;
  }

  // ---------- Interface ----------
  const left = $('studio-left');
  function build() {
    left.replaceChildren();
    const p = cur(), t = TPL[S.tpl];
    const sec = (title) => { const f = el('fieldset'); f.appendChild(el('legend', '', title)); left.appendChild(f); return f; };

    const sf = sec('Formato');
    const fr = el('div', 'row wrap');
    [['img', 'Imagem (PNG)'], ['video', 'Vídeo em loop'], ['live', 'Overlay ao vivo']].forEach(([id, label]) => {
      const b = el('button', S.mode === id ? 'primary' : '', label); b.type = 'button';
      b.onclick = () => {
        S.mode = id;
        if (id === 'video' && TPL[S.tpl].kind !== 'card') S.tpl = 'iniciando';
        persist(); build(); setMode(); render();
      };
      fr.appendChild(b);
    });
    sf.appendChild(fr);
    if (S.mode === 'live') return buildLive(sec);

    const s3 = sec(S.mode === 'video' ? '1. Escolha o cenário animado' : '1. Escolha o tema');
    const s1 = sec('2. Escolha a tela (já no tema escolhido)');
    const g1 = el('div', 'studio-themes');
    for (const [id, m] of Object.entries(TPL)) {
      if (S.mode === 'video' && m.kind !== 'card') continue;
      const b = el('button', 'studio-theme'); b.type = 'button'; b.title = m.name;
      const cv = el('canvas', 'checker'); cv.width = 192; cv.height = 108; thumbEls['tpl:' + id] = cv;
      b.append(cv, el('span', '', m.name));
      b.onclick = () => { S.tpl = id; persist(); build(); render(); };
      g1.appendChild(b);
    }
    s1.appendChild(g1);

    const s2 = sec('3. Edite os textos: ' + t.name);
    const inp = (label, get, set, max = 80) => {
      const l = el('label', '', label); const i = el('input'); i.maxLength = max; i.value = get() || '';
      i.oninput = () => { set(i.value); persist(); render(); }; l.appendChild(i); s2.appendChild(l);
    };
    t.fields.forEach(([k, label]) => inp(label, () => p.fields[k], v => { p.fields[k] = v; }));
    inp('Nome do canal', () => S.common.channel, v => { S.common.channel = v; }, 40);
    inp('Rede social ou @', () => S.common.social, v => { S.common.social = v; }, 40);
    (t.flags || []).forEach(([k, label]) => {
      const l = el('label', 'check'); const i = el('input'); i.type = 'checkbox'; i.checked = p.flags[k] !== false;
      i.onchange = () => { p.flags[k] = i.checked; persist(); render(); };
      l.append(i, document.createTextNode(' ' + label)); s2.appendChild(l);
    });
    const reset = el('button', '', 'Restaurar textos do modelo'); reset.type = 'button';
    reset.onclick = () => { p.fields = { ...t.defaults }; p.flags = {}; persist(); build(); render(); };
    s2.appendChild(reset);

    const grid = el('div', 'studio-themes');
    if (S.mode === 'video') {
      for (const [id, m] of Object.entries(M)) {
        if (!m.draw) continue;
        const b = el('button', 'studio-theme'); b.type = 'button'; b.title = m.name;
        const cv = el('canvas'); cv.width = 192; cv.height = 108; thumbEls[id] = cv;
        b.append(cv, el('span', '', m.name));
        b.onclick = () => { p.motif = id; p.accent = ''; persist(); build(); render(); };
        grid.appendChild(b);
      }
    } else for (const [id, T] of Object.entries(THEMES)) {
      const b = el('button', 'studio-theme'); b.type = 'button'; b.title = T.name;
      const cv = el('canvas'); cv.width = 192; cv.height = 108; thumbEls[id] = cv;
      b.append(cv, el('span', '', T.name));
      b.onclick = () => { p.theme = id; p.accent = ''; persist(); build(); render(); };
      grid.appendChild(b);
    }
    s3.appendChild(grid);

    const s4 = sec('4. Fonte e cor (vale para todas as telas)');
    const fl = el('label', '', 'Fonte'); const sel = el('select');
    const g = window.gmFonts ? window.gmFonts() : { system: ['Segoe UI'], custom: [] };
    const o0 = el('option', '', 'Padrão do tema'); o0.value = ''; sel.appendChild(o0);
    [...g.system, ...g.custom].forEach(f => { const o = el('option', '', f); o.value = f; sel.appendChild(o); });
    sel.value = p.font || '';
    sel.onchange = () => { p.font = sel.value; persist(); render(); };
    fl.appendChild(sel); s4.appendChild(fl);
    const cl = el('label', '', 'Cor de destaque'); const ci = el('input'); ci.type = 'color'; ci.value = S.mode === 'video' ? motifT(p.motif, p.accent).accent : theme(p.theme, p.accent).accent;
    ci.oninput = () => { p.accent = ci.value; persist(); render(); };
    cl.appendChild(ci); s4.appendChild(cl);
    const rc = el('button', '', 'Usar a cor do tema'); rc.type = 'button'; rc.onclick = () => { p.accent = ''; persist(); build(); render(); };
    s4.appendChild(rc);
  }

  const png = () => canvas.toDataURL('image/png').split(',')[1];
  const fname = () => `GM-${S.tpl}-${cur().theme}.png`;
  function setMode() {
    const live = S.mode === 'live';
    canvas.hidden = live; $('studio-live').hidden = !live;
    if (live) { $('studio-export').textContent = 'Copiar link para o OBS'; $('studio-scene').textContent = 'Adicionar à cena atual'; return; }
    const v = S.mode === 'video';
    $('studio-export').textContent = v ? 'Gravar e salvar vídeo em loop' : 'Baixar PNG';
    $('studio-scene').textContent = v ? 'Gravar e adicionar à cena' : 'Adicionar à cena atual';
  }
  $('studio-export').onclick = async () => {
    if (S.mode === 'live') return copyLiveLink();
    if (S.mode === 'video') return videoAction('studio:video-export', 'Vídeo salvo em: ');
    const r = await call('studio:export', { png: png(), name: fname() });
    if (r.ok && r.data) toast('Imagem salva em: ' + r.data, 'info');
  };
  $('studio-scene').onclick = async () => {
    if (S.mode === 'live') return liveToScene();
    if (S.mode === 'video') return videoAction('studio:video-to-scene', 'Vídeo adicionado à cena atual. Ele já aparece no OBS.');
    // janela da webcam (em % da tela): a cena ganha uma camada Câmera no mesmo lugar
    const t = TPL[S.tpl], fl = cur().flags || {};
    const cam = t.kind === 'game' && fl.cam !== false ? { x: 40 / 19.2, y: 716 / 10.8, w: 576 / 19.2, h: 324 / 10.8 }
      : t.kind === 'talk' ? { x: 288 / 19.2, y: 40 / 10.8, w: 1344 / 19.2, h: 756 / 10.8 } : null;
    const ed = window.gmScenesEditor;
    if (ed && ed.isOpen()) {   // veio do Editor de cenas: a tela entra na cena que está sendo editada
      const r = await call('studio:to-scene', { png: png(), name: t.name, saveOnly: true });
      if (r.ok) { ed.addStudio({ file: r.data.file, name: t.name, cam }); dlg.close(); toast(cam ? 'Tela e câmera adicionadas à cena.' : 'Tela adicionada à cena.', 'ok'); }
      return;
    }
    const r = await call('studio:to-scene', { png: png(), name: t.name, cam });
    if (r.ok) toast(r.data && r.data.camera ? 'Tela e câmera adicionadas à cena atual. A webcam do OBS já entra na janela da tela.' : 'Imagem adicionada à cena atual. Ela já aparece no OBS.', 'info');
  };
  // ---------- Overlay ao vivo: últimos eventos nos temas do Estúdio ----------
  const LE = () => window.GMLastEvents;
  const liveTheme = () => { const L = S.live || {}; if (L.theme && LE().allThemes()[L.theme]) return L.theme; const m = cur().motif; return LE().SCENES[m] ? m : cur().theme; };   // tema próprio do overlay ao vivo (pode ser uma cena)
  const liveOpts = () => {
    const L = S.live || (S.live = {}), p = cur();
    const types = Array.isArray(L.types) && L.types.length ? L.types : LE().ORDER.slice();
    return { theme: liveTheme(), accent: p.accent, font: p.font, types, mode: L.mode || 'rotate', interval: L.interval || 8,
      showLabel: L.showLabel !== false, showDetail: L.showDetail !== false, showIcon: L.showIcon !== false, iconStyle: L.iconStyle === 'flat' ? 'flat' : 'anim' };
  };
  const sample = () => Object.fromEntries(Object.entries(LE().SAMPLE).map(([k, v], i) => [k, { ...v, at: i + 1 }]));
  function buildLive(sec) {
    const L = S.live || (S.live = {}), p = cur();
    const s1 = sec('1. Escolha o tema');
    const grid = el('div', 'studio-themes');
    for (const [id, T] of Object.entries(LE().allThemes())) {   // os temas do Estúdio e as cenas realistas
      const b = el('button', 'studio-theme' + (id === liveTheme() ? ' on' : '')); b.type = 'button'; b.title = T.name;
      const box = el('div', 'lev-thumb');
      b.append(box, el('span', '', T.name));
      const w = LE().mount(box, { static: true });
      w.style({ ...liveOpts(), theme: id, accent: '', mode: 'single', types: ['follow'] }); w.set(sample());
      b.onclick = () => { L.theme = id; p.accent = ''; persist(); build(); render(); };
      grid.appendChild(b);
    }
    s1.appendChild(grid);
    const s2 = sec('2. O que mostrar');
    const tg = el('div', 'lev-types');
    LE().ORDER.forEach(k => {
      const lb = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = liveOpts().types.includes(k);
      c.onchange = () => { const set = new Set(liveOpts().types); c.checked ? set.add(k) : set.delete(k); L.types = LE().ORDER.filter(x => set.has(x)); if (!L.types.length) { L.types = [k]; c.checked = true; } persist(); render(); };
      lb.append(c, document.createTextNode(' ' + LE().TYPES[k].label)); tg.appendChild(lb);
    });
    s2.appendChild(tg);
    const s3 = sec('3. Como mostrar');
    const ms = el('select');
    [['rotate', 'Um de cada vez, trocando'], ['row', 'Lado a lado'], ['list', 'Um embaixo do outro'], ['single', 'Só o primeiro marcado']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; ms.appendChild(o); });
    ms.value = liveOpts().mode; ms.onchange = () => { L.mode = ms.value; persist(); build(); render(); };
    const ml = el('label', '', 'Jeito'); ml.appendChild(ms); s3.appendChild(ml);
    if (liveOpts().mode === 'rotate') {
      const it = el('input'); it.type = 'number'; it.min = 3; it.max = 120; it.value = liveOpts().interval;
      it.onchange = () => { L.interval = Math.max(3, Math.min(120, Number(it.value) || 8)); persist(); render(); };
      const il = el('label', '', 'Trocar a cada (segundos)'); il.appendChild(it); s3.appendChild(il);
    }
    [['showLabel', 'Mostrar o título (Último seguidor...)'], ['showDetail', 'Mostrar o detalhe (meses, bits, valor)'], ['showIcon', 'Mostrar o ícone']].forEach(([k, label]) => {
      const lb = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = L[k] !== false;
      c.onchange = () => { L[k] = c.checked; persist(); render(); };
      lb.append(c, document.createTextNode(' ' + label)); s3.appendChild(lb);
    });
    const is = el('select');
    [['anim', 'Imagem animada de cada tipo'], ['flat', 'Ícone simples']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; is.appendChild(o); });
    is.value = liveOpts().iconStyle; is.onchange = () => { L.iconStyle = is.value; persist(); render(); };
    const isl = el('label', '', 'Imagem'); isl.appendChild(is); s3.appendChild(isl);
    const s4 = sec('4. Fonte e cor');
    const fl = el('label', '', 'Fonte'); const fsel = el('select');
    const g = window.gmFonts ? window.gmFonts() : { system: ['Segoe UI'], custom: [] };
    const o0 = el('option', '', 'Fonte do tema'); o0.value = ''; fsel.appendChild(o0);
    [...g.system, ...g.custom].forEach(f => { const o = el('option', '', f); o.value = f; fsel.appendChild(o); });
    fsel.value = p.font || ''; fsel.onchange = () => { p.font = fsel.value; persist(); render(); };
    fl.appendChild(fsel); s4.appendChild(fl);
    const cl = el('label', '', 'Cor de destaque'); const ci = el('input'); ci.type = 'color'; ci.value = p.accent || (LE().allThemes()[liveTheme()] || {}).accent || '#22d3ee';
    ci.oninput = () => { p.accent = ci.value; persist(); render(); };
    cl.appendChild(ci); s4.appendChild(cl);
    const rc = el('button', '', 'Usar a cor do tema'); rc.type = 'button'; rc.onclick = () => { p.accent = ''; persist(); build(); render(); };
    s4.appendChild(rc);
  }
  let liveW = null, liveKey = '';
  function renderLive() {
    const host = $('studio-live'), o = liveOpts();
    const n = o.mode === 'list' || o.mode === 'row' ? o.types.length : 1;
    const k = JSON.stringify(o);
    if (!liveW || !host.contains(liveW.el)) {
      host.replaceChildren();
      const stage = el('div', 'lev-stage'), slot = el('div', 'lev-slot');
      const tb = el('button', 'lev-test', 'Ver a animação'); tb.type = 'button'; tb.onclick = () => liveW && liveW.test();
      stage.appendChild(slot); host.append(stage, tb);
      liveW = LE().mount(slot); liveKey = '';
    }
    const slot = liveW.el.parentElement;
    slot.style.height = (o.mode === 'list' ? Math.min(88, 16 * n + 2 * (n - 1)) : 16) + '%';
    slot.style.width = (o.mode === 'row' ? Math.min(92, 24 * n) : 52) + '%';
    if (k !== liveKey) { liveKey = k; liveW.style(o); liveW.set(sample()); }
  }
  async function copyLiveLink() {
    const o = liveOpts();
    const r = await call('overlay:info');
    if (!r.ok) return;
    const q = new URLSearchParams({ tema: o.theme, tipos: o.types.join(','), modo: o.mode, tempo: String(o.interval) });
    if (o.accent) q.set('cor', o.accent.replace('#', ''));
    if (o.font) q.set('fonte', o.font);
    if (!o.showLabel) q.set('rotulo', '0'); if (!o.showDetail) q.set('detalhe', '0'); if (!o.showIcon) q.set('icone', '0'); else if (o.iconStyle === 'flat') q.set('icone', 'simples');
    const url = r.data.lastUrl + '?' + q.toString();
    const n = o.mode === 'list' || o.mode === 'row' ? o.types.length : 1;
    const [w, h] = o.mode === 'row' ? [300 * n, 100] : [500, o.mode === 'list' ? 100 * n : 100];
    try { await navigator.clipboard.writeText(url); toast(`Link copiado! No OBS: Fonte > Navegador, cole o link, largura ${w} e altura ${h}.`, 'info'); }
    catch { toast('Não consegui copiar. Link: ' + url, 'warn'); }
  }
  async function liveToScene() {
    const o = liveOpts();
    const ed = window.gmScenesEditor;
    const n = o.mode === 'list' || o.mode === 'row' ? o.types.length : 1;
    const props = { ...o, h: o.mode === 'list' ? Math.min(90, 9 * n) : 9, w: o.mode === 'row' ? Math.min(96, 16 * n) : 26 };
    if (ed && ed.isOpen()) { ed.addLast(props); dlg.close(); toast('Últimos eventos adicionado à cena.', 'ok'); return; }
    const r = await call('lastev:to-scene', props);
    if (r.ok) toast('Últimos eventos adicionado à cena atual. Ele já aparece no OBS; para mover e redimensionar, abra o Editor de cenas.', 'info');
  }
  $('studio-close').onclick = () => dlg.close();
  $('open-studio').onclick = async () => {
    const r = await api.invoke('cfg:get');
    const saved = r.ok && r.data && r.data.studio;
    if (saved && typeof saved === 'object') {
      const old = (saved.per && saved.per[saved.tpl]) || {};   // versões antigas guardavam tema por tela
      S = { mode: ['video', 'live'].includes(saved.mode) ? saved.mode : 'img', live: saved.live || {}, tpl: TPL[saved.tpl] ? saved.tpl : 'iniciando', common: { ...S.common, ...(saved.common || {}) }, per: saved.per || {},
        st: { theme: 'neon', motif: 'relevo', font: '', accent: '', ...(saved.st || { theme: old.theme, motif: old.motif, font: old.font, accent: old.accent }) } };
    }
    if (!$('studio-help').firstChild) { const b = el('button', 'help-btn', '? Como usar'); b.type = 'button'; b.dataset.help = 'studio'; $('studio-help').appendChild(b); buildHelp(b); }
    if (S.mode === 'video' && TPL[S.tpl].kind !== 'card') S.tpl = 'iniciando';
    dlg.showModal();
    build(); setMode();
    try { await Promise.all([...new Set([cur().font].filter(Boolean))].map(f => document.fonts.load(`700 40px "${f}"`))); } catch {}
    render();
  };
  window.gmStudio = { THEMES, FF, theme, background: (c, id, accent) => background(c, theme(id, accent)), W, H };
})();

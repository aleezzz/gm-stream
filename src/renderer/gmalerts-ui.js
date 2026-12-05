// Alertas do GM: follow, sub, re-sub (com a mensagem lida por uma voz do sistema), presente, bits, raid e Super Chat.
(() => {
  HELP.gmalertas = {
    steps: [
      'Ligue "Usar os alertas do GM". Eles aparecem no overlay das Cenas (o link do OBS que você já usa). Se preferir uma fonte separada, escolha "Link /alertas" e use o link da aba Alertas por link.',
      'Para não ter alerta repetido: desligue no StreamElements/Streamlabs os tipos que o GM vai mostrar (ou desligue aqui os que você quer deixar lá). As doações por Pix continuam com o LivePix.',
      'Escolha um tipo à esquerda (Follow, Re-sub...) e configure: texto, imagem ou vídeo, som, duração e animação. Use {user} para o nome, {months} para os meses e {amount} para a quantidade.',
      'Re-sub, bits e Super Chat podem ler a mensagem em voz alta. Em Voz, escolha a voz do Windows, a velocidade, o tom e um efeito (robô, eco, rádio, caverna) e clique em Ouvir para testar.',
      'Arraste o alerta na prévia para mudar a posição, ou use os botões de posição. "Testar no OBS" mostra o alerta de verdade na live.',
      'Durante a live: Pausar segura os alertas na fila, Pular tira o que está na tela. Também existem no Stream Deck e nos atalhos.'
    ],
    note: 'As vozes são as que já vêm no Windows. Para ter mais vozes em português: Configurações do Windows > Hora e idioma > Fala > Adicionar vozes. Mensagens com link viram a palavra "link", e as palavras bloqueadas não são lidas.'
  };
  const dlg = $('gma-dlg'), body = $('gma-body');
  let conf = null, types = {}, sel = 'resub', base = '', alertsUrl = '', voices = [], timer = null, box = null, built = false;
  // salva sem trocar o objeto conf: os campos da tela guardam referência a ele (trocar fazia a 2ª escolha não pegar)
  const save = () => { clearTimeout(timer); timer = setTimeout(() => call('gmalerts:save', conf), 350); };
  const mediaUrl = f => (f ? `${base}/media/${encodeURIComponent(f)}` : null);
  const ANIM = { fade: 'Aparecer (fade)', up: 'Subir', down: 'Descer', left: 'Da esquerda', right: 'Da direita', zoom: 'Zoom', bounce: 'Pular (bounce)' };
  const FX = { none: 'Nenhum', robot: 'Robô', echo: 'Eco', radio: 'Rádio', cave: 'Caverna' };
  const PLAT = { twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick', tiktok: 'TikTok' };
  const SAMPLE = { follow: {}, sub: {}, resub: { months: 7, message: 'Sete meses de live boa demais, obrigada por tudo!' }, gift: { amount: 5 }, bits: { amount: 500, message: 'manda um salve pra mim!' }, raid: { amount: 42 }, superchat: { amount: 'R$ 20,00', message: 'Bora que hoje tem live até tarde!' } };

  // ---- pequenos construtores de campos ----
  function field(label, input, cls) { const l = el('label', cls || ''); l.appendChild(document.createTextNode(label)); l.appendChild(input); return l; }
  function inp(type, val, on, attrs = {}) {
    const i = el('input'); i.type = type; Object.assign(i, attrs);
    if (type === 'checkbox') { i.checked = !!val; i.onchange = () => on(i.checked); }
    else { i.value = val; i.oninput = () => on(type === 'number' || type === 'range' ? Number(i.value) : i.value); }
    return i;
  }
  function check(label, val, on) { const l = el('label', 'check'); l.appendChild(inp('checkbox', val, on)); l.appendChild(document.createTextNode(' ' + label)); return l; }
  function select(opts, val, on) {
    const s = el('select');
    for (const [v, t] of Object.entries(opts)) { const o = el('option', '', t); o.value = v; s.appendChild(o); }
    s.value = val; s.onchange = () => on(s.value);
    return s;
  }
  function range(label, min, max, step, val, fmt, on) {
    const v = el('span', 'muted', fmt(val));
    const i = inp('range', val, x => { v.textContent = fmt(x); on(x); }, { min, max, step });
    const l = el('label'); l.append(label + ' ', v, i);
    return l;
  }
  const btn = (t, fn, cls) => { const b = el('button', cls || '', t); b.type = 'button'; b.onclick = fn; return b; };

  // ---- prévia ----
  function sampleMsg(type) {
    const t = conf.types[type], s = SAMPLE[type] || {};
    const v = { user: type === 'raid' ? 'CanalAmigo' : 'ContaTeste', months: s.months || 1, amount: s.amount != null ? s.amount : 1, tier: 1 };
    const title = [];
    String(t.text).split(/(\{user\}|\{months\}|\{amount\}|\{tier\})/).forEach(p => {
      if (!p) return;
      if (p === '{user}') title.push({ u: v.user }); else if (p === '{months}') title.push({ t: String(v.months) });
      else if (p === '{amount}') title.push({ t: String(v.amount) }); else if (p === '{tier}') title.push({ t: '1' }); else title.push({ t: p });
    });
    return { id: 'prev' + Date.now(), kind: type, title, message: s.message || '', image: mediaUrl(t.image), sound: mediaUrl(t.sound), volume: t.volume, anim: t.anim, duration: t.duration, style: conf.style };
  }
  function drawPreview() { if (box && conf) box.preview(sampleMsg(sel)); hookDrag(); }
  // Mover e redimensionar a área do alerta como no OBS (transform.js): cantos mantêm a proporção, Shift livre, Ctrl sem encaixe.
  function hookDrag() {
    const host = $('gma-host'), b = host && host.querySelector('.gma-box');
    if (!b) return;
    b.style.pointerEvents = 'auto'; b.style.cursor = 'move'; b.title = 'Arraste para mover; puxe os cantos para mudar o tamanho';
    b.classList.add('gma-edit');
    const st = conf.style;
    const go = (e, mode) => window.GMXform.drag(e, mode, {
      stage: $('gma-prev'), rect: { x: st.x, y: st.y, w: st.w, h: st.h }, allowCrop: false,
      onChange: r => {
        st.x = Math.max(0, Math.min(95, r.x)); st.y = Math.max(0, Math.min(95, r.y)); st.w = Math.max(5, Math.min(100, r.w)); st.h = Math.max(5, Math.min(100, r.h));
        Object.assign(b.style, { left: st.x + '%', top: st.y + '%', width: st.w + '%', height: st.h + '%' });
      },
      onEnd: r => { if (r) { save(); drawStyle(); } }
    });
    for (const d of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const h = document.createElement('i'); h.className = 'gma-h gma-h-' + d;
      h.onpointerdown = e => go(e, d);
      b.appendChild(h);
    }
    b.onpointerdown = e => { if (!e.target.classList.contains('gma-h')) go(e, 'move'); };
  }
  function fitPreview() { const p = $('gma-prev'); if (p) $('gma-host').style.transform = `scale(${p.clientWidth / 1920})`; }

  // ---- montagem ----
  function drawGeneral() {
    const g = $('gma-general'); g.replaceChildren();
    const row = el('div', 'row wrap');
    row.appendChild(check('Usar os alertas do GM', conf.on, v => { conf.on = v; save(); }));
    const out = select({ overlay: 'No overlay das Cenas (link do OBS principal)', alertas: 'No link /alertas (fonte separada)' }, conf.output, v => { conf.output = v; save(); drawGeneral(); });
    row.appendChild(field('Onde aparecem ', out));
    if (conf.output === 'alertas') row.appendChild(btn('Copiar link /alertas', async () => { try { await navigator.clipboard.writeText(alertsUrl); toast('Link copiado! No OBS: Fonte > Navegador, largura 1920 e altura 1080.', 'info'); } catch { toast(alertsUrl, 'info'); } }));
    row.appendChild(field('Intervalo entre alertas (s) ', inp('number', conf.gap, v => { conf.gap = v; save(); }, { min: 0, max: 10, step: 0.5 })));
    g.appendChild(row);
    const pl = el('div', 'row wrap'); pl.appendChild(el('span', 'muted', 'Plataformas:'));
    for (const [k, t] of Object.entries(PLAT)) pl.appendChild(check(t, conf.platforms[k], v => { conf.platforms[k] = v; save(); }));
    g.appendChild(pl);
    const pk = el('div', 'row wrap'); pk.appendChild(el('span', 'muted', 'Pacotes prontos (imagem, som e animação em todos os tipos):'));
    for (const p of P.PACKS) pk.appendChild(btn(p.name, async () => {
      if (!confirm(`Usar o pacote "${p.name}"? A imagem, o som e a animação de todos os tipos de alerta serão trocados.`)) return;
      for (const [k, [img, snd, anim]] of Object.entries(p.types)) {
        const t = conf.types[k]; if (!t) continue;
        const a = await usePreset(img), b = await usePreset(snd);
        if (a) t.image = a; if (b) t.sound = b; t.anim = anim;
      }
      save(); drawType(); drawPreview(); toast(`Pacote "${p.name}" aplicado. Veja cada tipo e clique em "Ver aqui".`, 'ok');
    }));
    g.appendChild(pk);
  }
  function drawTypes() {
    const l = $('gma-types'); l.replaceChildren();
    for (const [k, d] of Object.entries(types)) {
      const b = btn('', () => { sel = k; drawTypes(); drawType(); drawPreview(); }, 'gma-t' + (k === sel ? ' on' : ''));
      b.append(el('i', conf.types[k].on ? 'dot on' : 'dot'), document.createTextNode(d.label));
      l.appendChild(b);
    }
  }
  const P = window.GMPresets || { IMAGES: [], SOUNDS: [], PACKS: [] };
  const presetOf = f => { const m = /^gm-(\w+)\.(svg|mp3)$/.exec(f || ''); return m ? P.find(m[1]) : null; };
  const nameOf = f => { const p = presetOf(f); return p ? p.name + ' (pronto)' : String(f).replace(/^\d+_/, ''); };
  let gallery = '';   // 'image' | 'sound' | ''
  async function usePreset(id) { const r = await call('gmalerts:preset', id); return r.ok ? r.data : null; }
  let sample = null;
  const listen = file => { try { if (sample) sample.pause(); sample = new Audio('../overlay/presets/' + file); sample.volume = 0.7; sample.play().catch(() => {}); } catch {} };
  function galleryEl(key) {
    const t = conf.types[sel], g = el('div', 'gma-gal ' + key);
    for (const it of key === 'image' ? P.IMAGES : P.SOUNDS) {
      const on = t[key] === 'gm-' + it.file;
      const b = btn('', async () => { if (key === 'sound') listen(it.file); const n = await usePreset(it.id); if (n) { t[key] = n; save(); drawType(); drawPreview(); } }, 'gma-gi' + (on ? ' on' : ''));
      b.title = key === 'sound' ? `${it.name}: clique para ouvir e usar` : `Usar ${it.name}`;
      if (key === 'image') { const im = el('img'); im.src = '../overlay/presets/' + it.file; im.alt = ''; b.appendChild(im); }
      else b.appendChild(el('span', 'ic', '▶'));
      b.appendChild(el('span', '', it.name));
      g.appendChild(b);
    }
    return g;
  }
  // Caixas animadas (vale para todos os tipos): galeria com prévia ao vivo de cada caixa.
  function frameRow() {
    const FR = (window.GMFrames && window.GMFrames.FRAMES) || {};
    const st = conf.style, cur = st.frame || 'none';
    const r = el('div', 'filerow');
    r.appendChild(el('span', 'name', 'Caixa do texto: ' + ((FR[cur] || {}).name || 'Sem caixa') + ' (vale para todos)'));
    r.appendChild(btn((gallery === 'frame' ? '▴ ' : '▾ ') + 'Caixas do texto', () => { gallery = gallery === 'frame' ? '' : 'frame'; drawType(); }, gallery === 'frame' ? 'primary' : ''));
    const w = el('div', 'stack'); w.appendChild(r);
    // ajustes da caixa escolhida
    const adj = el('div', 'row wrap');
    if (cur === 'fundo') {
      adj.appendChild(field('Cor do fundo ', inp('color', st.bgColor, v => { st.bgColor = v; save(); drawPreview(); })));
      adj.appendChild(range('Opacidade', 0, 100, 1, st.bgAlpha, v => v + '%', v => { st.bgAlpha = v; save(); drawPreview(); }));
    } else if (cur !== 'none') {
      adj.appendChild(range('Tamanho das decorações (armas, correntes...)', 50, 250, 5, st.deco || 100, v => v + '%', v => { st.deco = v; save(); drawPreview(); }));
    }
    if (adj.firstChild) w.appendChild(adj);
    if (gallery !== 'frame') return w;
    const g = el('div', 'gma-gal frames');
    for (const [id, f] of Object.entries(FR)) {
      const b = btn('', () => { st.frame = id; st.bg = id === 'fundo'; save(); drawType(); drawPreview(); }, 'gma-gi gma-fi' + (id === cur ? ' on' : ''));
      b.title = f.name;
      const mini = el('div', 'gma-mini'), host = el('div', 'gma-mhost');
      mini.appendChild(host); b.appendChild(mini); b.appendChild(el('span', '', f.name));
      g.appendChild(b);
      if (window.GMAlertBox) {
        const bx = window.GMAlertBox.create(host);
        bx.preview({ title: [{ u: 'Fulana' }, { t: ' renovou!' }], style: { ...st, bg: id === 'fundo', x: 8, y: 44, w: 84, h: 46, size: 120, layout: 'top', frame: id } });
      }
    }
    w.appendChild(g);
    return w;
  }
  function mediaRow(label, key, kinds) {
    const t = conf.types[sel], r = el('div', 'filerow');
    r.appendChild(el('span', 'name', t[key] ? nameOf(t[key]) : label));
    r.appendChild(btn((gallery === key ? '▴ ' : '▾ ') + (key === 'image' ? 'Imagens prontas' : 'Sons prontos'), () => { gallery = gallery === key ? '' : key; drawType(); }, gallery === key ? 'primary' : ''));
    for (const [k, txt] of kinds) r.appendChild(btn(txt, async () => { const x = await call('media:pick', k); if (x.ok && x.data) { t[key] = x.data; save(); drawType(); drawPreview(); } }));
    if (t[key]) r.appendChild(btn('Tirar', () => { t[key] = ''; save(); drawType(); drawPreview(); }));
    if (gallery !== key) return r;
    const w = el('div', 'stack'); w.append(r, galleryEl(key));
    return w;
  }
  function drawType() {
    const p = $('gma-type'), t = conf.types[sel], d = types[sel];
    p.replaceChildren();
    const head = el('div', 'row wrap');
    head.appendChild(check(`Mostrar alerta de ${d.label.toLowerCase()}`, t.on, v => { t.on = v; save(); drawTypes(); }));
    head.appendChild(el('span', 'sp'));
    head.appendChild(btn('▶ Ver aqui', () => { if (box) { box.clear(); setTimeout(() => { box.play(sampleMsg(sel)); hookDrag(); }, 250); setTimeout(drawPreview, (t.duration + 0.9) * 1000); } }));
    head.appendChild(btn('Testar no OBS', () => call('gmalerts:test', sel), 'primary'));
    p.appendChild(head);
    const txt = inp('text', t.text, v => { t.text = v; save(); drawPreview(); }, { maxLength: 200 });
    p.appendChild(field('Texto ', txt));
    p.appendChild(el('p', 'muted small', '{user} = nome · {months} = meses · {amount} = quantidade (bits, subs, pessoas, valor)' + (['resub', 'bits', 'superchat'].includes(sel) ? ' · a mensagem da pessoa aparece embaixo' : '')));
    p.appendChild(mediaRow('Sem imagem', 'image', [['image', 'Meu arquivo'], ['video', 'Meu vídeo']]));
    p.appendChild(mediaRow('Sem som', 'sound', [['sound', 'Meu som']]));
    p.appendChild(frameRow());
    const g = el('div', 'gma-grid');
    g.appendChild(range('Volume do som', 0, 100, 1, t.volume, v => v + '%', v => { t.volume = v; save(); }));
    g.appendChild(range('Duração', 2, 30, 0.5, t.duration, v => v + ' s', v => { t.duration = v; save(); }));
    g.appendChild(field('Animação ', select(ANIM, t.anim, v => { t.anim = v; save(); })));
    if (d.minLabel) g.appendChild(field(d.minLabel + ' ', inp('number', t.min, v => { t.min = v; save(); }, { min: 0, step: 1 })));
    p.appendChild(g);
    if (['resub', 'bits', 'superchat', 'follow', 'sub', 'gift', 'raid'].includes(sel)) {
      const hasMsg = ['resub', 'bits', 'superchat'].includes(sel);
      const v = el('div', 'row wrap');
      v.appendChild(check(hasMsg ? 'Ler em voz alta' : 'Ler o texto em voz alta', t.tts, x => { t.tts = x; save(); drawType(); }));
      if (hasMsg && t.tts) v.appendChild(select({ msg: 'só a mensagem da pessoa', all: 'o texto do alerta + a mensagem' }, t.ttsAll ? 'all' : 'msg', x => { t.ttsAll = x === 'all'; save(); }));
      p.appendChild(v);
    }
  }
  function drawStyle() {
    const s = conf.style, p = $('gma-style'); p.replaceChildren();
    const pos = el('div', 'row wrap');
    pos.appendChild(el('span', 'muted', 'Posição:'));
    const PRE = { 'Topo': [25, 4, 50, 45], 'Centro': [20, 25, 60, 50], 'Base': [25, 52, 50, 44], 'Esquerda embaixo': [2, 58, 38, 40], 'Direita embaixo': [60, 58, 38, 40], 'Tela toda': [0, 0, 100, 100] };
    for (const [n, v] of Object.entries(PRE)) pos.appendChild(btn(n, () => { [s.x, s.y, s.w, s.h] = v; save(); drawStyle(); drawPreview(); }));
    p.appendChild(pos);
    const g = el('div', 'gma-grid');
    for (const [k, lab] of [['x', 'X %'], ['y', 'Y %'], ['w', 'Largura %'], ['h', 'Altura %']]) g.appendChild(field(lab + ' ', inp('number', s[k], v => { s[k] = v; save(); drawPreview(); }, { min: 0, max: 100, step: 0.5 })));
    const fonts = window.gmFonts ? window.gmFonts() : { system: ['Segoe UI'], custom: [] };
    const names = [...new Set([s.font, ...fonts.custom, ...fonts.system])];
    g.appendChild(field('Fonte ', select(Object.fromEntries(names.map(n => [n, n])), s.font, v => { s.font = v; save(); drawPreview(); })));
    g.appendChild(range('Tamanho', 16, 140, 1, s.size, v => v + ' px', v => { s.size = v; save(); drawPreview(); }));
    g.appendChild(field('Layout ', select({ top: 'Imagem em cima do texto', side: 'Imagem ao lado do texto' }, s.layout, v => { s.layout = v; save(); drawPreview(); })));
    g.appendChild(field('Cor do texto ', inp('color', s.color, v => { s.color = v; save(); drawPreview(); })));
    g.appendChild(field('Cor do nome ', inp('color', s.accent, v => { s.accent = v; save(); drawPreview(); })));
    g.appendChild(field('Cor da mensagem ', inp('color', s.msgColor, v => { s.msgColor = v; save(); drawPreview(); })));
    p.appendChild(g);
    const r = el('div', 'row wrap');
    r.appendChild(check('Negrito', s.bold, v => { s.bold = v; save(); drawPreview(); }));
    r.appendChild(check('Sombra no texto', s.shadow, v => { s.shadow = v; save(); drawPreview(); }));
    p.appendChild(r);
  }
  async function drawVoice(refresh) {
    const v = conf.voice, p = $('gma-voice'); p.replaceChildren();
    const r0 = el('div', 'row wrap');
    const vs = el('select');
    const vr = await api.invoke('tts:voices', !!refresh);
    voices = vr.ok ? vr.data : [];
    if (!voices.length) { const o = el('option', '', vr.ok ? 'Nenhuma voz encontrada no sistema' : 'Erro ao listar vozes: ' + vr.error); o.value = ''; vs.appendChild(o); }
    else {
      const o0 = el('option', '', 'Automática (primeira voz em português)'); o0.value = ''; vs.appendChild(o0);
      for (const x of voices) { const o = el('option', '', `${x.name} (${x.lang}${x.gender ? ', ' + (x.gender === 'f' ? 'feminina' : 'masculina') : ''})`); o.value = x.id; vs.appendChild(o); }
    }
    vs.value = voices.some(x => x.id === v.id) ? v.id : '';
    vs.onchange = () => { v.id = vs.value; save(); };
    r0.appendChild(field('Voz ', vs));
    r0.appendChild(btn('Atualizar lista', () => drawVoice(true)));
    p.appendChild(r0);
    const g = el('div', 'gma-grid');
    g.appendChild(range('Velocidade', -5, 5, 1, v.rate, x => (x > 0 ? '+' : '') + x, x => { v.rate = x; save(); }));
    g.appendChild(range('Tom (grave ↔ agudo)', -8, 8, 1, v.pitch, x => (x > 0 ? '+' : '') + x, x => { v.pitch = x; save(); }));
    g.appendChild(field('Efeito ', select(FX, v.effect, x => { v.effect = x; save(); })));
    g.appendChild(range('Volume da voz', 0, 100, 1, v.volume, x => x + '%', x => { v.volume = x; save(); }));
    g.appendChild(range('A voz começa depois de', 0, 10, 0.5, v.delay, x => x + ' s', x => { v.delay = x; save(); }));
    g.appendChild(field('Máximo de letras lidas ', inp('number', v.maxChars, x => { v.maxChars = x; save(); }, { min: 20, max: 500, step: 10 })));
    p.appendChild(g);
    const bl = el('textarea'); bl.rows = 2; bl.value = v.block; bl.placeholder = 'palavrão1, palavrão2, ...'; bl.oninput = () => { v.block = bl.value; save(); };
    p.appendChild(field('Palavras bloqueadas (não aparecem nem são lidas) ', bl));
    const t = el('div', 'row wrap');
    const sample = inp('text', 'Sete meses de live boa demais, obrigada por tudo!', () => {}, { maxLength: 300 });
    sample.className = 'grow';
    const play = btn('🔊 Ouvir', async () => {
      play.disabled = true;
      const r = await call('tts:say', { text: sample.value, voice: v.id, rate: v.rate });
      play.disabled = false;
      if (r.ok && window.GMAlertBox) window.GMAlertBox.say({ url: r.data.url, pitch: v.pitch, effect: v.effect, volume: v.volume });
    });
    t.append(sample, play);
    p.appendChild(t);
  }
  function drawState(st) {
    if (!st) return;
    $('gma-state').textContent = `${st.paused ? 'Pausado · ' : ''}${st.current ? 'na tela: ' + st.current.user + ' · ' : ''}fila: ${st.queue}`;
    $('gma-pause').textContent = st.paused ? 'Retomar' : 'Pausar';
  }
  api.on('gmalerts-state', drawState);

  async function open() {
    const r = await call('gmalerts:get');
    if (!r.ok) return;
    conf = r.data.conf; types = r.data.types; base = r.data.base; alertsUrl = r.data.url;
    if (!built) {
      built = true;
      const b = el('button', 'help-btn', '? Como usar'); b.type = 'button'; b.dataset.help = 'gmalertas'; $('gma-help').appendChild(b); buildHelp(b);
      box = window.GMAlertBox ? window.GMAlertBox.create($('gma-host')) : null;
      new ResizeObserver(fitPreview).observe($('gma-prev'));
    }
    drawState(r.data.state);
    drawGeneral(); drawTypes(); drawType(); drawStyle();
    dlg.showModal();
    fitPreview(); drawPreview();
    drawVoice(false);
  }
  $('open-gma').onclick = open;
  $('gma-close').onclick = () => { if (box) box.clear(); dlg.close(); };
  $('gma-skip').onclick = () => call('gmalerts:skip');
  $('gma-pause').onclick = () => call('gmalerts:pause');
})();

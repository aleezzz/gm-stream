// Cenas: monta o que aparece no OBS (links, imagens, textos e a música tocando) e troca de cena.
(() => {
  const GLOBAL = 'GLOBAL';
  const DIRS = ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'];
  const TYPE_NAME = { web: 'Link', image: 'Imagem', video: 'Vídeo', songcard: 'Card de música', text: 'Texto', nowplaying: 'Música tocando', camera: 'Câmera', chat: 'Chat', lastev: 'Últimos eventos' };
  const NEW = {
    web: { name: 'Link', x: 0, y: 0, w: 100, h: 100, url: '', refresh: 0, scale: true, pageW: 1920, pageH: 1080 },
    image: { name: 'Imagem', x: 5, y: 5, w: 20, h: 20, image: '' },
    songcard: { name: 'Card de música', x: 2, y: 82, w: 28, h: 13, color: '#ffffff', bg: '#0d1430', accent: '#22d3ee', size: 30, font: 'Segoe UI', showNext: false, showBy: true, showBar: true, showCover: true, hideIdle: true },
    lastev: { name: 'Últimos eventos', x: 66, y: 3, w: 31, h: 10, theme: 'neon', accent: '', font: '', types: ['follow', 'sub', 'gift', 'bits', 'raid', 'donation'], mode: 'rotate', interval: 8, showLabel: true, showDetail: true, showIcon: true, iconStyle: 'anim' },
    video: { name: 'Vídeo em loop', x: 0, y: 0, w: 100, h: 100, video: '' },
    text: { name: 'Texto', x: 5, y: 5, w: 40, h: 10, text: 'Seu texto aqui', color: '#ffffff', bg: '', size: 64, font: 'Segoe UI', align: 'left', bold: true },
    chat: { name: 'Chat', x: 68, y: 18, w: 30, h: 62, style: window.GMChat ? { ...window.GMChat.DEF } : {} },
    camera: { name: 'Câmera', x: 2.08, y: 66.3, w: 30, h: 30, source: '', fit: 'fill', front: false },
    nowplaying: { name: 'Música tocando', x: 2, y: 90, w: 50, h: 7, text: '♪ {title}  (pedida por {user})', color: '#ffffff', bg: '#000000', size: 36, font: 'Segoe UI', align: 'left', bold: false }
  };

  HELP.scenes = {
    steps: [
      'No OBS, adicione UMA fonte Navegador com o link do GM Stream (botão Copiar link do OBS), largura 1920 e altura 1080. Isso é feito uma vez só.',
      'Aqui no GM Stream, monte as cenas: adicione links (alertas, metas, chat e outros widgets), imagens, textos e a música que está tocando. No quadro funciona como no OBS: arraste para mover, cantos mudam o tamanho mantendo a proporção (Shift: livre), Alt + borda corta, Ctrl desliga o encaixe, setas movem e Ctrl+R/F/S/D redefinem, cabem, esticam e centralizam.',
      'Para cada link, copie o endereço do widget no site (Streamlabs, StreamElements etc.) e cole no campo Link da camada.',
      'Troque de cena no painel Cenas. O OBS muda na hora, sem você mexer nele. Ali também dá para ligar e desligar cada camada (ou um grupo inteiro) com o quadradinho, igual ao olhinho do OBS.',
      'Para trazer o que você já tem no OBS: Importar do OBS lê o arquivo da sua coleção de cenas e cria as cenas com os links das fontes Navegador (grupos, posições e visibilidade). Ou use + Vários links de uma vez para colar vários.',
      'Camadas em "Todas as cenas" aparecem em todas as cenas, e ficam por cima. É o lugar ideal para alertas.',
      'Câmera: a fonte Navegador do OBS não consegue mostrar a webcam, então quem mostra é o próprio OBS. Use + Câmera, encaixe o quadro onde a webcam deve aparecer e escolha a sua câmera do OBS. Ao trocar de cena, o GM coloca a webcam no lugar e no tamanho do quadro e esconde ela nas cenas sem câmera. Precisa do OBS conectado (painel OBS).'
    ],
    note: 'Alguns sites não permitem aparecer dentro de outra página. Se um link não aparecer no OBS, adicione-o ao OBS como uma fonte Navegador separada. Os alertas das recompensas do GM Stream aparecem sempre por cima de tudo.'
  };

  // últimos nomes de verdade (a prévia do editor mostra eles quando já tem)
  window.gmLastData = {};
  api.invoke('lastev:get').then(r => { if (r && r.ok) window.gmLastData = r.data || {}; }).catch(() => {});
  api.on('lastev', d => { window.gmLastData = d || {}; });
  const dlg = $('scene-dlg');
  let data = { scenes: [], globalLayers: [], active: '' };
  let sel = '', selLayer = '', base = '', saveTimer = null;
  const uid = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clone = o => JSON.parse(JSON.stringify(o));
  const pc = v => Math.round(v * 10000) / 100;
  const mediaUrl = f => (f && base ? `${base}/media/${encodeURIComponent(f)}` : '');
  const plain = f => (f ? f.replace(/^\d+_/, '') : 'nenhuma');
  const hostOf = u => { try { return new URL(u).hostname; } catch { return 'sem link'; } };
  const layersOf = id => (id === GLOBAL ? data.globalLayers : (data.scenes.find(s => s.id === id) || { layers: [] }).layers);
  const scene = () => data.scenes.find(s => s.id === sel);
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => api.invoke('scenes:save', data), 250); };

  // ---- Painel "Cenas" (troca rápida) ----
  function layerToggles(box, list, title) {
    if (!list.length) return;
    box.appendChild(el('div', 'ptitle muted', title));
    let lastGroup = null;
    [...list].reverse().forEach(l => {
      const g = l.group || '';
      if (g && g !== lastGroup) {
        const ids = list.filter(x => (x.group || '') === g);
        const head = el('label', 'pitem ghead'), c = el('input');
        c.type = 'checkbox'; c.checked = ids.every(x => x.visible !== false);
        c.indeterminate = !c.checked && ids.some(x => x.visible !== false);
        c.onchange = () => call('scenes:toggle', ids.map(x => x.id), c.checked);
        head.append(c, document.createTextNode(' ' + g));
        box.appendChild(head);
      }
      lastGroup = g;
      const row = el('label', 'pitem' + (g ? ' indent' : '')), c = el('input');
      c.type = 'checkbox'; c.checked = l.visible !== false;
      c.onchange = () => call('scenes:toggle', [l.id], c.checked);
      row.append(c, document.createTextNode(' ' + (l.name || TYPE_NAME[l.type])));
      box.appendChild(row);
    });
  }
  function renderPanelLayers() {
    const box = $('scene-layers');
    box.replaceChildren();
    const sc = data.scenes.find(x => x.id === data.active);
    if (sc) layerToggles(box, sc.layers, `Camadas de "${sc.name}"`);
    layerToggles(box, data.globalLayers, 'Todas as cenas');
    if (!box.children.length) box.appendChild(el('p', 'empty', 'Sem camadas. Use Editar cenas para adicionar links.'));
  }
  function renderList() {
    const box = $('scene-list');
    box.replaceChildren();
    if (!data.scenes.length) box.appendChild(el('p', 'empty', 'Nenhuma cena ainda. Clique em Editar cenas.'));
    data.scenes.forEach(sc => {
      const b = el('button', 'scene-chip' + (sc.id === data.active ? ' on' : ''), sc.name);
      b.type = 'button';
      b.onclick = () => call('scenes:activate', sc.id);
      box.appendChild(b);
    });
    renderPanelLayers();
  }
  api.on('scenes', st => { if (dlg.open) data.active = st.active; else data = st; renderList(); });
  async function load() { const r = await api.invoke('scenes:get'); if (r.ok) { data = r.data; renderList(); } }
  window.addEventListener('ui-reload', load);   // depois de importar um backup
  load();

  $('btn-scenes-edit').onclick = openEditor;
  $('btn-obs-copy').onclick = async () => {
    const r = await call('overlay:info');
    if (r.ok) navigator.clipboard.writeText(r.data.url).then(() => toast('Link copiado! No OBS: Fontes, +, Navegador, e cole o link.', 'ok'));
  };
  $('btn-obs-open').onclick = async () => { const r = await call('overlay:info'); if (r.ok) call('open:url', r.data.url); };

  // ---- Editor ----
  async function openEditor() {
    const info = await call('overlay:info');
    if (info.ok) base = info.data.base;
    const r = await call('scenes:get');
    if (r.ok) data = r.data;
    if (!data.scenes.length) addScene(true);
    sel = data.scenes.some(s => s.id === data.active) ? data.active : data.scenes[0].id;
    selLayer = '';
    dlg.showModal();
    render();
  }
  {
    const c = $('sc-live-on');
    c.checked = linkOn();
    c.onchange = () => { try { localStorage.setItem('gm.scprev', c.checked ? '1' : '0'); } catch {} drawLinkLive(); };
  }
  dlg.addEventListener('close', () => { if (linkLive) { linkLive.remove(); linkLive = null; } clearTimeout(saveTimer); api.invoke('scenes:save', data).then(load); });
  window.addEventListener('resize', () => { if (dlg.open) renderCanvas(); });
  $('sc-close').onclick = () => dlg.close();

  function addScene(silent) {
    const s = { id: uid(), name: `Cena ${data.scenes.length + 1}`, layers: [] };
    data.scenes.push(s);
    sel = s.id; selLayer = '';
    if (!data.active) data.active = s.id;
    save(); renderList();
    if (!silent) render();
  }
  $('sc-add').onclick = () => addScene(false);
  $('sc-dup').onclick = () => {
    const s = scene();
    if (!s) return;
    const c = { id: uid(), name: s.name + ' (cópia)', layers: s.layers.map(l => ({ ...clone(l), id: uid() })) };
    data.scenes.push(c);
    sel = c.id; selLayer = '';
    save(); renderList(); render();
  };
  $('sc-del').onclick = () => {
    const s = scene();
    if (!s) return;
    if (data.scenes.length < 2) { toast('Mantenha pelo menos uma cena.'); return; }
    if (!confirm(`Excluir a cena "${s.name}"?`)) return;
    data.scenes = data.scenes.filter(x => x !== s);
    if (data.active === s.id) data.active = data.scenes[0].id;
    sel = data.scenes[0].id; selLayer = '';
    save(); renderList(); render();
  };
  $('sc-activate').onclick = async () => {
    if (!scene()) return;
    clearTimeout(saveTimer);
    await api.invoke('scenes:save', data);
    await call('scenes:activate', sel);
    data.active = sel;
    renderLeft(false); renderList();
    toast('Cena enviada ao OBS.', 'ok');
  };
  $('sc-name').oninput = () => {
    const s = scene();
    if (!s) return;
    s.name = $('sc-name').value;
    renderLeft(false); renderList(); save();
  };

  function render() { renderLeft(true); renderCanvas(); renderLayers(); renderProps(); }

  function renderLeft(setName) {
    const box = $('sc-scenes');
    box.replaceChildren();
    const item = (id, label) => {
      const b = el('button', 'scene-btn' + (id === sel ? ' on' : ''), label);
      b.type = 'button';
      b.onclick = () => { sel = id; selLayer = ''; render(); };
      box.appendChild(b);
    };
    item(GLOBAL, 'Todas as cenas');
    data.scenes.forEach(s => item(s.id, s.name + (s.id === data.active ? '  (no OBS)' : '')));
    const s = scene();
    if (setName) $('sc-name').value = s ? s.name : '';
    ['sc-name', 'sc-dup', 'sc-del', 'sc-activate'].forEach(id => { $(id).hidden = !s; });
    renderTrans(); renderObsLink();
  }
  // ---- Cena do OBS ligada (trocou no OBS, o GM troca junto) ----
  let obsScenes = [];
  async function renderObsLink() {
    const s = scene(), box = $('sc-obs-box');
    box.hidden = !s;
    if (!s) return;
    const sel3 = $('sc-obs');
    const fill = () => {
      sel3.replaceChildren();
      const auto = obsScenes.find(n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim() === s.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim());
      const o0 = el('option', '', auto ? `Automático: "${auto}" (mesmo nome)` : 'Automático (cena do OBS com o mesmo nome)'); o0.value = ''; sel3.appendChild(o0);
      const o1 = el('option', '', 'Não ligar a nenhuma cena do OBS'); o1.value = '-'; sel3.appendChild(o1);
      const list = [...obsScenes]; if (s.obsScene && s.obsScene !== '-' && !list.includes(s.obsScene)) list.push(s.obsScene);
      list.forEach(n => { const o = el('option', '', n); o.value = n; sel3.appendChild(o); });
      sel3.value = s.obsScene || '';
    };
    fill();
    const r = await api.invoke('obs:get').catch(() => null);
    const names = r && r.ok && r.data.state && r.data.state.connected ? r.data.state.scenes || [] : [];
    if (names.join('|') !== obsScenes.join('|')) { obsScenes = names; if (scene() === s) fill(); }
  }
  $('sc-obs').onchange = () => { const s = scene(); if (!s) return; s.obsScene = $('sc-obs').value; save(); };
  // ---- Transição ao entrar na cena ----
  const TNAME = k => (window.GMTrans.TYPES.find(([v]) => v === k) || [k, k])[1];
  function renderTrans() {
    const s = scene(), box = $('sc-trans').parentNode;
    box.hidden = !s || !window.GMTrans;
    if (box.hidden) return;
    const g = window.GMTrans.norm(data.transition);
    const sel2 = $('sc-trans');
    sel2.replaceChildren();
    const o0 = el('option', '', `Usar a geral (${TNAME(g.type)})`); o0.value = ''; sel2.appendChild(o0);
    window.GMTrans.TYPES.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; sel2.appendChild(o); });
    sel2.value = s.transition ? s.transition.type : '';
  }
  $('sc-trans').onchange = () => {
    const s = scene(); if (!s) return;
    const v = $('sc-trans').value;
    s.transition = v ? window.GMTrans.norm({ ...(s.transition || data.transition || {}), type: v }) : null;
    save();
  };
  $('sc-trans-edit').onclick = () => {
    const s = scene();
    window.gmTransDlg.open({
      global: window.GMTrans.norm(data.transition), scene: s ? { name: s.name, value: s.transition } : null, base,
      onSave: ({ global, scene: sv }) => { data.transition = global; if (s && sv !== undefined) s.transition = sv; save(); renderTrans(); }
    });
  };

  // ---- Quadro (representa a tela 1920x1080 do OBS) ----
  // Mover/redimensionar/cortar como no OBS (transform.js): cantos mantêm a proporção, Shift livre, Alt corta, Ctrl sem encaixe.
  const others = l => layersOf(sel).filter(x => x !== l && x.visible !== false).map(x => ({ x: x.x, y: x.y, w: x.w, h: x.h }));
  function applyRect(l, b, r) {
    l.x = r.x; l.y = r.y; l.w = r.w; l.h = r.h;
    const c = r.crop || { l: 0, t: 0, r: 0, b: 0 };
    if (window.GMXform.hasCrop(c)) l.crop = { l: +c.l.toFixed(4), t: +c.t.toFixed(4), r: +c.r.toFixed(4), b: +c.b.toFixed(4) }; else delete l.crop;
    if (l.type === 'web') sendLinks();
    if (!b) return;
    Object.assign(b.style, { left: l.x + '%', top: l.y + '%', width: l.w + '%', height: l.h + '%' });
    const inner = b.querySelector('.lcc'); if (inner) Object.assign(inner.style, window.GMXform.cropStyle(window.GMXform.cropOf(l)));
    b.classList.toggle('cropped', !!l.crop);
    const f = $('sc-canvas').querySelector('.lsel');
    if (f && f.dataset.id === l.id) { Object.assign(f.style, { left: l.x + '%', top: l.y + '%', width: l.w + '%', height: l.h + '%' }); f.classList.toggle('cropped', !!l.crop); }
  }
  function startDrag(e, l, b, mode, after) {
    window.GMXform.drag(e, mode, {
      stage: $('sc-canvas'), rect: l, others: others(l), allowCrop: true,
      onChange: r => applyRect(l, b, r),
      onEnd: r => { if (r) { save(); renderProps(); } if (after) after(r); }
    });
  }
  function naturalOf(l) {   // tamanho real da imagem/vídeo (para Ctrl+R e Ctrl+F)
    const b = $('sc-canvas').querySelector(`.lbox[data-id="${l.id}"]`);
    const m = b && b.querySelector('img, video');
    if (!m) return null;
    const w = m.naturalWidth || m.videoWidth, h = m.naturalHeight || m.videoHeight;
    return w && h ? { w, h } : null;
  }
  {
    const cv = $('sc-canvas');
    cv.tabIndex = 0;
    cv.addEventListener('keydown', e => {
      const l = layersOf(sel).find(x => x.id === selLayer);
      if (!l || l.locked) return;
      if (e.key === 'Delete') return;
      const r = window.GMXform.key(e, l, naturalOf(l));
      if (!r) return;
      e.preventDefault();
      applyRect(l, null, r);
      renderCanvas(); renderProps(); save();
    });
  }

  // Ordem real na tela (igual ao OBS): câmera/captura atrás do GM fica no fundo, as "na frente" ficam por cima de tudo.
  function zOf(l, i, editable) {
    if (!editable) return 2000 + i;
    if (l.type === 'camera') return (l.front ? 1500 : 0) + i + 1;
    return 500 + i + 1;
  }
  const boxOf = id => $('sc-canvas').querySelector(`.lbox:not(.ghost)[data-id="${id}"]`);
  // Moldura de seleção por cima de tudo: as alças sempre dá para pegar, mesmo com a camada atrás de outra.
  function drawSelFrame() {
    const cv = $('sc-canvas');
    cv.querySelectorAll('.lsel').forEach(x => x.remove());
    const l = layersOf(sel).find(x => x.id === selLayer);
    if (!l) return;
    const f = el('div', 'lsel' + (l.locked ? ' locked' : '') + (l.crop ? ' cropped' : ''));
    f.dataset.id = l.id;
    Object.assign(f.style, { left: l.x + '%', top: l.y + '%', width: l.w + '%', height: l.h + '%' });
    for (const d of (l.locked ? [] : DIRS)) {
      const h = el('div', `lh lh-${d}`);
      h.addEventListener('pointerdown', e => { cv.focus({ preventScroll: true }); startDrag(e, l, boxOf(l.id), d); });
      f.appendChild(h);
    }
    cv.appendChild(f);
  }
  // Clique no quadro: escolhe a camada de cima naquele ponto (na ordem real). Se a selecionada está embaixo do mouse,
  // arrasta ela (como no OBS). Clicar de novo sem arrastar seleciona a camada de baixo, e assim por diante.
  function hitsAt(e) {
    const B = $('sc-canvas').getBoundingClientRect();
    const x = (e.clientX - B.left) / B.width * 100, y = (e.clientY - B.top) / B.height * 100;
    return layersOf(sel).map((l, i) => ({ l, z: zOf(l, i, true) }))
      .filter(({ l }) => x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h)
      .sort((a, b) => b.z - a.z).map(h => h.l);
  }
  {
    const cv = $('sc-canvas');
    cv.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.classList.contains('lh')) return;
      cv.focus({ preventScroll: true });
      const hits = hitsAt(e);
      if (!hits.length) { if (selLayer) select(''); return; }
      const cur = hits.find(l => l.id === selLayer);
      const l = cur || hits[0];
      if (!cur) select(l.id);
      const cycle = () => { if (!cur || hits.length < 2) return; const k = hits.indexOf(cur); select(hits[(k + 1) % hits.length].id); };
      if (l.locked) { e.preventDefault(); const up = () => { cv.removeEventListener('pointerup', up); cycle(); }; cv.addEventListener('pointerup', up); return; }
      startDrag(e, l, boxOf(l.id), 'move', r => { if (!r) cycle(); });
    });
  }
  function select(id) {
    selLayer = id;
    $('sc-canvas').querySelectorAll('.lbox:not(.ghost)').forEach(b => b.classList.toggle('sel', b.dataset.id === id));
    drawSelFrame(); renderLayers(); renderProps();
  }

  // ---- Prévia ao vivo das camadas Link (QR code, alertas, metas...): os widgets de verdade por trás das caixas ----
  let linkLive = null, linkRaf = 0;
  function linkOn() { try { return localStorage.getItem('gm.scprev') !== '0'; } catch { return true; } }
  function linkLayers() {
    const g = (sel === GLOBAL ? [] : data.globalLayers || []).map(l => ({ l, g: true })), mine = layersOf(sel).map(l => ({ l, g: false }));
    return [...mine, ...g].filter(({ l }) => l.type === 'web' && l.visible !== false && /^https?:\/\//i.test(l.url || ''))
      .map(({ l }) => ({ id: l.id, url: l.url, x: l.x, y: l.y, w: l.w, h: l.h, opacity: l.opacity, crop: l.crop || null, scale: !!l.scale, pageW: l.pageW, pageH: l.pageH, inner: window.GMXform.cropStyle(window.GMXform.cropOf(l)) }));
  }
  function sendLinks() {
    cancelAnimationFrame(linkRaf);
    linkRaf = requestAnimationFrame(() => { if (linkLive && linkLive.contentWindow) linkLive.contentWindow.postMessage({ type: 'gm-links-preview', layers: linkLayers() }, '*'); });
  }
  function drawLinkLive() {
    const cv = $('sc-canvas');
    const want = linkOn() && base && dlg.open && linkLayers().length;
    if (!want) { if (linkLive) { linkLive.remove(); linkLive = null; } cv.classList.remove('live'); return; }
    if (!linkLive) {
      linkLive = el('iframe', 'sc-live');
      linkLive.setAttribute('tabindex', '-1');
      linkLive.src = base + '/links-previa';
      linkLive.onload = () => setTimeout(sendLinks, 200);
    }
    if (linkLive.parentNode !== cv) cv.prepend(linkLive);
    linkLive.style.transform = `scale(${cv.clientWidth / 1920})`;
    cv.classList.add('live');
    sendLinks();
  }

  function renderCanvas() {
    const cv = $('sc-canvas');
    [...cv.children].forEach(c => { if (c !== linkLive) c.remove(); });
    const k = cv.clientWidth / 1920 || 0.5;
    const draw = (l, i, editable) => {
      const b = el('div', `lbox ${l.type}${editable ? '' : ' ghost'}${editable && l.id === selLayer ? ' sel' : ''}${l.visible === false ? ' off' : ''}${l.locked ? ' locked' : ''}`);
      b.dataset.id = l.id;
      // a câmera fica por cima no quadro (no OBS a ordem é a da opção "Ordem no OBS"), senão a imagem da tela cobre e não dá para clicar
      Object.assign(b.style, { left: l.x + '%', top: l.y + '%', width: l.w + '%', height: l.h + '%', zIndex: zOf(l, i, editable) });
      // conteúdo dentro de uma janela de corte (Alt + borda corta, como no OBS)
      const clip = el('div', 'lci'), inner = el('div', 'lcc');
      Object.assign(inner.style, window.GMXform.cropStyle(window.GMXform.cropOf(l)));
      clip.appendChild(inner); b.appendChild(clip);
      if (window.GMXform.hasCrop(window.GMXform.cropOf(l))) b.classList.add('cropped');
      if (l.type === 'chat' && window.GMChat) {
        const z = l.style || {};
        const cb = window.GMChat.mount(inner, { ...z, size: (z.size || 28) * k, radius: (z.radius || 0) * k, gap: (z.gap || 0) * k, anim: 'none', fade: 0, hideCmds: false, hideBots: '' });
        cb.el.style.pointerEvents = 'none';
        window.GMChat.SAMPLE.forEach(m => cb.add(m));
      } else if (l.type === 'camera') {
        const icon = { screen: '🖥️ TELA', window: '🪟 JANELA', game: '🎮 JOGO', other: '📦 OBS' }[l.want] || '📷 CÂMERA';
        inner.appendChild(el('div', 'lbl', `${l.kind === 'src' ? icon : '📷 CÂMERA'}  ${l.source || (l.kind === 'src' ? '(escolha a fonte do OBS)' : '(primeira câmera do OBS)')}${l.front ? '  · na frente' : ''}`));
      } else if (l.type === 'web') {
        inner.appendChild(el('div', 'lbl', `LINK  ${l.name || ''}  ${hostOf(l.url)}`));
      } else if (l.type === 'lastev') {
        if (window.GMLastEvents) {   // o mesmo overlay do OBS, parado, com nomes de exemplo (ou os de verdade, se já tiver)
          const w = window.GMLastEvents.mount(inner, { static: true });
          w.style({ theme: l.theme, accent: l.accent, font: l.font, types: l.types, mode: l.mode, interval: l.interval, showLabel: l.showLabel, showDetail: l.showDetail, showIcon: l.showIcon, iconStyle: l.iconStyle });
          w.set({ ...stamp(window.GMLastEvents.SAMPLE), ...(window.gmLastData || {}) });
        }
      } else if (l.type === 'songcard') {
        if (window.GMSongCard) {   // o mesmo card do OBS, parado, com uma música de exemplo
          const c = window.GMSongCard.mount(inner, { static: true });
          c.style({ color: l.color, bg: l.bg, accent: l.accent, font: l.font, showBy: l.showBy, showBar: l.showBar, showNext: l.showNext, showCover: l.showCover, hideIdle: false, preview: true });
          c.set({ title: 'Nome da música - Artista', user: 'Fulano', duration: 225, pos: 83, paused: true, next: { title: 'Outra música' } });
        }
      } else if (l.type === 'video') {
        if (l.video) { const v = el('video'); v.src = mediaUrl(l.video); v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; inner.appendChild(v); }
        else inner.appendChild(el('div', 'lbl', 'VÍDEO: escolha o arquivo'));
      } else if (l.type === 'image') {
        if (l.image) { const im = el('img'); im.src = mediaUrl(l.image); inner.appendChild(im); }
        else inner.appendChild(el('div', 'lbl', 'IMAGEM: escolha o arquivo'));
      } else {
        const t = el('div', 't', (l.text || '').replace(/\{title\}/g, 'Nome da música').replace(/\{user\}/g, 'Fulano'));
        Object.assign(t.style, {
          color: l.color || '#ffffff', background: l.bg || 'transparent', fontSize: (l.size || 48) * k + 'px',
          fontFamily: `"${l.font || 'Segoe UI'}", sans-serif`, fontWeight: l.bold ? '700' : '400',
          justifyContent: { left: 'flex-start', center: 'center', right: 'flex-end' }[l.align || 'left'], textAlign: l.align || 'left'
        });
        inner.appendChild(t);
      }
      cv.appendChild(b);
    };
    if (sel !== GLOBAL) data.globalLayers.forEach((l, i) => draw(l, i, false));
    layersOf(sel).forEach((l, i) => draw(l, i, true));
    drawSelFrame();
    drawLinkLive();
  }

  // ---- Lista de camadas ----
  function renderLayers() {
    const box = $('sc-layers');
    box.replaceChildren();
    const list = layersOf(sel);
    if (!list.length) box.appendChild(el('p', 'empty', 'Sem camadas. Adicione um link, imagem ou texto.'));
    let lastGroup = null;
    [...list].reverse().forEach(l => {
      const i = list.indexOf(l), g = l.group || '';
      if (g && g !== lastGroup) {   // cabeçalho do grupo: o quadradinho liga/desliga todos
        const ids = list.filter(x => (x.group || '') === g);
        const head = el('div', 'lrow ghead'), gc = el('input');
        gc.type = 'checkbox'; gc.checked = ids.every(x => x.visible !== false);
        gc.indeterminate = !gc.checked && ids.some(x => x.visible !== false);
        gc.title = 'Mostrar/ocultar o grupo';
        gc.onchange = () => { ids.forEach(x => { x.visible = gc.checked; }); renderCanvas(); renderLayers(); save(); };
        head.append(gc, el('span', 'nm', 'Grupo: ' + g));
        box.appendChild(head);
      }
      lastGroup = g;
      const row = el('div', 'lrow' + (g ? ' indent' : ''));
      const vis = el('input');
      vis.type = 'checkbox'; vis.checked = l.visible !== false; vis.title = 'Visível no OBS';
      vis.onchange = () => { l.visible = vis.checked; renderCanvas(); renderLayers(); save(); };
      const nm = el('button', 'nm' + (l.id === selLayer ? ' on' : ''), l.name || TYPE_NAME[l.type]);
      nm.type = 'button'; nm.onclick = () => select(l.id);
      const lk = el('button', 'mini', l.locked ? '🔒' : '🔓');
      lk.type = 'button'; lk.title = l.locked ? 'Destravar' : 'Travar (impede mover no quadro)';
      lk.onclick = () => { l.locked = !l.locked; renderCanvas(); renderLayers(); save(); };
      const move = d => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; renderCanvas(); renderLayers(); save(); };
      const up = el('button', 'mini', '↑'); up.type = 'button'; up.title = 'Para frente'; up.onclick = () => move(1);
      const dn = el('button', 'mini', '↓'); dn.type = 'button'; dn.title = 'Para trás'; dn.onclick = () => move(-1);
      const rm = el('button', 'mini', '×'); rm.type = 'button'; rm.title = 'Excluir camada';
      rm.onclick = () => { list.splice(i, 1); if (selLayer === l.id) selLayer = ''; renderCanvas(); renderLayers(); renderProps(); save(); };
      row.append(vis, nm, lk, up, dn, rm);
      box.appendChild(row);
    });
  }
  const stamp = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...v, at: 1 }]));
  const LAST_NAMES = { follow: 'Último seguidor', sub: 'Último sub', gift: 'Último presente', bits: 'Últimos bits', raid: 'Última raid', donation: 'Última doação' };
  function addLast(mode, types) {   // cada tipo é uma camada própria; lado a lado e lista crescem com a quantidade
    if (!sel) return;
    const all = ['follow', 'sub', 'gift', 'bits', 'raid', 'donation'], ts = types || all, n = ts.length;
    const size = mode === 'row' ? { x: 2, y: 2, w: Math.min(96, 16 * n), h: 9 } : mode === 'list' ? { x: 72, y: 2, w: 26, h: Math.min(96, 9 * n) } : { x: 72, y: 2, w: 26, h: 9 };
    const name = mode === 'single' ? LAST_NAMES[ts[0]] : mode === 'row' ? 'Últimos eventos lado a lado' : mode === 'list' ? 'Últimos eventos em lista' : 'Últimos eventos';
    const l = { id: uid(), type: 'lastev', visible: true, opacity: 100, locked: false, group: '', ...clone(NEW.lastev), name, mode, types: ts.slice(), ...size };
    layersOf(sel).push(l); selLayer = l.id;
    renderCanvas(); renderLayers(); renderProps(); save();
  }
  function addLayer(type) {
    if (!sel) return;
    const l = { id: uid(), type, visible: true, opacity: 100, locked: false, group: '', ...clone(NEW[type]) };
    layersOf(sel).push(l);
    selLayer = l.id;
    renderCanvas(); renderLayers(); renderProps(); save();
  }
  // ---- Menu "Adicionar" (como o + de fontes do OBS) ----
  function addWeb(name, url, pos) {
    if (!sel) return;
    const l = { id: uid(), type: 'web', visible: true, opacity: 100, locked: false, group: '', ...clone(NEW.web), name, url, ...(pos || {}) };
    layersOf(sel).push(l);
    selLayer = l.id;
    renderCanvas(); renderLayers(); renderProps(); save();
  }
  function addSrc(want, name) {   // fonte do OBS (captura etc.): mesma mecânica da câmera, ocupando a tela toda
    if (!sel) return;
    const l = { id: uid(), type: 'camera', visible: true, opacity: 100, locked: false, group: '', ...clone(NEW.camera), name, kind: 'src', want, x: 0, y: 0, w: 100, h: 100, fit: 'fit', front: false, source: '' };
    layersOf(sel).unshift(l);   // captura é o fundo: entra por baixo
    selLayer = l.id;
    renderCanvas(); renderLayers(); renderProps(); save();
  }
  async function channels() {
    const r = await api.invoke('channels:names');
    return (r.ok && r.data) || {};
  }
  const ADD = [
    ['Do GM', [
      ['💬 Chat (todas as plataformas)', () => addLayer('chat')],
      ['📷 Câmera ou fonte do OBS', () => addLayer('camera')],
      ['🎵 Card de música', () => addLayer('songcard')],
      ['🎶 Música tocando (texto)', () => addLayer('nowplaying')],
      ['👀 Espectadores', () => addWeb('Espectadores', base + '/espectadores', { x: 80, y: 2, w: 18, h: 8 })],
      ['🖼️ Tela do Estúdio', () => { if (sel) $('open-studio').click(); }]
    ]],
    ['Últimos eventos (seguidor, sub...)', [
      ['❤️ Último seguidor', () => addLast('single', ['follow'])],
      ['⭐ Último sub', () => addLast('single', ['sub'])],
      ['🎁 Último presente', () => addLast('single', ['gift'])],
      ['💎 Últimos bits', () => addLast('single', ['bits'])],
      ['🚀 Última raid', () => addLast('single', ['raid'])],
      ['💰 Última doação', () => addLast('single', ['donation'])],
      ['↔️ Todos lado a lado (escolha quais)', () => addLast('row', null)],
      ['↕️ Todos em lista', () => addLast('list', null)],
      ['🔁 Um de cada vez, trocando', () => addLast('rotate', null)]
    ]],
    ['Do OBS', [
      ['🖥️ Captura de tela', () => addSrc('screen', 'Captura de tela')],
      ['🪟 Captura de janela', () => addSrc('window', 'Captura de janela')],
      ['🎮 Captura de jogo', () => addSrc('game', 'Captura de jogo')],
      ['📦 Outra fonte ou cena do OBS', () => addSrc('other', 'Fonte do OBS')]
    ]],
    ['Básico', [['🔗 Link (alertas, widgets...)', () => addLayer('web')], ['🖼️ Imagem', () => addLayer('image')], ['🎞️ Vídeo', () => addLayer('video')], ['🔤 Texto', () => addLayer('text')]]],
    ['Chat do site da plataforma', [
      ['Chat da Twitch (site)', async () => { const c = await channels(); if (!c.twitch) return toast('Conecte a Twitch primeiro.', 'info'); addWeb('Chat da Twitch', `https://www.twitch.tv/popout/${encodeURIComponent(c.twitch)}/chat?darkpopout`, { x: 70, y: 10, w: 28, h: 70 }); }],
      ['Chat do Kick (site)', async () => { const c = await channels(); if (!c.kick) return toast('Coloque o canal do Kick em Configurações primeiro.', 'info'); addWeb('Chat do Kick', `https://kick.com/popout/${encodeURIComponent(c.kick)}/chat`, { x: 70, y: 10, w: 28, h: 70 }); }]
    ]]
  ];
  {
    const menu = $('sc-add-layer');
    menu.className = 'sc-addmenu';
    ADD.forEach(([title, items]) => {
      const g = el('div', 'sc-addgroup');
      g.appendChild(el('div', 'sc-addtitle', title));
      const row = el('div', 'sc-additems');
      items.forEach(([label, fn]) => { const b = el('button', '', label); b.type = 'button'; b.onclick = fn; row.appendChild(b); });
      g.appendChild(row);
      menu.appendChild(g);
    });
  }
  // O Estúdio de telas, aberto daqui, põe a tela direto na cena que está sendo editada
  window.gmScenesEditor = {
    isOpen: () => dlg.open,
    addLast(props) {   // Estúdio > Overlay ao vivo, com o editor aberto
      if (!sel) return;
      const l = { id: uid(), type: 'lastev', visible: true, opacity: 100, locked: false, group: '', ...clone(NEW.lastev), ...(props || {}) };
      layersOf(sel).push(l); selLayer = l.id;
      renderCanvas(); renderLayers(); renderProps(); save();
    },
    addStudio({ file, name, cam }) {
      if (!sel) return;
      const list = layersOf(sel);
      const img = { id: uid(), type: 'image', visible: true, opacity: 100, locked: false, group: '', name: String(name || 'Tela').slice(0, 60), x: 0, y: 0, w: 100, h: 100, image: file };
      list.unshift(img);   // tela do Estúdio é fundo/moldura: entra por baixo das outras camadas
      selLayer = img.id;
      if (cam && !list.some(l => l.type === 'camera')) {
        const known = [...data.scenes.flatMap(s => s.layers), ...(data.globalLayers || [])].find(l => l.type === 'camera' && l.source);
        list.push({ id: uid(), type: 'camera', visible: true, opacity: 100, locked: false, group: '', ...clone(NEW.camera), ...cam, source: known ? known.source : '' });
      }
      renderCanvas(); renderLayers(); renderProps(); save();
    }
  };


  // ---- Propriedades: últimos eventos ----
  function lastEvProps(l, box, field) {
    const redo = () => { renderCanvas(); save(); };
    // lado a lado / em lista: a caixa acompanha quantos tipos estão marcados (cada um mantém o mesmo tamanho)
    const per = (mode, n) => ({ w: mode === 'row' ? l.w / Math.max(1, n) : l.w, h: mode === 'list' ? l.h / Math.max(1, n) : l.h });
    const refit = (wasMode, wasN) => {
      if (l.mode === 'single' && (l.types || []).length > 1) l.types = l.types.slice(0, 1);
      const one = per(wasMode, wasN), n = (l.types || []).length;
      l.w = Math.min(100, l.mode === 'row' ? one.w * n : one.w);
      l.h = Math.min(100, l.mode === 'list' ? one.h * n : one.h);
    };
    const TH = window.GMLastEvents.allThemes();
    const tsel = el('select');
    Object.entries(TH).forEach(([id, T]) => { const o = el('option', '', T.name); o.value = id; tsel.appendChild(o); });
    tsel.value = l.theme || 'neon';
    tsel.onchange = () => { l.theme = tsel.value; l.accent = ''; renderProps(); redo(); };
    field('Tema (os do Estúdio de telas e as cenas realistas)', tsel);
    const msel = el('select');
    [['single', 'Só um tipo'], ['row', 'Lado a lado'], ['list', 'Um embaixo do outro'], ['rotate', 'Um de cada vez, trocando']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; msel.appendChild(o); });
    msel.value = l.mode || 'rotate';
    msel.onchange = () => { const was = l.mode; l.mode = msel.value; refit(was, l.types.length); renderProps(); redo(); };
    field('Como mostrar', msel);
    if ((l.mode || 'rotate') === 'rotate') {
      const it = el('input'); it.type = 'number'; it.min = 3; it.max = 120; it.value = l.interval || 8;
      it.onchange = () => { l.interval = Math.max(3, Math.min(120, Number(it.value) || 8)); redo(); };
      field('Trocar a cada (segundos)', it);
    }
    const g = el('div', 'lev-types');
    window.GMLastEvents.ORDER.forEach(k => {
      const lb = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = (l.types || []).includes(k);
      c.onchange = () => {
        const before = (l.types || []).length;
        if (l.mode === 'single') l.types = [k];   // só um tipo: marcar outro troca
        else { const set = new Set(l.types || []); c.checked ? set.add(k) : set.delete(k); l.types = window.GMLastEvents.ORDER.filter(x => set.has(x)); if (!l.types.length) l.types = [k]; }
        refit(l.mode, before); renderProps(); redo();
      };
      lb.append(c, document.createTextNode(' ' + window.GMLastEvents.TYPES[k].label)); g.appendChild(lb);
    });
    box.appendChild(el('p', 'muted', l.mode === 'single' ? 'Qual mostrar' : 'Quais mostrar (a caixa cresce ou diminui junto)'));
    box.appendChild(g);
    const fonts = window.gmFonts ? window.gmFonts() : { system: ['Segoe UI'], custom: [] };
    const fsel = el('select'); const o0 = el('option', '', 'Fonte do tema'); o0.value = ''; fsel.appendChild(o0);
    [...fonts.system, ...fonts.custom].forEach(f => { const o = el('option', '', f); o.value = f; fsel.appendChild(o); });
    fsel.value = l.font || ''; fsel.onchange = () => { l.font = fsel.value; redo(); };
    field('Fonte', fsel);
    const row = el('div', 'row');
    const ci = el('input'); ci.type = 'color'; ci.value = l.accent || (TH[l.theme] || TH.neon).accent; ci.oninput = () => { l.accent = ci.value; redo(); };
    const cl = el('label', '', 'Cor de destaque'); cl.appendChild(ci);
    const rc = el('button', '', 'Usar a do tema'); rc.type = 'button'; rc.onclick = () => { l.accent = ''; renderProps(); redo(); };
    row.append(cl, rc); box.appendChild(row);
    [['showLabel', 'Mostrar o título (Último seguidor...)'], ['showDetail', 'Mostrar o detalhe (meses, bits, valor)'], ['showIcon', 'Mostrar a imagem']].forEach(([k, label]) => {
      const lb = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = l[k] !== false;
      c.onchange = () => { l[k] = c.checked; renderProps(); redo(); };
      lb.append(c, document.createTextNode(' ' + label)); box.appendChild(lb);
    });
    if (l.showIcon !== false) {
      const isel = el('select');
      [['anim', 'Imagem animada de cada tipo'], ['flat', 'Ícone simples']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; isel.appendChild(o); });
      isel.value = l.iconStyle === 'flat' ? 'flat' : 'anim'; isel.onchange = () => { l.iconStyle = isel.value; redo(); };
      field('Imagem', isel);
    }
    const tr = el('div', 'row wrap');
    const tb = el('button', '', 'Testar no OBS'); tb.type = 'button';
    tb.onclick = () => call('lastev:test', (l.types || [])[0] || 'follow');
    const cb = el('button', '', 'Limpar os nomes guardados'); cb.type = 'button';
    cb.onclick = async () => { if (confirm('Apagar os últimos nomes guardados (seguidor, sub, bits...)? O overlay mostra "Seja o primeiro!" até chegar outro.')) { await call('lastev:clear'); window.gmLastData = {}; redo(); } };
    tr.append(tb, cb); box.appendChild(tr);
    box.appendChild(el('p', 'muted', 'Mostra no OBS o último seguidor, sub, presente, bits, raid e doação. O nome entra animado do jeito do tema e o tamanho dele se ajusta sozinho para caber na caixa. Os nomes ficam guardados mesmo fechando o GM. Os testes não ficam guardados.'));
  }

  // ---- Propriedades da camada selecionada ----
  function renderProps() {
    const box = $('sc-props');
    box.replaceChildren();
    const l = layersOf(sel).find(x => x.id === selLayer);
    if (!l) { box.appendChild(el('p', 'empty', 'Selecione uma camada para editar.')); return; }
    const redraw = () => { renderCanvas(); renderLayers(); save(); };
    const field = (label, input) => { const f = el('label', '', label); f.appendChild(input); box.appendChild(f); return f; };
    const text = (v, fn) => { const i = el('input'); i.value = v == null ? '' : v; i.oninput = () => fn(i.value); return i; };
    const number = (v, min, max, step, fn) => {
      const i = el('input'); i.type = 'number'; i.min = min; i.max = max; i.step = step; i.value = v;
      i.oninput = () => { if (i.value !== '') fn(Number(i.value)); };
      return i;
    };

    const nameInput = text(l.name, v => { l.name = v; redraw(); });
    field('Nome da camada', nameInput);
    const gl = el('datalist');
    gl.id = 'sc-groups';
    [...new Set(layersOf(sel).map(x => x.group).filter(Boolean))].forEach(g => { const o = el('option'); o.value = g; gl.appendChild(o); });
    const gi = text(l.group || '', v => { l.group = v.trim(); renderLayers(); save(); });
    gi.setAttribute('list', 'sc-groups');
    field('Grupo (opcional)', gi);
    box.appendChild(gl);
    const lkl = el('label', 'check'), lkc = el('input');
    lkc.type = 'checkbox'; lkc.checked = !!l.locked;
    lkc.onchange = () => { l.locked = lkc.checked; renderCanvas(); renderLayers(); save(); };
    lkl.append(lkc, document.createTextNode(' Travar posição no quadro'));
    box.appendChild(lkl);

    if (l.type === 'web') {
      field('Link (começa com https://)', text(l.url, v => {
        l.url = v.trim();
        if (l.name === 'Link' && /^https?:\/\//i.test(l.url)) { l.name = hostOf(l.url); nameInput.value = l.name; }
        redraw();
      }));
      field('Recarregar a cada (segundos, 0 = nunca)', number(l.refresh || 0, 0, 86400, 1, v => { l.refresh = v; save(); }));
      // Encolher junto (como no OBS): a página fica no tamanho dela e diminui/aumenta com a caixa, sem cortar
      const boxPx = () => { const c = window.GMXform.cropOf(l), fw = Math.max(0.05, 1 - c.l - c.r), fh = Math.max(0.05, 1 - c.t - c.b); return [Math.round(l.w * 19.2 / fw), Math.round(l.h * 10.8 / fh)]; };
      const scl = el('label', 'check'), scc = el('input'); scc.type = 'checkbox'; scc.checked = !!l.scale;
      scc.onchange = () => {
        l.scale = scc.checked;
        if (l.scale && !(l.pageW > 0 && l.pageH > 0)) [l.pageW, l.pageH] = boxPx();
        renderProps(); sendLinks(); save();
      };
      scl.append(scc, document.createTextNode(' Diminuir e aumentar o conteúdo junto com a caixa (sem cortar)'));
      box.appendChild(scl);
      if (l.scale) {
        field('Tamanho da página do link (largura x altura em px)', (() => {
          const r = el('div', 'row');
          r.append(number(l.pageW || 1920, 50, 7680, 1, v => { l.pageW = v; sendLinks(); save(); }), number(l.pageH || 1080, 50, 4320, 1, v => { l.pageH = v; sendLinks(); save(); }),
            (() => { const b = el('button', '', 'Usar o tamanho atual da caixa'); b.type = 'button'; b.onclick = () => { [l.pageW, l.pageH] = boxPx(); renderProps(); sendLinks(); save(); }; return b; })());
          return r;
        })());
        box.appendChild(el('p', 'muted', 'Igual à largura e altura da fonte Navegador no OBS. Ajuste a caixa até o conteúdo ficar inteiro, clique em "Usar o tamanho atual da caixa" e depois diminua à vontade: tudo encolhe junto.'));
      }
      box.appendChild(el('p', 'muted', 'Cole o endereço do widget do site (alertas, metas, chat...). Alguns sites não permitem aparecer dentro de outra página.'));
    }
    if (l.type === 'chat') {
      const C = window.GMChat;
      const pres = el('select');
      [...Object.keys(C.PRESETS).map(k => [k, { bolhas: 'Bolhas', limpo: 'Limpo', neon: 'Neon', barra: 'Barra', cartao: 'Cartão' }[k] || k]), ['custom', 'Personalizado']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; pres.appendChild(o); });
      pres.value = (l.style && l.style.preset) || 'bolhas';
      pres.onchange = () => { if (pres.value !== 'custom') { l.style = C.norm({ ...(l.style || {}), ...C.PRESETS[pres.value], preset: pres.value }); redraw(); } };
      field('Estilo', pres);
      const open = el('button', 'primary', '🎨 Personalizar aparência'); open.type = 'button';
      open.onclick = () => window.gmChatStyle.open(l.style, st => { l.style = st; pres.value = st.preset; redraw(); });
      box.appendChild(open);
      const link = el('button', '', 'Copiar link só do chat'); link.type = 'button';
      link.title = 'Para pôr o chat numa fonte Navegador separada no OBS (usa a aparência desta camada)';
      link.onclick = () => navigator.clipboard.writeText(base + '/chat').then(() => toast('Link copiado. No OBS: Fontes, +, Navegador, cole o link.', 'ok'));
      box.appendChild(link);
      box.appendChild(el('p', 'muted', 'Mostra o chat da Twitch, do YouTube, do Kick e do TikTok juntos, com emotes. Arraste e redimensione o quadro: as mensagens novas entram embaixo.'));
    }
    if (l.type === 'camera') {
      const isSrc = l.kind === 'src';
      const want = isSrc ? (l.want || 'other') : 'camera';
      const T = {
        camera: { title: 'Câmera do OBS', create: 'Criar câmera no OBS', which: 'Qual webcam', made: 'Câmera criada no OBS', none: 'Escolha o aparelho nas propriedades dela no OBS.' },
        screen: { title: 'Captura do OBS', create: 'Criar captura de tela no OBS', which: 'Qual monitor', made: 'Captura de tela criada no OBS', none: 'Escolha o monitor nas propriedades dela no OBS.' },
        window: { title: 'Captura do OBS', create: 'Criar captura de janela no OBS', which: 'Qual janela', made: 'Captura de janela criada no OBS', none: 'Escolha a janela nas propriedades dela no OBS.' },
        game: { title: 'Captura do OBS', create: 'Criar captura de jogo no OBS', which: '', made: 'Captura de jogo criada no OBS (pega qualquer jogo em tela cheia)', none: '' },
        other: { title: 'Fonte ou cena do OBS', create: '', which: '', made: '', none: '' }
      }[want];
      const pick = el('select');
      const fill = async (keep) => {
        pick.replaceChildren();
        const first = el('option', '', isSrc ? 'Escolha...' : 'Automático (primeira câmera do OBS)'); first.value = ''; pick.appendChild(first);
        const r = await api.invoke('obs:video-inputs');
        if (r.ok) {
          const groups = [['Câmeras', r.data.filter(i => i.camera)], ['Capturas', r.data.filter(i => i.capture)], ['Outras fontes', r.data.filter(i => !i.camera && !i.capture && !i.scene)], ['Cenas do OBS', r.data.filter(i => i.scene)]];
          groups.forEach(([label, list]) => {
            if (!list.length) return;
            const g = document.createElement('optgroup'); g.label = label;
            list.forEach(i => { const o = el('option', '', i.name); o.value = i.name; g.appendChild(o); });
            pick.appendChild(g);
          });
        }
        if (keep && ![...pick.querySelectorAll('option')].some(o => o.value === keep)) { const o = el('option', '', `${keep} (não encontrada no OBS)`); o.value = keep; pick.appendChild(o); }
        pick.value = keep || '';
        status.textContent = r.ok ? '' : 'Conecte o OBS (painel OBS) para ver as fontes dele.';
      };
      pick.onchange = () => { l.source = pick.value; redraw(); };
      field(T.title, pick);
      const status = el('p', 'muted', '');
      box.appendChild(status);
      // como ficou no OBS da última vez (para achar o problema quando a câmera não vai para o lugar)
      const camSt = el('div', 'cam-status muted');
      const showSt = d => {
        camSt.replaceChildren();
        if (!d || !d.obs) { camSt.textContent = 'OBS desconectado: a câmera só muda de lugar com o OBS conectado ao GM.'; return; }
        const L = d.last;
        if (!L) { camSt.textContent = 'A câmera ainda não foi colocada no OBS desde que o GM abriu.'; return; }
        const hora = new Date(L.at).toLocaleTimeString('pt-BR');
        if (L.error) { camSt.append(el('b', 'bad', 'Erro: '), document.createTextNode(`${L.error} (${hora})`)); return; }
        if (L.skipped === 'nogm') { camSt.textContent = `A cena atual do OBS ("${L.sceneName}") não tem a fonte Navegador do GM, então o GM não mexe na câmera nela (${hora}).`; return; }
        if (L.skipped) { camSt.textContent = `Câmera não mexida (${L.skipped}, ${hora}).`; return; }
        const p = (L.placed || []).map(x => `"${x.name}" em ${x.x},${x.y} com ${x.w}x${x.h}${x.copies ? ` (+${x.copies} cópia escondida)` : ''}`).join('; ');
        camSt.textContent = `Última vez (${hora}), na cena do OBS "${L.sceneName}": ${p || 'nenhuma câmera nesta cena do GM, escondida'}.`;
        if ((L.problems || []).length) camSt.appendChild(el('p', 'bad', L.problems.join('. ') + '.'));
      };
      box.appendChild(camSt);
      api.invoke('obs:cam-status').then(r => { if (r && r.ok) showSt(r.data); });
      const row = el('div', 'row wrap');
      const rf = el('button', '', 'Atualizar lista'); rf.type = 'button'; rf.onclick = () => fill(l.source);
      row.appendChild(rf);
      const rs = el('button', '', 'Recolocar câmera no OBS agora'); rs.type = 'button';
      rs.onclick = async () => { const r = await call('obs:cam-sync'); if (r.ok) showSt(r.data); };
      row.appendChild(rs);
      if (T.create) {
        const mk = el('button', '', T.create); mk.type = 'button';
        mk.title = 'Cria a fonte no OBS (se você ainda não tem uma) e já escolhe ela aqui';
        mk.onclick = async () => {
          const r = await call('obs:cam-create', want);
          if (!r.ok) return;
          l.source = r.data.name; await fill(l.source); redraw();
          if (T.which && r.data.devices.length > (want === 'window' ? 0 : 1)) {
            const dsel = el('select');
            if (want === 'window') { const o = el('option', '', 'Escolha a janela...'); o.value = ''; dsel.appendChild(o); }
            r.data.devices.forEach(d => { const o = el('option', '', d.label); o.value = d.value; dsel.appendChild(o); });
            dsel.onchange = async () => { if (!dsel.value) return; const x = await call('obs:cam-device', r.data.name, dsel.value); if (x.ok) toast('Pronto.', 'ok'); };
            const lab = el('label', '', T.which); lab.appendChild(dsel);
            const old = row.nextElementSibling && row.nextElementSibling.dataset.which ? row.nextElementSibling : null;
            if (old) old.remove();
            lab.dataset.which = '1';
            row.after(lab);   // logo abaixo do botão
          }
          toast(r.data.devices.length && want !== 'window' ? `${T.made}: ${r.data.devices[0].label}` : `${T.made}.${want === 'window' ? ' Escolha a janela logo abaixo.' : T.none ? ' ' + T.none : ''}`, 'ok');
        };
        row.appendChild(mk);
      }
      box.appendChild(row);
      const fsel = el('select');
      [['fill', 'Preencher o quadro (corta as sobras)'], ['fit', 'Caber inteira (pode sobrar borda)']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; fsel.appendChild(o); });
      fsel.value = l.fit || 'fill';
      fsel.onchange = () => { l.fit = fsel.value; save(); };
      field('Encaixe', fsel);
      const osel = el('select');
      [['back', 'Atrás das camadas do GM (para molduras e telas vazadas)'], ['front', 'Na frente das camadas do GM']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; osel.appendChild(o); });
      osel.value = l.front ? 'front' : 'back';
      osel.onchange = () => { l.front = osel.value === 'front'; redraw(); };
      field('Ordem no OBS', osel);
      box.appendChild(el('p', 'muted', isSrc
        ? 'Quem mostra a captura é o OBS: o GM põe a fonte no lugar e no tamanho deste quadro quando a cena entra e esconde ela nas cenas que não têm essa camada. Também dá para escolher uma cena inteira do OBS. Precisa do OBS conectado e da fonte do GM (Copiar link do OBS) na cena do OBS.'
        : 'Quem mostra a webcam é o OBS: o GM só põe ela no lugar e no tamanho deste quadro quando a cena entra, e esconde nas cenas sem câmera. Precisa do OBS conectado e da fonte do GM (Copiar link do OBS) na cena do OBS.'));
      fill(l.source);
    }
    if (l.type === 'image') {
      const row = el('div', 'filerow');
      const nm = el('span', 'name', plain(l.image));
      const pick = el('button', '', 'Escolher imagem'); pick.type = 'button';
      pick.onclick = async () => { const r = await call('media:pick', 'image'); if (r.ok && r.data) { l.image = r.data; nm.textContent = plain(l.image); redraw(); } };
      row.append(nm, pick);
      box.appendChild(row);
    }
    if (l.type === 'lastev') lastEvProps(l, box, field);
    if (l.type === 'songcard') {
      const fonts = window.gmFonts ? window.gmFonts() : { system: ['Segoe UI'], custom: [] };
      const names = [...fonts.system, ...fonts.custom];
      if (!names.includes(l.font)) names.unshift(l.font || 'Segoe UI');
      const fsel = el('select');
      names.forEach(f => { const o = el('option', '', f); o.value = f; fsel.appendChild(o); });
      fsel.value = l.font || 'Segoe UI';
      fsel.onchange = () => { l.font = fsel.value; redraw(); };
      field('Fonte', fsel);
      const row = el('div', 'row');
      const colorIn = (label, key, def) => { const c = el('input'); c.type = 'color'; c.value = l[key] || def; c.oninput = () => { l[key] = c.value; renderCanvas(); save(); }; const lb = el('label', '', label); lb.appendChild(c); return lb; };
      row.append(colorIn('Texto', 'color', '#ffffff'), colorIn('Fundo', 'bg', '#14141c'), colorIn('Destaque', 'accent', '#a393ff'));
      box.appendChild(row);
      [['showCover', 'Mostrar a capa da música'], ['showBar', 'Mostrar o tempo da música'], ['showBy', 'Mostrar quem pediu'], ['showNext', 'Mostrar a próxima música'], ['hideIdle', 'Sumir quando não tem música tocando ou está pausada']].forEach(([k, label]) => {
        const lb = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = k === 'showNext' ? !!l[k] : l[k] !== false;
        c.onchange = () => { l[k] = c.checked; renderCanvas(); save(); };
        lb.append(c, document.createTextNode(' ' + label)); box.appendChild(lb);
      });
      box.appendChild(el('p', 'muted', 'Mostra no OBS a capa, o nome da música, o tempo e quem pediu. O tamanho das letras e da capa acompanha a altura da camada: é só redimensionar no quadro (formato bom: comprido e baixo). Some sozinho quando não tem música tocando.'));
    }
    if (l.type === 'video') {
      const row = el('div', 'filerow');
      const nm = el('span', 'name', plain(l.video));
      const pick = el('button', '', 'Escolher vídeo'); pick.type = 'button';
      pick.onclick = async () => { const r = await call('media:pick', 'video'); if (r.ok && r.data) { l.video = r.data; nm.textContent = plain(l.video); redraw(); } };
      row.append(nm, pick);
      box.appendChild(row);
      box.appendChild(el('p', 'muted', 'Vídeo WebM ou MP4, sem som, que repete sozinho. Os vídeos do Estúdio de telas já saem prontos para isso.'));
    }
    if (l.type === 'text' || l.type === 'nowplaying') {
      const t = el('textarea');
      t.rows = 2; t.value = l.text || ''; t.oninput = () => { l.text = t.value; renderCanvas(); save(); };
      field(l.type === 'nowplaying' ? 'Texto ({title} e {user})' : 'Texto', t);
      const fonts = window.gmFonts ? window.gmFonts() : { system: ['Segoe UI'], custom: [] };
      const names = [...fonts.system, ...fonts.custom];
      if (!names.includes(l.font)) names.unshift(l.font || 'Segoe UI');
      const fsel = el('select');
      names.forEach(f => { const o = el('option', '', f); o.value = f; fsel.appendChild(o); });
      fsel.value = l.font || 'Segoe UI';
      fsel.onchange = () => { l.font = fsel.value; redraw(); };
      field('Fonte', fsel);
      const row = el('div', 'row');
      const c = el('input'); c.type = 'color'; c.value = l.color || '#ffffff'; c.oninput = () => { l.color = c.value; renderCanvas(); save(); };
      const bgOn = el('input'); bgOn.type = 'checkbox'; bgOn.checked = !!l.bg;
      const bg = el('input'); bg.type = 'color'; bg.value = l.bg || '#000000';
      bgOn.onchange = () => { l.bg = bgOn.checked ? bg.value : ''; renderCanvas(); save(); };
      bg.oninput = () => { if (bgOn.checked) { l.bg = bg.value; renderCanvas(); save(); } };
      const lc = el('label', '', 'Cor do texto'); lc.appendChild(c);
      const lb = el('label', 'check'); lb.append(bgOn, document.createTextNode(' Fundo')); 
      const lbc = el('label', '', 'Cor do fundo'); lbc.appendChild(bg);
      row.append(lc, lbc);
      box.appendChild(row);
      box.appendChild(lb);
      field('Tamanho do texto (px na tela 1080p)', number(l.size || 48, 8, 300, 1, v => { l.size = v; renderCanvas(); save(); }));
      const al = el('select');
      [['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']].forEach(([v, n]) => { const o = el('option', '', n); o.value = v; al.appendChild(o); });
      al.value = l.align || 'left';
      al.onchange = () => { l.align = al.value; redraw(); };
      field('Alinhamento', al);
      const bold = el('label', 'check'), bc = el('input');
      bc.type = 'checkbox'; bc.checked = !!l.bold; bc.onchange = () => { l.bold = bc.checked; renderCanvas(); save(); };
      bold.append(bc, document.createTextNode(' Negrito'));
      box.appendChild(bold);
    }

    const pos = el('div', 'row');
    [['x', 'X %'], ['y', 'Y %'], ['w', 'Larg. %'], ['h', 'Alt. %']].forEach(([k, label]) => {
      const f = el('label', '', label);
      f.appendChild(number(l[k], -50, 200, 0.5, v => { l[k] = v; renderCanvas(); save(); }));
      pos.appendChild(f);
    });
    box.appendChild(pos);
    if (l.crop) {   // corte feito com Alt + borda
      const c = l.crop, crow = el('div', 'row wrap');
      crow.appendChild(el('span', 'muted', `Cortado: esq. ${Math.round(c.l * 100)}% · cima ${Math.round(c.t * 100)}% · dir. ${Math.round(c.r * 100)}% · baixo ${Math.round(c.b * 100)}%`));
      const un = el('button', '', 'Tirar corte'); un.type = 'button';
      un.onclick = () => {   // devolve o tamanho inteiro, mantendo o conteúdo no mesmo lugar
        const fw = 1 - c.l - c.r, fh = 1 - c.t - c.b, W = l.w / fw, H = l.h / fh;
        l.x = Math.round((l.x - c.l * W) * 100) / 100; l.y = Math.round((l.y - c.t * H) * 100) / 100; l.w = Math.round(W * 100) / 100; l.h = Math.round(H * 100) / 100;
        delete l.crop; renderCanvas(); renderProps(); save();
      };
      crow.appendChild(un); box.appendChild(crow);
    }
    const op = el('input');
    op.type = 'range'; op.min = 0; op.max = 100; op.value = l.opacity == null ? 100 : l.opacity;
    op.oninput = () => { l.opacity = Number(op.value); save(); };
    field('Opacidade', op);
  }

  // ---- Vários links de uma vez e importação do OBS ----
  $('sc-bulk-add').onclick = () => {
    if (!sel) return;
    const group = $('sc-bulk-group').value.trim();
    let n = 0;
    for (const raw of $('sc-bulk').value.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const bar = line.indexOf('|');
      const name = bar > 0 ? line.slice(0, bar).trim() : '';
      const url = (bar > 0 ? line.slice(bar + 1) : line).trim();
      if (!/^https?:\/\//i.test(url)) continue;
      layersOf(sel).push({ id: uid(), type: 'web', visible: true, opacity: 100, locked: false, ...clone(NEW.web), group, name: name || hostOf(url), url });
      n++;
    }
    if (!n) { toast('Nenhum link válido encontrado (precisa começar com https://).'); return; }
    $('sc-bulk').value = '';
    renderCanvas(); renderLayers(); save();
    toast(`${n} link(s) adicionado(s).`, 'ok');
  };
  $('sc-import').onclick = async () => {
    clearTimeout(saveTimer);
    await api.invoke('scenes:save', data);
    const r = await call('scenes:import-obs');
    if (!r.ok || !r.data) return;
    const g = await call('scenes:get');
    if (g.ok) data = g.data;
    sel = r.data.firstId; selLayer = '';
    render(); renderList();
    const extra = r.data.skippedLocal + r.data.skippedOther;
    toast(`${r.data.layers} link(s) importado(s) em ${r.data.scenes} cena(s).${extra ? ` ${extra} fonte(s) não importada(s) (imagens, textos, capturas ou arquivos locais).` : ''}`, 'info');
  };

  // Mostra se o OBS está conectado ao GM Stream
  async function pollObs() {
    const r = await api.invoke('overlay:info');
    const n = r.ok ? r.data.clients : 0;
    const e = $('obs-status');
    e.textContent = n > 0 ? `OBS conectado (${n})` : 'OBS desconectado: no OBS, clique com o botão direito na fonte Navegador, Propriedades, Atualizar cache da página atual.';
    e.classList.toggle('ok', n > 0);
    e.classList.toggle('bad', n === 0);
  }
  pollObs();
  setInterval(pollObs, 3000);

  // botão de ajuda do editor
  const helpBtn = el('button', 'help-btn', '? Como usar');
  helpBtn.type = 'button'; helpBtn.dataset.help = 'scenes';
  $('sc-help').appendChild(helpBtn);
  buildHelp(helpBtn);
})();

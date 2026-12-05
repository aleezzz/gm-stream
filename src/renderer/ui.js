// Personalização (cores, fontes, tamanhos) e layout livre dos painéis.
(() => {
  const PANELS = { chat: 'Chat', events: 'Alertas', redemptions: 'Resgates pendentes', music: 'Song request', playlists: 'Playlists', obs: 'Controle do OBS', scenes: 'Cenas (OBS)', preview: 'Retorno do OBS' };
  const DEFAULT_LAYOUT = {
    chat: { x: 0, y: 0, w: 37.5, h: 100 },
    events: { x: 38.2, y: 0, w: 29.4, h: 24.3 },
    redemptions: { x: 38.2, y: 25.7, w: 29.4, h: 24.3 },
    playlists: { x: 38.2, y: 51.4, w: 29.4, h: 48.6 },
    music: { x: 68.3, y: 0, w: 31.7, h: 36 },
    obs: { x: 68.3, y: 37.4, w: 31.7, h: 40 },
    scenes: { x: 68.3, y: 78.8, w: 31.7, h: 21.2 },
    preview: { x: 30, y: 18, w: 40, h: 52 }
  };
  const THEMES = {
    neon: { label: 'Neon Arcade', font: 'Inter', head: 'Space Grotesk', colors: { bg: '#060a18', panel: '#0d1430', line: '#22305e', text: '#eaf2ff', muted: '#9fb1dc', accent: '#22d3ee', accent2: '#f9a8d4', ok: '#4ade80', warn: '#fbbf24', bad: '#fb7185', btn: '#141d40' } },
    escuro: { label: 'Escuro', colors: { bg: '#17181d', panel: '#20222a', line: '#30333f', text: '#e8e6e1', muted: '#8d91a3', accent: '#a393ff', accent2: '#c4b8ff', ok: '#5fd39a', warn: '#e8b64f', bad: '#ee6b6e', btn: '#2b2e3a' } },
    claro: { label: 'Claro', colors: { bg: '#eef0f4', panel: '#ffffff', line: '#d5d9e2', text: '#1d2330', muted: '#667085', accent: '#6d4aff', accent2: '#5b3fe0', ok: '#1a9e63', warn: '#b7791f', bad: '#d6393d', btn: '#f1f3f8' } },
    meianoite: { label: 'Meia-noite', colors: { bg: '#0b1220', panel: '#121c30', line: '#22304d', text: '#e6edf7', muted: '#8a9bb8', accent: '#4cc2ff', accent2: '#9ad8ff', ok: '#4fd6a0', warn: '#f0c05a', bad: '#ff6b7a', btn: '#1a2742' } },
    rosa: { label: 'Rosa', colors: { bg: '#1c1520', panel: '#271c2d', line: '#3d2c47', text: '#f4e9f7', muted: '#a68fb0', accent: '#ff7ac6', accent2: '#ffd1ec', ok: '#6fe3a8', warn: '#f2c15c', bad: '#ff6b6b', btn: '#34243c' } },
    contraste: { label: 'Alto contraste', colors: { bg: '#000000', panel: '#0d0d0d', line: '#6b6b6b', text: '#ffffff', muted: '#c2c2c2', accent: '#ffd400', accent2: '#3dff9a', ok: '#3dff9a', warn: '#ffb020', bad: '#ff5252', btn: '#1c1c1c' } }
  };
  const COLOR_LABELS = { bg: 'Fundo', panel: 'Painéis', line: 'Bordas', text: 'Texto', muted: 'Texto secundário', accent: 'Destaque', accent2: 'Destaque 2 (nomes e capa)', ok: 'Sucesso', warn: 'Aviso', bad: 'Erro', btn: 'Botões' };
  const SYSTEM_FONTS = [
    'Segoe UI', 'Bahnschrift', 'Arial', 'Arial Black', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Calibri', 'Candara', 'Corbel', 'Cambria', 'Constantia',
    'Century Gothic', 'Franklin Gothic Medium', 'Gill Sans MT', 'Lucida Sans Unicode', 'Palatino Linotype', 'Georgia', 'Impact', 'Consolas',
    'Courier New', 'Comic Sans MS', 'Segoe Print',
    // fontes populares: só aparecem se já estiverem instaladas no Windows
    'Space Grotesk', 'Montserrat', 'Poppins', 'Roboto', 'Open Sans', 'Inter', 'Lato', 'Raleway', 'Nunito', 'Oswald', 'Bebas Neue', 'Orbitron', 'Rajdhani', 'Ubuntu'
  ];
  const MIN_W = 180, MIN_H = 110, GRID = 8;

  HELP.ui = {
    steps: [
      'Escolha um tema pronto ou ajuste cada cor. As mudanças aparecem na hora e ficam salvas.',
      'Fonte: vale para todo o app. O tamanho geral vale para o topo e as janelas; cada painel tem o seu próprio tamanho de texto.',
      'Para usar Montserrat, Poppins, Roboto e outras fontes: clique em Baixar fontes, baixe a família, extraia o zip e use Adicionar fonte para escolher os arquivos .ttf (ou .otf, .woff, .woff2). Para negrito, escolha também o arquivo Bold, ou use a versão variável, que tem todos os pesos. As fontes ficam salvas e entram no backup.',
      'Para mover ou redimensionar: clique em Editar layout, arraste um painel pelo título e puxe as bordas e os cantos. Clique em Concluir layout para travar.',
      'Alinhar à grade encaixa os painéis em passos pequenos. O ímã faz as bordas grudarem nas dos outros painéis e nas bordas da tela quando chegam perto; segure Alt enquanto arrasta para soltar o ímã.',
      'Para fechar um painel que você não usa, clique no × dele. Para reabrir, use o botão Painéis na barra lateral. Restaurar layout volta ao arranjo padrão.'
    ],
    note: 'O visual entra no backup (Configurações, Exportar backup).'
  };

  const board = $('board');
  let zTop = 10, saveTimer = null;
  const clone = o => JSON.parse(JSON.stringify(o));
  const num = (v, min, max, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d; };
  const pc = v => Math.round(v * 10000) / 100;
  const defaults = () => ({
    colors: clone(THEMES.neon.colors), font: 'Inter', head: 'Space Grotesk', neonApplied: true, prev: null,
    sizes: { base: 14, chat: 14, events: 14, redemptions: 14, music: 14, playlists: 14, obs: 14, scenes: 14, preview: 14 },
    layout: clone(DEFAULT_LAYOUT), hidden: {}, profiles: { active: '', list: [] }, links: [], snap: true, magnet: true
  });

  // ---- Painéis de link (páginas da web dentro do GM, ex.: lista de eventos da Streamlabs) ----
  const LINK_LAYOUT = { x: 20, y: 12, w: 40, h: 60 };
  const MAX_LINKS = 8;
  const isLink = id => String(id).startsWith('l_');
  function normLinks(list) {
    const out = [], seen = new Set();
    for (const q of (Array.isArray(list) ? list : []).slice(0, MAX_LINKS)) {
      if (!q || !/^[a-z0-9]{1,12}$/.test(q.id || '') || seen.has(q.id) || !/^https?:\/\//i.test(q.url || '')) continue;
      seen.add(q.id);
      out.push({ id: q.id, name: String(q.name || '').trim().slice(0, 30) || 'Link', url: String(q.url).trim().slice(0, 2000), zoom: Math.min(300, Math.max(30, Math.round(Number(q.zoom)) || 100)) });
    }
    return out;
  }
  function registerLinks(links) {   // os painéis de link entram na mesma lista dos outros (layout, perfis, abrir e fechar)
    for (const k of Object.keys(PANELS)) if (isLink(k)) delete PANELS[k];
    for (const q of links) PANELS['l_' + q.id] = q.name;
  }
  // Garante posição e estado para todo painel existente (por exemplo, um painel de link criado depois de salvar um perfil).
  function fillLayout(layout, hidden) {
    for (const k of Object.keys(PANELS)) {
      if (!layout[k]) layout[k] = { ...(DEFAULT_LAYOUT[k] || LINK_LAYOUT) };
      if (!(k in hidden)) hidden[k] = k === 'preview';
    }
  }

  // Layout (posição, tamanho e painéis fechados) validado; serve para a tela atual e para cada perfil.
  function normLayout(sl, sh, d, migrate) {
    const layout = {}, hidden = {};
    for (const k of Object.keys(PANELS)) {
      let s = (sl || {})[k] || {}, l = d.layout[k] || LINK_LAYOUT;
      // Painel novo para quem já tinha um layout salvo: entra flutuando no meio, por cima, para você arrastar até o lugar que quiser.
      if (migrate && (k === 'playlists' || k === 'obs') && !s.w && sl && Object.keys(sl).length) { s = k === 'obs' ? { x: 32, y: 12, w: 36, h: 72 } : { x: 30, y: 10, w: 40, h: 80 }; }
      layout[k] = { x: num(s.x, 0, 100, l.x), y: num(s.y, 0, 100, l.y), w: num(s.w, 5, 100, l.w), h: num(s.h, 5, 100, l.h) };
      hidden[k] = (sh && k in sh) ? !!sh[k] : k === 'preview';   // o Retorno do OBS começa fechado: abra em Painéis
    }
    return { layout, hidden };
  }
  const MAX_PROFILES = 12;
  function normProfiles(sp, d) {
    const list = [], seen = new Set();
    for (const q of ((sp && Array.isArray(sp.list)) ? sp.list : []).slice(0, MAX_PROFILES)) {
      if (!q || !/^[a-z0-9]{1,12}$/.test(q.id || '') || seen.has(q.id)) continue;
      seen.add(q.id);
      const name = String(q.name || '').trim().slice(0, 24) || 'Perfil';
      list.push({ id: q.id, name, ...normLayout(q.layout, q.hidden, d, false) });
    }
    const active = list.some(q => q.id === (sp && sp.active)) ? sp.active : (list[0] ? list[0].id : '');
    return { active, list };
  }

  // Valida tudo o que vem do arquivo salvo (ou de um backup) antes de usar.
  function merge(saved) {
    const d = defaults();
    saved = saved || {};
    const colors = {};
    for (const k of Object.keys(d.colors)) colors[k] = /^#[0-9a-f]{6}$/i.test((saved.colors || {})[k]) ? saved.colors[k] : d.colors[k];
    if (saved.colors && !/^#[0-9a-f]{6}$/i.test(saved.colors.accent2 || '')) colors.accent2 = colors.accent;   // tema salvo antes do Destaque 2
    const okFont = f => /^[\p{L}\p{N} .()_-]{1,60}$/u.test(f || '');
    let prev = null;
    if (saved.prev && saved.prev.colors) { prev = { colors: {}, font: okFont(saved.prev.font) ? saved.prev.font : d.font, head: okFont(saved.prev.head) ? saved.prev.head : '' }; for (const k of Object.keys(d.colors)) prev.colors[k] = /^#[0-9a-f]{6}$/i.test(saved.prev.colors[k]) ? saved.prev.colors[k] : colors[k]; }
    const sizes = {};
    for (const k of Object.keys(d.sizes)) sizes[k] = num((saved.sizes || {})[k], k === 'base' ? 11 : 10, k === 'base' ? 22 : 28, d.sizes[k]);
    const links = normLinks(saved.links);
    registerLinks(links);
    const { layout, hidden } = normLayout(saved.layout, saved.hidden, d, true);
    const profiles = normProfiles(saved.profiles, d);
    const fresh = !saved.colors;   // primeira vez (sem tema salvo): já começa no Neon Arcade
    return { neonApplied: fresh || !!saved.neonApplied, prev, head: fresh ? d.head : (okFont(saved.head) ? saved.head : ''), colors, font: okFont(saved.font) ? saved.font : d.font, sizes, layout, hidden, profiles, links, snap: saved.snap !== false, magnet: saved.magnet !== false };
  }
  let ui = defaults();
  const scheduleSave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { syncActive(); api.invoke('ui:save', ui); }, 400); };

  const lum = hex => {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  function applyTheme() {
    window.dispatchEvent(new Event('gm-theme'));   // o chat recalcula a cor legível dos nomes
    const r = document.documentElement.style;
    for (const [k, v] of Object.entries(ui.colors)) r.setProperty('--' + k, v);
    r.setProperty('--onaccent', lum(ui.colors.accent) > 0.4 ? '#111111' : '#ffffff');
    r.setProperty('--font', `"${ui.font}", "Segoe UI", system-ui, sans-serif`);
    r.setProperty('--head', `"${ui.head || ui.font}", "${ui.font}", "Segoe UI", system-ui, sans-serif`);
    r.setProperty('--onaccent2', lum(ui.colors.accent2 || ui.colors.accent) > 0.4 ? '#111111' : '#ffffff');
    r.colorScheme = lum(ui.colors.bg) > 0.4 ? 'light' : 'dark';
    document.body.style.fontSize = ui.sizes.base + 'px';
    document.querySelectorAll('.panel').forEach(p => { const z = ui.sizes[p.dataset.panel]; if (z) p.style.fontSize = z + 'px'; });
  }
  function place(p) {
    const id = p.dataset.panel;
    if (!ui.layout[id]) { ui.layout[id] = { ...(DEFAULT_LAYOUT[id] || LINK_LAYOUT) }; }
    const l = ui.layout[id];
    p.style.left = l.x + '%'; p.style.top = l.y + '%'; p.style.width = l.w + '%'; p.style.height = l.h + '%';
    p.hidden = !!ui.hidden[id];
  }
  const applyAll = () => { applyTheme(); document.querySelectorAll('.panel').forEach(place); if (typeof refreshPanels === 'function') refreshPanels(); };

  // ---- Mover e redimensionar ----
  // <calc>
  const MAGNET = 12;   // distância (px) em que a borda é puxada para a de outro painel
  // Entre as bordas candidatas, devolve a diferença até a mais próxima de "v" (dentro do alcance), ou null.
  function pull(v, cands) {
    let best = null;
    for (const c of cands) { const d = c - v; if (Math.abs(d) <= MAGNET && (best === null || Math.abs(d) < Math.abs(best))) best = d; }
    return best;
  }
  function calc(mode, s, dx, dy, B, others, magnet) {
    const sn = v => (ui.snap ? Math.round(v / GRID) * GRID : v);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    others = magnet ? (others || []) : [];
    // bordas (x e y) que valem como ímã: as dos outros painéis e as da própria área
    const xs = [0, B.width], ys = [0, B.height];
    const xc = () => { const c = xs.slice(); others.forEach(o => { c.push(o.l, o.r); }); return c; };
    const yc = () => { const c = ys.slice(); others.forEach(o => { c.push(o.t, o.b); }); return c; };
    let { l, t, r, b } = s;
    if (mode === 'move') {
      const w = r - l, h = b - t;
      l = clamp(sn(l + dx), 0, B.width - w); t = clamp(sn(t + dy), 0, B.height - h); r = l + w; b = t + h;
      if (magnet) {
        const px = [pull(l, xc()), pull(r, xc())].filter(v => v !== null).sort((a, c) => Math.abs(a) - Math.abs(c))[0];
        const py = [pull(t, yc()), pull(b, yc())].filter(v => v !== null).sort((a, c) => Math.abs(a) - Math.abs(c))[0];
        if (px !== undefined) l = clamp(l + px, 0, B.width - w);
        if (py !== undefined) t = clamp(t + py, 0, B.height - h);
        r = l + w; b = t + h;
      }
    } else {
      if (mode.includes('w')) { l = clamp(sn(s.l + dx), 0, s.r - MIN_W); if (magnet) { const p = pull(l, xc()); if (p !== null) l = clamp(l + p, 0, s.r - MIN_W); } }
      if (mode.includes('e')) { r = clamp(sn(s.r + dx), s.l + MIN_W, B.width); if (magnet) { const p = pull(r, xc()); if (p !== null) r = clamp(r + p, s.l + MIN_W, B.width); } }
      if (mode.includes('n')) { t = clamp(sn(s.t + dy), 0, s.b - MIN_H); if (magnet) { const p = pull(t, yc()); if (p !== null) t = clamp(t + p, 0, s.b - MIN_H); } }
      if (mode.includes('s')) { b = clamp(sn(s.b + dy), s.t + MIN_H, B.height); if (magnet) { const p = pull(b, yc()); if (p !== null) b = clamp(b + p, s.t + MIN_H, B.height); } }
    }
    return { l, t, r, b };
  }
  // </calc>

  function start(e, panel, mode, target) {
    e.preventDefault();
    e.stopPropagation();
    const id = panel.dataset.panel, B = board.getBoundingClientRect(), L = ui.layout[id];
    const s = { l: (L.x / 100) * B.width, t: (L.y / 100) * B.height, r: ((L.x + L.w) / 100) * B.width, b: ((L.y + L.h) / 100) * B.height };
    const px = e.clientX, py = e.clientY;
    // posição dos outros painéis abertos (em pixels), para o ímã
    const others = Object.keys(PANELS).filter(k => k !== id && !ui.hidden[k]).map(k => { const q = ui.layout[k]; return { l: q.x / 100 * B.width, t: q.y / 100 * B.height, r: (q.x + q.w) / 100 * B.width, b: (q.y + q.h) / 100 * B.height }; });
    panel.style.zIndex = ++zTop;
    target.setPointerCapture(e.pointerId);
    const onMove = ev => {
      const o = calc(mode, s, ev.clientX - px, ev.clientY - py, B, others, ui.magnet && !ev.altKey);
      ui.layout[id] = { x: pc(o.l / B.width), y: pc(o.t / B.height), w: pc((o.r - o.l) / B.width), h: pc((o.b - o.t) / B.height) };
      place(panel);
    };
    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      scheduleSave();
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  }

  function setEditing(on) {
    board.classList.toggle('editing', on);
    $('btn-layout').querySelector('.label').textContent = on ? 'Concluir layout' : 'Editar layout';
    $('btn-layout').classList.toggle('on', on);
  }
  $('btn-layout').onclick = () => setEditing(!board.classList.contains('editing'));

  function wirePanel(p) {
    for (const d of ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw']) {
      const h = el('div', `rz rz-${d}`);
      h.addEventListener('pointerdown', e => start(e, p, d, h));
      p.appendChild(h);
    }
    const head = p.querySelector('.phead');
    head.addEventListener('pointerdown', e => {
      if (!board.classList.contains('editing') || e.target.closest('button,input,select')) return;
      start(e, p, 'move', head);
    });
    p.addEventListener('pointerdown', () => { p.style.zIndex = ++zTop; });
  }
  document.querySelectorAll('.panel').forEach(wirePanel);

  // ---- Fontes (do Windows e adicionadas pelo usuário) ----
  const customFaces = new Map(); // família -> [{ face, file }]
  function installed(name) {  // compara a largura do texto com e sem a fonte, contra 3 fontes-base
    const ctx = document.createElement('canvas').getContext('2d');
    const text = 'mmmmmmmmmmlliWWW0123456789';
    return ['monospace', 'serif', 'sans-serif'].some(base => {
      ctx.font = `72px ${base}`;
      const w0 = ctx.measureText(text).width;
      ctx.font = `72px "${name}", ${base}`;
      return ctx.measureText(text).width !== w0;
    });
  }
  async function loadFonts() {
    customFaces.forEach(list => list.forEach(x => document.fonts.delete(x.face)));
    customFaces.clear();
    const r = await api.invoke('fonts:list');
    if (!r.ok) return;
    for (const f of r.data) {
      try {
        const b = await api.invoke('fonts:read', f.file);
        if (!b.ok) continue;
        const face = new FontFace(f.family, b.data, { weight: f.weight, style: f.style });
        await face.load();
        document.fonts.add(face);
        if (!customFaces.has(f.family)) customFaces.set(f.family, []);
        customFaces.get(f.family).push({ face, file: f.file });
      } catch {}
    }
  }

  window.gmFonts = () => ({ system: SYSTEM_FONTS.filter(installed), custom: [...customFaces.keys()].sort() });

  // ---- Janela de personalização ----
  const dlg = $('ui-dlg');
  function buildDialog() {
    const body = $('ui-body');
    body.replaceChildren(el('h2', '', 'Personalização'));
    const help = el('button', 'help-btn', '? Dicas');
    help.type = 'button'; help.dataset.help = 'ui';
    body.appendChild(help);
    buildHelp(help);
    const group = t => { const f = el('fieldset'); f.appendChild(el('legend', '', t)); body.appendChild(f); return f; };
    const button = (parent, text, fn) => { const b = el('button', '', text); b.type = 'button'; b.onclick = fn; parent.appendChild(b); return b; };

    let g = group('Temas prontos');
    const themes = el('div', 'row wrap');
    const colorInputs = {};
    for (const th of Object.values(THEMES)) {
      button(themes, th.label, () => {
        ui.colors = clone(th.colors);
        if (th.font) { ui.font = th.font; ui.head = th.head || ''; if (![...sel.options].some(o => o.value === ui.font)) { const o = el('option', '', ui.font); o.value = ui.font; sel.appendChild(o); } sel.value = ui.font; }
        else ui.head = '';
        for (const [k, i] of Object.entries(colorInputs)) i.value = ui.colors[k];
        applyTheme(); scheduleSave();
      });
    }
    g.appendChild(themes);
    if (ui.prev) {
      const back = el('button', '', 'Voltar ao meu tema anterior'); back.type = 'button';
      back.title = 'As cores e a fonte que você usava antes do Neon Arcade';
      back.onclick = () => { ui.colors = clone(ui.prev.colors); ui.font = ui.prev.font; ui.head = ui.prev.head || ''; for (const [k, i] of Object.entries(colorInputs)) i.value = ui.colors[k]; sel.value = ui.font; applyTheme(); scheduleSave(); };
      g.appendChild(back);
    }

    g = group('Cores');
    const grid = el('div', 'colorgrid');
    for (const [k, label] of Object.entries(COLOR_LABELS)) {
      const lab = el('label', '', label);
      const inp = el('input');
      inp.type = 'color'; inp.value = ui.colors[k];
      inp.oninput = () => { ui.colors[k] = inp.value; applyTheme(); scheduleSave(); };
      colorInputs[k] = inp;
      lab.appendChild(inp);
      grid.appendChild(lab);
    }
    g.appendChild(grid);

    g = group('Fonte e tamanhos de texto');
    const fl = el('label', '', 'Fonte');
    const sel = el('select');
    const sys = el('optgroup');
    sys.label = 'Instaladas no Windows';
    SYSTEM_FONTS.filter(installed).forEach(f => { const o = el('option', '', f); o.value = f; sys.appendChild(o); });
    sel.appendChild(sys);
    if (customFaces.size) {
      const mine = el('optgroup');
      mine.label = 'Suas fontes (adicionadas)';
      [...customFaces.keys()].sort().forEach(f => { const o = el('option', '', f); o.value = f; mine.appendChild(o); });
      sel.appendChild(mine);
    }
    if (![...sel.options].some(o => o.value === ui.font)) { const o = el('option', '', ui.font); o.value = ui.font; sel.insertBefore(o, sel.firstChild); }
    sel.value = ui.font;
    sel.onchange = () => { ui.font = sel.value; applyTheme(); scheduleSave(); };
    fl.appendChild(sel);
    g.appendChild(fl);
    const frow = el('div', 'row wrap');
    button(frow, 'Adicionar fonte (TTF, OTF, WOFF)', async () => {
      const r = await call('fonts:import');
      if (r.ok && r.data) { await loadFonts(); toast(`${r.data} arquivo(s) de fonte adicionado(s).`, 'ok'); buildDialog(); }
    });
    button(frow, 'Baixar fontes (Google Fonts)', () => call('open:url', 'https://fonts.google.com/'));
    g.appendChild(frow);
    for (const [family, list] of customFaces) {
      const row = el('div', 'q'), info = el('div', 'info', family), rm = el('button', '', 'Remover');
      rm.type = 'button';
      rm.onclick = async () => {
        await call('fonts:remove', list.map(x => x.file));
        if (ui.font === family) { ui.font = 'Segoe UI'; scheduleSave(); }
        await loadFonts(); applyTheme(); buildDialog();
      };
      row.append(info, rm);
      g.appendChild(row);
    }
    const slider = (label, min, max, get, set) => {
      const lab = el('label'), out = el('span'), r = el('input');
      r.type = 'range'; r.min = min; r.max = max; r.value = get();
      const upd = () => { out.textContent = `${label}: ${r.value}px`; };
      upd();
      r.oninput = () => { set(Number(r.value)); upd(); applyTheme(); scheduleSave(); };
      lab.append(out, r);
      g.appendChild(lab);
    };
    slider('Geral (topo e janelas)', 11, 22, () => ui.sizes.base, v => { ui.sizes.base = v; });
    for (const [id, name] of Object.entries(PANELS)) if (!isLink(id)) slider(name, 10, 28, () => ui.sizes[id], v => { ui.sizes[id] = v; });

    g = group('Painéis visíveis');
    for (const [id, name] of Object.entries(PANELS)) {
      const lab = el('label', 'check'), c = el('input');
      c.type = 'checkbox'; c.checked = !ui.hidden[id];
      c.onchange = () => { ui.hidden[id] = !c.checked; place(document.querySelector(`.panel[data-panel="${id}"]`)); scheduleSave(); };
      lab.append(c, document.createTextNode(' ' + name));
      g.appendChild(lab);
    }

    g = group('Layout');
    const snap = el('label', 'check'), sc = el('input');
    sc.type = 'checkbox'; sc.checked = ui.snap;
    sc.onchange = () => { ui.snap = sc.checked; scheduleSave(); };
    snap.append(sc, document.createTextNode(' Alinhar à grade ao mover e redimensionar'));
    g.appendChild(snap);
    const mag = el('label', 'check'), mc = el('input');
    mc.type = 'checkbox'; mc.checked = ui.magnet;
    mc.onchange = () => { ui.magnet = mc.checked; scheduleSave(); };
    mag.append(mc, document.createTextNode(' Ímã: painéis grudam uns nos outros (segure Alt para soltar)'));
    g.appendChild(mag);
    const row = el('div', 'row wrap');
    button(row, 'Editar layout', () => { dlg.close(); setEditing(true); });
    button(row, 'Restaurar layout padrão', () => { ui.layout = clone(DEFAULT_LAYOUT); ui.hidden = {}; applyAll(); buildDialog(); scheduleSave(); });
    button(row, 'Restaurar tudo', () => { if (confirm('Voltar cores, fontes, tamanhos e layout ao padrão?')) { ui = defaults(); applyAll(); buildDialog(); scheduleSave(); } });
    g.appendChild(row);

    const end = el('div', 'row end');
    button(end, 'Fechar', () => dlg.close());
    body.appendChild(end);
  }
  $('open-ui').onclick = () => { buildDialog(); dlg.showModal(); };

  // ---- Fechar e reabrir painéis ----
  // Cada painel tem um X para fechar; o botão "Painéis" da barra lateral lista todos e reabre quando quiser.
  const pdlg = $('panels-dlg');
  function setHidden(id, hide) {
    ui.hidden[id] = !!hide;
    const p = document.querySelector(`.panel[data-panel="${id}"]`);
    if (p) { place(p); if (!hide) p.style.zIndex = ++zTop; }
    refreshPanels(); scheduleSave();
  }
  function refreshPanels() {
    const ids = Object.keys(PANELS), hiddenN = ids.filter(id => ui.hidden[id]).length;
    $('panels-badge').textContent = hiddenN ? String(hiddenN) : '';
    $('panels-badge').hidden = !hiddenN;
    $('board-empty').hidden = hiddenN < ids.length;
    const list = $('panels-list');
    if (!list || !pdlg.open) return;
    list.textContent = '';
    for (const [id, name] of Object.entries(PANELS)) {
      const row = el('div', 'prow' + (ui.hidden[id] ? ' off' : ''));
      row.appendChild(el('span', 'pname', name));
      row.appendChild(el('span', 'pstate', ui.hidden[id] ? 'Fechado' : 'Aberto'));
      const b = el('button', ui.hidden[id] ? 'primary' : '', ui.hidden[id] ? 'Reabrir' : 'Fechar');
      b.type = 'button';
      b.onclick = () => setHidden(id, !ui.hidden[id]);
      row.appendChild(b);
      if (isLink(id)) { const rm = el('button', '', 'Remover'); rm.type = 'button'; rm.onclick = () => { if (confirm(`Remover o painel "${name}"?`)) removeLink(id); }; row.appendChild(rm); }
      list.appendChild(row);
    }
  }
  function addClose(head) {
    const id = head.parentElement.dataset.panel;
    const x = el('button', 'pclose', '×');
    x.type = 'button'; x.title = 'Fechar este painel (para reabrir: botão Painéis, na barra lateral)'; x.setAttribute('aria-label', 'Fechar painel');
    x.onclick = () => setHidden(id, true);
    head.appendChild(x);
  }
  document.querySelectorAll('.panel .phead').forEach(addClose);

  // Cria ou remove o painel (DOM) de cada link da lista.
  function buildLinks() {
    const want = new Set(ui.links.map(q => 'l_' + q.id));
    document.querySelectorAll('.panel.link-panel').forEach(p => { if (!want.has(p.dataset.panel)) p.remove(); });
    for (const q of ui.links) {
      const id = 'l_' + q.id;
      let p = document.querySelector(`.panel[data-panel="${id}"]`);
      if (p) { p.querySelector('h2').textContent = q.name; continue; }
      p = el('section', 'panel link-panel');
      p.dataset.panel = id;
      const head = el('div', 'phead'), h = el('h2', '', q.name), row = el('div', 'row');
      const body = el('div', 'link-body');
      let cur = null;
      const applyZoom = () => { try { if (cur) cur.setZoomFactor(q.zoom / 100); } catch {} };   // só vale depois que a página carregou
      const mk = () => {
        body.replaceChildren();
        const f = document.createElement('webview');   // site de verdade, com login e cookies salvos (partição própria do GM)
        f.setAttribute('partition', 'persist:gmlinks');
        f.setAttribute('allowpopups', '');
        f.setAttribute('src', q.url);
        f.addEventListener('dom-ready', applyZoom);
        f.addEventListener('did-navigate', applyZoom);
        f.addEventListener('did-navigate-in-page', applyZoom);
        cur = f; body.appendChild(f);
      };
      const zl = el('button', 'zoom-val', (q.zoom || 100) + '%'); zl.type = 'button'; zl.title = 'Voltar para 100%';
      const setZoom = v => { q.zoom = Math.min(300, Math.max(30, Math.round(v))); zl.textContent = q.zoom + '%'; applyZoom(); scheduleSave(); };
      const zm = el('button', '', '−'); zm.type = 'button'; zm.title = 'Diminuir o zoom'; zm.onclick = () => setZoom((q.zoom || 100) - 10);
      const zp = el('button', '', '+'); zp.type = 'button'; zp.title = 'Aumentar o zoom'; zp.onclick = () => setZoom((q.zoom || 100) + 10);
      zl.onclick = () => setZoom(100);
      const re = el('button', '', 'Recarregar'); re.type = 'button'; re.onclick = mk;
      const ex = el('button', '', 'Abrir no navegador'); ex.type = 'button'; ex.onclick = () => call('links:open', q.url);
      row.append(zm, zl, zp, re, ex); head.append(h, row);
      p.append(head, body);
      $('board').appendChild(p);
      mk(); wirePanel(p); addClose(head);
    }
  }
  function addLink(name, url) {
    if (ui.links.length >= MAX_LINKS) return toast('Máximo de ' + MAX_LINKS + ' painéis de link.');
    url = String(url || '').trim();
    if (!/^https?:\/\//i.test(url)) return toast('Cole o link completo, começando com https://');
    const q = { id: newId(), name: String(name || '').trim().slice(0, 30) || 'Link ' + (ui.links.length + 1), url, zoom: 100 };
    ui.links.push(q); registerLinks(ui.links); fillLayout(ui.layout, ui.hidden);
    const pos = ui.links.length - 1; ui.layout['l_' + q.id] = { x: pc(0.2 + pos * 0.03), y: pc(0.12 + pos * 0.03), w: 40, h: 60 };
    buildLinks(); applyAll(); const p = document.querySelector(`.panel[data-panel="l_${q.id}"]`); if (p) p.style.zIndex = ++zTop;
    scheduleSave();
  }
  function removeLink(id) {
    ui.links = ui.links.filter(q => 'l_' + q.id !== id);
    registerLinks(ui.links);
    delete ui.layout[id]; delete ui.hidden[id];
    for (const pr of ui.profiles.list) { delete pr.layout[id]; delete pr.hidden[id]; }
    buildLinks(); applyAll(); scheduleSave();
  }
  $('link-add').onclick = () => { addLink($('link-name').value, $('link-url').value); $('link-name').value = ''; $('link-url').value = ''; };
  $('open-panels').onclick = () => { pdlg.showModal(); refreshPanels(); };
  $('panels-close').onclick = () => pdlg.close();
  $('panels-all').onclick = () => { Object.keys(PANELS).forEach(id => { ui.hidden[id] = false; document.querySelectorAll('.panel').forEach(place); }); refreshPanels(); scheduleSave(); };
  $('board-empty-open').onclick = () => $('open-panels').click();

  // ---- Perfis de layout ----
  // Cada perfil guarda quais painéis estão abertos e a posição/tamanho deles. Trocar de perfil só muda o layout.
  const newId = () => Math.random().toString(36).slice(2, 10);
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  function ensureProfiles() {
    const P = ui.profiles;
    if (!P.list.length) { P.list.push({ id: newId(), name: 'Padrão', layout: clone(ui.layout), hidden: clone(ui.hidden) }); P.active = P.list[0].id; }
    if (!P.list.some(q => q.id === P.active)) P.active = P.list[0].id;
  }
  function syncActive() {   // o que está na tela vai para o perfil ativo
    ensureProfiles();
    const q = ui.profiles.list.find(x => x.id === ui.profiles.active);
    q.layout = clone(ui.layout); q.hidden = clone(ui.hidden);
  }
  function switchProfile(id) {
    ensureProfiles();
    const q = ui.profiles.list.find(x => x.id === id || norm(x.name) === norm(id));
    if (!q) return false;
    syncActive();
    ui.profiles.active = q.id;
    ui.layout = clone(q.layout); ui.hidden = clone(q.hidden); fillLayout(ui.layout, ui.hidden);
    applyAll(); drawProfiles(); scheduleSave();
    return true;
  }
  const psel = $('profile-sel'), pdlg2 = $('profile-dlg');
  function drawProfiles() {
    ensureProfiles();
    psel.textContent = '';
    for (const q of ui.profiles.list) { const o = el('option', '', q.name); o.value = q.id; psel.appendChild(o); }
    psel.value = ui.profiles.active;
    if (pdlg2.open) drawManage();
  }
  function uniqueName(base) {
    let n = base, i = 2;
    while (ui.profiles.list.some(x => norm(x.name) === norm(n))) n = `${base} ${i++}`.slice(0, 24);
    return n;
  }
  function drawManage() {
    const box = $('profile-list'); box.textContent = '';
    for (const q of ui.profiles.list) {
      const row = el('div', 'row'), inp = el('input'), act = q.id === ui.profiles.active;
      inp.value = q.name; inp.maxLength = 24;
      inp.onchange = () => { const v = inp.value.trim(); if (!v) { inp.value = q.name; return; } q.name = v; drawProfiles(); scheduleSave(); };
      const use = el('button', act ? 'primary' : '', act ? 'Em uso' : 'Usar'); use.type = 'button'; use.disabled = act;
      use.onclick = () => switchProfile(q.id);
      const dup = el('button', '', 'Duplicar'); dup.type = 'button'; dup.disabled = ui.profiles.list.length >= MAX_PROFILES;
      dup.onclick = () => { syncActive(); const c = { id: newId(), name: uniqueName(q.name), layout: clone(q.layout), hidden: clone(q.hidden) }; ui.profiles.list.push(c); switchProfile(c.id); };
      const del = el('button', '', 'Apagar'); del.type = 'button'; del.disabled = ui.profiles.list.length <= 1;
      del.onclick = () => {
        if (!confirm(`Apagar o perfil "${q.name}"?`)) return;
        ui.profiles.list = ui.profiles.list.filter(x => x !== q);
        if (act) { ui.profiles.active = ui.profiles.list[0].id; ui.layout = clone(ui.profiles.list[0].layout); ui.hidden = clone(ui.profiles.list[0].hidden); applyAll(); }
        drawProfiles(); scheduleSave();
      };
      row.append(inp, use, dup, del); box.appendChild(row);
    }
    $('profile-new').disabled = ui.profiles.list.length >= MAX_PROFILES;
  }
  psel.onchange = () => switchProfile(psel.value);
  $('profile-manage').onclick = () => { drawManage(); pdlg2.showModal(); };
  $('profile-close').onclick = () => pdlg2.close();
  $('profile-new').onclick = () => {   // novo perfil começa com o layout atual
    syncActive();
    const c = { id: newId(), name: uniqueName('Novo perfil'), layout: clone(ui.layout), hidden: clone(ui.hidden) };
    ui.profiles.list.push(c); switchProfile(c.id);
  };
  api.on('profile:switch', name => { if (!switchProfile(name)) api.invoke('ui:profile-missing', name); });

  // ---- Início ----
  async function load() {
    await loadFonts();
    const { data } = await api.invoke('cfg:get');
    ui = merge(data && data.ui);
    if (!ui.neonApplied) {   // atualização 0.58: o tema Neon Arcade entra uma vez; o tema de antes fica guardado em Personalizar
      ui.prev = { colors: clone(ui.colors), font: ui.font, head: ui.head || '' };
      ui.colors = clone(THEMES.neon.colors); ui.font = THEMES.neon.font; ui.head = THEMES.neon.head; ui.neonApplied = true;
      scheduleSave();
      setTimeout(() => toast('Tema novo: Neon Arcade. Para voltar ao seu tema de antes: Personalização > Personalizar > "Voltar ao meu tema anterior".', 'info'), 1500);
    }
    fillLayout(ui.layout, ui.hidden);
    ensureProfiles();
    buildLinks();
    applyAll(); drawProfiles();
  }
  applyAll();
  load();
  window.addEventListener('ui-reload', load); // depois de importar um backup
})();

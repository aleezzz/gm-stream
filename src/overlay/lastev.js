// Overlay "Últimos eventos": último seguidor, sub, presente, bits, raid e doação, nos temas do Estúdio de telas.
// O nome de quem fez entra letra por letra, e cada tema tem o seu jeito (neon acende, retrô digita, sakura cai como pétala...).
// O tamanho do nome se ajusta sozinho para caber inteiro na caixa. Usado na camada das Cenas, em /ultimos,
// no Estúdio (prévia) e no editor de cenas (prévia parada).
(function () {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  let base = '/';
  try { base = new URL('./', document.currentScript.src).href; } catch {}
  css.href = base + 'lastev.css';
  document.head.appendChild(css);

  const I = p => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const TYPES = {   // os ícones são fixos (nada vindo de fora entra no innerHTML)
    follow: { img: 'coracao', label: 'Último seguidor', icon: I('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor" stroke="none"/>') },
    sub: { img: 'estrela', label: 'Último sub', icon: I('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" stroke="none"/>') },
    gift: { img: 'presente', label: 'Último presente', icon: I('<rect x="4" y="10" width="16" height="10" rx="1.5"/><rect x="3" y="7" width="18" height="4" rx="1"/><path d="M12 7v13M12 7C10 3 6 4 7.5 6.5 8.5 8 12 7 12 7zm0 0c2-4 6-3 4.5-.5C15.5 8 12 7 12 7z"/>') },
    bits: { img: 'diamante', label: 'Últimos bits', icon: I('<path d="M12 3l7 7-7 11-7-11z" fill="currentColor" stroke="none"/><path d="M5 10h14M12 3l-3 7 3 11 3-11z" stroke-width="1.3" opacity=".45"/>') },
    raid: { img: 'foguete', label: 'Última raid', icon: I('<path d="M5 19c3-1 5-3 6-6l4-4c2-2 4-3 5-3 0 1-1 3-3 5l-4 4c-3 1-5 3-6 6"/><path d="M9 11l-4-1 3-3h4M13 15l1 4 3-3v-4"/>') },
    donation: { img: 'moedas', label: 'Última doação', icon: I('<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.5-.9-1.5-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2.1 0 2.9 5.8 1.5 5.8 4.3 0 1.3-1.2 2.1-2.9 2.1-1.4 0-2.5-.6-3-1.6M12 6.2v1.6M12 16.3v1.5"/>') }
  };
  const ORDER = Object.keys(TYPES);
  const SAMPLE = { follow: { user: 'NovaSeguidora' }, sub: { user: 'Fulano_Gamer', detail: '7 meses' }, gift: { user: 'Generoso', detail: '5 subs' },
    bits: { user: 'Cheerzinho', detail: '500 bits' }, raid: { user: 'CanalAmigo', detail: '42 pessoas' }, donation: { user: 'Apoiador', detail: 'R$ 10,00' } };
  const H = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const okColor = v => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : '');
  const okFont = v => (/^[\p{L}\p{N} .()_-]{1,60}$/u.test(v || '') ? v : '');
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

  // Temas das cenas realistas do Estúdio (Dragão, Gato...): a foto da cena fica no fundo do card, o texto do lado escuro.
  const SCENES = {
    dragao: { name: 'Cena: Dragão', bg: ['#1a0603', '#050101'], text: '#fff6ee', muted: '#ffc9a3', accent: '#ff7a18', accent2: '#ffd166', onAccent: '#1a0600', font: 'Bahnschrift', fx: 'ember' },
    gato: { name: 'Cena: Gato', bg: ['#141032', '#07061a'], text: '#f6f3ff', muted: '#cfc6f0', accent: '#ffd166', accent2: '#b9a7ff', onAccent: '#1a1240', font: 'Segoe UI', fx: 'twinkle' },
    cachorro: { name: 'Cena: Cachorro', bg: ['#3a1608', '#160803'], text: '#fff8ef', muted: '#ffdcb8', accent: '#ffb347', accent2: '#ff7a59', onAccent: '#3a1400', font: 'Segoe UI', fx: 'glow' },
    ceifador: { name: 'Cena: Ceifador', bg: ['#0a1a18', '#030908'], text: '#eafff8', muted: '#a9c9c1', accent: '#4dffc3', accent2: '#9fffe0', onAccent: '#031410', font: 'Bahnschrift', fx: 'fog' },
    lobo: { name: 'Cena: Lobo', bg: ['#0b1730', '#040a16'], text: '#f3f8ff', muted: '#c9dcef', accent: '#9fd8ff', accent2: '#8ef0c0', onAccent: '#06121f', font: 'Segoe UI', fx: 'snow' }
  };
  const allThemes = () => ({ ...(window.GMStudioThemes || {}), ...SCENES });

  function mount(container, opts) {
    const isStatic = !!(opts && opts.static);
    const root = H('div', 'gle');
    container.appendChild(root);
    let o = { theme: 'neon', types: ORDER.slice(), mode: 'rotate', interval: 8, showLabel: true, showDetail: true, showIcon: true };
    let data = {}, test = null, testTimer = 0, rotTimer = 0, idx = 0, slots = [], shown = [];

    function themeVars() {
      const TH = allThemes();
      const T = TH[o.theme] || TH.neon || {};
      const scene = SCENES[o.theme];
      const acc = okColor(o.accent) || T.accent || '#22d3ee';
      const s = root.style;
      s.setProperty('--g1', (T.bg || [])[0] || '#1b0f3d'); s.setProperty('--g2', (T.bg || [])[1] || '#0b0a1a');
      s.setProperty('--tx', T.text || '#fff'); s.setProperty('--mu', T.muted || '#bbb');
      s.setProperty('--ac', acc); s.setProperty('--ac2', T.accent2 || acc); s.setProperty('--on', T.onAccent || '#000'); s.setProperty('--pn', T.panel || '#111');
      const fam = okFont(o.font) || T.font || 'Segoe UI';
      s.fontFamily = `"${fam}", "Segoe UI", Arial, sans-serif`;
      if (scene) s.setProperty('--photo', `url("${base}cenas/${o.theme}.jpg")`); else s.removeProperty('--photo');
      root.className = 'gle ' + (scene ? 'gle-scene gle-s-' + o.theme + ' gle-fx-' + scene.fx : 'gle-t-' + (TH[o.theme] ? o.theme : 'neon')) + (o.showIcon === false ? ' gle-noico' : '') + (o.showLabel === false ? ' gle-nolab' : '') + (isStatic ? ' gle-static' : '');
    }
    const itemOf = t => (test && test.type === t ? test.item : data[t]);
    const has = t => { const it = itemOf(t); return !!(it && it.user); };
    const types = () => (o.types && o.types.length ? o.types.filter(t => TYPES[t]) : ORDER);

    function makeSlot() {
      const slot = H('div', 'gle-slot'), card = H('div', 'gle-card'), deco = H('div', 'gle-deco'), ico = H('div', 'gle-ico');
      const txt = H('div', 'gle-txt'), lab = H('div', 'gle-lab'), lt = H('span', 'gle-lt'), det = H('span', 'gle-det'), name = H('div', 'gle-name');
      lab.append(lt, det); txt.append(lab, name); card.append(deco, ico, txt); slot.appendChild(card);
      return { slot, card, ico, lt, det, name, txt, type: null, key: '' };
    }
    function layout() {
      const multi = o.mode === 'list' || o.mode === 'row';
      const n = multi ? types().length : 1;
      root.classList.toggle('gle-list', o.mode === 'list');
      root.classList.toggle('gle-row', o.mode === 'row');
      if (slots.length !== n) {
        root.replaceChildren(); slots = [];
        for (let i = 0; i < n; i++) { const s = makeSlot(); slots.push(s); root.appendChild(s.slot); }
      }
    }
    function fit(s) {
      const h = s.slot.clientHeight, w = s.txt.clientWidth;
      if (!h || !w) return;
      const base = h * (o.mode === 'list' ? .4 : (o.showLabel === false ? .46 : .38));
      s.name.style.fontSize = base + 'px';
      const sw = s.name.scrollWidth;
      let size = base;
      if (sw > w) size = Math.max(base * .42, base * w / sw * .98);
      s.name.style.fontSize = size + 'px';
      s.name.classList.toggle('gle-cut', s.name.scrollWidth > w + 1);
    }
    function paint(s, type, animate) {
      const T = TYPES[type], it = itemOf(type);
      const empty = !(it && it.user);
      const user = empty ? 'Seja o primeiro!' : String(it.user).slice(0, 60);
      const detail = empty || o.showDetail === false ? '' : String(it.detail || '').slice(0, 30);
      const key = type + '|' + user + '|' + detail + '|' + (it && it.at);
      if (s.key === key && !animate) return;
      const anim = o.iconStyle !== 'flat';
      if (s.type !== type || s.anim !== anim) {   // imagem animada própria de cada tipo (as mesmas imagens prontas dos alertas) ou ícone simples
        s.type = type; s.anim = anim; s.ico.classList.toggle('gle-img', anim);
        if (anim) { const im = document.createElement('img'); im.alt = ''; im.src = base + 'presets/' + T.img + '.svg'; s.ico.replaceChildren(im); }
        else s.ico.innerHTML = T.icon;
      }
      s.key = key;
      s.lt.textContent = T.label;
      s.det.textContent = detail; s.det.hidden = !detail;
      s.card.classList.toggle('gle-empty', empty);
      s.slot.dataset.type = type;
      s.name.replaceChildren();
      const chars = Array.from(user), n = chars.length, total = Math.min(900, 45 * n);
      chars.forEach((ch, i) => {
        const sp = H('span', 'gle-ch'); sp.textContent = ch === ' ' ? ' ' : ch;
        sp.style.setProperty('--d', Math.round(n > 1 ? total * i / (n - 1) : 0) + 'ms');
        sp.style.setProperty('--r', (((i * 37) % 11) - 5) + 'deg');   // sakura: cada pétala gira de um jeito
        s.name.appendChild(sp);
      });
      fit(s);
      if (animate && !isStatic && !reduce()) {
        s.card.classList.remove('gle-in'); void s.card.offsetWidth; s.card.classList.add('gle-in');
      } else s.card.classList.remove('gle-in');
    }
    function swap(s, type) {   // troca no modo rotativo: o card sai e o próximo entra com as letras
      if (isStatic || reduce()) return paint(s, type, false);
      s.card.classList.add('gle-out');
      setTimeout(() => { s.card.classList.remove('gle-out'); paint(s, type, true); }, 320);
    }
    function rotList() { const t = types(); const w = t.filter(has); return w.length ? w : t.slice(0, 1); }
    function startRot() {
      clearInterval(rotTimer);
      if (isStatic || o.mode !== 'rotate') return;
      rotTimer = setInterval(() => {
        const list = rotList(); if (list.length < 2) return;
        idx = (idx + 1) % list.length; swap(slots[0], list[idx]);
      }, Math.max(3, Number(o.interval) || 8) * 1000);
    }
    function render(changed) {
      layout();
      if (o.mode === 'list' || o.mode === 'row') types().forEach((t, i) => paint(slots[i], t, changed === t));
      else if (o.mode === 'single') paint(slots[0], types()[0], changed === types()[0]);
      else {
        const list = rotList();
        if (changed && list.includes(changed)) { idx = list.indexOf(changed); paint(slots[0], changed, true); startRot(); }
        else { if (idx >= list.length) idx = 0; paint(slots[0], list[idx], false); }
      }
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => slots.forEach(fit)) : null;
    if (ro) ro.observe(root);

    const api = {
      el: root,
      set(d) {
        d = d || {};
        let changed = null;
        for (const t of ORDER) {
          const a = data[t], b = d[t];
          if (b && b.user && (!a || a.at !== b.at || a.user !== b.user)) changed = changed && (data[changed] || {}).at > (b.at || 0) ? changed : t;
        }
        const first = !shown.length; data = d; shown = [1];
        render(first ? null : changed);
      },
      style(n) {
        o = { ...o, ...(n || {}) };
        themeVars(); slots = []; root.replaceChildren(); render(null); startRot();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => slots.forEach(fit));
      },
      test(type) {   // mostra um exemplo por alguns segundos (botão Testar)
        type = TYPES[type] ? type : types()[Math.floor(Math.random() * types().length)];
        clearTimeout(testTimer);
        test = { type, item: { ...SAMPLE[type], at: Date.now() } };
        render(type);
        testTimer = setTimeout(() => { test = null; slots.forEach(s => { s.key = ''; }); render(null); }, 9000);
      },
      destroy() { clearInterval(rotTimer); clearTimeout(testTimer); if (ro) ro.disconnect(); root.remove(); }
    };
    return api;
  }
  const api = { mount, TYPES, ORDER, SAMPLE, SCENES, allThemes };
  window.GMLastEvents = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

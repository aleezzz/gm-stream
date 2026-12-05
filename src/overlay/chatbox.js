// Chat na tela (camada "Chat" das cenas). O mesmo arquivo desenha o chat no overlay do OBS e na prévia
// da janela "Personalizar aparência" do GM, então o que aparece na prévia é o que vai para a live.
(function () {
  const PLAT = { twitch: ['T', '#9146ff'], youtube: ['Y', '#ff0033'], kick: ['K', '#53fc18'], tiktok: ['♪', '#fe2c55'] };
  const DEF = {
    preset: 'bolhas', font: 'Segoe UI', size: 28, bold: false, text: '#ffffff', nameMode: 'user', nameColor: '#a393ff',
    bg: 'bubble', bgColor: '#0d0f16', bgAlpha: 70, accent: '#a393ff', radius: 14, gap: 8, outline: false, shadow: true,
    platIcon: true, layout: 'inline', align: 'left', fade: 0, max: 14, anim: 'slide', hideCmds: true,
    hideBots: 'nightbot, streamelements, moobot, streamlabs, fossabot'
  };
  // Estilos prontos (só mudam a aparência; filtros e tempo ficam como estão)
  const PRESETS = {
    bolhas: { bg: 'bubble', bgColor: '#0d0f16', bgAlpha: 70, radius: 14, layout: 'inline', outline: false, shadow: true, nameMode: 'user', text: '#ffffff', accent: '#a393ff' },
    limpo: { bg: 'none', radius: 0, layout: 'inline', outline: true, shadow: true, nameMode: 'user', text: '#ffffff' },
    neon: { bg: 'bubble', bgColor: '#140a24', bgAlpha: 82, radius: 18, layout: 'stacked', outline: false, shadow: true, nameMode: 'fixed', nameColor: '#36d6ff', text: '#f4ecff', accent: '#ff5bd6' },
    barra: { bg: 'bar', bgColor: '#000000', bgAlpha: 55, radius: 6, layout: 'inline', outline: false, shadow: false, nameMode: 'platform', text: '#ffffff', accent: '#a393ff' },
    cartao: { bg: 'card', bgColor: '#ffffff', bgAlpha: 92, radius: 16, layout: 'stacked', outline: false, shadow: false, nameMode: 'user', text: '#1b1d26', accent: '#7c5cff' }
  };
  const hex = v => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : null);
  const num = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
  const one = (v, list, d) => (list.includes(v) ? v : d);

  function norm(s) {
    s = s || {};
    return {
      preset: one(s.preset, [...Object.keys(PRESETS), 'custom'], DEF.preset),
      font: String(s.font || DEF.font).replace(/["<>;{}\\]/g, '').slice(0, 60) || DEF.font,
      size: num(s.size, 12, 96, DEF.size), bold: !!s.bold,
      text: hex(s.text) || DEF.text, nameMode: one(s.nameMode, ['user', 'platform', 'fixed'], DEF.nameMode), nameColor: hex(s.nameColor) || DEF.nameColor,
      bg: one(s.bg, ['none', 'bubble', 'bar', 'card'], DEF.bg), bgColor: hex(s.bgColor) || DEF.bgColor, bgAlpha: num(s.bgAlpha, 0, 100, DEF.bgAlpha),
      accent: hex(s.accent) || DEF.accent, radius: num(s.radius, 0, 40, DEF.radius), gap: num(s.gap, 0, 40, DEF.gap),
      outline: !!s.outline, shadow: s.shadow !== false, platIcon: s.platIcon !== false,
      layout: one(s.layout, ['inline', 'stacked'], DEF.layout), align: one(s.align, ['left', 'right'], DEF.align),
      fade: num(s.fade, 0, 600, DEF.fade), max: num(s.max, 1, 50, DEF.max), anim: one(s.anim, ['slide', 'fade', 'pop', 'none'], DEF.anim),
      hideCmds: s.hideCmds !== false, hideBots: String(s.hideBots == null ? DEF.hideBots : s.hideBots).slice(0, 400)
    };
  }
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a / 100})`; };
  const safeColor = c => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '');

  // O estilo base fica em chatbox.css, ao lado deste arquivo (a janela do GM não aceita estilo escrito no código)
  const CSS_HREF = (typeof document !== 'undefined' && document.currentScript) ? new URL('chatbox.css', document.currentScript.src).href : '';
  let cssDone = false;
  function css() {
    if (cssDone || !CSS_HREF) return; cssDone = true;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CSS_HREF;
    document.head.appendChild(l);
  }

  function mount(container, style) {
    css();
    let s = norm(style);
    const box = document.createElement('div');
    container.appendChild(box);
    const bots = () => new Set(s.hideBots.split(/[,\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean));
    let botSet = bots();

    function paint() {
      box.className = `gmc ${s.bg === 'none' ? '' : s.bg} ${s.layout} ${s.align}`;
      Object.assign(box.style, {
        fontFamily: `"${s.font}", "Segoe UI", system-ui, sans-serif`, fontSize: s.size + 'px', fontWeight: s.bold ? '700' : '400', color: s.text, gap: s.gap + 'px',
        textShadow: s.outline ? '-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000,0 0 3px #000' : (s.shadow ? '0 1px 3px rgba(0,0,0,.65)' : 'none'),
        alignItems: s.align === 'right' ? 'flex-end' : 'flex-start'
      });
      box.style.setProperty('--acc', s.accent);
      box.querySelectorAll('.m').forEach(styleRow);
    }
    function styleRow(row) {
      row.style.background = s.bg === 'none' ? 'transparent' : rgba(s.bgColor, s.bgAlpha);
      row.style.borderRadius = s.radius + 'px';
      const n = row.querySelector('.n');
      if (n) n.style.color = s.nameMode === 'fixed' ? s.nameColor : s.nameMode === 'platform' ? (PLAT[row.dataset.p] || PLAT.twitch)[1] : (n.dataset.c || s.accent);
      const p = row.querySelector('.p');
      if (p) p.style.display = s.platIcon ? '' : 'none';
    }

    function add(m) {
      if (!m || !m.user) return;
      const login = String(m.login || m.user).toLowerCase();
      if (botSet.has(login)) return;
      const text = String(m.text || '');
      if (s.hideCmds && /^\s*!/.test(text)) return;
      const row = document.createElement('div');
      row.className = 'm' + (s.anim !== 'none' ? ' in-' + s.anim : '');
      row.dataset.id = m.id || ''; row.dataset.uid = m.userId || ''; row.dataset.p = PLAT[m.platform] ? m.platform : 'twitch';
      const pl = PLAT[row.dataset.p];
      const icon = document.createElement('span'); icon.className = 'p'; icon.textContent = pl[0]; icon.style.background = pl[1];
      if (row.dataset.p === 'kick') icon.style.color = '#0b0b0b';
      const body = document.createElement('div'); body.className = 'body';
      const name = document.createElement('span'); name.className = 'n'; name.textContent = m.user;
      name.dataset.c = safeColor(m.color);
      body.appendChild(name);
      const msg = document.createElement('span'); msg.className = 't';
      const parts = Array.isArray(m.parts) && m.parts.length ? m.parts : [{ t: text }];
      for (const p of parts) {
        if (p.e && /^https:\/\//.test(p.e)) {
          const img = document.createElement('img'); img.src = p.e; img.alt = p.n || ''; img.referrerPolicy = 'no-referrer';
          img.onerror = () => img.replaceWith(document.createTextNode(p.n || ''));
          msg.appendChild(img);
        } else msg.appendChild(document.createTextNode(String(p.t || '')));
      }
      body.appendChild(msg);
      row.append(icon, body);
      styleRow(row);
      box.appendChild(row);
      while (box.children.length > s.max) box.firstChild.remove();
      if (s.fade > 0) setTimeout(() => { row.classList.add('out'); setTimeout(() => row.remove(), 550); }, s.fade * 1000);
    }
    function remove(d) {
      box.querySelectorAll('.m').forEach(r => { if ((d.messageId && r.dataset.id === d.messageId) || (!d.messageId && d.userId && r.dataset.uid === d.userId)) r.remove(); });
    }
    function clear() { box.replaceChildren(); }
    function setStyle(n) { s = norm(n); botSet = bots(); paint(); }
    paint();
    return { add, remove, clear, setStyle, el: box };
  }

  // Mensagens de exemplo para a prévia
  const SAMPLE = [
    { user: 'Mari', color: '#ff7ab8', platform: 'twitch', text: 'boa noite chat!! 💜' },
    { user: 'PedroGamer', color: '#4fd1ff', platform: 'youtube', text: 'cheguei agora, qual o jogo de hoje?' },
    { user: 'Kevin', color: '#7dff8a', platform: 'kick', text: 'que jogada incrível KEKW' },
    { user: 'Lu', color: '', platform: 'twitch', text: 'manda um salve pra mim 🙏' },
    { user: 'Duda', color: '#ffd166', platform: 'tiktok', text: 'amei o overlay novo' }
  ];

  const api = { DEF, PRESETS, norm, mount, SAMPLE };
  if (typeof window !== 'undefined') window.GMChat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;   // o main usa norm() para limpar o estilo salvo
})();

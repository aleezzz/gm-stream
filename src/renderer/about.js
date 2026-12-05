// Painéis do Sobre da Twitch: banners 320 px de largura (exporta em 640 para ficar nítido) com os temas do Estúdio de telas.
(() => {
  const ST = window.gmStudio;
  if (!ST) return;
  const { THEMES, FF, theme, background } = ST;
  const PW = 320, SCALE = 2;

  HELP.about = {
    steps: [
      'Escolha um modelo (Regras, Setup, Sobre, Discord, Donate, Redes, Comandos, Horários, Parceiros ou FAQ). Cada um já vem com título e texto de exemplo.',
      'Troque o título, o subtítulo e o ícone à esquerda. A prévia atualiza na hora. Escolha um tema nas miniaturas (os mesmos do Estúdio de telas), a fonte, a cor de destaque e a altura do painel.',
      '"Posição do fundo" desliza o desenho de fundo para cima/baixo, para você achar o enquadramento que mais gosta.',
      'Baixar PNG salva o painel (640 px de largura, nítido). Baixar todos os modelos salva os 10 de uma vez numa pasta.',
      'Na Twitch: no seu canal, Sobre > Editar painéis > + > Adicionar um painel de texto ou imagem. Envie o PNG em "Imagem do painel" e cole o texto copiado em "Descrição do painel". O botão "Copiar o texto de baixo" copia a descrição do modelo.'
    ],
    note: 'Tudo fica salvo: ao reabrir, seus textos e escolhas estão lá. Os textos de exemplo são só sugestões: troque por informações do seu canal.'
  };

  const TPL = {
    regras: { name: 'Regras', title: 'Regras', sub: 'Respeito, sempre.', icon: '📜', text: '1. Respeite todo mundo no chat.\n2. Sem spoilers, spam ou links sem permissão.\n3. Sem preconceito de qualquer tipo.\n4. Siga as orientações dos moderadores.\nQuem quebrar as regras recebe aviso e depois timeout/ban. Obrigada por manter a casa em paz! 💜' },
    setup: { name: 'Setup', title: 'Setup', sub: 'O que eu uso', icon: '🖥️', text: 'PC: (seu processador / placa de vídeo / memória)\nMonitor: (modelo)\nMicrofone: (modelo)\nWebcam: (modelo)\nTeclado e mouse: (modelo)\nQuer saber mais de alguma peça? Pergunte no chat!' },
    sobre: { name: 'Sobre', title: 'Sobre mim', sub: 'Prazer, eu sou a alexa', icon: '💜', text: 'Oi! Eu sou a alexa, faço lives de (jogos que você joga) e converso com a comunidade.\nSe você chegou agora, fica à vontade, pega um café e participa do chat. Aqui todo mundo é bem-vindo!' },
    discord: { name: 'Discord', title: 'Discord', sub: 'Entre na comunidade', icon: '💬', text: 'Entre no nosso Discord para ver avisos de live, bater papo e jogar com a galera:\nhttps://discord.gg/seu-convite' },
    donate: { name: 'Donate', title: 'Apoie o canal', sub: 'Contribuição é opcional', icon: '💖', text: 'Se quiser apoiar o canal, você pode fazer uma doação em:\nhttps://seu-link-de-doacao\nNão é obrigatório e eu fico feliz só de você estar aqui. Obrigada de coração! 💜' },
    redes: { name: 'Redes', title: 'Redes sociais', sub: 'Me siga por aí', icon: '🔗', text: 'Instagram: https://instagram.com/seu-usuario\nTikTok: https://tiktok.com/@seu-usuario\nYouTube: https://youtube.com/@seu-canal\nX/Twitter: https://x.com/seu-usuario' },
    comandos: { name: 'Comandos', title: 'Comandos', sub: 'Use no chat', icon: '⌨️', text: '!discord - link do Discord\n!redes - minhas redes sociais\n!setup - meu setup\n!sr nome da música - pedir uma música\n!clip - criar um clipe do momento' },
    horarios: { name: 'Horários', title: 'Horários', sub: 'Quando tem live', icon: '🕒', text: 'Segunda: 20h\nQuarta: 20h\nSexta: 20h\nSábado: 15h\n(Horário de Brasília. Mudanças são avisadas no Discord.)' },
    parceiros: { name: 'Parceiros', title: 'Parceiros', sub: 'Quem apoia o canal', icon: '🤝', text: 'Marca 1: https://link-da-marca\nMarca 2: https://link-da-marca\nUse o código SEUCODIGO para ganhar desconto e ajudar o canal!' },
    faq: { name: 'FAQ', title: 'Perguntas frequentes', sub: 'Dúvidas rápidas', icon: '❓', text: 'Quando tem live? Veja o painel de horários.\nQual jogo você joga? (resposta)\nQuer jogar comigo? Fale com a gente no Discord.\nPosso pedir música? Sim! Use !sr no chat.' }
  };
  const ORDER = Object.keys(TPL);

  let S = { tpl: 'regras', theme: 'neon', accent: '', font: '', h: 128, pos: 50, items: {} };
  const dlg = $('about-dlg'), cv = $('about-canvas');
  let saveTimer = 0;
  const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => call('about:save', S), 500); };
  const item = (id = S.tpl) => {
    const d = TPL[id], it = S.items[id] || (S.items[id] = {});
    for (const k of ['title', 'sub', 'icon', 'text']) if (typeof it[k] !== 'string') it[k] = d[k];
    return it;
  };

  // Fundo: renderiza o tema em 1920x1080 e recorta uma faixa com a proporção do painel.
  const bgCache = {};
  function bgFor(theme_, accent) {
    const key = theme_ + '|' + accent;
    if (!bgCache[key]) {
      const o = document.createElement('canvas'); o.width = ST.W; o.height = ST.H;
      background(o.getContext('2d'), theme_, accent);
      bgCache[key] = o;
      const keys = Object.keys(bgCache); if (keys.length > 8) delete bgCache[keys[0]];
    }
    return bgCache[key];
  }
  function draw(canvas, id, w) {
    const k = w / PW, h = Math.round(S.h * k), it = item(id);
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext('2d'), T = theme(S.theme, S.accent);
    const src = bgFor(S.theme, S.accent), a = PW / S.h;
    let sw = ST.W, sh = ST.W / a;
    if (sh > ST.H) { sh = ST.H; sw = ST.H * a; }
    const sx = (ST.W - sw) * (S.pos / 100), sy = (ST.H - sh) * (S.pos / 100);
    c.clearRect(0, 0, w, h);
    c.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
    const font = S.font ? FF(S.font) : FF(T.font);
    const title = (it.icon ? it.icon + ' ' : '') + String(it.title || '').toUpperCase();
    const sub = String(it.sub || '');
    const maxW = w - 36 * k;
    const fitText = (txt, weight, size, f, min) => { let s = size * k; c.font = `${weight} ${s}px ${f}`; while (c.measureText(txt).width > maxW && s > min * k) { s -= 1; c.font = `${weight} ${s}px ${f}`; } return s; };
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const ty = sub ? h * .42 : h * .5;
    c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 6 * k; c.shadowOffsetY = 2 * k;
    fitText(title, 800, 40, font, 14);
    c.fillStyle = T.text; c.fillText(title, w / 2, ty);
    c.restore();
    if (sub) {
      fitText(sub, 500, 15, FF('Segoe UI'), 9);
      c.fillStyle = T.accent === T.text ? T.muted : T.muted; c.fillText(sub, w / 2, h * .72);
      c.fillStyle = T.accent; const lw = 36 * k; c.fillRect(w / 2 - lw / 2, h * .58, lw, 2 * k);
    }
  }

  function render() {
    draw(cv, S.tpl, PW * SCALE);
    const t = item().text;
    $('about-text-prev').textContent = t ? 'Texto para a descrição do painel:\n' + t : '';
    for (const [id, c] of Object.entries(mthumbs)) draw(c, id, 160);
    for (const [id, c] of Object.entries(thumbs)) {
      const T = theme(id, ''); const c2 = c.getContext('2d');
      const o = bgFor(id, ''); c2.drawImage(o, 0, 0, ST.W, ST.W * 0.4, 0, 0, c.width, c.height);
      c2.fillStyle = T.text; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.font = `800 18px ${FF(T.font)}`;
      c2.fillText(T.name.toUpperCase(), c.width / 2, c.height / 2);
    }
  }

  let thumbs = {}, mthumbs = {};
  function build() {
    const left = $('about-left'); left.textContent = '';
    thumbs = {}; mthumbs = {};
    const sec = t => { const s = el('fieldset'); s.appendChild(el('legend', '', t)); left.appendChild(s); return s; };
    const field = (s, label, key, multi) => {
      const l = el('label', '', label); const i = el(multi ? 'textarea' : 'input'); if (!multi) i.type = 'text';
      i.value = item()[key]; i.oninput = () => { item()[key] = i.value; persist(); render(); };
      l.appendChild(i); s.appendChild(l);
    };
    const s1 = sec('1. Tema (escolha primeiro)'); const grid = el('div', 'studio-themes');
    for (const [id, T] of Object.entries(THEMES)) {
      const b = el('button', 'studio-theme' + (id === S.theme ? ' on' : '')); b.type = 'button'; b.title = T.name;
      const c = el('canvas'); c.width = 160; c.height = 64; thumbs[id] = c;
      b.append(c, el('span', '', T.name));
      b.onclick = () => { S.theme = id; S.accent = ''; persist(); build(); render(); };
      grid.appendChild(b);
    }
    s1.appendChild(grid);
    const s2m = sec('2. Modelo (veja como fica no tema escolhido)'); const g2 = el('div', 'studio-themes');
    for (const id of ORDER) {
      const b = el('button', 'studio-theme' + (id === S.tpl ? ' on' : '')); b.type = 'button'; b.title = TPL[id].name;
      const c = el('canvas'); mthumbs[id] = c;
      b.append(c, el('span', '', TPL[id].name));
      b.onclick = () => { S.tpl = id; persist(); build(); render(); };
      g2.appendChild(b);
    }
    s2m.appendChild(g2);
    const s2 = sec('3. Textos');
    field(s2, 'Título (vira MAIÚSCULAS)', 'title'); field(s2, 'Subtítulo', 'sub'); field(s2, 'Ícone (emoji, opcional)', 'icon');
    field(s2, 'Texto da descrição (para colar na Twitch)', 'text', true);
    const rs = el('button', '', 'Voltar ao texto de exemplo'); rs.type = 'button';
    rs.onclick = () => { delete S.items[S.tpl]; persist(); build(); render(); };
    s2.appendChild(rs);
    const s4 = sec('4. Estilo');
    const fl = el('label', '', 'Fonte'); const sel = el('select');
    const g = window.gmFonts ? window.gmFonts() : { system: ['Segoe UI'], custom: [] };
    const o0 = el('option', '', 'Padrão do tema'); o0.value = ''; sel.appendChild(o0);
    [...g.system, ...g.custom].forEach(f => { const o = el('option', '', f); o.value = f; sel.appendChild(o); });
    sel.value = S.font || ''; sel.onchange = () => { S.font = sel.value; persist(); render(); };
    fl.appendChild(sel); s4.appendChild(fl);
    const cl = el('label', '', 'Cor de destaque'); const ci = el('input'); ci.type = 'color'; ci.value = theme(S.theme, S.accent).accent;
    ci.oninput = () => { S.accent = ci.value; persist(); render(); };
    cl.appendChild(ci); s4.appendChild(cl);
    const hl = el('label', '', 'Altura do painel: ' + S.h + ' px'); const hi = el('input'); hi.type = 'range'; hi.min = 64; hi.max = 240; hi.step = 4; hi.value = S.h;
    hi.oninput = () => { S.h = +hi.value; hl.firstChild.textContent = 'Altura do painel: ' + S.h + ' px'; persist(); render(); };
    hl.appendChild(hi); s4.appendChild(hl);
    const pl = el('label', '', 'Posição do fundo'); const pi = el('input'); pi.type = 'range'; pi.min = 0; pi.max = 100; pi.value = S.pos;
    pi.oninput = () => { S.pos = +pi.value; persist(); render(); };
    pl.appendChild(pi); s4.appendChild(pl);
  }

  const png = (id, w) => { const c = document.createElement('canvas'); draw(c, id, w); return c.toDataURL('image/png').split(',')[1]; };
  const fname = id => `GM-sobre-${id}-${S.theme}.png`;
  $('about-export').onclick = async () => {
    const r = await call('studio:export', { png: png(S.tpl, PW * SCALE), name: fname(S.tpl) });
    if (r.ok && r.data) toast('Painel salvo em: ' + r.data, 'info');
  };
  $('about-all').onclick = async () => {
    const files = ORDER.map(id => ({ png: png(id, PW * SCALE), name: fname(id) }));
    const r = await call('about:export-all', { files });
    if (r.ok && r.data) toast('Painéis salvos em: ' + r.data, 'info');
  };
  $('about-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(item().text); toast('Texto copiado. Cole na descrição do painel da Twitch.', 'info'); }
    catch { toast('Não consegui copiar. Selecione o texto abaixo da prévia e copie com Ctrl+C.', 'warn'); }
  };
  $('about-close').onclick = () => dlg.close();
  $('open-about').onclick = async () => {
    const r = await api.invoke('cfg:get');
    const sv = r.ok && r.data && r.data.about;
    if (sv && typeof sv === 'object') {
      S = { tpl: TPL[sv.tpl] ? sv.tpl : 'regras', theme: THEMES[sv.theme] ? sv.theme : 'neon', accent: /^#[0-9a-f]{6}$/i.test(sv.accent || '') ? sv.accent : '',
        font: typeof sv.font === 'string' ? sv.font : '', h: Math.min(240, Math.max(64, +sv.h || 128)), pos: Math.min(100, Math.max(0, +sv.pos || 0)),
        items: sv.items && typeof sv.items === 'object' ? sv.items : {} };
      if (sv.pos === undefined) S.pos = 50;
    }
    if (!$('about-help').firstChild) { const b = el('button', 'help-btn', '? Como usar'); b.type = 'button'; b.dataset.help = 'about'; $('about-help').appendChild(b); buildHelp(b); }
    dlg.showModal(); build(); render();
    try { await document.fonts.load(`800 40px ${FF(S.font || theme(S.theme, '').font)}`); } catch {}
    render();
  };
})();

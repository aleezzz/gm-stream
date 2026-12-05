// Janela "Personalizar aparência" da camada Chat: controles à esquerda e prévia ao vivo à direita,
// desenhada pelo mesmo código do overlay (chatbox.js).
(() => {
  if (!window.GMChat) return;
  const C = window.GMChat;
  const dlg = document.createElement('dialog');
  dlg.id = 'cs-dlg';
  document.body.appendChild(dlg);
  let st = null, onSave = null, preview = null, feed = null, n = 0;

  const PRESET_NAMES = { bolhas: 'Bolhas', limpo: 'Limpo', neon: 'Neon', barra: 'Barra', cartao: 'Cartão' };
  function ctrl(label, input) { const l = el('label', 'cs-f', label); l.appendChild(input); return l; }
  function color(key) { const i = el('input'); i.type = 'color'; i.value = st[key]; i.oninput = () => set({ [key]: i.value }); i.dataset.k = key; return i; }
  function range(key, min, max, step, unit) {
    const w = el('div', 'cs-range'), i = el('input'), v = el('span', 'muted', '');
    i.type = 'range'; i.min = min; i.max = max; i.step = step || 1; i.value = st[key]; i.dataset.k = key;
    const show = () => { v.textContent = (unit === 's' && Number(i.value) === 0) ? 'nunca' : i.value + (unit || ''); };
    i.oninput = () => { show(); set({ [key]: Number(i.value) }); };
    i._show = show; show(); w.append(i, v); return w;
  }
  function select(key, opts) { const s = el('select'); opts.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.appendChild(o); }); s.value = String(st[key]); s.dataset.k = key; s.onchange = () => set({ [key]: s.value }); return s; }
  function check(key, text) { const l = el('label', 'check'), i = el('input'); i.type = 'checkbox'; i.checked = !!st[key]; i.dataset.k = key; i.onchange = () => set({ [key]: i.checked }); l.append(i, document.createTextNode(' ' + text)); return l; }
  function group(title, ...kids) { const f = el('fieldset'); f.append(el('legend', '', title), ...kids); return f; }

  // Qualquer mudança manual vira "Personalizado"; escolher um estilo pronto troca só a aparência
  function set(patch, keepPreset) {
    st = C.norm({ ...st, ...patch, preset: keepPreset ? (patch.preset || st.preset) : 'custom' });
    preview.setStyle({ ...st, fade: 0 });
    dlg.querySelectorAll('.cs-presets button').forEach(b => b.classList.toggle('on', b.dataset.p === st.preset));
  }
  function sync() {   // depois de um estilo pronto: atualiza os controles
    dlg.querySelectorAll('[data-k]').forEach(i => {
      const v = st[i.dataset.k];
      if (i.type === 'checkbox') i.checked = !!v; else i.value = String(v);
      if (i._show) i._show();
    });
  }

  function build() {
    dlg.replaceChildren();
    const head = el('div', 'sc-head');
    head.append(el('h2', '', 'Aparência do chat'));
    const wrap = el('div', 'cs-wrap'), side = el('div', 'cs-side stack'), right = el('div', 'cs-right');

    const pres = el('div', 'cs-presets');
    Object.keys(C.PRESETS).forEach(k => {
      const b = el('button', st.preset === k ? 'on' : '', PRESET_NAMES[k] || k); b.type = 'button'; b.dataset.p = k;
      b.onclick = () => { set({ ...C.PRESETS[k], preset: k }, true); sync(); dlg.querySelectorAll('.cs-presets button').forEach(x => x.classList.toggle('on', x.dataset.p === k)); };
      pres.appendChild(b);
    });
    side.appendChild(group('Estilo pronto', pres));

    const fonts = window.gmFonts ? window.gmFonts() : { system: ['Segoe UI'], custom: [] };
    const names = [...new Set([st.font, ...fonts.system, ...fonts.custom])];
    side.appendChild(group('Texto',
      ctrl('Fonte', select('font', names.map(f => [f, f]))),
      ctrl('Tamanho', range('size', 14, 72, 1, ' px')),
      ctrl('Cor do texto', color('text')),
      check('bold', 'Negrito'), check('outline', 'Contorno preto (bom em cima do jogo)'), check('shadow', 'Sombra')));

    side.appendChild(group('Nomes',
      ctrl('Cor dos nomes', select('nameMode', [['user', 'A cor de cada pessoa'], ['platform', 'A cor da plataforma'], ['fixed', 'Uma cor só']])),
      ctrl('Cor (quando é uma cor só)', color('nameColor')),
      ctrl('Posição do nome', select('layout', [['inline', 'Na mesma linha da mensagem'], ['stacked', 'Em cima da mensagem']])),
      check('platIcon', 'Mostrar a plataforma (T, Y, K)')));

    side.appendChild(group('Fundo das mensagens',
      ctrl('Tipo', select('bg', [['bubble', 'Bolha'], ['bar', 'Barra com faixa lateral'], ['card', 'Cartão com faixa em cima'], ['none', 'Sem fundo']])),
      ctrl('Cor do fundo', color('bgColor')),
      ctrl('Opacidade do fundo', range('bgAlpha', 0, 100, 1, '%')),
      ctrl('Cor de destaque (faixa)', color('accent')),
      ctrl('Cantos arredondados', range('radius', 0, 40, 1, ' px')),
      ctrl('Espaço entre mensagens', range('gap', 0, 40, 1, ' px')),
      ctrl('Lado', select('align', [['left', 'Esquerda'], ['right', 'Direita']]))));

    side.appendChild(group('Comportamento',
      ctrl('Animação ao chegar', select('anim', [['slide', 'Deslizar'], ['fade', 'Aparecer'], ['pop', 'Pular'], ['none', 'Nenhuma']])),
      ctrl('Sumir depois de', range('fade', 0, 120, 5, 's')),
      ctrl('Máximo de mensagens na tela', range('max', 1, 50, 1, '')),
      check('hideCmds', 'Esconder comandos (mensagens que começam com !)'),
      ctrl('Esconder mensagens destes usuários (bots)', (() => { const i = el('input'); i.value = st.hideBots; i.dataset.k = 'hideBots'; i.oninput = () => set({ hideBots: i.value }); return i; })())));

    // prévia
    const bgSel = el('div', 'cs-bgs');
    [['xadrez', 'Transparente'], ['escuro', 'Fundo escuro'], ['claro', 'Fundo claro'], ['jogo', 'Em cima do jogo']].forEach(([k, t], i) => {
      const b = el('button', i === 0 ? 'on' : '', t); b.type = 'button';
      b.onclick = () => { stage.className = 'cs-stage ' + k; bgSel.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
      bgSel.appendChild(b);
    });
    const stage = el('div', 'cs-stage xadrez');
    const area = el('div', 'cs-area');
    stage.appendChild(area);
    right.append(bgSel, stage, el('p', 'muted', 'A prévia mostra o tamanho real de uma tela 1080p reduzida. Mensagens de exemplo chegam sozinhas.'));
    preview = C.mount(area, { ...st, fade: 0 });

    wrap.append(side, right);
    const foot = el('div', 'row end');
    const reset = el('button', '', 'Voltar ao padrão'); reset.type = 'button'; reset.onclick = () => { st = C.norm(C.DEF); build(); };
    const cancel = el('button', '', 'Cancelar'); cancel.type = 'button'; cancel.onclick = () => dlg.close();
    const ok = el('button', 'primary', 'Salvar aparência'); ok.type = 'button'; ok.onclick = () => { if (onSave) onSave(C.norm(st)); dlg.close(); };
    foot.append(reset, el('span', 'sp'), cancel, ok);
    dlg.append(head, wrap, foot);
    C.SAMPLE.forEach(m => preview.add({ ...m, id: 'p' + (n++) }));
  }

  dlg.addEventListener('close', () => { clearInterval(feed); feed = null; });
  window.gmChatStyle = {
    open(style, save) {
      st = C.norm(style); onSave = save;
      build();
      dlg.showModal();
      clearInterval(feed);
      feed = setInterval(() => { const m = C.SAMPLE[n % C.SAMPLE.length]; preview.add({ ...m, id: 'p' + (n++) }); }, 1800);
    }
  };
})();

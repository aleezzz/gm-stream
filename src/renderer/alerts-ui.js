// Aba "Alertas por link": cola os links dos alertas, posiciona na tela e gera uma saída própria (/alertas) para o OBS.
(() => {
  HELP.alertas = {
    steps: [
      'Pegar o link: no site do seu serviço de alertas (Streamlabs, StreamElements, Livepix...) abra o widget e copie o "Link do widget" (URL). Use o botão Abrir daqui para conferir se o link funciona no navegador.',
      'Adicionar: cole o link, dê um nome e clique em Adicionar. Repita para cada alerta (até 20).',
      'Posicionar (igual ao OBS): arraste o retângulo para mover; ele encaixa nas bordas, no centro e nos outros alertas (segure Ctrl para não encaixar). Os cantos mudam o tamanho mantendo a proporção; com Shift fica livre. Alt + puxar uma borda corta o alerta. Setas movem 1 px (Shift: 10 px), Ctrl + setas mudam o tamanho. Ctrl+R redefine, Ctrl+F cabe na tela, Ctrl+S estica, Ctrl+D centraliza.',
      'Prévia ao vivo: com a opção ligada, os alertas de verdade aparecem atrás das caixas e acompanham enquanto você arrasta, corta ou muda o tamanho. Alertas costumam ficar invisíveis até disparar: use o teste do próprio site (Streamlabs/StreamElements) para ver. Se um alerta disparar, o som também toca aqui; desligue a prévia para silenciar.',
      'Medidas exatas: abaixo de cada alerta, digite X, Y, Largura e Altura em pixels da tela do OBS (1920 x 1080). "Tela toda" faz o alerta ocupar tudo.',
      'Ligar no OBS (uma vez só): clique em "Copiar link do OBS". No OBS: Fontes, +, Navegador, cole o link, largura 1920 e altura 1080. A partir daí o OBS atualiza sozinho quando você mexe aqui.',
      'Desligar sem apagar: desmarque o quadradinho do alerta.',
      'Conteúdo que não encosta no canto: alguns widgets têm margem própria. Mesmo com o retângulo no canto, o conteúdo fica para dentro. Use o Ajuste do conteúdo (Zoom % e Mover X/Y) para puxar o conteúdo até o canto. "Zerar ajuste" volta ao normal.',
      'Ver onde cada alerta está: clique em "Copiar link de teste" e use esse link no OBS no lugar do normal. Cada alerta ganha um contorno rosa com nome, posição e tamanho. Depois volte ao link normal.'
    ],
    note: 'Se uma alteração não aparecer no OBS: clique com o botão direito na fonte, Propriedades, "Atualizar cache da página atual". O link do widget é secreto, não mostre na live. Se o site mostrar "Page not found" ao abrir o link, gere o link de novo no site.'
  };
  const dlg = $('alerts-dlg'), stage = $('alerts-stage'), list = $('alerts-list');
  let items = [], sel = '', timer = null;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const r1 = v => Math.round(v * 10) / 10;
  const save = () => { clearTimeout(timer); timer = setTimeout(() => call('alerts:save', items), 300); };

  const HANDLES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const place = (b, w) => { b.style.left = w.x + '%'; b.style.top = w.y + '%'; b.style.width = w.w + '%'; b.style.height = w.h + '%'; };
  const MIN = 0.5;
  function setRect(w, r) {
    w.x = r.x; w.y = r.y; w.w = r.w; w.h = r.h;
    const c = r.crop;
    if (c && window.GMXform.hasCrop(c)) w.crop = { l: +c.l.toFixed(4), t: +c.t.toFixed(4), r: +c.r.toFixed(4), b: +c.b.toFixed(4) }; else delete w.crop;
  }
  // Prévia ao vivo: a própria página /alertas (a mesma do OBS) atrás das caixas, em escala.
  let live = null, liveBase = '';
  const liveOn = () => { try { return localStorage.getItem('gm.alprev') !== '0'; } catch { return true; } };
  function sendLive() { if (live && live.contentWindow) live.contentWindow.postMessage({ type: 'gm-alerts-preview', items }, '*'); }
  function fitLive() { if (live) live.style.transform = `scale(${stage.clientWidth / 1920})`; }
  function ensureLive() {
    if (!liveOn() || !liveBase) { if (live) { live.remove(); live = null; } return; }
    if (!live) {
      live = el('iframe', 'al-live');
      live.setAttribute('tabindex', '-1');
      live.src = liveBase + '/alertas?preview=1';
      live.onload = () => setTimeout(sendLive, 300);
      new ResizeObserver(fitLive).observe(stage);
    }
    if (live.parentNode !== stage) stage.prepend(live);
    fitLive();
  }
  // Clique no quadro igual ao editor de cenas: pega o alerta de cima; clicar de novo pega o de baixo;
  // o selecionado tem moldura com alças por cima de tudo.
  const hitsAt = e => {
    const B = stage.getBoundingClientRect(), x = (e.clientX - B.left) / B.width * 100, y = (e.clientY - B.top) / B.height * 100;
    return items.filter(w => x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h).reverse();
  };
  function drag(e, w, mode, after) {
    const b = stage.querySelector(`.al-box[data-id="${w.id}"]`), f = stage.querySelector('.al-sel');
    window.GMXform.drag(e, mode, {
      stage, rect: w, allowCrop: true,
      others: items.filter(x => x !== w && x.on).map(x => ({ x: x.x, y: x.y, w: x.w, h: x.h })),
      onChange: r => { setRect(w, r); if (b) place(b, w); if (f) { place(f, w); f.classList.toggle('cropped', !!w.crop); } sendLive(); },
      onEnd: r => { drawStage(); drawList(); if (r) save(); if (after) after(r); }
    });
  }
  function drawStage() {
    stage.querySelectorAll('.al-box, .al-sel').forEach(x => x.remove());
    ensureLive();
    stage.classList.toggle('live', !!live);
    for (const w of items) {
      const b = el('div', 'al-box' + (w.on ? '' : ' off') + (w.id === sel ? ' sel' : ''));
      b.dataset.id = w.id;
      place(b, w);
      b.appendChild(el('span', '', w.name));
      if (window.GMXform.hasCrop(window.GMXform.cropOf(w))) b.classList.add('cropped');
      stage.appendChild(b);
    }
    const w = items.find(x => x.id === sel);
    if (w) {
      const f = el('div', 'al-sel' + (w.crop ? ' cropped' : ''));
      place(f, w);
      for (const h of HANDLES) { const g = el('i', 'h-' + h); g.onpointerdown = e => { stage.focus({ preventScroll: true }); drag(e, w, h); }; f.appendChild(g); }
      stage.appendChild(f);
    }
    sendLive();
  }
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.tagName === 'I') return;
    stage.focus({ preventScroll: true });
    const hits = hitsAt(e);
    if (!hits.length) { if (sel) { sel = ''; drawStage(); } return; }
    const cur = hits.find(w => w.id === sel), w = cur || hits[0];
    if (!cur) { sel = w.id; drawStage(); }
    drag(e, w, 'move', r => { if (!r && cur && hits.length > 1) { sel = hits[(hits.indexOf(cur) + 1) % hits.length].id; drawStage(); } });
  });
  // Setas movem o alerta selecionado (Shift = passo maior); com Ctrl, mudam o tamanho.
  stage.tabIndex = 0;
  stage.onkeydown = e => {
    const w = items.find(x => x.id === sel);
    if (!w) return;
    const r = window.GMXform.key(e, w, null);   // setas, Ctrl+R/F/S/D como no OBS
    if (r) { e.preventDefault(); setRect(w, r); drawStage(); drawList(); save(); return; }   // drawStage já manda para a prévia
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || !e.ctrlKey) return;   // Ctrl + setas: muda o tamanho
    e.preventDefault();
    const st = e.shiftKey ? 2 : 0.2;
    w.w = r1(clamp(w.w + d[0] * st, MIN, 200)); w.h = r1(clamp(w.h + d[1] * st, MIN, 200));
    drawStage(); drawList(); save();
  };
  // Medidas em pixels da tela do OBS (1920 x 1080), para ajustar com precisão.
  const SC = { x: 19.2, y: 10.8, w: 19.2, h: 10.8 };
  function drawList() {
    list.replaceChildren();
    if (!items.length) list.appendChild(el('p', 'muted', 'Nenhum alerta ainda. Cole um link acima e clique em Adicionar.'));
    for (const w of items) {
      const box = el('div', 'al-item' + (w.id === sel ? ' sel' : ''));
      const row = el('div', 'al-row'), on = el('input'), n = el('input', 'al-n'), u = el('input', 'al-u'), op = el('button', '', 'Abrir'), d = el('button', '', 'Apagar');
      on.type = 'checkbox'; on.checked = w.on; on.title = 'Mostrar no OBS';
      n.value = w.name; n.maxLength = 40; u.value = w.url; u.placeholder = 'https://...';
      op.type = 'button'; op.title = 'Abrir este link no navegador para conferir se ele funciona';
      d.type = 'button';
      on.onchange = () => { w.on = on.checked; drawStage(); save(); };
      n.onchange = () => { w.name = n.value.trim() || 'Alerta'; drawStage(); save(); };
      u.onchange = () => { const v = u.value.trim(); if (v && !/^https?:\/\//i.test(v)) { toast('O link precisa começar com http:// ou https://'); u.value = w.url; return; } w.url = v; save(); sendLive(); };
      op.onclick = async () => { await call('alerts:save', items); if (/^https?:\/\//i.test(w.url)) call('alerts:open', w.url).then(r => { if (!r.ok) toast(r.error || 'Não consegui abrir o link.'); }); };
      d.onclick = () => { if (!confirm(`Apagar "${w.name}"?`)) return; items = items.filter(x => x !== w); drawStage(); drawList(); save(); };
      row.append(on, n, u, op, d);
      const pos = el('div', 'al-row al-pos');
      for (const [k, label] of [['x', 'X'], ['y', 'Y'], ['w', 'Largura'], ['h', 'Altura']]) {
        const lab = el('label', 'al-f', label), inp = el('input'); inp.type = 'number'; inp.step = '1'; inp.value = Math.round(w[k] * SC[k]);
        inp.onfocus = () => { if (sel !== w.id) { sel = w.id; drawStage(); } };
        inp.onchange = () => {
          const v = Number(inp.value) / SC[k]; if (!Number.isFinite(v)) { inp.value = Math.round(w[k] * SC[k]); return; }
          if (k === 'x') w.x = r1(clamp(v, 0, 100 - w.w)); else if (k === 'y') w.y = r1(clamp(v, 0, 100 - w.h));
          else if (k === 'w') w.w = r1(clamp(v, MIN, 100 - w.x)); else w.h = r1(clamp(v, MIN, 100 - w.y));
          inp.value = Math.round(w[k] * SC[k]); drawStage(); save();
        };
        lab.appendChild(inp); pos.appendChild(lab);
      }
      const adv = el('div', 'al-row al-pos');
      adv.appendChild(el('span', 'al-f', 'Ajuste do conteúdo:'));
      for (const [k, label, def, lo, hi] of [['z', 'Zoom %', 100, 20, 400], ['ox', 'Mover X', 0, -3840, 3840], ['oy', 'Mover Y', 0, -2160, 2160]]) {
        const lab = el('label', 'al-f', label), inp = el('input'); inp.type = 'number'; inp.step = k === 'z' ? '5' : '10'; inp.value = Math.round(w[k] == null ? def : w[k]);
        inp.onfocus = () => { if (sel !== w.id) { sel = w.id; drawStage(); } };
        inp.onchange = () => { const v = Number(inp.value); w[k] = Number.isFinite(v) ? clamp(v, lo, hi) : def; inp.value = w[k]; save(); sendLive(); };
        lab.appendChild(inp); adv.appendChild(lab);
      }
      const reset = el('button', '', 'Zerar ajuste'); reset.type = 'button';
      reset.onclick = () => { w.z = 100; w.ox = 0; w.oy = 0; drawList(); save(); sendLive(); };
      adv.appendChild(reset);
      const fit = el('button', '', 'Tela toda'); fit.type = 'button'; fit.title = 'Ocupar a tela inteira (como o widget foi feito no site)';
      fit.onclick = () => { Object.assign(w, { x: 0, y: 0, w: 100, h: 100 }); drawStage(); drawList(); save(); };
      pos.appendChild(fit);
      box.append(row, pos, adv); list.appendChild(box);
    }
  }
  $('alerts-add').onclick = () => {
    const url = $('alerts-url').value.trim();
    if (!/^https?:\/\//i.test(url)) return toast('Cole o link do alerta (começa com https://).');
    if (items.length >= 20) return toast('Máximo de 20 alertas.');
    const i = items.length;
    const w = { id: Math.random().toString(36).slice(2, 10), name: $('alerts-name').value.trim() || 'Alerta ' + (i + 1), url, on: true, x: r1(25 + (i % 4) * 4), y: r1(5 + (i % 4) * 4), w: 50, h: 40 };
    items.push(w); sel = w.id;
    $('alerts-name').value = ''; $('alerts-url').value = '';
    drawStage(); drawList(); save();
  };
  $('alerts-copy').onclick = async () => {
    const r = await call('overlay:info');
    if (!r.ok) return;
    try { await navigator.clipboard.writeText(r.data.alertsUrl); toast('Link copiado! No OBS: Fonte > Navegador, cole o link, largura 1920 e altura 1080.', 'info'); }
    catch { toast(r.data.alertsUrl, 'info'); }
  };
  $('alerts-debug').onclick = async () => {
    const r = await call('overlay:info');
    if (!r.ok) return;
    try { await navigator.clipboard.writeText(r.data.alertsDebugUrl); toast('Link de teste copiado: coloque no OBS no lugar do link normal para ver o contorno de cada alerta.', 'info'); }
    catch { toast(r.data.alertsDebugUrl, 'info'); }
  };
  $('alerts-close').onclick = () => dlg.close();
  $('open-alerts').onclick = async () => {
    const r = await call('alerts:get');
    items = r.ok && Array.isArray(r.data) ? r.data : [];
    sel = '';
    if (!$('alerts-help').firstChild) { const b = el('button', 'help-btn', '? Como usar'); b.type = 'button'; b.dataset.help = 'alertas'; $('alerts-help').appendChild(b); buildHelp(b); }
    const info = await call('overlay:info');
    liveBase = info.ok ? info.data.base : '';
    if (!$('alerts-live').dataset.on) {
      $('alerts-live').dataset.on = '1';
      $('alerts-live').checked = liveOn();
      $('alerts-live').onchange = () => { try { localStorage.setItem('gm.alprev', $('alerts-live').checked ? '1' : '0'); } catch {} drawStage(); };
    }
    dlg.showModal();
    drawStage(); drawList();
  };
})();

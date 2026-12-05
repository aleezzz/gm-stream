// Stream Deck: lista de endereços de ação para colar no botão "Website" do Stream Deck.
(() => {
  HELP.deck = {
    steps: [
      'No programa do Stream Deck, arraste a ação "Website" (grupo Sistema) para um botão.',
      'Aqui no GM Stream, clique em Copiar ao lado da ação desejada e cole no campo URL do botão.',
      'Marque "GET request in background" (fazer o pedido em segundo plano), para o botão não abrir o navegador.',
      'Pronto: ao apertar o botão, o GM Stream executa a ação e mostra um aviso no canto da tela.',
      'Ações de liga/desliga alternam a cada aperto. Para forçar, acrescente no fim do endereço: ?v=on ou ?v=off.'
    ],
    note: 'Controle que não é o Stream Deck da Elgato (Rise Mode Controller e similares) e só abre o navegador ou aperta teclas? Use os Atalhos de teclado, logo abaixo: escolha a ação, defina uma combinação e, no controle, use a ação "Hotkey" com a mesma combinação. Os endereços têm uma senha só sua e só funcionam neste PC. Se compartilhar um print com eles, clique em "Gerar nova senha" e copie os links de novo. O GM Stream precisa estar aberto.'
  };
  const dlg = $('deck-dlg');
  $('deck-close').onclick = () => dlg.close();
  $('open-deck').onclick = async () => { await render(); dlg.showModal(); };
  $('deck-new').onclick = async () => { await call('deck:newtoken'); toast('Nova senha criada. Copie os links de novo no Stream Deck.', 'info'); render(); };
  const copy = u => navigator.clipboard.writeText(u).then(() => toast('Link copiado.', 'info'));
  async function render() {
    const r = await call('deck:list');
    if (!r.ok) return;
    const box = $('deck-list');
    box.textContent = '';
    if (!$('deck-help').firstChild) { const b = el('button', 'help-btn', '? Como usar'); b.type = 'button'; b.dataset.help = 'deck'; $('deck-help').appendChild(b); buildHelp(b); }
    for (const g of r.data.groups) {
      const fs = el('fieldset'); fs.appendChild(el('legend', '', g.name));
      for (const it of g.items) {
        const row = el('div', 'row');
        row.appendChild(el('span', '', it.label));
        let input = null;
        if (it.param) { input = el('input'); input.placeholder = it.placeholder || ''; row.appendChild(input); }
        const b = el('button', '', 'Copiar'); b.type = 'button';
        b.onclick = () => {
          if (input && !input.value.trim()) return toast('Escreva o texto primeiro.', 'error');
          const sep = it.path.includes('?') ? '&' : '?';
          copy(r.data.base + it.path + (input ? `${sep}${it.param}=${encodeURIComponent(input.value.trim())}` : ''));
        };
        row.appendChild(b);
        fs.appendChild(row);
      }
      box.appendChild(fs);
    }
  }

  // ---- Atalhos de teclado globais ----
  let catalog = [], hks = [], fails = [], pending = '';
  const KEYMAP = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Enter', Tab: 'Tab', Escape: 'Esc', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', '+': 'Plus' };
  function combo(e) {
    const mods = [];
    if (e.ctrlKey) mods.push('Control'); if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift'); if (e.metaKey) mods.push('Super');
    let k = e.key, num = /^Numpad(\d)$/.exec(e.code || '');
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(k)) return '';
    if (num) k = 'num' + num[1];
    else if (KEYMAP[k]) k = KEYMAP[k];
    else if (/^F\d{1,2}$/.test(k)) k = k;
    else if (/^[a-z0-9]$/i.test(k)) k = k.toUpperCase();
    else if (/^Digit\d$|^Key[A-Z]$/.test(e.code || '')) k = e.code.slice(-1);   // letras/números com Shift ou Alt
    else return '';
    const isF = /^F\d{1,2}$/.test(k);
    if (!mods.length && !isF) return '';   // tecla solta atrapalharia a digitação em todos os programas
    return [...mods, k].join('+');
  }
  const hkKey = $('hk-key'), hkAct = $('hk-action'), hkParam = $('hk-param');
  hkKey.onkeydown = e => { e.preventDefault(); const c = combo(e); if (c) { pending = c; hkKey.value = c.replace('Control', 'Ctrl').replace('Super', 'Win'); } };
  async function loadHotkeys() {
    const [c, h] = await Promise.all([call('deck:list'), call('hk:get')]);
    if (!c.ok || !h.ok) return;
    catalog = []; hkAct.textContent = '';
    for (const g of c.data.groups) {
      const og = document.createElement('optgroup'); og.label = g.name;
      for (const it of g.items) { const o = el('option', '', it.label); o.value = String(catalog.length); catalog.push(it); og.appendChild(o); }
      hkAct.appendChild(og);
    }
    hks = h.data.list; fails = h.data.fails;
    hkAct.onchange();
    drawHotkeys();
  }
  hkAct.onchange = () => { const it = catalog[Number(hkAct.value)]; hkParam.hidden = !(it && it.param); hkParam.placeholder = (it && it.placeholder) || 'Valor'; };
  function drawHotkeys() {
    const box = $('hk-list'); box.textContent = '';
    if (!hks.length) box.appendChild(el('p', 'muted', 'Nenhum atalho ainda.'));
    for (const h of hks) {
      const row = el('div', 'row');
      row.appendChild(el('span', '', h.label + (h.value ? ` (${h.value})` : '')));
      row.appendChild(el('b', '', h.key.replace('Control', 'Ctrl').replace('Super', 'Win')));
      if (fails.includes(h.id)) row.appendChild(el('span', 'bad', 'Não registrou: já usado por outro programa'));
      const rm = el('button', '', 'Remover'); rm.type = 'button';
      rm.onclick = () => saveHotkeys(hks.filter(x => x !== h));
      row.appendChild(rm); box.appendChild(row);
    }
  }
  async function saveHotkeys(list) {
    const r = await call('hk:save', list);
    if (!r.ok) return;
    hks = r.data.list; fails = r.data.fails; drawHotkeys();
    if (fails.length) toast('Algum atalho não foi registrado: a combinação já é usada por outro programa. Troque por outra.');
  }
  $('hk-add').onclick = () => {
    const it = catalog[Number(hkAct.value)];
    if (!it) return;
    if (!pending) return toast('Clique no campo de tecla e aperte a combinação (com Ctrl, Alt ou Shift).');
    if (it.param && !hkParam.value.trim()) return toast('Escreva o valor da ação.');
    if (hks.some(h => h.key.toLowerCase() === pending.toLowerCase())) return toast('Essa combinação já está em uso aqui.');
    saveHotkeys([...hks, { key: pending, path: it.path, label: it.label, param: it.param || '', value: it.param ? hkParam.value.trim() : '' }]);
    pending = ''; hkKey.value = ''; hkParam.value = '';
  };
  $('open-deck').addEventListener('click', loadHotkeys);
})();


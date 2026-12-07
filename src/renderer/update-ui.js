// Atualização pelo Drive: avisa quando tem versão nova e instala pelo próprio GM.
(() => {
  const dlg = $('upd-dlg'), body = $('upd-body'), hb = $('upd-btn');
  let V = null, shownFor = '';
  const btn = (t, fn, cls) => { const b = el('button', cls || '', t); b.type = 'button'; b.onclick = fn; return b; };
  const mb = n => (n / 1048576).toFixed(0) + ' MB';
  const when = t => t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

  function badge() {
    if (!V) return;
    hb.hidden = !V.available;
    hb.textContent = V.ready ? 'Instalar ' + V.version : V.downloading ? `Baixando ${Math.round(V.progress * 100)}%` : 'Atualizar para ' + V.version;
  }
  async function act(name) {
    const r = await call(name);
    if (r.ok && r.data && typeof r.data === 'object') { V = r.data; draw(); badge(); }
    return r;
  }
  function draw() {
    if (!V) return;
    body.replaceChildren();
    const win = V.platform === 'win32';
    body.appendChild(el('p', 'muted', 'Sua versão: ' + V.current + (V.checkedAt ? ' · procurado em ' + when(V.checkedAt) : '')));
    if (V.available) {
      body.appendChild(el('h3', '', 'Versão ' + V.version + ' disponível' + (V.date ? ' (' + V.date + ')' : '')));
      if (V.notes.length) { const ul = el('ul', 'upd-notes'); V.notes.forEach(t => ul.appendChild(el('li', '', t))); body.appendChild(ul); }
      if (V.downloading) {
        const bar = el('div', 'upd-bar'), i = el('i'); i.style.width = Math.round(V.progress * 100) + '%'; bar.appendChild(i);
        body.append(bar, el('p', 'muted', `Baixando... ${Math.round(V.progress * 100)}%` + (V.size ? ` de ${mb(V.size)}` : '')));
      } else if (V.ready) {
        body.appendChild(el('p', '', 'Pronto para instalar. O GM fecha, instala e abre de novo sozinho em alguns segundos. Suas configurações, logins, cenas e playlists continuam.'));
        body.appendChild(btn('Instalar agora', async () => { const r = await act('update:install'); if (!r.ok) toast(r.error); }, 'primary'));
      } else if (win) {
        body.appendChild(btn('Baixar e instalar' + (V.size ? ` (${mb(V.size)})` : ''), async () => { V.downloading = true; V.progress = 0; draw(); badge(); const r = await act('update:download'); if (!r.ok) toast(r.error); }, 'primary'));
      } else {
        body.appendChild(el('p', 'muted', 'No Linux o download abre no navegador. Depois é só instalar o arquivo baixado.'));
        body.appendChild(btn('Abrir o download', async () => { const r = await act('update:download'); if (!r.ok) toast(r.error); }, 'primary'));
      }
    } else if (V.configured && !V.error && V.checkedAt) {
      body.appendChild(el('p', 'sub-ok', 'Você já está na versão mais nova.'));
    }
    if (V.error) body.appendChild(el('p', 'bad', V.error));
    const row = el('div', 'row wrap');
    if (!V.downloading) row.appendChild(btn(V.checking ? 'Procurando...' : 'Procurar agora', async () => { V.checking = true; draw(); await act('update:check'); }));
    const l = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = V.auto;
    c.onchange = async () => { const r = await call('update:set', { auto: c.checked }); if (r.ok) { V = r.data; draw(); } };
    l.append(c, document.createTextNode(' Procurar sozinho (ao abrir e a cada 6 horas)'));
    row.appendChild(l);
    body.appendChild(row);
    // Link do arquivo de versão: já vem no GM; só aparece aberto se ainda não tiver nenhum.
    const d = el('details'); d.open = !V.configured;
    d.appendChild(el('summary', '', 'Link do arquivo de versão (Drive)'));
    const inp = el('input'); inp.type = 'url'; inp.placeholder = V.builtIn ? 'Usando o link que já vem no GM' : 'Cole o link de compartilhamento do gm-versao.json'; inp.value = V.url || '';
    const save = btn('Salvar link', async () => { const r = await call('update:set', { url: inp.value }); if (r.ok) { V = r.data; draw(); act('update:check'); } else toast(r.error); });
    const lr = el('div', 'row'); lr.append(inp, save); d.appendChild(lr);
    d.appendChild(el('p', 'muted', 'No Drive: clique com o botão direito no gm-versao.json > Compartilhar > "Qualquer pessoa com o link" > Copiar link.'));
    body.appendChild(d);
  }
  async function open() {
    const r = await call('update:get'); if (!r.ok) return;
    V = r.data; draw(); if (!dlg.open) dlg.showModal();
    if (V.configured && !V.checking && Date.now() - V.checkedAt > 60000) act('update:check');
  }
  api.on('update', v => {
    const was = V && V.available;
    V = v; badge(); if (dlg.open) draw();
    if (v.available && !was && shownFor !== v.version && !v.downloading && !v.ready) { shownFor = v.version; toast(`Tem versão nova do GM Stream (${v.version}). Clique em "Atualizar para ${v.version}" no topo.`, 'info'); }
  });
  hb.onclick = open;
  $('news-upd').onclick = () => { $('news-dlg').close(); open(); };
  $('upd-close').onclick = () => dlg.close();
  call('update:get').then(r => { if (r.ok) { V = r.data; badge(); } });
})();

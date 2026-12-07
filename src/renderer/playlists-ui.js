// Playlists do song request: criar, preencher (links, pedidos do chat, playlist do YouTube) e escolher a que toca de fundo.
(() => {
  HELP.playlists = {
    steps: [
      'Crie uma playlist e adicione músicas: cole o link do YouTube ou do Spotify (ou o nome da música), ou o link de uma playlist inteira do YouTube.',
      'Playlist do Spotify: abra "Importar playlist do Spotify", clique em "Mostrar minhas playlists" e em Importar (ou cole o link). Escolha se toca pelo YouTube (sem Premium) ou no app do Spotify (Premium).',
      'Para guardar o que o chat pediu: no painel de música, clique em "+ Playlist" ao lado do pedido (ou em "Salvar na playlist" na música tocando). Ou ligue a opção de guardar automaticamente os pedidos do chat.',
      'Marque "Tocar a playlist ativa quando a fila esvaziar". Assim a live nunca fica sem música: quando ninguém pediu nada, a playlist toca.',
      'Pedidos do chat passam na frente: por padrão interrompem a música da playlist. Você pode desligar isso abaixo.'
    ],
    note: 'Playlists do YouTube precisam ser públicas ou não listadas. Do Spotify, só playlists que você criou ou em que colabora (regra do Spotify). Se o Spotify já estava conectado antes da versão 0.56, reconecte uma vez em Configurações. Cada playlist guarda até 500 músicas.'
  };
  const dlg = $('pl-dlg'), left = $('pl-left'), right = $('pl-right');
  let st = { playlists: [], settings: {} }, sel = '';
  const mmss = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const keyOf = i => `${i.src}:${i.id}`;
  const run = async (ch, ...a) => { const r = await call(ch, ...a); if (r.ok && r.data && typeof r.data === 'object' && r.data.playlists) { st = r.data; sel = st.playlists.some(p => p.id === sel) ? sel : (st.playlists[0] || {}).id || ''; draw(); } return r; };

  function draw() {
    left.replaceChildren(); right.replaceChildren();
    const s = st.settings || {};
    // ---- esquerda: lista e opções ----
    const f1 = el('fieldset'); f1.appendChild(el('legend', '', 'Suas playlists'));
    if (!st.playlists.length) f1.appendChild(el('p', 'empty', 'Nenhuma playlist ainda. Crie a primeira abaixo.'));
    st.playlists.forEach(p => {
      const b = el('button', 'plbtn' + (p.id === sel ? ' on' : ''), `${p.id === s.active ? '★ ' : ''}${p.name} (${p.items.length})`); b.type = 'button';
      b.onclick = () => { sel = p.id; draw(); };
      f1.appendChild(b);
    });
    const nf = el('form', 'row'); const ni = el('input'); ni.placeholder = 'Nome da nova playlist'; ni.maxLength = 60;
    const nb = el('button', '', 'Criar'); nb.type = 'submit';
    nf.append(ni, nb);
    nf.onsubmit = async e => { e.preventDefault(); if (!ni.value.trim()) return; const r = await call('pl:create', ni.value.trim()); if (r.ok) { sel = r.data; ni.value = ''; await refresh(); } };
    f1.appendChild(nf);
    // playlist nova direto de um link (YouTube ou Spotify): já vem com o nome dela
    const lf2 = el('form', 'row'); const li2 = el('input'); li2.placeholder = 'ou cole o link de uma playlist (YouTube ou Spotify)';
    const lb2 = el('button', '', 'Importar'); lb2.type = 'submit';
    lf2.append(li2, lb2);
    lf2.onsubmit = async e => {
      e.preventDefault(); const q = li2.value.trim(); if (!q) return;
      lb2.disabled = true; lb2.textContent = 'Importando...';
      const r = await call('pl:add-new', q);
      lb2.disabled = false; lb2.textContent = 'Importar';
      if (r.ok) { sel = r.data.id; li2.value = ''; toast(r.data.msg, 'ok'); await refresh(); }
    };
    f1.appendChild(lf2);
    left.appendChild(f1);

    const f2 = el('fieldset'); f2.appendChild(el('legend', '', 'Como a playlist toca'));
    const opt = (key, label) => {
      const l = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = !!s[key];
      c.onchange = () => run('pl:settings', { [key]: c.checked });
      l.append(c, document.createTextNode(' ' + label)); f2.appendChild(l);
    };
    opt('autoplay', 'Tocar a playlist ativa quando a fila esvaziar');
    opt('shuffle', 'Embaralhar');
    opt('saveRequests', 'Guardar na playlist ativa os pedidos do chat');
    opt('interrupt', 'Pedido do chat interrompe a música da playlist');
    if (!s.active) f2.appendChild(el('p', 'muted', 'Escolha uma playlist e clique em "Tornar ativa" para usar estas opções.'));
    left.appendChild(f2);

    // ---- direita: a playlist escolhida ----
    const pl = st.playlists.find(p => p.id === sel);
    if (!pl) { right.appendChild(el('p', 'empty', 'Crie ou escolha uma playlist.')); return; }
    const head = el('div', 'row wrap');
    const nm = el('input'); nm.value = pl.name; nm.maxLength = 60;
    const rn = el('button', '', 'Renomear'); rn.type = 'button'; rn.onclick = () => run('pl:rename', pl.id, nm.value);
    const act = el('button', pl.id === s.active ? 'primary' : '', pl.id === s.active ? '★ Playlist ativa' : 'Tornar ativa'); act.type = 'button';
    act.onclick = () => run('pl:settings', { active: pl.id });
    const del = el('button', '', 'Excluir'); del.type = 'button'; del.onclick = () => { if (confirm(`Excluir a playlist "${pl.name}"?`)) run('pl:delete', pl.id); };
    const clr = el('button', '', 'Esvaziar'); clr.type = 'button'; clr.onclick = () => { if (pl.items.length && confirm('Remover todas as músicas desta playlist?')) run('pl:clear', pl.id); };
    head.append(nm, rn, act, clr, del);
    right.appendChild(head);

    const af = el('form', 'row'); const ai = el('input'); ai.placeholder = 'Link de música ou de playlist (YouTube ou Spotify) ou nome da música';
    const ab = el('button', 'primary', 'Adicionar'); ab.type = 'submit';
    af.append(ai, ab);
    af.onsubmit = async e => {
      e.preventDefault();
      const q = ai.value.trim(); if (!q) return;
      ab.disabled = true; ab.textContent = 'Buscando...';
      const r = await call('pl:add', pl.id, q);
      ab.disabled = false; ab.textContent = 'Adicionar';
      if (r.ok) { ai.value = ''; toast(r.data, 'info'); await refresh(); }
    };
    right.appendChild(af);

    // Importar uma playlist do Spotify (as suas aparecem numa lista)
    const spBox = el('details', 'pl-sp');
    spBox.appendChild(el('summary', '', '🎵 Importar playlist do Spotify'));
    const via = el('select');
    [['youtube', 'Tocar pelo YouTube (não precisa de Premium)'], ['spotify', 'Tocar no app do Spotify (Premium e Spotify aberto)']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; via.appendChild(o); });
    try { via.value = localStorage.getItem('gm.spvia') || 'youtube'; } catch {}
    via.onchange = () => { try { localStorage.setItem('gm.spvia', via.value); } catch {} };
    const vr = el('label', ''); vr.append('Como tocar ', via); spBox.appendChild(vr);
    const lst = el('div', 'pl-sp-list');
    const doImport = async (link, btn) => {
      const old = btn.textContent; btn.disabled = true; btn.textContent = 'Importando...';
      const r = await call('pl:spotify-import', pl.id, link, via.value);
      btn.disabled = false; btn.textContent = old;
      if (r.ok) { toast(r.data, 'ok'); await refresh(); }
    };
    const load = el('button', '', 'Mostrar minhas playlists'); load.type = 'button';
    load.onclick = async () => {
      load.disabled = true; load.textContent = 'Carregando...';
      const r = await call('pl:spotify-list');
      load.disabled = false; load.textContent = 'Atualizar lista';
      lst.replaceChildren();
      if (!r.ok) return;
      if (!r.data.length) { lst.appendChild(el('p', 'muted', 'Nenhuma playlist encontrada na sua conta do Spotify.')); return; }
      for (const p of r.data) {
        const row = el('div', 'q');
        const info = el('div', 'info');
        info.append(el('div', '', p.name), el('div', 'muted', `${p.total} música(s)${p.own ? '' : ' · de outra pessoa: o Spotify não deixa importar'}`));
        const b = el('button', p.own ? 'primary' : '', 'Importar'); b.type = 'button'; b.disabled = !p.own;
        b.onclick = () => doImport(p.id, b);
        row.append(info, b); lst.appendChild(row);
      }
    };
    const lf = el('form', 'row'); const li = el('input'); li.placeholder = 'ou cole o link da playlist do Spotify';
    const lb = el('button', '', 'Importar link'); lb.type = 'submit';
    lf.append(li, lb);
    lf.onsubmit = e => { e.preventDefault(); if (li.value.trim()) doImport(li.value.trim(), lb); };
    spBox.append(load, lst, lf);
    spBox.appendChild(el('p', 'muted', 'O Spotify só libera playlists que você criou ou em que colabora. Para usar a de outra pessoa, salve as músicas numa playlist sua no Spotify. Pelo YouTube, cada música é procurada pelo nome na hora de tocar.'));
    right.appendChild(spBox);

    const total = pl.items.reduce((a, i) => a + (i.durationSec || 0), 0);
    right.appendChild(el('p', 'muted', `${pl.items.length} música(s) · ${mmss(total)} no total`));
    const list = el('div', 'scroll pl-items');
    if (!pl.items.length) list.appendChild(el('p', 'empty', 'Vazia. Cole um link acima, ou use "+ Playlist" no painel de música.'));
    pl.items.forEach((it, n) => {
      const row = el('div', 'q');
      const info = el('div', 'info');
      info.append(el('div', '', `${n + 1}. ${it.title}`), el('div', 'muted', `${it.src === 'spotify' ? 'Spotify' : it.q ? 'Spotify → toca pelo YouTube' : 'YouTube'} · ${mmss(it.durationSec)}${it.by ? ' · ' + it.by : ''}`));
      const bt = (label, title, fn) => { const b = el('button', '', label); b.type = 'button'; b.title = title; b.onclick = fn; return b; };
      const k = keyOf(it);
      row.append(info, bt('▶', 'Tocar agora', () => call('pl:play-item', pl.id, k)), bt('▲', 'Subir', () => run('pl:move', pl.id, k, -1)), bt('▼', 'Descer', () => run('pl:move', pl.id, k, 1)), bt('✕', 'Remover', () => run('pl:remove-item', pl.id, k)));
      list.appendChild(row);
    });
    right.appendChild(list);
  }
  async function refresh() { await run('pl:get'); }
  api.on('playlists', s => { st = s; if (!st.playlists.some(p => p.id === sel)) sel = (st.playlists[0] || {}).id || ''; if (dlg.open) draw(); });
  $('pl-close').onclick = () => dlg.close();
  window.openPlaylists = async () => {
    await refresh();
    if (!$('pl-help').firstChild) { const b = el('button', 'help-btn', '? Como usar'); b.type = 'button'; b.dataset.help = 'playlists'; $('pl-help').appendChild(b); buildHelp(b); }
    if (!sel) sel = (st.settings && st.settings.active) || (st.playlists[0] || {}).id || '';
    draw();
    dlg.showModal();
  };
  $('btn-playlists').onclick = () => window.openPlaylists();
})();

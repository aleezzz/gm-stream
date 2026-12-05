// Clipes da live: botão, atalho, lista e configuração.
(() => {
  HELP.clips = {
    steps: [
      'Só dá para criar clipe com a live no ar. O aviso AO VIVO no topo mostra se a Twitch já reconhece a sua transmissão (atualiza a cada 30 segundos).',
      'Clique em Criar clipe, use o atalho de teclado (funciona mesmo com outro programa em primeiro plano) ou, se ativar, um moderador digita !clip no chat.',
      'O clipe pega os últimos segundos antes do clique, com a duração que você escolher. A Twitch leva alguns segundos para processar; o link aparece aqui e em Alertas.',
      'Clipes são públicos no seu canal. Para editar o título ou cortar, abra o clipe e use o painel de clipes da Twitch.'
    ],
    note: 'Na primeira vez depois desta atualização, em Configurações clique em Desconectar e depois em Conectar Twitch, para liberar a permissão de criar clipes. A Twitch limita a frequência: se pedir clipes muito seguidos, ela pode recusar.'
  };

  const dlg = $('clips-dlg');
  const when = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  // ---- Aviso "AO VIVO" ----
  api.on('live', s => {
    const p = $('st-live');
    p.textContent = s.live ? `AO VIVO${s.viewers != null && window.gmViewersShow !== false ? ' · ' + s.viewers : ''}` : 'Offline';
    p.className = 'pill' + (s.live ? ' live' : '');
    p.title = s.live ? (s.title || '') : 'Você não está ao vivo';
  });

  // ---- Criar clipe ----
  let busy = false;
  $('btn-clip').onclick = async () => {
    if (busy) return;
    busy = true;
    $('btn-clip').querySelector('.label').textContent = 'Criando...';
    const r = await call('clip:create');
    busy = false;
    $('btn-clip').querySelector('.label').textContent = 'Criar clipe';
    if (r.ok) {
      toast(r.data.ready ? 'Clipe criado! Veja em Clipes.' : 'Clipe criado, a Twitch ainda está processando. Veja em Clipes.', 'ok');
      if (dlg.open) loadList();
    }
  };

  // ---- Lista ----
  function renderList(list) {
    const box = $('clips-list');
    box.replaceChildren();
    if (!list.length) { box.appendChild(el('p', 'empty', 'Nenhum clipe ainda. Clique em Criar clipe durante a live.')); return; }
    list.forEach(c => {
      const row = el('div', 'q'), info = el('div', 'info');
      info.append(el('div', '', c.title || 'Clipe ' + c.id.slice(0, 12)), el('div', 'muted', `${when(c.at)} · ${c.duration || ''}s · ${c.source === 'chat' ? 'pedido por ' + c.by : c.source === 'atalho' ? 'atalho' : 'painel'}${c.ready ? '' : ' · processando'}`));
      const open = el('button', '', 'Abrir'); open.type = 'button'; open.onclick = () => call('open:url', c.url);
      const copy = el('button', '', 'Copiar'); copy.type = 'button';
      copy.onclick = () => navigator.clipboard.writeText(c.url).then(() => toast('Link copiado.', 'ok'));
      const check = el('button', '', 'Verificar'); check.type = 'button'; check.title = 'Conferir se a Twitch já terminou de criar o clipe';
      check.onclick = async () => { const x = await call('clip:recheck', c.id); if (x.ok) { renderList(x.data); toast('Clipe pronto!', 'ok'); } };
      const rm = el('button', '', '×'); rm.type = 'button'; rm.title = 'Tirar da lista (não apaga na Twitch)';
      rm.onclick = async () => { const x = await call('clips:remove', c.id); if (x.ok) renderList(x.data); };
      if (c.url) row.append(info, open, copy, rm); else { info.appendChild(el('div', c.failed ? 'bad' : 'muted', c.failed ? 'A Twitch não criou este clipe. Tire da lista e tente de novo em um minuto.' : 'Processando na Twitch... o link aparece sozinho.')); row.append(info, ...(c.failed ? [] : [check]), rm); }
      box.appendChild(row);
    });
  }
  async function loadList() { const r = await api.invoke('clips:get'); if (r.ok) renderList(r.data); }
  api.on('clips', renderList);

  // ---- Configuração (salva sozinha) ----
  async function loadSettings() {
    const { data } = await api.invoke('cfg:get');
    $('clip-duration').value = String(data.clipDuration || 30);
    $('clip-hotkey').value = data.clipHotkey || '';
    $('clip-announce').checked = !!data.clipAnnounce;
    $('clip-chatcmd').checked = !!data.clipChatCmd;
  }
  const save = () => call('cfg:set', {
    clipDuration: Number($('clip-duration').value), clipHotkey: $('clip-hotkey').value.trim(),
    clipAnnounce: $('clip-announce').checked, clipChatCmd: $('clip-chatcmd').checked
  });
  ['clip-duration', 'clip-hotkey', 'clip-announce', 'clip-chatcmd'].forEach(id => { $(id).onchange = save; });

  $('open-clips').onclick = async () => { await loadSettings(); await loadList(); dlg.showModal(); };
  $('clips-close').onclick = () => dlg.close();

  const helpBtn = el('button', 'help-btn', '? Como usar');
  helpBtn.type = 'button'; helpBtn.dataset.help = 'clips';
  $('clips-help').appendChild(helpBtn);
  buildHelp(helpBtn);

  api.invoke('live:get');
})();

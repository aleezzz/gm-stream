// Painel "Controle do OBS": trocar cena, iniciar/parar live e gravação, silenciar áudios. Configuração da conexão no diálogo.
(() => {
  HELP.obs = {
    steps: [
      'Use o OBS 28 ou mais novo (já traz o controle remoto). No OBS abra Ferramentas > Configurações do servidor WebSocket.',
      'Marque "Ativar servidor WebSocket". A porta padrão é 4455.',
      'Marque "Ativar autenticação" e defina uma senha (ou clique em Gerar senha). Clique em Aplicar e OK.',
      'Aqui no GM Stream: marque "Controlar o OBS pelo GM Stream", deixe o endereço 127.0.0.1 (OBS neste computador) e a porta 4455, cole a senha e clique em Salvar e conectar.',
      'Pronto: o painel mostra as cenas do OBS e os botões de live, gravação e áudio. Os mesmos comandos aparecem no Stream Deck e no bot do chat.'
    ],
    note: 'Se o OBS estiver em outro computador da sua casa, use o IP dele no lugar de 127.0.0.1 (e libere a porta 4455 no firewall dele). Para OBS antigo (27 ou menos) é preciso instalar o plugin obs-websocket 5.',
    links: [{ label: 'Site do OBS', url: 'https://obsproject.com/' }]
  };
  const body = $('obs-body'), dlg = $('obs-dlg'), dot = $('obs-dot');
  let V = { config: {}, state: {} };
  const hms = since => { const s = Math.max(0, Math.floor((Date.now() - since) / 1000)); return [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':'); };
  const btn = (text, fn, cls, title) => { const b = el('button', cls || '', text); b.type = 'button'; if (title) b.title = title; b.onclick = fn; return b; };
  const act = async (ch, ...a) => { const r = await call(ch, ...a); if (r.ok && typeof r.data === 'string') toast(r.data, 'info'); return r; };
  let liveBtn, recBtn;

  function draw() {
    const c = V.config, s = V.state;
    body.replaceChildren();
    dot.className = 'obs-dot' + (s.connected ? ' on' : '');
    dot.title = s.connected ? 'Conectado ao OBS ' + (s.version || '') : 'Desconectado';
    if (!c.enabled || !s.connected) {
      body.appendChild(el('p', 'muted', !c.enabled ? 'Controle do OBS desligado. Clique em Configurar para conectar ao OBS.' : (s.error || 'Conectando ao OBS...')));
      return;
    }
    const row = el('div', 'obs-row');
    liveBtn = btn('', async () => {
      if (V.state.streaming && !confirm('Encerrar a live no OBS agora?')) return;
      act('obs:stream');
    }, s.streaming ? 'danger' : 'primary');
    recBtn = btn('', () => { if (V.state.recording && !confirm('Parar a gravação no OBS?')) return; act('obs:record'); }, s.recording ? 'danger' : '');
    row.append(liveBtn, recBtn);
    if (s.recording) row.appendChild(btn(s.paused ? '▶ Retomar' : '⏸ Pausar', () => act('obs:pause'), '', 'Pausar ou retomar a gravação'));
    body.appendChild(row);
    if (s.audio.length) {
      const ar = el('div', 'obs-row');
      s.audio.forEach(a => ar.appendChild(btn((a.muted ? '🔇 ' : '🔊 ') + a.label + (a.muted ? ' (mudo)' : ''), () => act('obs:mute', a.key), a.muted ? 'danger' : '', 'Silenciar ou ligar')));
      body.appendChild(ar);
    }
    body.appendChild(el('div', 'obs-title', 'Cenas do OBS'));
    const grid = el('div', 'obs-scenes');
    s.scenes.forEach(n => grid.appendChild(btn(n, () => act('obs:scene', n), n === s.scene ? 'primary' : '')));
    if (!s.scenes.length) grid.appendChild(el('p', 'empty', 'O OBS não tem cenas.'));
    body.appendChild(grid);
    tick();
  }
  function tick() {   // atualiza só os textos dos botões (contador de tempo)
    const s = V.state;
    if (!liveBtn || !s.connected) return;
    liveBtn.textContent = s.streaming ? `■ Encerrar live  ${hms(s.streamSince)}` : '● Iniciar live';
    recBtn.textContent = s.recording ? `■ Parar gravação  ${hms(s.recSince)}${s.paused ? ' (pausada)' : ''}` : '⏺ Gravar';
  }
  setInterval(tick, 1000);

  const apply = v => { V = v; draw(); if (dlg.open) status(); };
  function status() {
    const s = V.state;
    $('obs-status').textContent = !V.config.enabled ? 'Desligado.' : s.connected ? `Conectado ao OBS ${s.version || ''}.` : (s.error || 'Conectando...');
    $('obs-status').className = s.connected ? 'ok' : 'muted';
  }
  api.on('obs', apply);
  call('obs:get').then(r => { if (r.ok) apply(r.data); });

  $('obs-config').onclick = () => {
    if (!$('obs-help').firstChild) { const b = el('button', 'help-btn', '? Como configurar o OBS'); b.type = 'button'; b.dataset.help = 'obs'; $('obs-help').appendChild(b); buildHelp(b); }
    $('obs-enabled').checked = !!V.config.enabled;
    $('obs-host').value = V.config.host || '127.0.0.1';
    $('obs-port').value = V.config.port || 4455;
    $('obs-pass').value = '';
    $('obs-pass').placeholder = V.config.hasPassword ? '(senha já salva — deixe em branco para manter)' : 'Senha';
    status();
    dlg.showModal();
  };
  $('obs-close').onclick = () => dlg.close();
  $('obs-save').onclick = async () => {
    const patch = { enabled: $('obs-enabled').checked, host: $('obs-host').value, port: $('obs-port').value };
    if ($('obs-pass').value !== '') patch.password = $('obs-pass').value;
    const r = await call('obs:set', patch);
    if (r.ok) { apply(r.data); toast(patch.enabled ? 'Conectando ao OBS...' : 'Controle do OBS desligado.', 'info'); }
  };
})();

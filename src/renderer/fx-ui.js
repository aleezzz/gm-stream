// Som e imagem: melhorar a voz (filtros do OBS + calibração), melhorar a câmera (cor e nitidez com prévia)
// e verificar as configurações da live.
(() => {
  HELP.fx = {
    steps: [
      'Voz: escolha o microfone, clique em Calibrar e fale normalmente por 10 segundos (como na live). O GM mede o seu volume e o barulho de fundo e acerta sozinho o ganho e o noise gate.',
      'Depois ajuste se quiser: mais ou menos remoção de ruído, volume, sensibilidade do noise gate, compressor e limitador. Clique em Aplicar no OBS.',
      'O medidor mostra o som como ele vai para a live. O ideal é a fala ficar na faixa verde (de -20 a -9 dB) e nunca chegar no vermelho.',
      'Câmera: escolha a câmera, clique num estilo pronto e ajuste. Cada mudança vai para o OBS na hora e aparece na prévia.',
      'Verificar a live confere resolução, FPS, taxa de bits, codificador, áudio e quadros perdidos com o recomendado para a Twitch.'
    ],
    note: 'Os filtros do GM aparecem no OBS com o nome começando por "GM ·" (clique com o botão direito na fonte > Filtros). "Remover filtros do GM" apaga só esses, sem mexer nos seus.'
  };
  const dlg = $('fx-dlg');
  let tab = 'voz', mic = '', cam = '', shotTimer = null, camTimer = null, cur = null;

  // ---- abas ----
  dlg.querySelectorAll('.fx-tabs button').forEach(b => {
    b.onclick = () => {
      tab = b.dataset.tab;
      dlg.querySelectorAll('.fx-tabs button').forEach(x => x.classList.toggle('on', x === b));
      dlg.querySelectorAll('.fx-tab').forEach(s => { s.hidden = s.dataset.tab !== tab; });
      api.invoke('fx:meter', tab === 'voz' ? mic : '');
      clearInterval(shotTimer); shotTimer = null;
      if (tab === 'cam') { loadCams(); startShots(); }
      if (tab === 'voz') loadMics();
    };
  });
  const offline = r => { const off = !r.ok && /Conecte o OBS/.test(r.error || ''); $('fx-off').hidden = !off; return off; };

  // ---- Voz ----
  const V = {
    get() { return { noise: $('fx-noise').value, gain: Number($('fx-gain').value), gate: $('fx-gate').checked, gateOpen: Number($('fx-gateopen').value), comp: $('fx-comp').value, limiter: $('fx-lim').checked }; },
    set(v) {
      $('fx-noise').value = v.noise; $('fx-gain').value = v.gain; $('fx-gate').checked = !!v.gate; $('fx-gateopen').value = v.gateOpen; $('fx-comp').value = v.comp; $('fx-lim').checked = !!v.limiter;
      labels();
    }
  };
  function labels() {
    $('fx-gain-v').textContent = `${Number($('fx-gain').value) > 0 ? '+' : ''}${$('fx-gain').value} dB`;
    $('fx-gate-v').textContent = `abre em ${$('fx-gateopen').value} dB`;
    $('fx-gateopen').disabled = !$('fx-gate').checked;
  }
  ['fx-gain', 'fx-gateopen', 'fx-gate'].forEach(id => { $(id).addEventListener('input', labels); });
  async function loadMics() {
    const r = await api.invoke('fx:audio-list');
    if (offline(r)) return;
    const sel = $('fx-mic');
    sel.replaceChildren();
    if (!r.ok || !r.data.length) { sel.appendChild(el('option', '', 'Nenhum microfone no OBS')); return; }
    r.data.forEach(i => { const o = el('option', '', i.mic ? `${i.name} (microfone principal)` : i.name); o.value = i.name; sel.appendChild(o); });
    if (!r.data.some(i => i.name === mic)) mic = r.data[0].name;
    sel.value = mic;
    await loadVoice();
  }
  async function loadVoice() {
    api.invoke('fx:meter', mic);
    const r = await api.invoke('fx:voice-get', mic);
    if (!r.ok) return;
    V.set(r.data.settings);
    $('fx-voice-st').textContent = r.data.applied ? `No OBS: ${r.data.filters.map(f => f.name + (f.on ? '' : ' (desligado)')).join(', ')}.` : 'Este microfone ainda não tem os filtros do GM.';
  }
  $('fx-mic').onchange = () => { mic = $('fx-mic').value; $('fx-cal-res').hidden = true; loadVoice(); };
  $('fx-voice-apply').onclick = async () => {
    const r = await call('fx:voice-set', mic, V.get());
    if (r.ok) { toast('Filtros de voz aplicados no OBS.', 'ok'); loadVoice(); }
  };
  $('fx-voice-rm').onclick = async () => {
    if (!confirm(`Remover os filtros do GM do microfone "${mic}"? Os seus filtros continuam.`)) return;
    const r = await call('fx:remove', mic);
    if (r.ok) { toast(`${r.data} filtros do GM removidos.`, 'ok'); loadVoice(); }
  };
  $('fx-cal').onclick = async () => {
    $('fx-cal').disabled = true; $('fx-cal-res').hidden = true;
    $('fx-cal-msg').textContent = 'Fale normalmente, como na live...';
    const r = await call('fx:calibrate', mic);
    $('fx-cal').disabled = false; $('fx-cal-msg').textContent = '';
    if (!r.ok) return;
    const d = r.data;
    V.set(d.settings);
    const box = $('fx-cal-res');
    box.replaceChildren(
      el('b', '', d.verdict === 'baixo' ? 'Seu microfone está bem baixo.' : d.verdict === 'alto' ? 'Seu microfone está alto demais.' : 'Pronto! Volume ajustado.'),
      el('div', 'muted', `Barulho de fundo: ${d.noise} dB · sua fala: ${d.speech} dB · ganho aplicado: ${d.gain > 0 ? '+' : ''}${d.gain} dB · noise gate abre em ${d.gateOpen} dB.`),
      el('div', 'muted', d.verdict === 'baixo' ? 'Aproxime o microfone da boca (um palmo) ou aumente o volume dele no Windows; o ganho compensou o que deu.' : d.verdict === 'alto' ? 'Diminua o volume do microfone no Windows (ou afaste um pouco) para não distorcer antes do OBS.' : 'Fale alto e baixo para conferir no medidor. Se cortar o começo das palavras, deixe o noise gate mais sensível.'));
    box.hidden = false;
    loadVoice();
  };
  api.on('fx:cal', d => { if (d.left) $('fx-cal-msg').textContent = `Fale normalmente... ${d.left} s`; });
  const pct = d => Math.max(0, Math.min(100, (d + 60) / 60 * 100));
  api.on('fx:level', d => {
    if (!dlg.open) return;
    $('fx-lvl').style.width = pct(d.mag) + '%';
    $('fx-peak').style.left = pct(d.peak) + '%';
    $('fx-db').textContent = d.peak > -95 ? `${Math.round(d.peak)} dB` : 'silêncio';
  });

  // ---- Câmera ----
  const KEYS = ['brightness', 'contrast', 'saturation', 'temp', 'sharp'];
  const camGet = () => Object.fromEntries(KEYS.map(k => [k, Number(dlg.querySelector(`input[data-k="${k}"]`).value)]));
  function camSet(c) {
    KEYS.forEach(k => { dlg.querySelector(`input[data-k="${k}"]`).value = c[k]; });
    camLabels();
  }
  function camLabels() {
    KEYS.forEach(k => {
      const v = Number(dlg.querySelector(`input[data-k="${k}"]`).value);
      dlg.querySelector(`[data-v="${k}"]`).textContent = k === 'temp' ? (v > 0 ? `+${v} (quente)` : v < 0 ? `${v} (frio)` : 'neutra') : k === 'sharp' ? v.toFixed(2) : `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
    });
  }
  function camPush() {   // manda ao OBS sem travar o arrastar
    camLabels();
    clearTimeout(camTimer);
    camTimer = setTimeout(() => { if (cam) api.invoke('fx:cam-set', cam, camGet()); }, 120);
  }
  KEYS.forEach(k => { dlg.querySelector(`input[data-k="${k}"]`).addEventListener('input', () => { dlg.querySelectorAll('.fx-presets button').forEach(b => b.classList.remove('on')); camPush(); }); });
  const PRESETS = {
    natural: { brightness: 0.02, contrast: 0.12, saturation: 0.1, temp: 0, sharp: 0.08 },
    quente: { brightness: 0.03, contrast: 0.12, saturation: 0.14, temp: 22, sharp: 0.08 },
    frio: { brightness: 0.02, contrast: 0.14, saturation: 0.05, temp: -20, sharp: 0.08 },
    vibrante: { brightness: 0.03, contrast: 0.22, saturation: 0.35, temp: 6, sharp: 0.1 }
  };
  dlg.querySelectorAll('.fx-presets button').forEach(b => {
    b.onclick = () => { camSet(PRESETS[b.dataset.p]); dlg.querySelectorAll('.fx-presets button').forEach(x => x.classList.toggle('on', x === b)); camPush(); };
  });
  async function loadCams() {
    const r = await api.invoke('fx:cam-list');
    if (offline(r)) return;
    const sel = $('fx-cam');
    sel.replaceChildren();
    if (!r.ok || !r.data.length) { sel.appendChild(el('option', '', 'Nenhuma câmera no OBS')); cam = ''; return; }
    r.data.forEach(i => { const o = el('option', '', i.name); o.value = i.name; sel.appendChild(o); });
    if (!r.data.some(i => i.name === cam)) cam = r.data[0].name;
    sel.value = cam;
    const c = await api.invoke('fx:cam-get', cam);
    if (c.ok) camSet(c.data.settings);
    loadFx();
  }
  $('fx-cam').onchange = async () => { cam = $('fx-cam').value; const c = await api.invoke('fx:cam-get', cam); if (c.ok) camSet(c.data.settings); loadFx(); };

  // ---- Efeitos (espelhar, formato, enquadrar, fundo) ----
  let fxTimer = null;
  const fxGet = () => ({ flipH: $('fx-flipH').checked, flipV: $('fx-flipV').checked, shape: $('fx-shape').value, zoom: Number($('fx-zoom').value), bg: $('fx-bg').value, bgStrength: Number($('fx-bgs').value) });
  function fxLabels() {
    $('fx-zoom-v').textContent = Number($('fx-zoom').value) ? `${$('fx-zoom').value}%` : 'sem zoom';
    $('fx-bgs-v').textContent = Math.round(Number($('fx-bgs').value) * 100) + '%';
    $('fx-bgs-row').hidden = $('fx-bg').value === 'none';
    const img = $('fx-shot');   // a prévia é a fonte sem a posição na cena: espelha aqui para combinar
    img.style.transform = `scale(${$('fx-flipH').checked ? -1 : 1}, ${$('fx-flipV').checked ? -1 : 1})`;
  }
  function fxNote(prov, warn) {
    const box = $('fx-bg-note'), bg = $('fx-bg').value;
    box.replaceChildren();
    const link = (t, u) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => call('open:url', u); return b; };
    if (bg === 'green') { box.append(el('span', 'muted', 'Para usar com um pano ou tela verde atrás de você. "Intensidade" ajusta quanto do verde sai.')); box.hidden = false; return; }
    if (bg === 'none') { box.hidden = true; return; }
    if (prov && prov.nvidia && bg === 'remove' || prov && prov.nvidiaBlur && bg === 'blur') box.append(el('span', 'ok', 'Usando o filtro da NVIDIA (placa RTX).'));
    else if (prov && prov.plugin) box.append(el('span', 'ok', 'Usando o plugin Background Removal.'));
    if ((warn || []).includes('nofilter') || (prov && prov.known && !prov.plugin && !(bg === 'remove' ? prov.nvidia : prov.nvidiaBlur))) {
      box.append(el('b', '', 'O OBS não tem um filtro de remover fundo instalado.'),
        el('span', 'muted', 'Remover o fundo sem tela verde precisa de um destes no OBS (feche o OBS, instale, abra de novo e escolha aqui outra vez):'),
        link('Plugin Background Removal (grátis, qualquer placa)', 'https://obsproject.com/forum/resources/background-removal-virtual-green-screen-low-light-enhance.1260/'),
        link('Efeitos de vídeo da NVIDIA (placas RTX)', 'https://www.nvidia.com/en-us/geforce/broadcasting/broadcast-sdk/resources/'));
    }
    box.hidden = !box.childElementCount;
  }
  async function loadFx() {
    if (!cam) return;
    const r = await api.invoke('fx:effects-get', cam);
    if (!r.ok) return;
    const f = r.data.fx;
    $('fx-flipH').checked = f.flipH; $('fx-flipV').checked = f.flipV; $('fx-shape').value = f.shape; $('fx-zoom').value = f.zoom; $('fx-bg').value = f.bg; $('fx-bgs').value = f.bgStrength;
    fxLabels(); fxNote(r.data.providers, []);
  }
  function fxPush() {
    fxLabels();
    clearTimeout(fxTimer);
    fxTimer = setTimeout(async () => {
      if (!cam) return;
      const r = await call('fx:effects-set', cam, fxGet());
      if (r.ok) fxNote(r.data.providers, r.data.warn);
    }, 300);
  }
  ['fx-flipH', 'fx-flipV', 'fx-shape', 'fx-bg'].forEach(id => $(id).addEventListener('change', fxPush));
  ['fx-zoom', 'fx-bgs'].forEach(id => $(id).addEventListener('input', fxPush));
  $('fx-cam-rm').onclick = async () => {
    if (!cam || !confirm(`Remover os filtros do GM da câmera "${cam}"?`)) return;
    const r = await call('fx:remove', cam);
    if (r.ok) { toast('Filtros da câmera removidos.', 'ok'); const c = await api.invoke('fx:cam-get', cam); if (c.ok) camSet(c.data.settings); }
  };
  function startShots() {
    clearInterval(shotTimer);
    let busy = false;
    shotTimer = setInterval(async () => {
      if (!dlg.open || tab !== 'cam' || !cam || busy) return;
      busy = true;
      const r = await api.invoke('fx:shot', cam);
      busy = false;
      if (r.ok && r.data) { $('fx-shot').src = r.data; $('fx-shot-msg').textContent = ''; }
      else $('fx-shot-msg').textContent = 'Sem imagem: a câmera está ligada e visível em alguma cena do OBS?';
    }, 400);
  }

  // ---- Verificar a live ----
  $('fx-check-run').onclick = async () => {
    const box = $('fx-check');
    box.replaceChildren(el('div', 'muted', 'Verificando...'));
    const r = await call('fx:check');
    box.replaceChildren();
    if (!r.ok) return;
    const IC = { ok: '✅', warn: '⚠️', bad: '❌', info: 'ℹ️' };
    r.data.forEach(i => { const row = el('div', 'fx-item ' + i.level); row.append(el('span', 'ic', IC[i.level] || '•'), el('b', '', i.title), el('span', 'muted', i.detail)); box.appendChild(row); });
    const bad = r.data.filter(i => i.level === 'bad').length, warn = r.data.filter(i => i.level === 'warn').length;
    toast(bad ? `${bad} problema(s) para resolver.` : warn ? `${warn} ponto(s) para melhorar.` : 'Tudo certo para a live!', bad ? 'error' : warn ? 'info' : 'ok');
  };

  // ---- abrir/fechar ----
  $('open-fx').onclick = async () => {
    dlg.showModal();
    if (tab === 'voz') loadMics(); else if (tab === 'cam') { loadCams(); startShots(); }
  };
  $('fx-close').onclick = () => dlg.close();
  dlg.addEventListener('close', () => { api.invoke('fx:meter', ''); clearInterval(shotTimer); shotTimer = null; });

  const helpBtn = el('button', 'help-btn', '? Como usar');
  helpBtn.type = 'button'; helpBtn.dataset.help = 'fx';
  $('fx-help').appendChild(helpBtn);
  buildHelp(helpBtn);
})();

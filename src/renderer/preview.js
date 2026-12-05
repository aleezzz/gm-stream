// Retorno do OBS: mostra em tempo real o que sai no OBS, usando a Câmera virtual do OBS como se fosse uma webcam.
(() => {
  HELP.preview = { steps: [
    'Opção 1: no OBS, clique em "Iniciar câmera virtual" e escolha ela na lista. Opção 2 (se a câmera não aparecer): no OBS, botão direito na prévia > Projetor em janela (Programa), e escolha essa janela na lista do GM.',
    'No GM, abra o painel em Painéis (personalizar layout) marcando "Retorno do OBS" e clique em Ligar.',
    'Se o vídeo não for o do OBS, escolha "OBS Virtual Camera" na lista do painel.'
  ], note: 'Só liga quando você clica. É vídeo em tempo real, sem som. O painel mostra a saída do OBS, então ele também aparece dentro dele se você capturar a tela do GM.' };
  const $ = id => document.getElementById(id), v = $('pv-video');
  if (!v) return;
  let stream = null, started = false;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, x) => { try { localStorage.setItem(k, x); } catch {} };
  const msg = t => { $('pv-msg').textContent = t || ''; };
  const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; v.srcObject = null; $('pv-dot').classList.remove('on'); $('pv-go').textContent = 'Ligar'; set('pv-on', ''); msg('Desligado.'); };
  // A lista mistura câmeras (Câmera virtual do OBS) e janelas abertas (ex.: o Projetor do OBS).
  async function devices(unlock) {
    if (unlock) { try { (await navigator.mediaDevices.getUserMedia({ video: true })).getTracks().forEach(t => t.stop()); } catch {} }
    const cams = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput');
    const r = await api.invoke('capture:windows').catch(() => null);
    const wins = (r && r.ok && r.data) || [];
    const sel = $('pv-dev'), keep = get('pv-device');
    sel.textContent = '';
    const og = (label, items) => { if (!items.length) return; const g = document.createElement('optgroup'); g.label = label; for (const [val, text] of items) { const o = document.createElement('option'); o.value = val; o.textContent = text; g.appendChild(o); } sel.appendChild(g); };
    og('Câmeras', cams.map(d => ['cam:' + d.deviceId, d.label || 'Câmera']));
    og('Janelas (ex.: Projetor do OBS)', wins.map(w => ['win:' + w.id + '|' + w.name, w.name]));
    const opts = [...sel.options];
    const pick = opts.find(o => (o.textContent) === keep) || opts.find(o => /obs virtual|virtual camera/i.test(o.textContent)) || opts.find(o => /projetor|projector/i.test(o.textContent)) || opts[0];
    if (pick) sel.value = pick.value;
    return { cams, wins, opts };
  }
  async function start() {
    try {
      msg('Conectando...');
      const { opts } = await devices(true);
      if (!opts.length) { msg('Nada para mostrar. Inicie a câmera virtual no OBS ou abra um Projetor em janela e clique em Atualizar.'); return; }
      const label = $('pv-dev').selectedOptions[0].textContent;
      if (!/obs virtual|virtual camera|projetor|projector/i.test(label) && !get('pv-device')) msg('Não achei a câmera virtual nem um Projetor do OBS. Abra no OBS: botão direito na prévia > Projetor em janela (Programa). Depois clique em Atualizar e escolha ele na lista.');
      if (stream) stream.getTracks().forEach(t => t.stop());
      const val = $('pv-dev').value;
      if (val.startsWith('win:')) {
        const id = val.slice(4).split('|')[0];
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxFrameRate: 30 } } });
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: val.slice(4) }, width: { ideal: 1280 }, frameRate: { ideal: 30 } } });
      }
      v.srcObject = stream; await v.play().catch(() => {});
      $('pv-dot').classList.add('on'); $('pv-go').textContent = 'Desligar'; set('pv-on', '1'); set('pv-device', label);
      stream.getVideoTracks()[0].onended = stop;
      if (/obs/i.test(label) || /projetor|projector/i.test(label)) msg('');
    } catch (e) { stop(); msg('Não consegui abrir: ' + (e.message || e.name) + '. Se for uma janela, confira se ela não está minimizada.'); }
  }
  navigator.mediaDevices.addEventListener && navigator.mediaDevices.addEventListener('devicechange', () => { devices(false).catch(() => {}); });
  const rf = document.createElement('button'); rf.type = 'button'; rf.textContent = 'Atualizar'; rf.title = 'Procurar as câmeras de novo';
  rf.onclick = async () => { const r = await devices(true).catch(() => null); msg(r ? 'Câmeras: ' + (r.cams.map(d => d.label || '(sem nome)').join(', ') || 'nenhuma') + '. Janelas encontradas: ' + r.wins.length + '.' : 'Não consegui listar.'); };
  $('pv-go').before(rf);
  $('pv-go').onclick = () => (stream ? stop() : start());
  $('pv-dev').onchange = () => { set('pv-device', $('pv-dev').selectedOptions[0].textContent); if (stream) start(); };
  const panel = document.querySelector('[data-panel="preview"]');
  new MutationObserver(() => { if (panel.classList.contains('hidden') || panel.hidden || getComputedStyle(panel).display === 'none') { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; v.srcObject = null; $('pv-dot').classList.remove('on'); $('pv-go').textContent = 'Ligar'; } } }).observe(panel, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  msg('Clique em Ligar. Antes, inicie a câmera virtual no OBS.');
  const buildHelpBtn = () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'help-btn'; b.textContent = '?'; b.title = 'Como usar'; b.dataset.help = 'preview'; $('pv-go').before(b); buildHelp(b); };
  buildHelpBtn();
})();

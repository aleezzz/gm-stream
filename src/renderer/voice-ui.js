// Comandos de voz: tela de configuração. O reconhecimento (Vosk, offline) roda numa janela escondida e isolada (src/voice).
// Fala-se a palavra-chave e o comando ("computador clipa"); cada comando executa uma ação do Stream Deck.
(() => {
  HELP.voice = {
    steps: [
      'Baixe o modelo de voz em português (uns 31 MB, só uma vez). Depois ligue os comandos de voz.',
      'Fale a palavra-chave e o comando juntos, com voz normal: "computador, clipe", "computador, marcador", "computador, cena jogando".',
      'Cada comando executa uma ação do Stream Deck: escolha a frase e a ação na lista. Com "Cenas por voz" ligado, "cena" + o nome de cada cena do GM já funciona.',
      'Use palavras comuns do português na palavra-chave e nos comandos (o reconhecedor só conhece palavras do dicionário). Se uma frase não funcionar, ligue o Teste livre e veja como o GM escreve o que você fala.',
      'Se ele disparar sem você querer, aumente a confiança mínima. Se ele não reconhecer, diminua um pouco e fale mais perto do microfone.'
    ],
    note: 'Tudo roda no seu computador: o áudio não vai para a internet. O microfone usado aqui é o do Windows (pode ser o mesmo do OBS).'
  };
  const dlg = $('voice-dlg');
  let conf = null, running = false, free = false;
  const log = [];

  // ---- status e o que foi ouvido (vem da janela escondida do reconhecedor, pelo main) ----
  function setStatus(text, kind) {
    $('voice-status').textContent = text;
    $('voice-status').className = 'voice-status ' + (kind || '');
    const nav = $('open-voice');
    nav.classList.toggle('listening', running && !free);
    nav.title = running && conf ? `Comandos de voz: ouvindo "${conf.wake}"` : 'Comandos de voz';
  }
  function heard(text, result, ok) {
    log.unshift({ t: new Date().toLocaleTimeString('pt-BR'), text, result, ok });
    log.length = Math.min(log.length, 12);
    $('voice-log').replaceChildren(...log.map(l => { const r = el('div', 'voice-row' + (l.ok ? ' ok' : '')); r.append(el('span', 'muted', l.t), el('b', '', l.text), el('span', 'muted', l.result)); return r; }));
  }
  api.on('voice:event', d => {
    if (!d) return;
    if (d.type === 'status') { running = !!d.running; free = !!d.free; setStatus(d.text, d.kind); }
    else if (d.type === 'partial') $('voice-partial').textContent = d.text || '';
    else if (d.type === 'heard') heard(d.text, d.result, d.ok);
    else if (d.type === 'missing') {   // palavras que o modelo não conhece
      $('voice-missing').textContent = d.words.length ? `O GM não conhece: ${d.words.map(w => `"${w}"`).join(', ')}. Troque por outra palavra (as frases com elas não vão funcionar).` : '';
      if (d.words.length) toast(`Comandos de voz: o GM não conhece ${d.words.map(w => `"${w}"`).join(', ')}.`, 'error');
    }
  });
  const engine = mode => api.invoke('voice:engine', mode);
  async function restart() { const r = await api.invoke('voice:get'); if (!r.ok) return; conf = r.data; await engine(free ? 'free' : conf.enabled ? 'on' : 'stop'); }

  // ---- tela ----
  let deck = [];
  async function loadDeck() { const r = await api.invoke('deck:list'); deck = r.ok ? r.data.groups : []; }
  function actionSelect(c) {
    const s = el('select');
    deck.forEach(g => { const og = document.createElement('optgroup'); og.label = g.name; g.items.forEach(i => { const o = el('option', '', i.label); o.value = i.path; o.dataset.param = i.param || ''; o.dataset.ph = i.placeholder || ''; og.appendChild(o); }); s.appendChild(og); });
    if (c.path && ![...s.querySelectorAll('option')].some(o => o.value === c.path)) { const o = el('option', '', c.label || c.path); o.value = c.path; s.appendChild(o); }
    s.value = c.path || '';
    return s;
  }
  function renderCmds() {
    const box = $('voice-cmds');
    box.replaceChildren();
    conf.commands.forEach((c, i) => {
      const row = el('div', 'voice-cmd');
      const ph = el('input'); ph.value = c.phrase; ph.placeholder = 'ex.: clipa'; ph.oninput = () => { c.phrase = ph.value; };
      const pre = el('span', 'muted', conf.wake + ' ');
      const sel = actionSelect(c);
      const val = el('input'); val.value = c.value || ''; val.oninput = () => { c.value = val.value; };
      const syncParam = () => { const o = sel.selectedOptions[0]; c.path = sel.value; c.label = o ? o.textContent : c.label; c.param = o ? o.dataset.param : ''; val.hidden = !c.param; val.placeholder = o ? o.dataset.ph : ''; };
      sel.onchange = syncParam; syncParam();
      const rm = el('button', 'mini', '×'); rm.type = 'button'; rm.title = 'Remover'; rm.onclick = () => { conf.commands.splice(i, 1); renderCmds(); };
      const say = el('div', 'voice-say'); say.append(pre, ph);
      row.append(say, sel, val, rm);
      box.appendChild(row);
    });
    const auto = $('voice-auto');
    auto.replaceChildren(...(conf.scenes ? conf.sceneCmds.map(c => el('span', 'pill', `${conf.wake} ${c.phrase}`)) : []));
  }
  async function fillMics() {
    const sel = $('voice-mic');
    sel.replaceChildren(el('option', '', 'Microfone padrão do Windows'));
    sel.firstChild.value = '';
    try {
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
      devs.forEach((d, i) => { const o = el('option', '', d.label || `Microfone ${i + 1}`); o.value = d.deviceId; sel.appendChild(o); });
    } catch {}
    sel.value = conf.mic || '';
  }
  function paintModel() {
    const m = conf.model;
    $('voice-model').textContent = m.ready ? `Modelo de voz em português instalado (${Math.round(m.size / 1048576)} MB).` : 'O modelo de voz ainda não foi baixado.';
    $('voice-dl').hidden = m.ready; $('voice-import').hidden = m.ready;
  }
  async function openDlg() {
    const r = await api.invoke('voice:get');
    if (!r.ok) return;
    conf = r.data;
    await loadDeck();
    $('voice-on').checked = conf.enabled; $('voice-wake').value = conf.wake; $('voice-conf').value = conf.conf; $('voice-beep').checked = conf.beep; $('voice-scenes').checked = conf.scenes;
    $('voice-conf-v').textContent = Math.round(conf.conf * 100) + '%';
    paintModel(); renderCmds(); fillMics();
    const st = await api.invoke('voice:state');
    if (st.ok && st.data) { running = !!st.data.running; free = !!st.data.free; setStatus(st.data.text, st.data.kind); }
    dlg.showModal();
  }
  $('voice-conf').oninput = () => { $('voice-conf-v').textContent = Math.round(Number($('voice-conf').value) * 100) + '%'; };
  $('voice-wake').oninput = () => { conf.wake = $('voice-wake').value; renderCmds(); };
  $('voice-scenes').onchange = () => { conf.scenes = $('voice-scenes').checked; renderCmds(); };
  $('voice-add').onclick = () => { conf.commands.push({ phrase: '', path: '/clipe', label: 'Criar clipe agora' }); renderCmds(); };
  async function save(silent) {
    $('voice-missing').textContent = '';
    const patch = { enabled: $('voice-on').checked, wake: $('voice-wake').value, mic: $('voice-mic').value, conf: Number($('voice-conf').value), beep: $('voice-beep').checked, scenes: $('voice-scenes').checked, commands: conf.commands.filter(c => c.phrase && c.path) };
    const r = await call('voice:set', patch);
    if (!r.ok) return;
    if (!silent) toast('Comandos de voz salvos.', 'ok');
    free = false; $('voice-free').checked = false;
    await restart();
    const g = await api.invoke('voice:get'); if (g.ok) { conf = g.data; renderCmds(); }
  }
  $('voice-save').onclick = () => save();
  $('voice-on').onchange = () => save(true);
  $('voice-free').onchange = async () => { free = $('voice-free').checked; await engine(free ? 'free' : conf.enabled ? 'on' : 'stop'); };
  $('voice-dl').onclick = async () => {
    $('voice-dl').disabled = true;
    const r = await call('voice:model-download');
    $('voice-dl').disabled = false;
    if (r.ok) { conf.model = r.data; paintModel(); toast('Modelo de voz instalado.', 'ok'); }
  };
  api.on('voice:dl', p => { if (dlg.open) $('voice-model').textContent = `Baixando o modelo de voz... ${p}%`; });
  $('voice-import').onclick = async () => { const r = await call('voice:model-import'); if (r.ok && r.data) { conf.model = r.data; paintModel(); toast('Modelo de voz instalado.', 'ok'); } };
  $('open-voice').onclick = openDlg;
  $('voice-close').onclick = () => dlg.close();
  dlg.addEventListener('close', () => { if (free) { free = false; $('voice-free').checked = false; restart(); } });

  const helpBtn = el('button', 'help-btn', '? Como usar');
  helpBtn.type = 'button'; helpBtn.dataset.help = 'voice';
  $('voice-help').appendChild(helpBtn);
  buildHelp(helpBtn);

})();

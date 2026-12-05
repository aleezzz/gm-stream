// Reconhecimento dos comandos de voz (roda na janela escondida voice.html).
(() => {
  let conf = null, model = null, rec = null, ctx = null, stream = null, node = null, src = null, free = false;
  const ev = d => window.voiceApi.event(d);
  // palavras da lista que não existem no dicionário do modelo (o servidor do GM faz o worker avisar: evento gmmissing)
  let missing = new Set(), missTimer = null;
  const onMissing = m => { if (!m || !m.word) return; missing.add(m.word); clearTimeout(missTimer); missTimer = setTimeout(() => ev({ type: 'missing', words: [...missing] }), 400); };
  const status = (text, kind) => ev({ type: 'status', text, kind: kind || '', running: !!ctx, free });
  const all = () => [...(conf.commands || []), ...(conf.sceneCmds || [])];
  function beep(ok) {
    if (!conf || !conf.beep || !ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = ok ? 880 : 300; g.gain.value = 0.08;
    o.connect(g); g.connect(ctx.destination);
    o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18); o.stop(ctx.currentTime + 0.2);
  }
  function makeRecognizer() {
    if (rec) { try { rec.remove(); } catch {} rec = null; }
    missing = new Set(); ev({ type: 'missing', words: [] });
    const grammar = free ? undefined : JSON.stringify([...new Set([...all().map(c => `${conf.wake} ${c.phrase}`), conf.wake, '[unk]'])]);
    rec = new model.KaldiRecognizer(ctx.sampleRate, grammar);
    rec.setWords(true);
    rec.on('result', m => onResult(m.result || {}));
    rec.on('partialresult', m => { const p = m.result && m.result.partial; if (p) ev({ type: 'partial', text: p }); });
  }
  async function onResult(res) {
    const text = String(res.text || '').trim();
    ev({ type: 'partial', text: '' });
    if (!text || text === '[unk]') return;
    if (free) return ev({ type: 'heard', text, result: 'teste livre' });
    const words = Array.isArray(res.result) ? res.result : [];
    const minConf = words.length ? Math.min(...words.map(w => w.conf)) : 0;
    if (!text.startsWith(conf.wake + ' ')) { if (text !== conf.wake) ev({ type: 'heard', text, result: 'sem a palavra-chave' }); return; }
    const cmd = all().find(c => c.phrase === text.slice(conf.wake.length + 1));
    if (!cmd) return;
    if (minConf < conf.conf) { beep(false); return ev({ type: 'heard', text, result: `não tive certeza (${Math.round(minConf * 100)}%)` }); }
    beep(true);
    const r = await window.voiceApi.run(cmd);
    ev({ type: 'heard', text, result: r.ok ? `${cmd.label}: ${r.data}` : 'erro: ' + r.error, ok: r.ok, toast: r.ok ? `🎤 ${cmd.label}: ${r.data}` : `🎤 ${cmd.label}: ${r.error}` });
  }
  function stop() {
    try { if (node) node.disconnect(); if (src) src.disconnect(); } catch {}
    if (stream) stream.getTracks().forEach(t => t.stop());
    if (ctx) ctx.close().catch(() => {});
    if (rec) { try { rec.remove(); } catch {} }
    node = src = stream = ctx = rec = null;
  }
  let gen = 0;   // cada início cancela o anterior (ligar a chave e salvar podem pedir dois inícios seguidos)
  async function start(mode) {
    const my = ++gen;
    stop();
    free = mode === 'free';
    let st = null, ac = null;
    const stale = () => { if (my === gen) return false; if (st) st.getTracks().forEach(t => t.stop()); if (ac) ac.close().catch(() => {}); return true; };
    try {
      const r = await window.voiceApi.config();
      if (stale()) return;
      if (!r.ok) throw new Error(r.error);
      conf = r.data;
      if (!conf.model.ready) return status('Baixe o modelo de voz para usar os comandos.', 'warn');
      status('Carregando o reconhecedor de voz...', '');
      if (!model) { model = await window.Vosk.createModel(conf.modelUrl); model.on('gmmissing', onMissing); }
      if (stale()) return;
      st = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: conf.mic ? { exact: conf.mic } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      if (stale()) return;
      ac = new AudioContext({ sampleRate: 16000 });   // o modelo trabalha em 16 kHz: o navegador já converte
      stream = st; ctx = ac;
      makeRecognizer();
      src = ctx.createMediaStreamSource(stream);
      node = ctx.createScriptProcessor(4096, 1, 1);
      const myRec = rec;
      // manda uma CÓPIA do bloco: o navegador reaproveita o mesmo buffer no bloco seguinte
      node.onaudioprocess = e => { try { if (rec && rec === myRec) rec.acceptWaveformFloat(e.inputBuffer.getChannelData(0).slice(), ctx.sampleRate); } catch {} };
      src.connect(node); node.connect(ctx.destination);
      status(free ? 'Teste livre: fale qualquer coisa e veja o que o GM entende.' : `Ouvindo. Fale "${conf.wake}" e o comando.`, 'on');
    } catch (e) {
      if (my !== gen) return;
      stop();
      const n = (e && (e.name || '')) + ' ' + (e && e.message || e);
      status(/Permission|NotAllowed/i.test(n) ? 'O Windows bloqueou o microfone para o GM (Configurações do Windows > Privacidade > Microfone).' : /NotFound|Overconstrained/i.test(n) ? 'Microfone não encontrado. Escolha outro na lista.' : 'Não deu para ligar: ' + (e && e.message || e), 'bad');
    }
  }
  window.voiceApi.onMode(m => { if (m === 'stop') { gen++; stop(); status('Comandos de voz desligados.', ''); } else start(m); });
  ev({ type: 'ready' });
})();

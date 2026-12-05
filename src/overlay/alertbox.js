// Desenho dos alertas do GM (follow, sub, re-sub...). O mesmo arquivo roda no overlay do OBS, na página /alertas e na prévia do GM.
// O host é uma área lógica de 1920x1080; posição e tamanho do alerta são em % dela, a fonte em pixels dessa área.
(function () {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  try { css.href = new URL('alertbox.css', document.currentScript.src).href; } catch { css.href = '/alertbox.css'; }
  document.head.appendChild(css);

  const MOVE = { fade: '', up: 'translateY(90px)', down: 'translateY(-90px)', left: 'translateX(-140px)', right: 'translateX(140px)', zoom: 'scale(.4)', bounce: 'scale(.3)' };
  function keyframes(anim, out) {
    if (anim === 'bounce' && !out) return [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.12)', offset: .55 }, { transform: 'scale(.94)', offset: .78 }, { opacity: 1, transform: 'scale(1)' }];
    const from = { opacity: 0, transform: MOVE[anim] || 'none' }, to = { opacity: 1, transform: 'none' };
    return out ? [to, from] : [from, to];
  }
  const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  function build(m) {
    const s = m.style || {};
    const themed = s.frame && s.frame !== 'none' && s.frame !== 'fundo' && window.GMFrames ? s.frame : '';
    const plainBg = s.frame === 'fundo' || (!themed && !!s.bg && (!s.frame || s.frame === 'none'));
    const box = document.createElement('div');
    box.className = 'gma-box ' + (s.layout === 'side' ? 'gma-side' : 'gma-top') + (s.shadow !== false ? ' gma-shadow' : '') + (plainBg ? ' gma-bg' : '');
    Object.assign(box.style, { left: s.x + '%', top: s.y + '%', width: s.w + '%', height: s.h + '%', fontFamily: `"${s.font || 'Segoe UI'}", "Segoe UI", sans-serif`, color: s.color || '#fff', fontSize: (s.size || 52) + 'px', fontWeight: s.bold === false ? '400' : '700' });
    if (plainBg) box.style.background = hexA(s.bgColor || '#16121f', (s.bgAlpha == null ? 70 : s.bgAlpha) / 100);
    if (m.image) {
      const wrap = document.createElement('div'); wrap.className = 'gma-media';
      const isVid = /\.(webm|mp4)(\?|$)/i.test(m.image);
      const md = document.createElement(isVid ? 'video' : 'img');
      md.src = m.image;
      if (isVid) { md.muted = true; md.autoplay = true; md.loop = true; md.playsInline = true; }
      wrap.appendChild(md); box.appendChild(wrap);
    }
    const tx = document.createElement('div'); tx.className = 'gma-text';
    const t = document.createElement('div'); t.className = 'gma-title';
    for (const p of m.title || []) {   // textContent: nome e mensagem do espectador nunca viram HTML
      const sp = document.createElement('span');
      if (p.u != null) { sp.className = 'gma-user'; sp.style.color = s.accent || '#a393ff'; sp.textContent = p.u; }
      else sp.textContent = p.t;
      t.appendChild(sp);
    }
    tx.appendChild(t);
    if (m.message) { const mm = document.createElement('div'); mm.className = 'gma-msg'; mm.style.color = s.msgColor || '#fff'; mm.textContent = m.message; tx.appendChild(mm); }
    // Caixa temática em volta do texto (frames.js): decorações fixas atrás/ao redor, o texto por cima.
    const fr = themed;
    if (fr) {
      const card = document.createElement('div'); card.className = 'gma-card gmf gmf-' + fr.replace(/[^\w-]/g, '');
      card.style.setProperty('--dz', String(Math.max(.5, Math.min(2.5, (Number(s.deco) || 100) / 100))));   // tamanho das decorações
      const deco = document.createElement('div'); deco.className = 'gmf-deco';
      deco.innerHTML = window.GMFrames.html(fr);   // só desenhos fixos do frames.js, nunca texto de espectador
      card.append(deco, tx);
      box.classList.add('gma-framed');
      box.appendChild(card);
    } else box.appendChild(tx);
    return box;
  }

  // ---- Voz com efeitos (Web Audio) ----
  let ctx = null;
  function audioCtx() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function impulse(c, sec) {
    const len = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    return b;
  }
  function chain(c, src, effect, vol) {
    const out = c.createGain(); out.gain.value = vol; out.connect(c.destination);
    const nodes = [out];
    if (effect === 'robot') {
      const rm = c.createGain(); rm.gain.value = 0;
      const osc = c.createOscillator(); osc.frequency.value = 50; osc.connect(rm.gain); osc.start();
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
      src.connect(hp); hp.connect(rm); rm.connect(out); nodes.push(rm, osc, hp);
      out.gain.value = vol * 1.6;
    } else if (effect === 'echo') {
      const dl = c.createDelay(1); dl.delayTime.value = 0.28;
      const fb = c.createGain(); fb.gain.value = 0.4;
      const wet = c.createGain(); wet.gain.value = 0.55;
      src.connect(out); src.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out); nodes.push(dl, fb, wet);
    } else if (effect === 'radio') {
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 450;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
      const sh = c.createWaveShaper(); const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 3); } sh.curve = cv;
      src.connect(hp); hp.connect(lp); lp.connect(sh); sh.connect(out); nodes.push(hp, lp, sh);
      out.gain.value = vol * 0.8;
    } else if (effect === 'cave') {
      const cv = c.createConvolver(); cv.buffer = impulse(c, 2.6);
      const wet = c.createGain(); wet.gain.value = 0.7;
      src.connect(out); src.connect(cv); cv.connect(wet); wet.connect(out); nodes.push(cv, wet);
    } else src.connect(out);
    return () => nodes.forEach(n => { try { if (n.stop) n.stop(); n.disconnect(); } catch {} });
  }
  // Toca a fala: tom (pitch) muda a velocidade junto, como num toca-discos; efeitos passam pelo Web Audio.
  function say(tts) {
    const au = new Audio();
    au.crossOrigin = 'anonymous';
    au.preservesPitch = false; au.mozPreservesPitch = false; au.webkitPreservesPitch = false;
    au.src = tts.url;
    au.playbackRate = Math.pow(2, (Number(tts.pitch) || 0) / 12);
    const vol = Math.max(0, Math.min(1, (tts.volume == null ? 90 : tts.volume) / 100));
    let undo = null;
    const fx = tts.effect && tts.effect !== 'none';
    const c = fx ? audioCtx() : null;
    if (c) {
      try { undo = chain(c, c.createMediaElementSource(au), tts.effect, vol); } catch { au.volume = vol; }
    } else au.volume = vol;
    au.play().catch(() => {});
    return { el: au, stop() { try { au.pause(); } catch {} if (undo) setTimeout(undo, 50); } };
  }
  async function fade(au, ms) {
    const v = au.volume;
    for (let i = 1; i <= 8; i++) { au.volume = Math.max(0, v * (1 - i / 8)); await new Promise(r => setTimeout(r, ms / 8)); }
    au.pause();
  }

  function create(host) {
    const layer = document.createElement('div'); layer.className = 'gma-layer';
    host.appendChild(layer);
    const live = new Map();
    function finish(id, quick) {
      const r = live.get(id);
      if (!r || r.closing) return;
      r.closing = true;
      r.timers.forEach(clearTimeout);
      if (r.sound) fade(r.sound, quick ? 200 : 400);
      if (r.voice) r.voice.stop();
      const a = r.box.animate(keyframes(r.anim, true), { duration: quick ? 200 : 450, easing: 'ease-in', fill: 'forwards' });
      a.onfinish = () => { r.box.remove(); live.delete(id); };
    }
    return {
      el: layer,
      play(m) {
        const box = build(m);
        layer.appendChild(box);
        const r = { box, anim: m.anim, timers: [], sound: null, voice: null };
        live.set(m.id, r);
        box.animate(keyframes(m.anim, false), { duration: m.anim === 'bounce' ? 750 : 500, easing: 'cubic-bezier(.2,.8,.2,1)' });
        if (m.sound) { const au = new Audio(m.sound); au.volume = Math.max(0, Math.min(1, (m.volume == null ? 70 : m.volume) / 100)); au.play().catch(() => {}); r.sound = au; }
        if (m.tts && m.tts.url) r.timers.push(setTimeout(() => { if (!r.closing) r.voice = say(m.tts); }, (Number(m.tts.delay) || 0) * 1000));
        r.timers.push(setTimeout(() => finish(m.id), (Number(m.duration) || 7) * 1000));
      },
      skip(id) { finish(id, true); },
      clear() { [...live.keys()].forEach(id => finish(id, true)); },
      preview(m) {   // prévia parada (sem som e sem sumir), para a tela de configuração
        layer.replaceChildren();
        if (m) layer.appendChild(build(m));
      }
    };
  }

  const api = { create, say };
  window.GMAlertBox = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

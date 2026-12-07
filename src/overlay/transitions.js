// Transições entre cenas do GM. O mesmo arquivo roda no overlay do OBS e na prévia da janela de transições.
// run(host, oldStage, newStage, t, onSwap) anima a troca: oldStage e newStage são camadas inteiras (1920x1080)
// e onSwap() é chamado no meio (momento em que a cena "troca" de verdade: bom para o OBS trocar câmera/capturas).
(function () {
  const TYPES = [
    ['cut', 'Corte seco'], ['fade', 'Esmaecer'], ['slide', 'Deslizar'], ['push', 'Empurrar'], ['zoom', 'Zoom'],
    ['blur', 'Desfocar'], ['circle', 'Círculo'], ['wipe', 'Cortina colorida'], ['bars', 'Faixas'], ['glitch', 'Glitch'],
    ['flash', 'Flash'], ['stinger', 'Vídeo (stinger)']
  ];
  const DEF = { type: 'fade', ms: 600, color: '#a393ff', color2: '#36d6ff', dir: 'left', video: '', cut: 50, sound: true, late: true };
  // tipos em que dá para mostrar a cena nova só no fim (a tela fica coberta ou esvazia no meio)
  const LATE = ['fade', 'flash', 'wipe', 'bars', 'glitch', 'stinger'];
  const hex = v => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : null);
  function norm(t) {
    t = t || {};
    return {
      type: TYPES.some(([k]) => k === t.type) ? t.type : DEF.type,
      ms: Math.round(Math.min(4000, Math.max(100, Number(t.ms) || DEF.ms))),
      color: hex(t.color) || DEF.color, color2: hex(t.color2) || DEF.color2,
      dir: ['left', 'right', 'up', 'down'].includes(t.dir) ? t.dir : DEF.dir,
      video: String(t.video || '').replace(/[\\/]/g, '').slice(0, 200),
      cut: Math.round(Math.min(90, Math.max(10, Number(t.cut) || DEF.cut))),
      sound: t.sound !== false,
      late: t.late !== false
    };
  }
  const VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };   // para onde a cena antiga vai
  const tr = (x, y) => `translate(${x * 100}%, ${y * 100}%)`;

  function run(host, oldStage, newStage, t, onSwap, videoUrl, mute) {
    t = norm(t);
    const ms = t.ms, anims = [], extra = [];
    let swapped = false, done = false, timers = [];
    // late: a cena nova fica escondida durante a transição e aparece inteira (camadas, câmera...) quando ela termina
    const late = t.late && LATE.includes(t.type);
    if (late) newStage.style.visibility = 'hidden';
    const swap = () => { if (swapped) return; swapped = true; oldStage.style.visibility = 'hidden'; if (!late) newStage.style.visibility = ''; if (onSwap) onSwap(); };
    const A = (el, kf, o) => { const a = el.animate(kf, { duration: ms, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards', ...(o || {}) }); anims.push(a); return a; };
    const later = (fn, at) => timers.push(setTimeout(fn, at));
    function finish() {
      if (done) return; done = true;
      timers.forEach(clearTimeout);
      swap();
      anims.forEach(a => { try { a.cancel(); } catch {} });
      extra.forEach(e => e.remove());
      newStage.style.visibility = ''; newStage.style.clipPath = '';
      if (late) oldStage.style.visibility = 'hidden';   // aparece na hora, sem esmaecer (esmaecer do preto parecia tela preta)
      Promise.resolve().then(() => { if (api.onDone) api.onDone(); });   // avisa depois que quem chamou já pôs o onDone
    }
    // onNear: avisa ~300 ms antes do fim, para o OBS já trazer a câmera junto (ele demora um pouco para aplicar)
    const api = { finish, onDone: null, onNear: null };
    const near = at => later(() => { if (api.onNear) api.onNear(); }, Math.max(0, at - 300));
    if (t.type !== 'stinger' && t.type !== 'cut') near(ms);
    const cover = (els, mid) => { newStage.style.visibility = 'hidden'; later(swap, mid); later(finish, ms + 30); els.forEach(e => { host.appendChild(e); extra.push(e); }); };
    const panel = (bg) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', inset: '-10% -30%', background: bg, zIndex: 99990, pointerEvents: 'none' }); return d; };

    switch (t.type) {
      case 'cut': finish(); break;
      case 'fade':
        A(oldStage, [{ opacity: 1 }, { opacity: 0 }]); if (!late) A(newStage, [{ opacity: 0 }, { opacity: 1 }]);
        later(() => { if (onSwap && !swapped) { swapped = true; onSwap(); } }, ms / 2); later(finish, ms + 30); break;
      case 'slide': case 'push': {
        const [x, y] = VEC[t.dir];
        A(newStage, [{ transform: tr(-x, -y) }, { transform: 'none' }]);
        if (t.type === 'push') A(oldStage, [{ transform: 'none' }, { transform: tr(x, y) }]);
        later(() => { if (onSwap && !swapped) { swapped = true; onSwap(); } }, ms / 2); later(finish, ms + 30); break;
      }
      case 'zoom':
        A(oldStage, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.35)', opacity: 0 }]);
        A(newStage, [{ transform: 'scale(.75)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }]);
        later(() => { if (onSwap && !swapped) { swapped = true; onSwap(); } }, ms / 2); later(finish, ms + 30); break;
      case 'blur':
        A(oldStage, [{ filter: 'blur(0)', opacity: 1 }, { filter: 'blur(24px)', opacity: 0 }]);
        A(newStage, [{ filter: 'blur(24px)', opacity: 0 }, { filter: 'blur(0)', opacity: 1 }]);
        later(() => { if (onSwap && !swapped) { swapped = true; onSwap(); } }, ms / 2); later(finish, ms + 30); break;
      case 'circle':
        A(newStage, [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }]);
        later(() => { if (onSwap && !swapped) { swapped = true; onSwap(); } }, ms / 2); later(finish, ms + 30); break;
      case 'flash': {
        const f = panel('#ffffff');
        A(f, [{ opacity: 0 }, { opacity: 1, offset: 0.45 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { easing: 'ease-in-out' });
        cover([f], ms / 2); break;
      }
      case 'wipe': {
        const [x, y] = VEC[t.dir];
        const p = panel(`linear-gradient(${x ? 90 : 180}deg, ${t.color}, ${t.color2})`);
        if (x) p.style.transform = 'skewX(-12deg)';
        A(p, [{ transform: `${tr(-x * 1.4, -y * 1.4)}${x ? ' skewX(-12deg)' : ''}` }, { transform: `translate(0,0)${x ? ' skewX(-12deg)' : ''}`, offset: 0.5 }, { transform: `${tr(x * 1.4, y * 1.4)}${x ? ' skewX(-12deg)' : ''}` }], { easing: 'cubic-bezier(.7,0,.3,1)' });
        cover([p], ms / 2); break;
      }
      case 'bars': {
        const [x, y] = VEC[t.dir], n = 6, list = [];
        for (let i = 0; i < n; i++) {
          const b = document.createElement('div');
          const along = x !== 0;   // barras horizontais andando para os lados
          Object.assign(b.style, { position: 'absolute', zIndex: 99990, pointerEvents: 'none', background: i % 2 ? t.color2 : t.color,
            left: along ? '-5%' : `${(i * 100) / n}%`, top: along ? `${(i * 100) / n}%` : '-5%', width: along ? '110%' : `${100 / n + 0.3}%`, height: along ? `${100 / n + 0.3}%` : '110%' });
          const delay = (i / n) * ms * 0.25;
          A(b, [{ transform: tr(-x * 1.1, -y * 1.1) }, { transform: 'translate(0,0)', offset: 0.5 }, { transform: tr(x * 1.1, y * 1.1) }], { duration: ms * 0.75, delay, easing: 'cubic-bezier(.7,0,.3,1)' });
          list.push(b);
        }
        newStage.style.visibility = 'hidden';
        list.forEach(e => { host.appendChild(e); extra.push(e); });
        later(swap, ms * 0.25 + ms * 0.375); later(finish, ms + 50); break;
      }
      case 'glitch': {
        const jit = [];
        for (let i = 0; i <= 10; i++) jit.push({ transform: `translate(${(Math.random() - 0.5) * 60}px, ${(Math.random() - 0.5) * 20}px)`, filter: `hue-rotate(${Math.round(Math.random() * 180)}deg) saturate(${1 + Math.random() * 3})`, offset: i / 10 });
        jit[10] = { transform: 'none', filter: 'none', offset: 1 };
        A(oldStage, jit, { easing: 'steps(10)' }); A(newStage, jit.map(k => ({ ...k })), { easing: 'steps(10)' });
        const scan = panel(`repeating-linear-gradient(0deg, ${t.color}55 0 6px, transparent 6px 14px)`);
        A(scan, [{ opacity: 0 }, { opacity: 0.9, offset: 0.4 }, { opacity: 0.9, offset: 0.6 }, { opacity: 0 }], { easing: 'steps(6)' });
        cover([scan], ms / 2); break;
      }
      case 'stinger': {
        if (!videoUrl) { t.type = 'fade'; return run(host, oldStage, newStage, t, onSwap); }
        const v = document.createElement('video');
        Object.assign(v.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover', zIndex: 99990, pointerEvents: 'none' });
        v.muted = !!mute || !t.sound; v.playsInline = true; v.src = videoUrl;
        newStage.style.visibility = 'hidden';
        host.appendChild(v); extra.push(v);
        const go = () => {
          const d = isFinite(v.duration) && v.duration > 0 ? v.duration * 1000 : ms;
          later(swap, d * t.cut / 100); near(d);
          later(finish, late ? Math.max(0, d - 40) : d + 60);   // cena nova: entra colada no fim do vídeo, sem buraco
        };
        v.onloadedmetadata = go;
        v.onended = () => finish();
        v.onerror = () => { swap(); later(finish, 50); };
        v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });   // sem permissão de som: toca mudo
        later(() => { if (!swapped && !(v.duration > 0)) { swap(); finish(); } }, 3000);   // vídeo não carregou
        break;
      }
    }
    return api;
  }
  const api = { TYPES, DEF, LATE, norm, run };
  if (typeof window !== 'undefined') window.GMTrans = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();

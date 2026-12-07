// Janela "Transições": escolhe o efeito, duração, direção, cores e vídeo stinger, com prévia ao vivo
// (o mesmo transitions.js do overlay do OBS anima a prévia).
(() => {
  if (!window.GMTrans) return;
  const T = window.GMTrans;
  const dlg = $('tr-dlg');
  let opt = null, scope = 'global', vals = { global: null, scene: null }, loop = null, cur = null, base = '';

  // prévia: duas "cenas" de exemplo trocando
  const prev = $('tr-prev');
  const host = el('div', 'host');
  prev.appendChild(host);
  let showing = 'a';
  const mk = k => { const d = el('div', 'stage ' + k, k === 'a' ? 'Jogando' : 'Conversando'); return d; };
  let stage = mk('a');
  host.appendChild(stage);
  function fit() { host.style.transform = `scale(${prev.clientWidth / 1920})`; }
  function play() {
    if (cur) { cur.finish(); cur = null; }
    fit();
    showing = showing === 'a' ? 'b' : 'a';
    const nu = mk(showing);
    host.appendChild(nu);
    const old = stage; stage = nu;
    const t = get();
    const url = t.type === 'stinger' && t.video ? `${base}/media/${encodeURIComponent(t.video)}` : '';
    cur = T.run(host, old, nu, t, null, url, true);
    cur.onDone = () => { old.remove(); cur = null; };
  }
  function restart() { clearInterval(loop); play(); loop = setInterval(play, Math.max(1600, get().ms + 1100)); }

  // ---- controles ----
  const types = $('tr-types');
  T.TYPES.forEach(([k, name]) => { const b = el('button', '', name); b.type = 'button'; b.dataset.t = k; b.onclick = () => { setType(k); restart(); }; types.appendChild(b); });
  function setType(k) {
    vals[scope] = { ...get(), type: k };
    types.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === k));
    dlg.querySelectorAll('[data-for]').forEach(e => { e.hidden = !e.dataset.for.split(' ').includes(k); });
    $('tr-ms').parentNode.hidden = k === 'cut' || k === 'stinger';
  }
  function get() {
    const v = vals[scope] || T.DEF;
    return T.norm({ ...v, ms: Number($('tr-ms').value), dir: $('tr-dir').value, color: $('tr-c1').value, color2: $('tr-c2').value, cut: Number($('tr-cut').value), sound: $('tr-sound').checked, late: $('tr-late').checked, video: v.video, type: v.type });
  }
  function fill(t) {
    t = T.norm(t);
    $('tr-ms').value = t.ms; $('tr-dir').value = t.dir; $('tr-c1').value = t.color; $('tr-c2').value = t.color2; $('tr-cut').value = t.cut; $('tr-sound').checked = t.sound; $('tr-late').checked = t.late;
    $('tr-video-name').textContent = t.video ? t.video.replace(/^\d+_/, '') : 'Nenhum vídeo';
    vals[scope] = t;
    setType(t.type);
    labels();
  }
  function labels() { $('tr-ms-v').textContent = (Number($('tr-ms').value) / 1000).toFixed(2).replace('.', ',') + ' s'; $('tr-cut-v').textContent = $('tr-cut').value + '%'; }
  ['tr-ms', 'tr-cut'].forEach(id => $(id).addEventListener('input', () => { labels(); vals[scope] = get(); }));
  ['tr-ms', 'tr-dir', 'tr-c1', 'tr-c2', 'tr-cut', 'tr-sound', 'tr-late'].forEach(id => $(id).addEventListener('change', () => { vals[scope] = get(); restart(); }));
  $('tr-video').onclick = async () => {
    const r = await call('media:pick', 'video');
    if (r.ok && r.data) { vals[scope] = { ...get(), video: r.data }; $('tr-video-name').textContent = r.data.replace(/^\d+_/, ''); restart(); }
  };
  $('tr-play').onclick = restart;

  // escopo: geral ou só esta cena
  function renderScope() {
    const box = $('tr-scope');
    box.replaceChildren();
    const b1 = el('button', scope === 'global' ? 'on' : '', 'Geral (todas as cenas)'); b1.type = 'button';
    b1.onclick = () => { vals[scope] = get(); scope = 'global'; renderScope(); fill(vals.global); restart(); };
    box.appendChild(b1);
    if (opt.scene) {
      const b2 = el('button', scope === 'scene' ? 'on' : '', `Só ao entrar em "${opt.scene.name}"`); b2.type = 'button';
      b2.onclick = () => { vals[scope] = get(); scope = 'scene'; if (!vals.scene) vals.scene = { ...vals.global }; renderScope(); fill(vals.scene); restart(); };
      box.appendChild(b2);
      if (scope === 'scene') {
        const rm = el('button', '', 'Usar a geral nesta cena'); rm.type = 'button';
        rm.onclick = () => { vals.scene = null; scope = 'global'; renderScope(); fill(vals.global); restart(); toast('Esta cena volta a usar a transição geral (clique em Salvar).', 'info'); };
        box.appendChild(rm);
      }
    }
  }

  window.gmTransDlg = {
    open(o) {
      opt = o; base = o.base || '';
      vals = { global: T.norm(o.global), scene: o.scene && o.scene.value ? T.norm(o.scene.value) : null };
      scope = o.scene && o.scene.value ? 'scene' : 'global';
      renderScope();
      fill(vals[scope] || vals.global);
      dlg.showModal();
      requestAnimationFrame(restart);
    }
  };
  $('tr-save').onclick = () => {
    vals[scope] = get();
    if (opt && opt.onSave) opt.onSave({ global: vals.global, scene: opt.scene ? vals.scene : undefined });
    dlg.close();
    toast('Transição salva. Ela aparece no OBS na próxima troca de cena.', 'ok');
  };
  $('tr-close').onclick = () => dlg.close();
  dlg.addEventListener('close', () => { clearInterval(loop); if (cur) { cur.finish(); cur = null; } });
  window.addEventListener('resize', () => { if (dlg.open) fit(); });
})();

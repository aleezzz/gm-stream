// Espectadores no GM: chip no topo (clique para esconder/mostrar) e endereço do overlay do OBS.
(() => {
  const chip = document.getElementById('st-viewers');
  if (!chip) return;
  let snap = null, show = true;
  const NAMES = { twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick' };
  const fmt = n => n.toLocaleString('pt-BR');
  function draw() {
    window.gmViewersShow = show;
    const live = snap && snap.total != null;
    chip.hidden = !live;
    if (!live) return;
    if (!show) { chip.textContent = 'Espectadores ocultos'; chip.title = 'Clique para mostrar quantas pessoas estão assistindo'; return; }
    chip.textContent = 'Assistindo: ' + fmt(snap.total);
    const parts = Object.keys(NAMES).map(k => snap[k] != null ? `${NAMES[k]}: ${fmt(snap[k])}` : (snap.errors && snap.errors[k] ? `${NAMES[k]}: indisponível (${snap.errors[k]})` : ''));
    chip.title = parts.filter(Boolean).join('\n') + '\n\nClique para esconder';
  }
  chip.onclick = async () => { show = !show; draw(); await call('cfg:set', { viewersShow: show }); api.invoke('live:get'); };   // redesenha também a pílula "AO VIVO"
  api.on('viewers', s => { snap = s; draw(); });
  (async () => {
    const r = await api.invoke('viewers:get');
    if (r.ok && r.data) { snap = r.data; show = r.data.show !== false; draw(); }
    const o = await api.invoke('overlay:info');
    if (o.ok && o.data) {
      const u = document.getElementById('viewers-url'); if (u) u.value = o.data.viewersUrl;
      const b = document.getElementById('copy-viewers-url'); if (b) b.onclick = async () => { try { await navigator.clipboard.writeText(u.value); toast('Endereço copiado.', 'ok'); } catch { u.select(); } };
    }
  })();
})();

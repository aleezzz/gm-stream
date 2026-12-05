// Painel "Playlists" da tela principal: clique numa playlist para tocar, ou numa música para tocar só ela.
(() => {
  let st = { playlists: [], settings: {} }, playing = null, open = '';
  const mmss = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const keyOf = i => `${i.src}:${i.id}`;
  const list = $('plp-list');
  const btn = (label, title, fn, cls) => { const b = el('button', cls || '', label); b.type = 'button'; b.title = title; b.onclick = e => { e.stopPropagation(); fn(); }; return b; };
  async function act(ch, ...a) { const r = await call(ch, ...a); if (r.ok && typeof r.data === 'string') toast(r.data, 'info'); return r; }

  function draw() {
    const s = st.settings || {};
    $('plp-auto').checked = !!s.autoplay;
    $('plp-shuffle').checked = s.shuffle !== false;
    list.replaceChildren();
    if (!st.playlists.length) {
      list.appendChild(el('p', 'empty', 'Nenhuma playlist ainda. Clique em Gerenciar para criar a primeira.'));
      return;
    }
    for (const pl of st.playlists) {
      const isActive = s.active === pl.id, isOpen = open === pl.id;
      const total = pl.items.reduce((a, i) => a + (i.durationSec || 0), 0);
      const card = el('div', 'plp-card' + (isActive ? ' active' : ''));
      const head = el('div', 'plp-head');
      head.tabIndex = 0;
      head.setAttribute('role', 'button');
      const info = el('div', 'info');
      info.append(el('div', 'plp-name', (isOpen ? '▾ ' : '▸ ') + pl.name), el('div', 'muted', `${pl.items.length} música(s) · ${mmss(total)}${isActive ? ' · ativa' : ''}`));
      head.append(info, btn('▶ Tocar', 'Tocar esta playlist agora', () => act('pl:play-list', pl.id), 'primary'));
      const toggle = () => { open = isOpen ? '' : pl.id; draw(); };
      head.onclick = toggle;
      head.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } };
      card.appendChild(head);
      if (isOpen) {
        const items = el('div', 'plp-items');
        if (!pl.items.length) items.appendChild(el('p', 'empty', 'Vazia. Use Gerenciar para adicionar músicas.'));
        pl.items.forEach((it, n) => {
          const k = keyOf(it), on = playing && keyOf(playing) === k;
          const row = el('div', 'plp-item' + (on ? ' now' : ''));
          row.title = 'Tocar esta música agora';
          row.append(el('span', 'n', on ? '♪' : String(n + 1)), el('span', 'plp-t', it.title), el('span', 'muted', mmss(it.durationSec)));
          row.onclick = () => act('pl:play-item', pl.id, k);
          items.appendChild(row);
        });
        card.appendChild(items);
      }
      list.appendChild(card);
    }
  }
  async function refresh() { const r = await call('pl:get'); if (r.ok && r.data) { st = r.data; if (!open && st.settings.active) open = st.settings.active; draw(); } }
  api.on('playlists', s => { st = s; draw(); });
  api.on('songs', s => { const k = s.current ? keyOf(s.current) : ''; const was = playing ? keyOf(playing) : ''; playing = s.current || null; if (k !== was) draw(); });
  $('plp-auto').onchange = e => call('pl:settings', { autoplay: e.target.checked });
  $('plp-shuffle').onchange = e => call('pl:settings', { shuffle: e.target.checked });
  $('plp-manage').onclick = () => window.openPlaylists && window.openPlaylists();
  refresh();
})();

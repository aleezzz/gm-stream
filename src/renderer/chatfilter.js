// Filtro do chat: escolher de quais plataformas mostrar mensagens, ver a conexão de cada uma e buscar por nome ou texto.
(() => {
  const PLATS = [['twitch', 'Twitch'], ['youtube', 'YouTube'], ['kick', 'Kick'], ['tiktok', 'TikTok']];
  const chat = $('chat'), chips = $('chat-chips'), find = $('chat-find');
  const store = { get() { try { return JSON.parse(localStorage.getItem('gm-chat-off') || '[]'); } catch { return []; } }, set(v) { try { localStorage.setItem('gm-chat-off', JSON.stringify(v)); } catch {} } };
  const off = new Set(store.get().filter(k => PLATS.some(p => p[0] === k)));
  const counts = {}, btns = {};
  const apply = () => { for (const [k] of PLATS) chat.classList.toggle('hide-' + k, off.has(k)); };
  for (const [k, label] of PLATS) {
    const b = el('button', 'chat-chip'); b.type = 'button';
    b.append(el('span', 'dot'), document.createTextNode(label), el('span', 'n', ''));
    b.title = 'Mostrar ou esconder as mensagens de ' + label;
    b.onclick = () => { off.has(k) ? off.delete(k) : off.add(k); b.classList.toggle('off', off.has(k)); apply(); store.set([...off]); chat.scrollTop = chat.scrollHeight; };
    b.classList.toggle('off', off.has(k));
    if (k !== 'twitch') b.hidden = true;   // as outras só aparecem quando configuradas
    chips.appendChild(b); btns[k] = b; counts[k] = 0;
  }
  apply();
  // conexão de cada plataforma (bolinha colorida) e quantas mensagens chegaram nesta sessão
  api.on('status', s => {
    for (const [k] of PLATS) {
      if (!s[k]) continue;
      if (k !== 'twitch') btns[k].hidden = s[k].state === 'off';
      btns[k].className = 'chat-chip ' + s[k].state + (off.has(k) ? ' off' : '');
      btns[k].title = (s[k].detail || s[k].state) + ' (clique para mostrar ou esconder)';
    }
  });
  const seen = new WeakSet();
  const q = () => find.value.trim().toLowerCase();
  const match = (row, t) => !t || (row.dataset.text || row.textContent).toLowerCase().includes(t);
  new MutationObserver(list => {
    const t = q();
    for (const mu of list) for (const row of mu.addedNodes) {
      if (!(row instanceof HTMLElement) || !row.classList.contains('msg') || seen.has(row)) continue;
      seen.add(row);
      const k = row.dataset.plat;
      if (k && k in counts) { counts[k]++; btns[k].lastChild.textContent = counts[k]; }
      if (!match(row, t)) row.classList.add('nf');
    }
  }).observe(chat, { childList: true });
  find.oninput = () => { const t = q(); chat.querySelectorAll('.msg').forEach(r => r.classList.toggle('nf', !match(r, t))); chat.scrollTop = chat.scrollHeight; };
})();

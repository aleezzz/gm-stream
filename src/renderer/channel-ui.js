// Painel Twitch: anúncios (rodar, agenda, adiar), título/categoria/tags, marcador, modos do chat,
// anúncio no chat, raid/shoutout, enquetes e palpites da Twitch.
(() => {
  HELP.channel = {
    steps: [
      'Anúncios: os botões rodam o anúncio na hora. A linha de baixo mostra quando a Twitch vai rodar o próximo anúncio automático; "Adiar 5 min" empurra esse anúncio (a Twitch dá alguns adiamentos, que recarregam com o tempo).',
      'Rodar um anúncio também libera um tempo sem anúncio de entrada (pre-roll) para quem chega na live.',
      'Título e categoria: escreva, busque a categoria e clique em Salvar na Twitch. "Salvar como modelo" guarda a combinação para trocar com um clique depois.',
      'Marcar momento cria um marcador no VOD (só com a live no ar). Criar clipe é o mesmo botão do menu.',
      'Modos do chat: o botão aceso está ligado. Moderação completa abre a janela com timeout, ban, VIP, mod etc.',
      'Enquetes e palpites aparecem no chat da Twitch. Nos palpites, feche as apostas quando quiser e depois clique no resultado certo para entregar os pontos.'
    ],
    note: 'Na primeira vez depois desta atualização, em Configurações clique em Desconectar e depois em Conectar Twitch, para liberar as permissões novas. Anúncios, enquetes e palpites são só para canais Afiliados ou Parceiros. Quase tudo aqui precisa da live no ar.'
  };

  const dlg = $('ch-dlg');
  const chDo = (action, p) => call('channel:do', action, p);
  const quiet = (action, p) => api.invoke('channel:do', action, p);   // atualizações automáticas: sem aviso de erro
  const hhmm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const left = ms => { const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`; };
  const btn = (text, cls, fn) => { const b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; };
  let ads = null, poll = null, pred = null, live = { live: false }, timers = [];

  // ---- Status da live ----
  api.on('live', s => { live = s || { live: false }; paintStatus(); });
  function paintStatus() {
    const p = $('ch-status');
    p.className = 'pill' + (live.live ? ' live' : '');
    const up = live.live && live.startedAt ? ' · ' + left(Date.now() - Date.parse(live.startedAt)) : '';
    p.textContent = live.live ? `AO VIVO${up}${live.viewers != null ? ' · ' + live.viewers + ' assistindo' : ''}` : 'Offline';
  }

  // ---- Anúncios ----
  document.querySelectorAll('.ch-ad').forEach(b => {
    b.onclick = async () => {
      document.querySelectorAll('.ch-ad').forEach(x => { x.disabled = true; });
      const r = await call('mod:do', 'commercial', { seconds: Number(b.dataset.ad) });
      if (r.ok) toast(r.data, 'ok');
      setTimeout(() => { document.querySelectorAll('.ch-ad').forEach(x => { x.disabled = false; }); loadAds(); }, 3000);
    };
  });
  async function loadAds() {
    const r = await quiet('ads');
    ads = r.ok ? r.data : { error: r.error };
    paintAds();
  }
  function paintAds() {
    const next = $('ch-next'), sub = $('ch-adsub'), sn = $('ch-snooze');
    next.classList.remove('soon');
    if (!ads) return;
    if (ads.error) {
      next.textContent = 'Agenda de anúncios indisponível';
      sub.textContent = /permiss|Conectar/i.test(ads.error) ? 'Falta permissão: em Configurações, Desconectar e Conectar Twitch.' : ads.error;
      sn.disabled = true; return;
    }
    const now = Date.now();
    if (ads.nextAt > now) {
      const ms = ads.nextAt - now;
      next.textContent = `Próximo anúncio automático em ${left(ms)} (${ads.duration || '?'} s, às ${hhmm(ads.nextAt)})`;
      if (ms < 120000) next.classList.add('soon');
    } else next.textContent = live.live ? 'Nenhum anúncio automático agendado agora' : 'Sem agenda de anúncios (a live está offline)';
    const bits = [];
    if (ads.lastAt) bits.push(`último anúncio às ${hhmm(ads.lastAt)}`);
    if (ads.prerollFree > 0) bits.push(`sem anúncio de entrada por ${left(ads.prerollFree * 1000)}`);
    bits.push(`adiamentos disponíveis: ${ads.snoozes}${ads.snoozes < 3 && ads.snoozeRefreshAt > now ? ` (mais um às ${hhmm(ads.snoozeRefreshAt)})` : ''}`);
    sub.textContent = bits.join(' · ');
    sn.disabled = !(ads.snoozes > 0 && ads.nextAt > now);
  }
  $('ch-snooze').onclick = async () => {
    const r = await chDo('snooze');
    if (r.ok) { toast(`Anúncio adiado${r.data.nextAt ? ' para ' + hhmm(r.data.nextAt) : ''}.`, 'ok'); loadAds(); }
  };
  $('ch-adrefresh').onclick = loadAds;

  // ---- Título, categoria e tags ----
  let game = null, gameTimer = null, presets = [];
  async function loadInfo() {
    const r = await quiet('info');
    if (!r.ok) { $('ch-game-cur').textContent = r.error; return; }
    $('ch-title').value = r.data.title;
    $('ch-tags').value = (r.data.tags || []).join(', ');
    game = r.data.gameId ? { id: r.data.gameId, name: r.data.gameName } : null;
    $('ch-game').value = '';
    paintGame();
  }
  function paintGame() { $('ch-game-cur').textContent = game ? `Categoria: ${game.name}` : 'Sem categoria escolhida'; }
  $('ch-game').oninput = () => {
    clearTimeout(gameTimer);
    const q = $('ch-game').value.trim();
    if (q.length < 2) { $('ch-games').hidden = true; return; }
    gameTimer = setTimeout(async () => {
      const r = await quiet('categories', { query: q });
      const box = $('ch-games');
      box.replaceChildren();
      if (!r.ok || !r.data.length) { box.appendChild(el('div', 'muted', r.ok ? 'Nada encontrado.' : r.error)); box.hidden = false; return; }
      r.data.forEach(g => {
        const b = btn('', 'ch-game', () => { game = { id: g.id, name: g.name }; box.hidden = true; $('ch-game').value = ''; paintGame(); });
        if (g.art) { const img = el('img'); img.src = g.art; img.alt = ''; b.appendChild(img); }
        b.appendChild(el('span', '', g.name));
        box.appendChild(b);
      });
      box.hidden = false;
    }, 350);
  };
  const tags = () => $('ch-tags').value.split(',').map(t => t.trim()).filter(Boolean);
  $('ch-save').onclick = async () => {
    const p = { title: $('ch-title').value, tags: tags() };
    if (game) p.gameId = game.id;
    const r = await chDo('update', p);
    if (r.ok) toast('Título, categoria e tags salvos na Twitch.', 'ok');
  };
  $('ch-reload').onclick = loadInfo;

  async function loadPresets() {
    const r = await api.invoke('channel:presets');
    presets = r.ok ? r.data : [];
    const sel = $('ch-preset');
    sel.replaceChildren(el('option', '', presets.length ? 'Modelos salvos...' : 'Nenhum modelo salvo ainda'));
    sel.firstChild.value = '';
    presets.forEach((x, i) => { const o = el('option', '', x.name); o.value = String(i); sel.appendChild(o); });
  }
  $('ch-preset-apply').onclick = () => {
    const x = presets[Number($('ch-preset').value)];
    if (!$('ch-preset').value || !x) return toast('Escolha um modelo na lista.', 'info');
    $('ch-title').value = x.title;
    $('ch-tags').value = (x.tags || []).join(', ');
    game = x.gameId ? { id: x.gameId, name: x.gameName } : game;
    paintGame();
    toast('Modelo carregado. Clique em Salvar na Twitch para aplicar.', 'info');
  };
  $('ch-preset-save').onclick = async () => {
    const title = $('ch-title').value.trim();
    if (!title) return toast('Escreva um título primeiro.', 'info');
    const name = (game ? game.name + ' · ' : '') + title.slice(0, 30);
    const list = [{ name, title, gameId: game ? game.id : '', gameName: game ? game.name : '', tags: tags() }, ...presets.filter(x => x.name !== name)];
    const r = await call('channel:presets', list);
    if (r.ok) { await loadPresets(); toast('Modelo salvo.', 'ok'); }
  };
  $('ch-preset-del').onclick = async () => {
    if (!$('ch-preset').value) return;
    const i = Number($('ch-preset').value);
    const r = await call('channel:presets', presets.filter((_, n) => n !== i));
    if (r.ok) loadPresets();
  };

  // ---- Ações rápidas ----
  $('ch-clip').onclick = () => $('btn-clip').click();
  $('ch-marker').onclick = async () => {
    const r = await chDo('marker', { description: $('ch-marker-txt').value.trim() });
    if (r.ok) { toast(r.data, 'ok'); $('ch-marker-txt').value = ''; }
  };
  let modes = {};
  const MODE = {
    slow: on => ({ slow_mode: on, ...(on ? { slow_mode_wait_time: 30 } : {}) }),
    followers: on => ({ follower_mode: on, ...(on ? { follower_mode_duration: 0 } : {}) }),
    subs: on => ({ subscriber_mode: on }),
    emote: on => ({ emote_mode: on }),
    unique: on => ({ unique_chat_mode: on })
  };
  async function loadModes() {
    const r = await api.invoke('mod:do', 'state');
    if (!r.ok) return;
    const s = r.data.settings || {};
    modes = { slow: !!s.slow_mode, followers: !!s.follower_mode, subs: !!s.subscriber_mode, emote: !!s.emote_mode, unique: !!s.unique_chat_mode, shield: !!r.data.shield };
    document.querySelectorAll('.ch-tg').forEach(b => b.classList.toggle('on', !!modes[b.dataset.mode]));
  }
  document.querySelectorAll('.ch-tg').forEach(b => {
    b.onclick = async () => {
      const k = b.dataset.mode, on = !modes[k];
      const r = k === 'shield' ? await call('mod:do', 'shield', { active: on }) : await call('mod:do', 'settings', { settings: MODE[k](on) });
      if (r.ok) toast(r.data, 'ok');
      loadModes();
    };
  });
  $('ch-ann-send').onclick = async () => {
    const r = await call('mod:do', 'announce', { message: $('ch-ann').value.trim(), color: $('ch-ann-color').value });
    if (r.ok) { toast(r.data, 'ok'); $('ch-ann').value = ''; }
  };
  const userAct = async (act, ask) => {
    const user = $('ch-user').value.trim().replace(/^@/, '');
    if (act !== 'unraid' && !user) return toast('Escreva o nome do canal.', 'info');
    if (ask && !confirm(ask.replace('{u}', user))) return;
    const r = await call('mod:do', act, { user });
    if (r.ok) toast(r.data, 'ok');
  };
  $('ch-raid').onclick = () => userAct('raid', 'Iniciar raid para {u}?');
  $('ch-unraid').onclick = () => userAct('unraid');
  $('ch-so').onclick = () => userAct('shoutout');
  $('ch-mod').onclick = () => { $('btn-mod').click(); };

  // ---- Campos de opções (enquete e palpite) ----
  function optField(box, max, ph) {
    if (box.children.length >= max) return toast(`No máximo ${max} opções.`, 'info');
    const row = el('div', 'row'), inp = el('input');
    inp.maxLength = 25; inp.placeholder = `${ph} ${box.children.length + 1}`;
    row.append(inp, btn('×', '', () => { if (box.children.length > 2) row.remove(); }));
    box.appendChild(row);
  }
  const opts = box => [...box.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean);
  const resetOpts = (box, ph) => { box.replaceChildren(); optField(box, 5, ph); optField(box, 5, ph); };
  resetOpts($('ch-poll-opts'), 'Opção');
  resetOpts($('ch-pred-opts'), 'Resultado');
  $('ch-poll-add').onclick = () => optField($('ch-poll-opts'), 5, 'Opção');
  $('ch-pred-add').onclick = () => optField($('ch-pred-opts'), 10, 'Resultado');

  function bar(label, value, total, extra, cls) {
    const b = el('div', 'ch-bar' + (cls ? ' ' + cls : '')), fill = el('div', 'fill'), lbl = el('div', 'lbl');
    fill.style.width = (total ? Math.round((value / total) * 100) : 0) + '%';
    lbl.append(el('span', '', label), el('b', '', extra));
    b.append(fill, lbl);
    return b;
  }

  // ---- Enquete ----
  async function loadPoll(auto) { const r = await quiet('poll'); poll = r.ok ? r.data : null; paintPoll(auto); }
  function paintPoll(auto) {
    const box = $('ch-poll-live');
    if (auto && box.matches(':hover')) return;   // não redesenha embaixo do mouse (o clique se perderia)
    box.replaceChildren();
    const active = poll && poll.status === 'ACTIVE';
    $('ch-poll-new').hidden = !!active;
    if (!poll || !['ACTIVE', 'COMPLETED', 'TERMINATED'].includes(poll.status)) return;
    const total = poll.choices.reduce((a, c) => a + c.votes, 0);
    const wrap = el('div', 'ch-live');
    const end = poll.startedAt + poll.duration * 1000;
    wrap.appendChild(el('div', 't', `${poll.title} · ${active ? 'termina em ' + left(end - Date.now()) : 'encerrada'} · ${total} ${total === 1 ? 'voto' : 'votos'}`));
    const max = Math.max(0, ...poll.choices.map(c => c.votes));
    poll.choices.forEach(c => wrap.appendChild(bar(c.title, c.votes, total, `${c.votes} (${total ? Math.round((c.votes / total) * 100) : 0}%)`, !active && c.votes === max && max > 0 ? 'win' : '')));
    if (active) {
      const row = el('div', 'row');
      row.append(btn('Encerrar agora', '', async () => { const r = await chDo('poll-end', { id: poll.id }); if (r.ok) { toast(r.data, 'ok'); loadPoll(); } }),
        btn('Encerrar e esconder', '', async () => { const r = await chDo('poll-end', { id: poll.id, hide: true }); if (r.ok) { toast(r.data, 'ok'); loadPoll(); } }));
      wrap.appendChild(row);
    }
    box.appendChild(wrap);
  }
  $('ch-poll-start').onclick = async () => {
    const r = await chDo('poll-start', { title: $('ch-poll-q').value, choices: opts($('ch-poll-opts')), duration: Number($('ch-poll-dur').value) });
    if (r.ok) { toast(r.data, 'ok'); $('ch-poll-q').value = ''; resetOpts($('ch-poll-opts'), 'Opção'); setTimeout(loadPoll, 1200); }
  };

  // ---- Palpites ----
  async function loadPred(auto) { const r = await quiet('prediction'); pred = r.ok ? r.data : null; paintPred(auto); }
  function paintPred(auto) {
    const box = $('ch-pred-live');
    if (auto && box.matches(':hover')) return;
    box.replaceChildren();
    const open = pred && (pred.status === 'ACTIVE' || pred.status === 'LOCKED');
    $('ch-pred-new').hidden = !!open;
    if (!pred) return;
    const users = pred.outcomes.reduce((a, o) => a + o.users, 0), pts = pred.outcomes.reduce((a, o) => a + o.points, 0);
    const wrap = el('div', 'ch-live');
    const status = { ACTIVE: 'apostas abertas', LOCKED: 'apostas fechadas: escolha o resultado', RESOLVED: 'resolvido', CANCELED: 'cancelado' }[pred.status] || pred.status;
    const lockAt = pred.createdAt + pred.window * 1000;
    wrap.appendChild(el('div', 't', `${pred.title} · ${status}${pred.status === 'ACTIVE' && lockAt > Date.now() ? ' (fecha em ' + left(lockAt - Date.now()) + ')' : ''} · ${users} ${users === 1 ? 'pessoa' : 'pessoas'}, ${pts.toLocaleString('pt-BR')} pontos`));
    pred.outcomes.forEach(o => {
      const b = bar(o.title, o.points, pts, `${o.users} · ${o.points.toLocaleString('pt-BR')} pts`, pred.winner === o.id ? 'win' : '');
      if (pred.status === 'LOCKED' || pred.status === 'ACTIVE') {
        b.querySelector('.lbl b').after(btn('Este ganhou', 'primary', async () => {
          if (!confirm(`Confirmar "${o.title}" como resultado certo? Os pontos vão para quem apostou nele.`)) return;
          const r = await chDo('prediction-resolve', { id: pred.id, outcomeId: o.id });
          if (r.ok) { toast(r.data, 'ok'); loadPred(); }
        }));
      }
      wrap.appendChild(b);
    });
    if (open) {
      const row = el('div', 'row');
      if (pred.status === 'ACTIVE') row.appendChild(btn('Fechar apostas', '', async () => { const r = await chDo('prediction-lock', { id: pred.id }); if (r.ok) { toast(r.data, 'ok'); loadPred(); } }));
      row.appendChild(btn('Cancelar (devolve os pontos)', 'danger', async () => {
        if (!confirm('Cancelar o palpite e devolver os pontos para todo mundo?')) return;
        const r = await chDo('prediction-cancel', { id: pred.id }); if (r.ok) { toast(r.data, 'ok'); loadPred(); }
      }));
      wrap.appendChild(row);
    }
    box.appendChild(wrap);
  }
  $('ch-pred-start').onclick = async () => {
    const r = await chDo('prediction-start', { title: $('ch-pred-q').value, outcomes: opts($('ch-pred-opts')), window: Number($('ch-pred-win').value) });
    if (r.ok) { toast(r.data, 'ok'); $('ch-pred-q').value = ''; resetOpts($('ch-pred-opts'), 'Resultado'); setTimeout(loadPred, 1200); }
  };

  // ---- Abrir / fechar e atualizações enquanto aberto ----
  function stop() { timers.forEach(clearInterval); timers = []; }
  async function open() {
    if (!dlg.open) dlg.showModal();
    paintStatus();
    api.invoke('live:get');
    await Promise.all([loadAds(), loadInfo(), loadPresets(), loadModes(), loadPoll(), loadPred()]);
    stop();
    let tick = 0;
    timers.push(setInterval(() => {
      tick++;
      paintStatus(); paintAds();
      const busy = (poll && poll.status === 'ACTIVE') || (pred && (pred.status === 'ACTIVE' || pred.status === 'LOCKED'));
      if (tick % (busy ? 3 : 30) === 0) { loadPoll(true); loadPred(true); }
      if (tick % 60 === 0) { loadAds(); loadModes(); }
    }, 1000));
  }
  $('open-channel').onclick = open;
  $('ch-close').onclick = () => dlg.close();
  dlg.addEventListener('close', stop);

  const helpBtn = el('button', 'help-btn', '? Como usar');
  helpBtn.type = 'button'; helpBtn.dataset.help = 'channel';
  $('ch-help').appendChild(helpBtn);
  buildHelp(helpBtn);
})();

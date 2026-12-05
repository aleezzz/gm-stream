// Resumo das lives: mostra o relatório de cada live (e a que está no ar), copia o texto e manda no Discord.
(() => {
  HELP.summary = {
    steps: [
      'Não precisa fazer nada: com a Twitch conectada, o GM percebe quando a live começa e vai contando tudo (seguidores, inscrições, subs presenteados, bits, raids, doações, mensagens do chat, espectadores, músicas e clipes).',
      'Quando a Twitch mostra a live como encerrada (cerca de 1 minuto depois de você parar a transmissão), o resumo fica pronto e aparece aqui. Com a opção marcada, ele abre sozinho.',
      'Se o GM fechar no meio da live, nada se perde: ao abrir de novo, ele continua a contagem da mesma live.',
      'Copiar texto deixa o resumo pronto para colar em qualquer lugar. Enviar ao Discord usa o mesmo webhook do aviso de live (Bot do GM > Discord).'
    ],
    note: 'Doações contam pelo Streamlabs, StreamElements, LivePix (com a conexão do LivePix ligada) e Super Chat do YouTube. Valores em moedas diferentes aparecem separados. Lives com menos de 3 minutos e sem nenhum evento não viram resumo. Os alertas de teste não entram na conta.'
  };

  const dlg = $('sum-dlg');
  let data = { history: [], current: null, channel: '' }, selected = '';

  const money = (amount, currency) => {
    if (currency && currency !== '?') { try { return amount.toLocaleString('pt-BR', { style: 'currency', currency }); } catch {} }
    return amount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? `${h}h${String(m % 60).padStart(2, '0')}` : `${m} min`; };
  const day = t => new Date(t).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const hour = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const n = x => Number(x || 0).toLocaleString('pt-BR');

  function tile(v, k, title) { const t = el('div', 'sum-tile'); t.append(el('div', 'v', String(v)), el('div', 'k', k)); if (title) t.title = title; return t; }
  function box(title, children) { const f = el('fieldset'); f.append(el('legend', '', title), ...children); return f; }
  function list(items) { const ol = el('ol', 'sum-list'); items.forEach(x => ol.appendChild(typeof x === 'string' ? el('li', '', x) : x)); return ol; }

  function render(r, live) {
    const body = $('sum-body');
    body.replaceChildren();
    if (!r) { body.appendChild(el('p', 'empty', 'Nenhum resumo ainda. O primeiro aparece aqui quando a próxima live acabar (com a Twitch conectada).')); return; }
    const head = el('div', 'sum-head');
    head.append(el('b', '', r.title || 'Live sem título'), el('span', 'muted', `${day(r.startedAt)} até ${hour(r.endedAt)}${r.games && r.games.length ? ' · ' + r.games.join(', ') : ''}${live ? ' · ainda no ar' : ''}`));
    body.appendChild(head);

    const totalMoney = r.money.length ? r.money.map(m => money(m.amount, m.currency)).join(' + ') : (r.donations ? n(r.donations) : '0');
    const tiles = el('div', 'sum-tiles');
    const plat = Object.entries(r.viewers.plat || {}).map(([p, v]) => `${p}: ${v}`).join(' · ');
    tiles.append(
      tile(dur(r.durationMs), 'no ar'),
      tile(n(r.viewers.peak), `pico de espectadores${r.viewers.peakAt ? ' (' + hour(r.viewers.peakAt) + ')' : ''}`, plat ? 'Pico por plataforma: ' + plat : ''),
      tile(n(r.viewers.avg), 'média de espectadores'),
      tile(n(r.follows), r.follows === 1 ? 'novo seguidor' : 'novos seguidores'),
      tile(n(r.subs + r.gifts), 'inscrições', `${r.subs} inscrições/renovações + ${r.gifts} presenteadas`),
      tile(totalMoney, `em doações (${n(r.donations)})`),
      tile(n(r.bits), 'bits'),
      tile(n(r.chat.total), `mensagens de ${n(r.chat.people)} pessoas`)
    );
    body.appendChild(tiles);

    const cols = el('div', 'sum-cols');
    const supporters = [];
    r.topDonors.forEach(t => supporters.push(`${t.user}: ${money(t.amount, t.currency)}`));
    r.topGifters.forEach(t => supporters.push(`${t.user}: ${t.n} ${t.n === 1 ? 'sub presenteado' : 'subs presenteados'}`));
    r.topBits.forEach(t => supporters.push(`${t.user}: ${n(t.n)} bits`));
    if (supporters.length) cols.appendChild(box('Quem mais apoiou', [list(supporters.slice(0, 8))]));
    if (r.chat.top.length) {
      const per = Object.entries(r.chat.plat).filter(([, v]) => v).map(([p, v]) => `${p}: ${n(v)}`).join(' · ');
      cols.appendChild(box('Mais ativos no chat', [list(r.chat.top.map(t => `${t.user}: ${n(t.n)} mensagens`)), ...(per ? [el('div', 'sum-names', per)] : [])]));
    }
    if (r.followers.length || r.subUsers.length) {
      const kids = [];
      if (r.followers.length) kids.push(el('div', '', `Seguidores (${r.follows})`), el('div', 'sum-names', r.followers.join(', ') + (r.follows > r.followers.length ? '...' : '')));
      if (r.subUsers.length) kids.push(el('div', '', `Inscrições (${r.subs})`), el('div', 'sum-names', r.subUsers.join(', ')));
      cols.appendChild(box('Novos na comunidade', kids));
    }
    if (r.raids.length) cols.appendChild(box('Raids recebidas', [list(r.raids.map(x => `${x.user}${x.viewers ? ` com ${x.viewers} pessoas` : ''}`))]));
    if (r.songs.length) {
      const sc = el('div', 'scroll'); sc.style.maxHeight = '180px';
      sc.appendChild(list(r.songs.map(s => `${s.title}${s.user ? ' (' + s.user + ')' : ''}`)));
      cols.appendChild(box(`Músicas tocadas (${r.songs.length})`, [sc]));
    }
    if (r.clips.length) {
      cols.appendChild(box(`Clipes (${r.clips.length})`, r.clips.map(u => {
        const row = el('div', 'q'), info = el('div', 'info', u);
        const open = el('button', '', 'Abrir'); open.type = 'button'; open.onclick = () => call('open:url', u);
        row.append(info, open); return row;
      })));
    }
    const extra = [];
    if (r.rewards) extra.push(`${n(r.rewards)} resgates de pontos`);
    if (r.mod) extra.push(`${n(r.mod)} ações de moderação`);
    if (r.titles && r.titles.length > 1) extra.push(`títulos usados: ${r.titles.join(' / ')}`);
    if (extra.length) cols.appendChild(box('Outros', [el('div', 'sum-names', extra.join(' · '))]));
    if (cols.childElementCount) body.appendChild(cols);
  }

  function fillPick() {
    const pick = $('sum-pick');
    pick.replaceChildren();
    data.history.forEach(h => {
      const o = el('option', '', `${day(h.startedAt)} · ${dur(h.durationMs)}${h.title ? ' · ' + h.title.slice(0, 50) : ''}`);
      o.value = h.id; pick.appendChild(o);
    });
    if (!data.history.some(h => h.id === selected)) selected = data.history.length ? data.history[0].id : '';
    pick.value = selected;
    $('sum-pick-row').hidden = data.history.length < 1;
    $('sum-actions').hidden = !selected;
  }

  function renderLive() {
    const box = $('sum-live');
    box.replaceChildren();
    const c = data.current;
    box.hidden = !c;
    if (!c) return;
    const info = el('div', 'info');
    info.append(el('b', '', 'Live em andamento'), el('div', 'muted', `${dur(c.durationMs)} no ar · ${n(c.follows)} seguidores · ${n(c.chat.total)} mensagens · pico de ${n(c.viewers.peak)} espectadores`));
    const see = el('button', '', 'Ver parcial'); see.type = 'button';
    see.onclick = () => { selected = ''; $('sum-pick').value = ''; render(c, true); $('sum-actions').hidden = true; };
    const end = el('button', '', 'Encerrar agora'); end.type = 'button';
    end.title = 'Fecha a contagem e gera o resumo sem esperar a Twitch mostrar a live como encerrada. Use quando já tiver terminado a transmissão.';
    end.onclick = async () => { const r = await call('summary:finish'); if (r.ok) { selected = r.data.id; await load(); toast('Resumo pronto.', 'ok'); } };
    box.append(info, see, end);
  }

  async function load() {
    const r = await api.invoke('summary:list');
    if (!r.ok) return;
    data = r.data;
    fillPick();
    renderLive();
    render(data.history.find(h => h.id === selected) || null, false);
  }

  $('sum-pick').onchange = () => { selected = $('sum-pick').value; $('sum-actions').hidden = !selected; render(data.history.find(h => h.id === selected) || null, false); };
  $('sum-copy').onclick = async () => { const r = await call('summary:text', selected); if (r.ok) navigator.clipboard.writeText(r.data).then(() => toast('Resumo copiado.', 'ok')); };
  $('sum-send').onclick = async () => { const r = await call('summary:discord', selected); if (r.ok) toast('Resumo enviado ao Discord.', 'ok'); };
  $('sum-del').onclick = async () => {
    if (!selected || !confirm('Apagar este resumo? Não dá para desfazer.')) return;
    const r = await call('summary:remove', selected);
    if (r.ok) { selected = ''; await load(); }
  };

  async function loadSettings() {
    const { data: c } = await api.invoke('cfg:get');
    $('sum-auto').checked = c.summaryAutoOpen !== false;
    $('sum-discord').checked = !!c.summaryDiscord;
  }
  const save = () => call('cfg:set', { summaryAutoOpen: $('sum-auto').checked, summaryDiscord: $('sum-discord').checked });
  $('sum-auto').onchange = save; $('sum-discord').onchange = save;

  async function open() { await loadSettings(); await load(); if (!dlg.open) dlg.showModal(); }
  $('open-summary').onclick = open;
  $('sum-close').onclick = () => dlg.close();

  api.on('summary:done', async rep => {
    selected = rep.id;
    toast(`A live acabou: ${dur(rep.durationMs)} no ar. O resumo está em Resumo das lives.`, 'ok');
    const { data: c } = await api.invoke('cfg:get');
    if (c && c.summaryAutoOpen !== false) open(); else if (dlg.open) load();
  });

  const helpBtn = el('button', 'help-btn', '? Como funciona');
  helpBtn.type = 'button'; helpBtn.dataset.help = 'summary';
  $('sum-help').appendChild(helpBtn);
  buildHelp(helpBtn);
})();

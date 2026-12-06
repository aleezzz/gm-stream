// Bot do GM: conta do bot, comandos personalizados, controle do GM pelo chat, mensagens automáticas, avisos e Discord.
(() => {
  const VARS = ['{user}', '{alvo}', '{musica}', '{proxima}', '{fila}', '{uptime}', '{titulo}', '{contagem}'];
  HELP.botconta = {
    steps: [
      'Crie uma conta nova na Twitch só para o bot (por exemplo "GMBot"). Se você já tem uma conta de bot, pode usar ela.',
      'Clique em "Conectar conta do bot". O navegador abre na página de autorização da Twitch.',
      'IMPORTANTE: entre na conta do BOT, não na sua. Se o navegador já está na sua conta, copie o endereço da página e abra numa janela anônima.',
      'Digite o código que aparece no GM Stream (se a Twitch pedir) e clique em Autorizar.',
      'Volte ao GM Stream: aparece "Conta do bot: nome (conectada)". Clique em "Tornar moderador" para o bot ter menos limites e enviar mensagens mais rápido.',
      'Clique em "Enviar mensagem de teste". Se a mensagem aparecer no chat com o nome do bot, está tudo certo. Depois marque "Bot ligado".'
    ],
    note: 'Se "Tornar moderador" der erro de permissão, vá em Configurações, desconecte a Twitch e conecte de novo. Também dá para dar mod pelo chat: /mod nomedobot.',
    links: [{ label: 'Criar conta na Twitch', url: 'https://www.twitch.tv/signup' }, { label: 'Moderadores no painel da Twitch', url: 'https://dashboard.twitch.tv/community/roles' }]
  };
  HELP.botcmd = {
    steps: [
      'Clique em "+ Novo comando", escreva o nome (sem o !) e a resposta que o bot vai mandar no chat.',
      'Escolha quem pode usar (todos, inscritos, VIPs, moderadores ou só você) e o tempo de espera entre usos, para não lotar o chat.',
      'Nas respostas dá para usar variáveis: o bot troca pelo valor na hora. Clique num botão abaixo para copiar e cole na resposta.',
      'Exemplo: nome "discord", resposta "Entre no nosso Discord, {user}: discord.gg/seulink". Quem digitar !discord recebe a resposta.',
      'Marque ou desmarque a caixinha da esquerda para ligar ou desligar um comando sem apagar.'
    ],
    note: '{user} = quem digitou · {alvo} = quem foi citado (!comando @fulano) · {musica} / {proxima} = música atual e próxima · {fila} = quantas na fila · {uptime} = tempo de live · {titulo} = título da live · {contagem} = quantas vezes o comando foi usado. Os comandos do song request (!sr, !pular, !fila...) já existem e não podem ser recriados.',
    copies: VARS.map(v => ({ label: v, value: v }))
  };
  HELP.botctl = {
    steps: [
      'Marque "Liberar controle pelo chat" e escolha quem pode usar: só moderadores (e você) ou só você.',
      'Depois é só digitar o comando no chat. Exemplos: !cena gameplay, !volume 40, !playlist on, !tocarplaylist rock, !lento 10, !pausar.',
      'O bot responde com o resultado, por exemplo "Cena: gameplay". Se faltar algo, ele mostra como usar.',
      'Desmarque na lista qualquer comando que você não quer liberar.',
      'O nome da cena ou da playlist precisa ser igual ao que aparece no GM Stream (maiúsculas e acentos não importam).'
    ],
    note: 'Comandos de modo (!subs, !emote, !seguidores, !shield, !lento) ligam e desligam: digite de novo para desfazer. Comandos de moderação do chat precisam das permissões da Twitch já liberadas na sua conexão.'
  };
  HELP.bottimer = {
    steps: [
      'Clique em "+ Nova mensagem" e escreva o aviso (por exemplo: "Siga o canal e entre no Discord: discord.gg/seulink").',
      'Escolha de quantos em quantos minutos ela pode sair (mínimo 5).',
      'Em "mín. msgs no chat" defina quantas mensagens o chat precisa ter tido desde o último aviso. Assim o bot não fala sozinho num chat parado.',
      'As mensagens só saem com a live no ar e com o bot ligado.'
    ],
    note: 'Dica: poucas mensagens, em intervalos de 15 a 30 minutos, incomodam menos.'
  };
  HELP.botevt = {
    steps: [
      'Marque os eventos que o bot deve agradecer no chat: follow, sub, subs presenteadas, bits e raid.',
      'Edite o texto de cada um. {user} é o nome de quem fez, {detalhe} é o que aconteceu (por exemplo "presenteou 5 sub(s)") e {mensagem} é o texto que a pessoa mandou junto.',
      'Os avisos saem pelo bot (ou pela sua conta, se o bot não estiver conectado).'
    ],
    note: 'Em lives com muitos follows seguidos o bot espera alguns segundos entre as mensagens para não ser limitado pela Twitch.'
  };
  HELP.botdiscord = {
    steps: [
      'Abra o Discord no computador, no servidor onde quer avisar.',
      'Passe o mouse no canal (por exemplo #avisos-live) e clique na engrenagem (Editar canal).',
      'Vá em Integrações > Webhooks > Novo webhook. Se quiser, mude o nome e a foto.',
      'Clique em "Copiar URL do webhook" e cole no campo "Link do webhook do Discord" aqui.',
      'Marque "Avisar no Discord quando a live começar" e clique em "Enviar aviso de teste": a mensagem deve aparecer no canal.',
      'Na mensagem use {canal}, {titulo}, {jogo} e {link}. Para marcar todos escreva @everyone.'
    ],
    note: 'Você precisa da permissão "Gerenciar webhooks" no servidor (o dono já tem). O aviso sai uma vez por transmissão, com o GM Stream aberto e conectado à Twitch.',
    links: [{ label: 'Abrir o Discord', url: 'https://discord.com/app' }, { label: 'Guia do Discord sobre webhooks', url: 'https://support.discord.com/hc/pt-br/articles/228383668' }],
    copies: [{ label: 'Copiar @everyone', value: '@everyone' }]
  };
  const dlg = $('bot-dlg'), body = $('bot-body');
  let V = null, model = null, webhook = '', saveT = null;
  const idle = () => { $('bot-state').textContent = ''; };

  function queueSave() {
    $('bot-state').textContent = 'Salvando...';
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      const r = await call('bot:set', { bot: model, discordWebhook: webhook });
      if (r.ok) { const keep = model; V = r.data; model = V.bot; mergeUses(keep); $('bot-state').textContent = 'Salvo ✓'; }
      else $('bot-state').textContent = '';
    }, 600);
  }
  const mergeUses = keep => { (model.commands || []).forEach(c => { const o = (keep.commands || []).find(x => x.id === c.id); if (o && o.uses != null) c.uses = c.uses || o.uses; }); };

  const field = (labelText, input, cls) => { const l = el('label', cls || ''); l.append(document.createTextNode(labelText), input); return l; };
  const inp = (val, ph, fn, type) => { const i = el('input'); i.type = type || 'text'; i.value = val; i.placeholder = ph || ''; i.oninput = () => fn(i.value); return i; };
  const num = (val, min, max, fn) => { const i = el('input'); i.type = 'number'; i.min = min; i.max = max; i.value = val; i.onchange = () => fn(Math.min(max, Math.max(min, Number(i.value) || min))); return i; };
  const chk = (val, text, fn) => { const l = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = !!val; c.onchange = () => fn(c.checked); l.append(c, document.createTextNode(' ' + text)); return l; };
  const sel = (opts, val, fn) => { const s = el('select'); opts.forEach(o => { const x = el('option', '', o.label); x.value = o.id; if (o.id === val) x.selected = true; s.appendChild(x); }); s.onchange = () => fn(s.value); return s; };
  const btn = (text, fn, cls) => { const b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; };
  const group = (title, hint, help, label) => {
    const f = el('fieldset'); f.appendChild(el('legend', '', title)); if (hint) f.appendChild(el('p', 'muted', hint));
    if (help) { const b = el('button', 'help-btn', label || '? Como obter'); b.type = 'button'; b.dataset.help = help; f.appendChild(b); buildHelp(b); }
    body.appendChild(f); return f;
  };
  const act = async (ch, okMsg) => { const r = await call(ch); if (r.ok) toast(typeof r.data === 'string' ? r.data : okMsg || 'Feito.', 'info'); return r; };

  function draw() {
    const keepScroll = dlg.scrollTop;
    body.replaceChildren();
    const P = V.perms, pre = V.prefix;

    // ---- Conta ----
    let g = group('Conta do bot', '', 'botconta', '? Como obter');
    const acc = V.account;
    g.appendChild(el('p', acc.connected ? 'ok' : 'muted', acc.connected ? `Conta do bot: ${acc.name} (conectada)` : 'Conta do bot não conectada: as mensagens saem pela sua conta.'));
    g.appendChild(chk(model.enabled, 'Bot ligado (comandos, mensagens automáticas e avisos)', v => { model.enabled = v; queueSave(); }));
    const row = el('div', 'row wrap');
    row.append(
      btn(acc.connected ? 'Trocar conta do bot' : 'Conectar conta do bot', async () => { const r = await call('bot:login'); if (r.ok) { V = r.data; draw(); toast('Conta do bot conectada!', 'info'); } }, acc.connected ? '' : 'primary'),
      ...(acc.connected ? [btn('Desconectar', async () => { const r = await call('bot:logout'); if (r.ok) { V = r.data; draw(); } }), btn('Tornar moderador', () => act('bot:mod'))] : []),
      btn('Enviar mensagem de teste', () => act('bot:test'))
    );
    g.appendChild(row);

    // ---- Ações na tela (triggers-ui.js) ----
    const tb = el('div'); body.appendChild(tb);
    if (window.gmTriggers) window.gmTriggers.render(tb);

    // ---- Comandos personalizados ----
    g = group('Comandos personalizados', `Quem digita ${pre}nome no chat recebe a resposta.`, 'botcmd', '? Como criar e variáveis');
    const list = el('div', 'bot-list');
    if (!model.commands.length) list.appendChild(el('p', 'empty', 'Nenhum comando ainda. Clique em "+ Novo comando".'));
    model.commands.forEach(c => {
      const r = el('div', 'bot-row cmd');
      const nm = inp(c.name, 'nome', v => { c.name = v; queueSave(); });
      nm.classList.add('bot-name');
      r.append(
        chk(c.enabled, '', v => { c.enabled = v; queueSave(); }),
        el('span', 'pre', pre), nm,
        inp(c.text, 'Resposta no chat', v => { c.text = v; queueSave(); }),
        sel(P, c.perm, v => { c.perm = v; queueSave(); }),
        field('espera (s)', num(c.cooldown, 0, 3600, v => { c.cooldown = v; queueSave(); }), 'bot-small'),
        btn('✕', () => { model.commands = model.commands.filter(x => x !== c); draw(); queueSave(); }, 'btn-mini')
      );
      r.lastChild.title = 'Remover comando';
      list.appendChild(r);
    });
    g.appendChild(list);
    g.appendChild(btn('+ Novo comando', () => { model.commands.push({ id: '', name: '', text: '', perm: 'todos', cooldown: 10, enabled: true }); draw(); }));

    // ---- Controle do GM ----
    g = group('Controle do GM pelo chat', 'Deixe moderadores (ou só você) controlarem o programa pelo chat. O bot responde com o resultado.', 'botctl', '? Como usar');
    const top = el('div', 'row wrap');
    top.append(chk(model.controls.enabled, 'Liberar controle pelo chat', v => { model.controls.enabled = v; queueSave(); }),
      field('Quem pode usar: ', sel(P.filter(p => p.id === 'mods' || p.id === 'streamer'), model.controls.perm, v => { model.controls.perm = v; queueSave(); })));
    g.appendChild(top);
    const grid = el('div', 'bot-ctl');
    V.controls.forEach(c => {
      const on = !model.controls.off.includes(c.name);
      const l = chk(on, '', v => { model.controls.off = v ? model.controls.off.filter(n => n !== c.name) : [...model.controls.off, c.name]; queueSave(); });
      const info = el('span', '');
      info.append(el('b', '', c.usage.replace(/^!/, pre)), document.createTextNode(' - ' + c.desc));
      l.appendChild(info);
      grid.appendChild(l);
    });
    g.appendChild(grid);

    // ---- Mensagens automáticas ----
    g = group('Mensagens automáticas', 'Enviadas só com a live no ar e só se o chat estiver ativo.', 'bottimer', '? Como configurar');
    const tl = el('div', 'bot-list');
    if (!model.timers.length) tl.appendChild(el('p', 'empty', 'Nenhuma mensagem automática.'));
    model.timers.forEach(t => {
      const r = el('div', 'bot-row tmr');
      r.append(
        chk(t.enabled, '', v => { t.enabled = v; queueSave(); }),
        inp(t.text, 'Mensagem (ex.: Siga o canal e entre no Discord!)', v => { t.text = v; queueSave(); }),
        field('a cada (min)', num(t.every, 5, 720, v => { t.every = v; queueSave(); }), 'bot-small'),
        field('mín. msgs no chat', num(t.lines, 0, 500, v => { t.lines = v; queueSave(); }), 'bot-small'),
        btn('✕', () => { model.timers = model.timers.filter(x => x !== t); draw(); queueSave(); }, 'btn-mini')
      );
      r.lastChild.title = 'Remover mensagem';
      tl.appendChild(r);
    });
    g.appendChild(tl);
    g.appendChild(btn('+ Nova mensagem', () => { model.timers.push({ id: '', text: '', every: 20, lines: 5, enabled: true }); draw(); }));

    // ---- Avisos de eventos ----
    g = group('Agradecimentos no chat', 'O bot agradece quando acontece algo na live.', 'botevt', '? Como configurar');
    V.eventKinds.forEach(k => {
      const ev = model.events[k.id];
      const r = el('div', 'bot-row evt');
      r.append(chk(ev.on, k.label, v => { ev.on = v; queueSave(); }), inp(ev.text, k.text, v => { ev.text = v; queueSave(); }));
      g.appendChild(r);
    });

    // ---- Discord ----
    g = group('Aviso de live no Discord', 'Quando a live começar, o GM manda a mensagem abaixo no canal do webhook (uma vez por transmissão).', 'botdiscord', '? Como obter o link do webhook');
    g.appendChild(chk(model.discord.enabled, 'Avisar no Discord quando a live começar', v => { model.discord.enabled = v; queueSave(); }));
    g.appendChild(field('Link do webhook do Discord', inp(webhook, 'https://discord.com/api/webhooks/...', v => { webhook = v.trim(); queueSave(); }, 'password'), 'bot-wide'));
    const ta = el('textarea'); ta.rows = 3; ta.value = model.discord.text; ta.oninput = () => { model.discord.text = ta.value; queueSave(); };
    g.appendChild(field('Mensagem (use {canal} {titulo} {jogo} {link}; @everyone funciona)', ta, 'bot-wide'));
    const last = V.discordLast ? new Date(V.discordLast).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    g.appendChild(el('p', webhook ? 'muted' : 'bad', !webhook ? 'Falta colar o link do webhook acima.' : !model.discord.enabled ? 'Desligado: marque a opção acima para avisar sozinho.' : (last ? `Último aviso automático: ${last}.` : 'Nenhum aviso automático enviado ainda.') + ' O aviso sai sozinho quando o GM Stream detectar uma live nova (confere a cada 30 segundos).'));
    const dr = el('div', 'row wrap');
    dr.append(btn('Enviar aviso de teste', async () => { clearTimeout(saveT); await call('bot:set', { bot: model, discordWebhook: webhook }); act('bot:discord-test'); }));
    g.appendChild(dr);
    dlg.scrollTop = keepScroll;
  }

  async function open() {
    const r = await call('bot:get');
    if (!r.ok) return;
    V = r.data; model = V.bot; webhook = V.discordWebhook || '';
    if (window.gmTriggers) window.gmTriggers.reset();   // camadas e cenas podem ter mudado desde a última vez
    idle(); draw();
    if (!dlg.open) dlg.showModal();
  }
  $('open-bot').onclick = open;
  $('bot-close').onclick = () => dlg.close();
  dlg.addEventListener('close', () => { clearTimeout(saveT); if (model) call('bot:set', { bot: model, discordWebhook: webhook }); if (window.gmTriggers) window.gmTriggers.flush(); });
})();

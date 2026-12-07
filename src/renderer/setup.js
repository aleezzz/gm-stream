// Guia de primeiros passos: pop-up com passo a passo, campos para preencher, links e prints da própria tela do GM.
(() => {
  const dlg = document.getElementById('setup-dlg');
  if (!dlg) return;
  const body = document.getElementById('setup-body'), dots = document.getElementById('setup-dots');
  const bPrev = document.getElementById('setup-prev'), bNext = document.getElementById('setup-next'), bSkip = document.getElementById('setup-skip');
  let cfg = {}, urls = {}, cur = 0;
  // onde a pessoa faz live (escolhido na etapa 2). Sem escolha ainda: Twitch, como sempre foi.
  const plats = () => (Array.isArray(cfg.livePlatforms) && cfg.livePlatforms.length ? cfg.livePlatforms : ['twitch']);
  const uses = p => plats().includes(p);
  const LIVE_OPTS = [['twitch', 'Twitch'], ['kick', 'Kick'], ['youtube', 'YouTube'], ['tiktok', 'TikTok']];

  const open = u => call('open:url', u).then(r => { if (!r.ok) toast(r.error || 'Não consegui abrir o link.'); });
  const copy = async (text, what = 'Copiado.') => { try { await navigator.clipboard.writeText(text); toast(what, 'ok'); } catch { toast('Não consegui copiar. Selecione e copie com Ctrl+C.'); } };
  const btn = (text, fn, cls) => { const b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; };
  const closeAnd = fn => { dlg.close(); setTimeout(fn, 150); };
  const pill = id => { const p = document.getElementById(id); return p ? p.className : ''; };

  // ---- blocos reutilizáveis ----
  const B = {
    p: t => el('p', '', t),
    note: t => el('p', 'muted setup-note', t),
    steps: items => { const ol = el('ol', 'setup-steps'); items.forEach(t => { const li = el('li'); li.innerHTML = ''; String(t).split(/(\*\*[^*]+\*\*)/).forEach(part => { if (/^\*\*[^*]+\*\*$/.test(part)) li.appendChild(el('b', '', part.slice(2, -2))); else li.appendChild(document.createTextNode(part)); }); ol.appendChild(li); }); return ol; },
    links: items => { const r = el('div', 'row wrap'); items.forEach(l => r.appendChild(btn(l.label + ' ↗', () => open(l.url)))); return r; },
    values: items => { const box = el('div', 'setup-values'); items.forEach(([k, v, copyable]) => { const row = el('div', 'setup-val'); row.append(el('span', 'k', k), el('code', '', v)); if (copyable) row.appendChild(btn('Copiar', () => copy(v))); box.appendChild(row); }); return box; },
    img: (src, alt, cap) => { const f = el('figure', 'setup-fig'); const i = el('img'); i.src = src; i.alt = alt; i.loading = 'lazy'; f.appendChild(i); if (cap) f.appendChild(el('figcaption', 'muted', cap)); return f; },
    fields: (items, saveText = 'Salvar') => {
      const box = el('div', 'setup-fields');
      const inputs = {};
      items.forEach(it => { const l = el('label', '', it.label); const i = el('input'); i.type = it.type || 'text'; i.placeholder = it.ph || ''; i.autocomplete = 'off'; i.value = cfg[it.key] || ''; inputs[it.key] = i; l.appendChild(i); box.appendChild(l); });
      box.appendChild(btn(saveText, async () => {
        const patch = {}; for (const k in inputs) patch[k] = inputs[k].value.trim();
        const r = await call('cfg:set', patch);
        if (r.ok) { Object.assign(cfg, patch); toast('Salvo.', 'ok'); } else toast(r.error || 'Não consegui salvar.');
      }, 'primary'));
      box.inputs = inputs; return box;
    },
    url: (label, key, size) => { const row = el('div', 'setup-url'); const v = urls[key] || ''; row.append(el('span', 'k', label), el('code', '', v || '(abra o GM completo para ver o endereço)'), el('span', 'muted', size || '')); if (v) row.appendChild(btn('Copiar', () => copy(v, 'Endereço copiado.'))); return row; },
    status: () => {
      const items = [['st-twitch', 'Twitch'], ['st-streamlabs', 'Streamlabs'], ['st-streamelements', 'StreamElements'], ['st-spotify', 'Spotify']];
      const r = el('div', 'row wrap setup-status');
      items.forEach(([id, n]) => { const on = /connected/.test(pill(id)) && !/disconnected/.test(pill(id)); r.appendChild(el('span', 'setup-chip ' + (on ? 'ok' : ''), (on ? '✓ ' : '○ ') + n)); });
      return r;
    }
  };

  // ---- etapas ----
  const STEPS = [
    { key: 'inicio', title: 'Bem-vinda ao GM Stream', build: () => [
      B.p('O GM Stream junta tudo da sua live em um lugar só: chat de várias plataformas, alertas, pedidos de música, clipes, controle do OBS e muito mais.'),
      B.p('Só a conexão com a plataforma onde você faz live é obrigatória (Twitch, Kick ou YouTube). O resto você liga quando quiser, e este guia mostra cada etapa com links e prints. Leva uns 5 minutos.'),
      B.img('img/setup-visao.png', 'Tela principal do GM Stream', 'A tela principal: 1 chat de todas as plataformas, 2 alertas (follows, subs, doações), 3 pedidos de música, 4 controle do OBS, 5 configurações.'),
      B.note('Dica: em qualquer janela do GM existe o botão "? Como usar" com a ajuda daquele assunto. Você pode reabrir este guia quando quiser em "Primeiros passos", no menu da esquerda.')
    ] },
    { key: 'onde', title: 'Onde você faz live?', tag: 'Obrigatório', build: () => {
      const box = el('div', 'setup-plats');
      LIVE_OPTS.forEach(([k, n]) => {
        const l = el('label', 'check setup-plat'), c = el('input'); c.type = 'checkbox'; c.checked = uses(k);
        c.onchange = async () => {
          const set = new Set(plats()); if (c.checked) set.add(k); else set.delete(k);
          const list = LIVE_OPTS.map(([x]) => x).filter(x => set.has(x));
          if (!list.length) { c.checked = true; toast('Escolha pelo menos uma plataforma.'); return; }
          // as escolhidas viram "essenciais": aparecem sempre no topo, verdes ou vermelhas
          const patch = { livePlatforms: list }; LIVE_OPTS.forEach(([x]) => { patch['ess_' + x] = list.includes(x); });
          const r = await call('cfg:set', patch); if (r.ok) { Object.assign(cfg, patch); render(); }
        };
        l.append(c, document.createTextNode(' ' + n)); box.appendChild(l);
      });
      return [
        B.p('Marque onde você faz suas lives. Pode marcar mais de uma. O guia mostra só os passos das plataformas marcadas.'),
        box,
        B.note('Sem Twitch, os comandos (!sr, !musica, Ações na tela...) e o bot funcionam pelo chat do Kick e do YouTube. Os alertas de sub, presente e Super Chat aparecem na tela. Doações chegam pelo Streamlabs, StreamElements ou LivePix. Clipes e pontos do canal são só da Twitch.')
      ];
    } },
    { key: 'twitch', when: () => uses('twitch'), title: 'Conectar a Twitch', tag: 'Obrigatório', build: () => [
      B.p('Esta é a única etapa obrigatória: ela liga o chat, os alertas e os clipes. A Twitch exige que você crie um "app" seu (é grátis e leva 2 minutos).'),
      B.steps([
        'Ative a verificação em duas etapas na sua conta da Twitch (a Twitch exige isso para criar apps).',
        'Abra o **Console de Desenvolvedores** e clique em **Register Your Application**.',
        'Preencha o formulário com os valores da caixa abaixo (dá para copiar cada um) e clique em **Create**.',
        'No app criado, clique em **Manage** e copie o **Client ID**.',
        'Cole o Client ID no campo e clique em **Conectar Twitch**. Vai abrir o navegador: digite o código que o GM mostrar e autorize com a conta da live.'
      ]),
      B.links([{ label: 'Ativar verificação em 2 etapas', url: 'https://www.twitch.tv/settings/security' }, { label: 'Console de Desenvolvedores', url: 'https://dev.twitch.tv/console/apps' }]),
      B.values([['Name', 'GM-SeuNome (precisa ser único)', false], ['OAuth Redirect URLs', 'http://localhost', true], ['Category', 'Application Integration', false], ['Client Type', 'Public', false]]),
      (() => { const f = B.fields([{ label: 'Client ID da Twitch', key: 'twitchClientId', ph: 'cole aqui o Client ID' }], 'Salvar Client ID');
        const go = btn('Conectar Twitch', async function () {
          const id = f.inputs.twitchClientId.value.trim();
          if (!id) { toast('Cole o Client ID primeiro.'); return; }
          this.disabled = true; await call('cfg:set', { twitchClientId: id }); cfg.twitchClientId = id;
          toast('Abrindo a Twitch... digite o código que vai aparecer aqui.', 'info');
          const r = await call('twitch:login'); this.disabled = false;
          if (r.ok) { toast('Twitch conectada!', 'ok'); render(); } else toast(r.error || 'Não consegui conectar.');
        }, 'primary');
        f.lastChild.replaceWith(go); return f; })(),
      B.status(),
      B.img('img/setup-twitch.png', 'Campo do Client ID nas Configurações', 'Fora deste guia, o mesmo campo fica em Configurações: 1 Client ID, 2 botão Conectar Twitch.')
    ] },
    { key: 'kick', when: () => uses('kick'), title: 'Conectar o Kick', tag: 'Obrigatório', build: () => {
      const f = B.fields([{ label: 'Seu canal no Kick', key: 'kickChannel', ph: 'seucanal (o que aparece em kick.com/seucanal)' }], 'Salvar canal');
      const app = B.fields([{ label: 'Client ID do app do Kick', key: 'kickClientId', ph: 'cole aqui' }, { label: 'Client Secret do app do Kick', key: 'kickClientSecret', ph: 'cole aqui', type: 'password' }], 'Salvar e conectar Kick');
      const save = app.lastChild;
      save.onclick = async function () {
        const patch = { kickClientId: app.inputs.kickClientId.value.trim(), kickClientSecret: app.inputs.kickClientSecret.value.trim() };
        if (!patch.kickClientId || !patch.kickClientSecret) { toast('Cole o Client ID e o Client Secret primeiro.'); return; }
        await call('cfg:set', patch); Object.assign(cfg, patch);
        const r = await call('kick:login'); if (r.ok) toast('Autorize no navegador que abriu. Depois volte aqui.', 'info');
      };
      const redirect = el('div');
      call('kick:view').then(r => { if (r.ok) redirect.appendChild(B.values([['Redirect URL', r.data.redirect, true]])); });
      return [
        B.p('1. Coloque o nome do seu canal: com isso o GM já mostra o chat do Kick e os alertas de sub e sub presenteado.'),
        f,
        B.p('2. Para os comandos e o bot responderem no chat do Kick, conecte a sua conta com um app do Kick (grátis, uns 2 minutos):'),
        B.steps([
          'Abra **Kick > Configurações > Developer** e clique em **Create new app** (se pedir, ative a verificação em duas etapas).',
          'Dê um nome ao app e, em **Redirect URL**, cole o endereço abaixo.',
          'Marque as permissões **user:read** e **chat:write** e salve.',
          'Copie o **Client ID** e o **Client Secret**, cole aqui e clique em **Salvar e conectar Kick**. Autorize com a conta do seu canal.'
        ]),
        B.links([{ label: 'Abrir Kick > Developer', url: 'https://kick.com/settings/developer' }]),
        redirect, app,
        B.note('Sem conectar a conta, o GM lê o chat do Kick e mostra os alertas, mas não responde lá. Follows do Kick ainda não chegam ao GM.')
      ];
    } },
    { key: 'youtube', when: () => uses('youtube'), title: 'Conectar o YouTube', tag: 'Obrigatório', build: () => [
      B.p('O jeito mais fácil é a aba **Live no YouTube** (menu da esquerda): você entra com a conta Google, o GM cria a live e liga o chat sozinho. Com essa conta conectada, os comandos e o bot também respondem no chat do YouTube.'),
      B.p('Para ver o chat de uma live criada fora do GM, preencha a chave de API e o link (veja "? Como obter" do YouTube em Configurações):'),
      B.fields([{ label: 'Chave de API (YouTube Data API v3)', key: 'youtubeApiKey', ph: 'cole aqui', type: 'password' }, { label: 'Link da live ou @canal', key: 'youtubeLive', ph: 'https://youtube.com/watch?v=... ou @seucanal' }]),
      (() => { const r = el('div', 'row wrap'); r.append(btn('Abrir "Live no YouTube"', () => closeAnd(() => document.getElementById('open-ytlive').click()), 'primary')); return r; })(),
      B.note('Super Chat, Super Sticker e novos membros aparecem como alertas na tela.')
    ] },
    { key: 'obs', title: 'Mostrar tudo na live (OBS)', tag: 'Opcional', build: () => [
      B.p('O GM cria "overlays": telas que aparecem na sua live pelo OBS. Para cada uma você adiciona uma fonte do tipo Navegador no OBS e cola o endereço.'),
      B.steps([
        'No OBS, na caixa **Fontes**, clique em **+** e escolha **Navegador**.',
        'Cole o endereço do overlay (botão Copiar abaixo) e coloque a largura e a altura indicadas.',
        'Pronto: o que você configurar no GM (cenas, recompensas, música) aparece na live.'
      ]),
      el('div', 'setup-urls', ''),
      B.img('img/setup-overlay.png', 'Endereço do overlay nas Recompensas', 'O endereço principal também fica na janela Recompensas: 1 endereço, 2 botão Copiar.'),
      B.p('Para o GM controlar o OBS (trocar cenas, iniciar a live, gravar), ligue a conexão por WebSocket:'),
      B.steps([
        'No OBS: menu **Ferramentas > Configurações do servidor WebSocket**. Marque **Ativar servidor WebSocket**, deixe a porta **4455** e, se quiser, defina uma senha.',
        'No GM, abra a conexão com o OBS (botão abaixo), marque **Controlar o OBS pelo GM Stream**, confira o endereço, a porta e a senha, e clique em **Salvar e conectar**.'
      ]),
      B.img('img/setup-obs.png', 'Janela de conexão com o OBS', '1 ligar, 2 endereço, 3 porta, 4 senha (se você criou), 5 salvar e conectar.'),
      el('div', 'row', ''),
    ], after: root => {
      const u = root.querySelector('.setup-urls');
      u.append(B.url('Tela principal (cenas e recompensas)', 'url', 'largura 1920 · altura 1080'), B.url('Música tocando', 'musicUrl', 'largura 520 · altura 150'), B.url('Alertas por link', 'alertsUrl', 'largura 1920 · altura 1080'), B.url('Contador de espectadores', 'viewersUrl', 'largura 400 · altura 100'));
      const row = root.lastElementChild; row.appendChild(btn('Abrir conexão com o OBS', () => closeAnd(() => document.getElementById('obs-config').click()), 'primary'));
    } },
    { key: 'musica', title: 'Pedidos de música', tag: 'Opcional', build: () => [
      B.p('Os espectadores pedem músicas no chat e elas tocam na sua live. O instalador já traz tudo para tocar músicas do YouTube.'),
      B.steps([
        'No chat, a pessoa escreve **!sr nome da música** (ou cola o link do YouTube/Spotify). Outros comandos: **!fila**, **!musica**, **!remover** e **!skip** (só moderadores).',
        'Para pedir com **pontos do canal**: abra **Configurações > Pedidos de música** e clique em **Criar recompensa "Song Request"**.',
        'Para pedir com **doação no LivePix**: em Configurações > Pedidos de música, siga o passo a passo do LivePix (também aceita "só por doação").',
        'Para mostrar a música no OBS, use o endereço "Música tocando" do passo anterior.'
      ]),
      B.note('Spotify é opcional: precisa de conta Premium e de um app seu (Configurações > Spotify > "? Como obter"). O YouTube funciona sem login.'),
      B.links([{ label: 'Painel de recompensas da Twitch', url: 'https://dashboard.twitch.tv/viewer-rewards/channel-points/rewards' }, { label: 'Dashboard do Spotify', url: 'https://developer.spotify.com/dashboard' }]),
      (() => { const r = el('div', 'row wrap'); r.appendChild(btn('Abrir Configurações', () => closeAnd(() => document.getElementById('open-settings').click()))); return r; })()
    ] },
    { key: 'doacao', title: 'Alertas de doação', tag: 'Opcional', build: () => [
      B.p('Follows, inscrições e bits já chegam direto da Twitch. Para as **doações** aparecerem nos alertas, conecte o Streamlabs e/ou o StreamElements.'),
      B.steps([
        '**Streamlabs:** entre com a conta da live, abra Settings > API Settings > aba **API Tokens** e copie o **Socket API Token**.',
        '**StreamElements:** abra o seu perfil/conta e copie o **JWT Token** (em "Show secrets").',
        'Cole o que você usa nos campos abaixo e clique em Salvar. A bolinha da plataforma fica verde no topo.'
      ]),
      B.links([{ label: 'Abrir API Settings do Streamlabs', url: 'https://streamlabs.com/dashboard#/settings/api-settings' }, { label: 'Abrir o StreamElements', url: 'https://streamelements.com/dashboard/account/channels' }]),
      B.fields([{ label: 'Streamlabs: Socket API Token', key: 'streamlabsToken', type: 'password' }, { label: 'StreamElements: JWT Token', key: 'streamelementsToken', type: 'password' }]),
      B.note('Esses tokens são como senhas: não compartilhe nem mostre na live.'),
      B.status()
    ] },
    { key: 'outras', when: () => !uses('kick') || !uses('tiktok'), title: 'Chat de outras plataformas', tag: 'Opcional', build: () => [
      B.p('Quer ver o chat do Kick, do TikTok e do YouTube na mesma tela? Preencha o que você usa. O GM mostra as mensagens e os comandos funcionam por lá também.'),
      B.fields([{ label: 'Seu canal no Kick', key: 'kickChannel', ph: 'seucanal' }, { label: 'Seu @ no TikTok', key: 'tiktokUser', ph: '@seuusuario' }]),
      B.note('O TikTok só conecta quando a sua live do TikTok está no ar. Se o Kick não conectar sozinho, veja o "? Como obter" dele em Configurações.'),
      B.p('**YouTube:** o jeito mais fácil é a aba **Live no YouTube** (menu da esquerda): ela cria a live pelo GM e liga o chat sozinha.'),
      (() => { const r = el('div', 'row wrap'); r.append(btn('Abrir "Live no YouTube"', () => closeAnd(() => document.getElementById('open-ytlive').click())), btn('Abrir Configurações', () => closeAnd(() => document.getElementById('open-settings').click()))); return r; })()
    ] },
    { key: 'menu', title: 'Conheça o menu', build: () => [
      B.p('O menu da esquerda leva a tudo. Passe o mouse (ou abra o menu pelo botão de três linhas) para ver os nomes:'),
      (() => { const g = el('div', 'setup-menu'); g.appendChild(B.img('img/setup-menu.png', 'Menu lateral aberto'));
        const l = el('ul', 'setup-legend'); [['Clipe', 'cria um clipe da live com um clique'], ['Clipes', 'lista dos clipes criados'], ['Stream Deck', 'atalhos e comandos para controlar o GM'], ['Estúdio de telas', 'cria telas de início, intervalo e fim para o OBS'], ['Sobre do canal', 'cria os painéis do Sobre da Twitch'], ['Live no YouTube', 'prepara e cria a live no YouTube'], ['Recompensas', 'recompensas com imagem e som'], ['Personalizar', 'cores e aparência'], ['Alertas por link', 'alertas de outros sites dentro do GM'], ['Bot do GM', 'respostas e comandos automáticos'], ['Painéis', 'fecha e reabre painéis da tela'], ['Editar layout', 'muda a posição e o tamanho dos painéis'], ['Configurações', 'todas as conexões e opções']].forEach(([a, b]) => { const li = el('li'); li.append(el('b', '', a), document.createTextNode(': ' + b)); l.appendChild(li); });
        g.appendChild(l); return g; })()
    ] },
    { key: 'fim', title: 'Tudo pronto', build: () => [
      B.p('Veja o que já está ligado. O que estiver pendente você pode fazer agora, ou depois pelo menu "Primeiros passos".'),
      (() => {
        const on = id => /connected/.test(pill(id)) && !/disconnected/.test(pill(id));
        const rows = [
          ...(uses('twitch') ? [['Twitch (obrigatório)', on('st-twitch'), 'twitch']] : []),
          ...(uses('kick') ? [['Kick (obrigatório)', !!cfg.kickChannel, 'kick'], ['Bot respondendo no Kick', !!cfg.kickUserId, 'kick']] : []),
          ...(uses('youtube') ? [['YouTube (obrigatório)', !!(cfg.ytRefresh || cfg.youtubeApiKey || cfg.ytChannel), 'youtube']] : []),
          ['Controle do OBS', !!document.querySelector('#obs-dot.on'), 'obs'],
          ['Streamlabs (doações)', on('st-streamlabs'), 'doacao'], ['StreamElements (doações)', on('st-streamelements'), 'doacao'],
          ...(!uses('kick') ? [['Chat do Kick', !!cfg.kickChannel, 'outras']] : []), ['Chat do TikTok', !!cfg.tiktokUser, 'outras']];
        const ul = el('ul', 'setup-check');
        rows.forEach(([n, ok, step]) => { const li = el('li', ok ? 'ok' : ''); li.append(el('span', 'ic', ok ? '✓' : '○'), el('span', '', n)); if (!ok) li.appendChild(btn('Fazer agora', () => goKey(step))); ul.appendChild(li); });
        return ul;
      })(),
      B.note('Se a plataforma onde você faz live ainda não estiver conectada, use "Fazer agora": sem ela o GM não mostra o chat nem os alertas.'),
      B.p('Qualquer dúvida, procure o botão "? Como usar" dentro de cada janela. Boa live! 💜')
    ] }
  ];

  // só as etapas das plataformas escolhidas
  const vis = () => STEPS.filter(st => !st.when || st.when());
  const go = i => { cur = Math.max(0, Math.min(vis().length - 1, i)); render(); };
  const goKey = k => { const i = vis().findIndex(st => st.key === k); go(i < 0 ? cur : i); };
  function render() {
    const STEPS = vis();
    if (cur > STEPS.length - 1) cur = STEPS.length - 1;
    const s = STEPS[cur];
    dots.textContent = '';
    STEPS.forEach((st, i) => { const d = el('button', 'setup-dot' + (i === cur ? ' on' : i < cur ? ' done' : ''), String(i + 1)); d.type = 'button'; d.title = st.title; d.onclick = () => go(i); dots.appendChild(d); });
    body.textContent = '';
    const h = el('div', 'setup-h'); h.appendChild(el('h3', '', s.title));
    if (s.tag) h.appendChild(el('span', 'setup-tag ' + (s.tag === 'Obrigatório' ? 'req' : ''), s.tag));
    body.appendChild(h);
    s.build().forEach(n => body.appendChild(n));
    if (s.after) s.after(body);
    body.scrollTop = 0;
    bPrev.hidden = cur === 0;
    bSkip.hidden = cur === 0 || cur === STEPS.length - 1;
    bNext.textContent = cur === STEPS.length - 1 ? 'Concluir' : cur === 0 ? 'Começar' : 'Próximo';
  }

  const finish = () => { call('cfg:set', { setupDone: true }); cfg.setupDone = true; };
  bPrev.onclick = () => go(cur - 1);
  bSkip.onclick = () => go(cur + 1);
  bNext.onclick = () => { if (cur === vis().length - 1) { finish(); dlg.close(); } else go(cur + 1); };
  document.getElementById('setup-close').onclick = () => { finish(); dlg.close(); };
  dlg.addEventListener('cancel', finish);

  async function load() {
    const r = await api.invoke('cfg:get'); if (r.ok && r.data) cfg = r.data;
    const o = await api.invoke('overlay:info'); if (o.ok && o.data) urls = o.data;
  }
  async function show(step = 0) { await load(); if (!dlg.open) dlg.showModal(); go(step); }
  document.getElementById('open-setup').onclick = () => show(0);
  window.gmSetup = { open: show };
  // Primeira vez: sem Client ID da Twitch e sem ter fechado o guia antes, abre sozinho.
  (async () => { await load(); if (!cfg.setupDone && !cfg.twitchClientId && !cfg.kickChannel && !cfg.youtubeLive && !cfg.ytRefresh) show(0); })();
})();

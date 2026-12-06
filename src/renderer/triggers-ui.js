// Ações na tela (dentro do Bot do GM): o público faz algo aparecer no OBS por um tempo,
// com um comando no chat (!qrcode) ou com um resgate de pontos do canal da Twitch.
(() => {
  HELP.triggers = {
    steps: [
      'Primeiro monte o que vai aparecer no Editor de cenas. Exemplo do QR code: em "Todas as cenas", adicione uma Imagem com o seu QR code, posicione e desmarque o quadradinho dela para ficar escondida.',
      'Aqui, clique em "+ Nova ação", dê um nome (ex.: QR code) e escreva o comando que o público vai digitar (ex.: qrcode, sem o !).',
      'Em "O que acontece", escolha "Mostrar uma camada" e selecione a camada do QR code. Defina por quantos segundos ela fica na tela.',
      'Escolha quem pode usar e o tempo de espera, para ninguém ficar repetindo sem parar. Moderadores e você não esperam.',
      'Quer que seja por pontos do canal? Clique em "Carregar recompensas" e escolha a recompensa. Pode usar só o comando, só o resgate, ou os dois.',
      'Clique em "Testar" para ver no OBS. Depois do tempo, tudo volta sozinho como estava.'
    ],
    note: 'Outras ideias: "Trocar para uma cena" (ex.: !dança mostra uma cena com um vídeo por 10 s e volta), "Imagem e som" (um susto, um meme, uma comemoração). Na resposta do chat use {user} (quem pediu) e {tempo} (segundos). Se o resgate for de uma recompensa criada fora do GM Stream, a Twitch não deixa o GM concluir: ela fica na fila de resgates para você concluir. Se der erro na ação, os pontos são devolvidos.'
  };
  const ACTIONS = [{ id: 'camada', label: 'Mostrar uma camada' }, { id: 'cena', label: 'Trocar para uma cena' }, { id: 'midia', label: 'Imagem e som' }];
  let V = null, model = null, rewards = null, host = null, saveT = null;
  const plain = f => String(f || '').replace(/^\d+_/, '');

  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      const r = await call('triggers:set', model);
      if (r.ok) { const keepIds = model.list.map(t => t.id); V = r.data; model = V.triggers; if (model.list.map(t => t.id).join() !== keepIds.join()) draw(); }
    }, 500);
  }
  const inp = (val, ph, fn) => { const i = el('input'); i.value = val || ''; i.placeholder = ph || ''; i.oninput = () => fn(i.value); return i; };
  const num = (val, min, max, fn) => { const i = el('input'); i.type = 'number'; i.min = min; i.max = max; i.value = val; i.onchange = () => { const v = Math.min(max, Math.max(min, Number(i.value) || min)); i.value = v; fn(v); }; return i; };
  const sel = (opts, val, fn, empty) => {
    const s = el('select');
    if (empty) { const o = el('option', '', empty); o.value = ''; s.appendChild(o); }
    opts.forEach(o => { const x = el('option', '', o.label); x.value = o.id; s.appendChild(x); });
    s.value = val || ''; s.onchange = () => fn(s.value); return s;
  };
  const chk = (val, text, fn) => { const l = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = !!val; c.onchange = () => fn(c.checked); l.append(c, document.createTextNode(text ? ' ' + text : '')); return l; };
  const btn = (text, fn, cls) => { const b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; };
  const lab = (text, input, cls) => { const l = el('label', cls || 'trg-f'); l.append(document.createTextNode(text), input); return l; };

  function card(t) {
    const c = el('div', 'trg-card' + (t.enabled ? '' : ' off'));
    const head = el('div', 'trg-head');
    const nm = inp(t.name, 'Nome (ex.: QR code)', v => { t.name = v; save(); }); nm.classList.add('trg-name');
    const del = btn('✕', () => { model.list = model.list.filter(x => x !== t); draw(); save(); }, 'btn-mini'); del.title = 'Apagar ação';
    head.append(chk(t.enabled, '', v => { t.enabled = v; c.classList.toggle('off', !v); save(); }), nm,
      el('span', 'muted trg-uses', t.uses ? `usada ${t.uses}x` : ''),
      btn('Testar', async () => { clearTimeout(saveT); await call('triggers:set', model); const r = await call('triggers:test', t.id); if (r.ok) toast('Ação enviada para o OBS.', 'info'); }), del);
    c.appendChild(head);

    const who = el('div', 'trg-row');
    const cmd = el('span', 'trg-cmd'); cmd.append(el('span', 'pre', V.prefix), inp(t.cmd, 'comando (ex.: qrcode)', v => { t.cmd = v.replace(/^[!\/.#]+/, '').trim().toLowerCase(); save(); }));
    who.append(lab('Comando no chat', cmd), lab('Quem pode', sel(V.perms, t.perm, v => { t.perm = v; save(); })),
      lab('Espera geral (s)', num(t.cooldown, 0, 3600, v => { t.cooldown = v; save(); }), 'trg-f small'),
      lab('Espera por pessoa (s)', num(t.userCooldown, 0, 3600, v => { t.userCooldown = v; save(); }), 'trg-f small'));
    c.appendChild(who);

    const rw = el('div', 'trg-row');
    const opts = (rewards || []).map(r => ({ id: r.id, label: `${r.title} (${r.cost} pts)` }));
    if (t.rewardId && !opts.some(o => o.id === t.rewardId)) opts.unshift({ id: t.rewardId, label: t.rewardTitle || 'Recompensa escolhida' });
    rw.append(lab('Resgate com pontos do canal', sel(opts, t.rewardId, v => { t.rewardId = v; const hit = (rewards || []).find(r => r.id === v); t.rewardTitle = hit ? hit.title : ''; save(); }, 'Nenhum (só pelo comando)')));
    if (!rewards) rw.appendChild(btn('Carregar recompensas', async () => { const r = await call('triggers:rewards'); if (r.ok) { rewards = r.data; draw(); } }));
    c.appendChild(rw);

    const what = el('div', 'trg-row');
    what.append(lab('O que acontece', sel(ACTIONS, t.action, v => { t.action = v; draw(); save(); })));
    if (t.action === 'camada') what.append(lab('Camada', sel(V.layers, t.layerId, v => { t.layerId = v; save(); }, V.layers.length ? 'Escolha a camada' : 'Crie a camada no Editor de cenas'), 'trg-f grow'));
    else if (t.action === 'cena') what.append(lab('Cena', sel(V.scenes, t.sceneId, v => { t.sceneId = v; save(); }, 'Escolha a cena'), 'trg-f grow'));
    what.append(lab(t.action === 'midia' ? 'Na tela por (s, até 60)' : 'Na tela por (s)', num(t.duration, 3, t.action === 'midia' ? 60 : 600, v => { t.duration = v; save(); }), 'trg-f small'));
    c.appendChild(what);
    if (t.action === 'midia') {
      const m = el('div', 'trg-row');
      const pick = (kind, key, label) => {
        const box = el('span', 'trg-file'), name = el('span', 'muted', plain(t[key]) || 'nenhum');
        box.append(btn(label, async () => { const r = await call('media:pick', kind); if (r.ok && r.data) { t[key] = r.data; name.textContent = plain(r.data); save(); } }), name);
        if (t[key]) box.appendChild(btn('✕', () => { t[key] = ''; name.textContent = 'nenhum'; save(); }, 'btn-mini'));
        return box;
      };
      m.append(pick('image', 'image', 'Imagem ou GIF'), pick('sound', 'sound', 'Som'),
        lab('Texto na tela ({user})', inp(t.text, 'ex.: {user} mandou um salve!', v => { t.text = v; save(); }), 'trg-f grow'),
        lab('Volume', num(t.volume, 0, 100, v => { t.volume = v; save(); }), 'trg-f small'));
      c.appendChild(m);
    }
    if (t.action === 'camada') c.appendChild(el('p', 'muted trg-tip', 'Dica: deixe a camada escondida no Editor de cenas (quadradinho desmarcado). Em "Todas as cenas" ela funciona em qualquer cena.'));
    c.appendChild(lab('Resposta no chat (opcional; {user} e {tempo})', inp(t.reply, 'ex.: @{user} o QR code está na tela por {tempo} s!', v => { t.reply = v; save(); }), 'trg-f wide'));
    return c;
  }

  function draw() {
    if (!host || !V) return;
    host.replaceChildren();
    const f = el('fieldset');
    f.appendChild(el('legend', '', 'Ações na tela (chat e pontos do canal)'));
    f.appendChild(el('p', 'muted', `O público faz algo aparecer no OBS por um tempo: digitando um comando (ex.: ${V.prefix}qrcode) ou resgatando com pontos do canal. Depois do tempo, some sozinho. Funciona mesmo com o bot desligado.`));
    const hb = el('button', 'help-btn', '? Como criar'); hb.type = 'button'; hb.dataset.help = 'triggers'; f.appendChild(hb); buildHelp(hb);
    f.appendChild(chk(model.enabled, 'Ações na tela ligadas', v => { model.enabled = v; save(); }));
    const list = el('div', 'trg-list');
    if (!model.list.length) list.appendChild(el('p', 'empty', 'Nenhuma ação ainda. Clique em "+ Nova ação" ou use o exemplo do QR code.'));
    model.list.forEach(t => list.appendChild(card(t)));
    f.appendChild(list);
    const add = (o) => { model.list.push({ id: '', name: 'Nova ação', enabled: true, cmd: '', perm: 'todos', rewardId: '', rewardTitle: '', action: 'camada', layerId: '', sceneId: '', image: '', sound: '', text: '', volume: 80, duration: 15, cooldown: 30, userCooldown: 0, reply: '', ...o }); draw(); save(); };
    const row = el('div', 'row wrap');
    row.append(btn('+ Nova ação', () => add({}), 'primary'),
      btn('+ Exemplo: QR code', () => {
        const qr = V.layers.find(l => /qr/i.test(l.label));
        add({ name: 'QR code', cmd: 'qrcode', action: 'camada', layerId: qr ? qr.id : '', duration: 20, cooldown: 60, reply: '@{user} o QR code está na tela por {tempo} segundos!' });
        if (!qr) toast('Crie uma camada de Imagem com o QR code no Editor de cenas (em "Todas as cenas", escondida) e escolha ela aqui.', 'info');
      }));
    f.appendChild(row);
    host.appendChild(f);
  }

  window.gmTriggers = {
    async render(box) {   // chamado pelo Bot do GM quando a janela abre ou redesenha
      host = box;
      if (!V) { const r = await call('triggers:get'); if (!r.ok) return; V = r.data; model = V.triggers; if (V.twitch) call('triggers:rewards').then(x => { if (x.ok) { rewards = x.data; draw(); } }).catch(() => {}); }
      draw();
    },
    reset() { V = null; model = null; },
    flush() { clearTimeout(saveT); if (model) call('triggers:set', model); }
  };
})();

const $ = id => document.getElementById(id);
const call = async (ch, ...a) => {
  const r = await api.invoke(ch, ...a);
  if (!r.ok) toast(r.error);
  return r;
};
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text; // sempre textContent: o chat é conteúdo não confiável
  return n;
}
function toast(msg, kind = 'error') {
  const t = el('div', 'toast ' + (kind === 'info' || kind === 'ok' ? kind : ''), msg);
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), kind === 'info' ? 20000 : kind === 'ok' ? 4000 : 8000);
}
function addTo(container, node, max, top) {
  const empty = container.querySelector('.empty');
  if (empty) empty.remove();
  const stick = container.scrollTop + container.clientHeight >= container.scrollHeight - 40;
  if (top) container.prepend(node); else container.appendChild(node);
  while (container.children.length > max) (top ? container.lastChild : container.firstChild).remove();
  if (!top && stick) container.scrollTop = container.scrollHeight;
}
const hhmm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

// ---- Status ----
// No topo só aparece o que está conectado. Os marcados como "essencial" (Configurações) aparecem sempre: verde ou vermelho.
const ST_NAMES = { twitch: 'Twitch', streamlabs: 'Streamlabs', streamelements: 'StreamElements', spotify: 'Spotify', youtube: 'YouTube', kick: 'Kick', tiktok: 'TikTok' };
api.on('status', s => {
  for (const k of Object.keys(ST_NAMES)) {
    const p = $('st-' + k);
    if (!s[k] || !p) continue;
    const st = s[k].state, on = st === 'connected', trying = st === 'connecting' || st === 'reconnecting';
    const ess = (s.essential || ['twitch']).includes(k);
    p.hidden = !on && !ess;
    p.className = 'pill ' + (on ? 'connected' : ess && trying ? 'reconnecting' : ess ? 'down' : st);
    p.title = on ? (s[k].detail ? `${ST_NAMES[k]}: ${s[k].detail}` : `${ST_NAMES[k]} conectado`)
      : trying ? `${ST_NAMES[k]}: conectando...` : `${ST_NAMES[k]} desconectada. Clique para abrir as Configurações e conectar.`;
    p.onclick = ess && !on && !trying ? () => $('open-settings').click() : null;
  }
});
api.on('toast', t => toast(t.msg, t.kind));

// ---- Chat ----
const PLAT = { twitch: 'Twitch', youtube: 'YT', kick: 'Kick', tiktok: 'TikTok' };
// Ícone de origem em toda mensagem (Twitch também), nas mesmas cores do chat na tela.
const PICON = { twitch: ['T', '#9146ff', '#fff', 'Twitch'], youtube: ['Y', '#ff0033', '#fff', 'YouTube'], kick: ['K', '#53fc18', '#0b0b0b', 'Kick'], tiktok: ['♪', '#fe2c55', '#fff', 'TikTok'] };
const BADGES = { broadcaster: 'Streamer', moderator: 'Mod', vip: 'VIP', subscriber: 'Sub' };
// Cor do nome legível: nomes muito escuros (ou muito claros no tema claro) são clareados/escurecidos até dar para ler.
const rgbOf = c => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim()); if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; } const r = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); return r ? [+r[1], +r[2], +r[3]] : null; };
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
let panelLum = null;
function readableName(color) {
  const c = rgbOf(color);
  if (!c) return '';
  if (panelLum == null) { const bg = rgbOf(getComputedStyle($('chat')).backgroundColor) || rgbOf(getComputedStyle(document.body).backgroundColor) || [23, 24, 29]; panelLum = lum(bg); }
  const dark = panelLum < 0.4, target = dark ? 255 : 0;
  let x = c.slice();
  for (let i = 0; i < 10; i++) {
    const L = lum(x), ratio = dark ? (L + 0.05) / (panelLum + 0.05) : (panelLum + 0.05) / (L + 0.05);
    if (ratio >= 3.2) break;
    x = x.map(v => Math.round(v + (target - v) * 0.22));
  }
  return `rgb(${x.join(',')})`;
}
window.addEventListener('gm-theme', () => { panelLum = null; });
api.on('chat', m => {
  const row = el('div', 'msg');
  row.dataset.msg = m.id; row.dataset.uid = m.userId;
  const plat = m.platform && m.platform !== 'twitch' ? m.platform : '';
  const pk = plat || 'twitch';
  row.dataset.plat = pk;
  const ic = PICON[pk] || [String(pk).charAt(0).toUpperCase(), '#666', '#fff', pk];
  const icon = el('span', 'picon', ic[0]);
  icon.style.background = ic[1]; icon.style.color = ic[2]; icon.title = 'Mensagem da ' + ic[3];
  row.appendChild(icon);
  const b = m.badges.map(x => BADGES[x]).filter(Boolean).join('/');
  if (b) row.appendChild(el('span', 'tag', b));
  const name = el('b', 'user', m.user);
  if (!plat) name.onclick = ev => openUserMenu(ev, m);   // menu de moderação só vale para a Twitch
  else name.style.cursor = 'default';
  if (m.color) name.style.color = readableName(m.color) || m.color;
  row.dataset.text = m.text;
  row.append(name, el('span', 'sep', ':'), window.gmEmotes ? window.gmEmotes.render(m) : document.createTextNode(m.text));
  addTo($('chat'), row, 300);
});
$('chat-form').addEventListener('submit', async e => {
  e.preventDefault();
  const t = $('chat-input').value.trim();
  if (!t) return;
  $('chat-input').value = '';
  const r = await call('twitch:say', t);
  if (r.ok && typeof r.data === 'string') toast(r.data, 'ok');
});

// ---- Alertas ----
const ICON = { follow: 'Follow', sub: 'Sub', gift: 'Gift', bits: 'Bits', raid: 'Raid', donation: 'Doação', music: 'Música', reward: 'Resgate', mod: 'Moderação', clip: 'Clipe' };
api.on('event', e => {
  const row = el('div', 'ev ' + e.kind);
  const head = el('div');
  const plat = e.platform || (['follow', 'sub', 'gift', 'bits', 'raid'].includes(e.kind) ? 'twitch' : '');   // sem plataforma = veio da Twitch
  if (plat) head.append(el('span', 'ptag p-' + plat, PLAT[plat] || plat));
  head.append(el('span', 'who', e.user), document.createTextNode(' ' + e.text + ' '), el('span', 'time', `${ICON[e.kind] || ''} ${hhmm(e.time)}`));
  row.appendChild(head);
  if (e.message) row.appendChild(el('div', 'muted', e.message));
  addTo($('events'), row, 150, true);
});

// ---- Resgates ----
api.on('redemption', r => {
  if (r.status !== 'unfulfilled') return;
  const row = el('div', 'redeem');
  const info = el('div', 'info');
  info.append(el('b', '', r.user), document.createTextNode(` resgatou ${r.title} (${r.cost})`));
  if (r.input) info.appendChild(el('div', 'muted', r.input));
  info.appendChild(el('div', 'muted', 'Recompensa criada fora do GM Stream: conclua ou reembolse na fila da Twitch.'));
  const open = el('button', '', 'Abrir fila'); open.onclick = () => call('open:queue');
  const dismiss = el('button', '', 'Dispensar'); dismiss.onclick = () => row.remove();
  row.append(info, open, dismiss);
  addTo($('redemptions'), row, 100, true);
});

// ---- Música ----
// Tocando agora: capa, título, quem pediu e barra de progresso (o tempo anda sozinho entre as atualizações)
const mmss = t => { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const NOTE = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
let np = { dur: 0, pos: 0, at: 0, paused: true };
function drawProgress() {
  const bar = $('np-bar');
  if (!np.dur) { bar.hidden = true; return; }
  bar.hidden = false;
  const p = Math.min(np.dur, np.pos + (np.paused ? 0 : (Date.now() - np.at) / 1000));
  $('np-fill').style.width = (p / np.dur * 100) + '%';
  $('np-pos').textContent = mmss(p); $('np-dur').textContent = mmss(np.dur);
}
setInterval(drawProgress, 1000);
api.on('songs', s => {
  const now = $('now');
  now.replaceChildren();
  if (s.current) {
    const cover = el('div', 'np-cover'); cover.innerHTML = NOTE;   // ícone fixo, sem texto de fora
    const info = el('div', 'np-info');
    const by = el('div', 'np-by');
    if (s.current.fromPlaylist) by.append('Da playlist');
    else by.append('Pedida por ', el('b', '', s.current.user));
    by.append(' · ' + (s.current.src === 'spotify' ? 'Spotify' : 'YouTube'));
    info.append(el('div', 'np-label', s.paused ? 'Pausado' : 'Tocando agora'), el('div', 'np-title', s.current.title), by);
    now.append(cover, info);
    np = { dur: s.current.durationSec || 0, pos: s.position || 0, at: Date.now(), paused: !!s.paused };
  } else {
    const e = el('div', 'np-empty'); const c = el('div', 'np-cover off'); c.innerHTML = NOTE;
    const t = el('div'); t.append(el('div', 'np-title', 'Nada tocando'), el('div', 'np-by', 'Peça com !sr no chat ou adicione pelas Playlists.'));
    e.append(c, t); now.appendChild(e);
    np = { dur: 0, pos: 0, at: 0, paused: true };
  }
  drawProgress();
  const sc = $('btn-save-current');
  sc.hidden = !s.current || !!s.current.fromPlaylist;
  sc.onclick = () => saveToPlaylist(s.playlist, 'current');
  const pb = $('btn-pause');
  pb.setAttribute('aria-label', s.paused ? 'Continuar' : 'Pausar'); pb.title = s.paused ? 'Continuar' : 'Pausar';
  $('pause-ico').setAttribute('d', s.paused ? 'M7 5v14l12-7z' : 'M6 5h4v14H6zM14 5h4v14h-4z');
  $('pl-status').textContent = s.playlist && s.playlist.name ? `Playlist ativa: ${s.playlist.name}${s.playlist.autoplay ? ' (toca quando a fila esvazia)' : ' (desligada)'}${s.next ? ' · Próxima: ' + s.next.title : ''}` : '';
  if (document.activeElement !== $('volume')) { $('volume').value = s.volume; $('volume-val').textContent = s.volume + '%'; }
  const q = $('queue');
  q.replaceChildren();
  if (!s.queue.length) q.appendChild(el('p', 'empty', 'A fila está vazia. Peça com !sr no chat.'));
  s.queue.forEach((i, n) => {
    const row = el('div', 'q');
    const info = el('div', 'info');
    info.append(el('span', 'qn', String(n + 1)), el('span', 'qt', i.title), el('span', 'qu', i.user));
    info.title = `${i.title} · ${i.user} · ${i.src === 'spotify' ? 'Spotify' : 'YouTube'}`;
    const rm = el('button', 'btn-mini', 'Remover'); rm.onclick = () => call('songs:remove', i.uid);
    const sv = el('button', 'btn-mini', '+ Playlist'); sv.title = 'Guardar na playlist ativa'; sv.onclick = () => saveToPlaylist(s.playlist, i.uid);
    row.append(info, sv, rm);
    q.appendChild(row);
  });
});
async function saveToPlaylist(pl, uid) {
  if (!pl || !pl.active) { toast('Crie uma playlist e clique em "Tornar ativa" primeiro.', 'error'); if (window.openPlaylists) window.openPlaylists(); return; }
  const r = await call('pl:add-from-queue', pl.active, uid);
  if (r.ok) toast(r.data, 'info');
}
$('btn-pause').onclick = () => call('songs:pause');
$('btn-skip').onclick = () => call('songs:skip');
$('volume').addEventListener('input', e => { $('volume-val').textContent = e.target.value + '%'; });
$('volume').addEventListener('change', e => call('songs:volume', e.target.value));

// ---- Configurações ----
const dlg = $('settings'), form = $('settings-form');
async function loadSettings() {
  const { data } = await api.invoke('cfg:get');
  for (const f of form.elements) {
    if (!f.name) continue;
    if (f.type === 'checkbox') f.checked = !!data[f.name];
    else f.value = f.name === 'blacklist' ? (data.blacklist || []).join(', ') : data[f.name] ?? '';
  }
}
function readSettings() {
  const out = {};
  for (const f of form.elements) {
    if (!f.name) continue;
    if (f.type === 'checkbox') out[f.name] = f.checked;
    else if (f.type === 'number') out[f.name] = Number(f.value);
    else if (f.name === 'blacklist') out.blacklist = f.value.split(',').map(s => s.trim()).filter(Boolean);
    else out[f.name] = f.value.trim();
  }
  return out;
}
$('open-settings').onclick = async () => { await loadSettings(); dlg.showModal(); };
form.addEventListener('submit', async e => {
  if (e.submitter && e.submitter.value === 'save') { await call('cfg:set', readSettings()); toast('Configurações salvas.', 'info'); }
});
// Salva antes de conectar, para o Client ID digitado ser usado.
$('twitch-login').onclick = async () => { await call('cfg:set', readSettings()); call('twitch:login'); };
document.querySelectorAll('[data-reconnect]').forEach(b => { b.onclick = async () => { await call('cfg:set', readSettings()); call('platform:reconnect', b.dataset.reconnect); toast('Reconectando...', 'info'); }; });
$('twitch-logout').onclick = () => call('twitch:logout');
$('spotify-login').onclick = async () => { await call('cfg:set', readSettings()); call('spotify:login'); };
$('spotify-logout').onclick = () => call('spotify:logout');
// Kick: conta para o bot responder no chat
function drawKick(v) {
  if (!v) return;
  $('kick-redirect').value = v.redirect || '';
  $('kick-who').textContent = v.loggedIn ? `Conectado como ${v.name}. O bot responde no chat do Kick.` : 'Não conectado: o GM lê o chat do Kick, mas não responde lá.';
}
$('kick-login').onclick = async () => { await call('cfg:set', readSettings()); const r = await call('kick:login'); if (r.ok) { drawKick(r.data); toast('Autorize no navegador que abriu. Depois volte aqui.', 'info'); } };
$('kick-logout').onclick = async () => { const r = await call('kick:logout'); if (r.ok) drawKick(r.data); };
api.on('kick-login', drawKick);
$('open-settings').addEventListener('click', () => call('kick:view').then(r => r.ok && drawKick(r.data)));
$('create-reward').onclick = async () => {
  await call('cfg:set', readSettings());
  const r = await call('reward:create');
  if (r.ok) toast('Recompensa criada! Ela já aparece para o seu chat.', 'info');
};
loadSettings();

// ---- Diagnóstico dos alertas ----
const SUBNAME = {
  'channel.chat.message': 'Chat', 'channel.follow': 'Follow', 'channel.subscribe': 'Sub',
  'channel.subscription.gift': 'Sub presenteado', 'channel.subscription.message': 'Renovação de sub',
  'channel.cheer': 'Bits', 'channel.raid': 'Raid', 'channel.channel_points_custom_reward_redemption.add': 'Resgates',
  'channel.chat.message_delete': 'Mensagens apagadas', 'channel.chat.clear': 'Chat limpo', 'channel.chat.clear_user_messages': 'Mensagens de um usuário removidas',
  'channel.ban': 'Bans e timeouts', 'channel.unban': 'Desbans'
};
api.on('subs', list => {
  const ul = $('subs-list');
  ul.replaceChildren();
  list.forEach(s => ul.appendChild(el('li', s.ok ? 'sub-ok' : 'sub-bad',
    `${s.ok ? 'Ativo' : 'Falhou'}: ${SUBNAME[s.type] || s.type}${s.ok ? '' : ' - ' + s.error}`)));
  if (list.some(s => !s.ok)) toast('Alguns alertas não foram ativados. Veja em Configurações > Diagnóstico.');
});
$('test-alerts').onclick = () => call('test:alerts');

// ---- Recompensas com imagem e som ----
const rdlg = $('rewards-dlg');
const F = id => $('rw-' + id);
const shown = f => (f ? f.replace(/^\d+_/, '') : 'nenhum');
const blank = () => ({ id: '', title: '', cost: 100, prompt: '', input: false, cooldown: 0, image: '', sound: '', duration: 6, volume: 80, text: '{user} resgatou {reward}!' });
let rewards = [];
let editing = blank();

function fillForm(r) {
  editing = { ...r };
  F('title').value = r.title; F('cost').value = r.cost; F('prompt').value = r.prompt;
  F('input').checked = r.input; F('cooldown').value = r.cooldown;
  F('duration').value = r.duration; F('volume').value = r.volume; F('text').value = r.text;
  F('image-name').textContent = shown(r.image); F('sound-name').textContent = shown(r.sound);
  F('delete').hidden = !r.id;
}
function readForm() {
  return {
    ...editing, title: F('title').value.trim(), cost: Number(F('cost').value), prompt: F('prompt').value.trim(),
    input: F('input').checked, cooldown: Number(F('cooldown').value) || 0, duration: Number(F('duration').value) || 6,
    volume: Number(F('volume').value), text: F('text').value
  };
}
function renderRewards() {
  const box = $('reward-list');
  box.replaceChildren();
  if (!rewards.length) { box.appendChild(el('p', 'empty', 'Nenhuma recompensa ainda. Preencha abaixo e salve.')); return; }
  rewards.forEach(r => {
    const row = el('div', 'q');
    const info = el('div', 'info');
    info.append(el('div', '', `${r.title} (${r.cost} pontos)`), el('div', 'muted', `Imagem: ${shown(r.image)} / Som: ${shown(r.sound)}`));
    const edit = el('button', '', 'Editar');
    edit.onclick = () => fillForm(r);
    if (r.external) info.appendChild(el('div', 'muted', 'Criada na Twitch: o GM Stream mostra a mídia; conclua o resgate na fila da Twitch.'));
    row.append(info, edit);
    box.appendChild(row);
  });
}
async function refreshRewards() {
  const { data } = await api.invoke('cfg:get');
  rewards = data.rewards || [];
  renderRewards();
}
$('open-rewards').onclick = async () => {
  const { data } = await api.invoke('overlay:info');
  $('overlay-url').value = data.url;
  await refreshRewards();
  fillForm(blank());
  rdlg.showModal();
};
$('copy-url').onclick = () => navigator.clipboard.writeText($('overlay-url').value).then(() => toast('URL copiada.', 'info'));
for (const kind of ['image', 'sound']) {
  F(kind + '-pick').onclick = async () => {
    const r = await call('media:pick', kind);
    if (r.ok && r.data) { editing[kind] = r.data; F(kind + '-name').textContent = shown(r.data); }
  };
  F(kind + '-clear').onclick = () => { editing[kind] = ''; F(kind + '-name').textContent = 'nenhum'; };
}
F('save').onclick = async () => {
  const r = await call('rewards:save', readForm());
  if (r.ok) { toast('Recompensa salva na Twitch.', 'info'); await refreshRewards(); fillForm(r.data); }
};
F('test').onclick = () => call('rewards:test', readForm());
F('new').onclick = () => fillForm(blank());
F('import').onclick = async () => {
  const r = await call('rewards:list-twitch');
  if (!r.ok) return;
  if (!r.data.length) { toast('Todas as recompensas do canal já estão no GM Stream.', 'info'); return; }
  const box = $('reward-list');
  box.replaceChildren(el('p', 'muted', 'Escolha a recompensa do canal para ligar a uma mídia:'));
  r.data.forEach(rw => {
    const row = el('div', 'q'), info = el('div', 'info', `${rw.title} (${rw.cost} pontos)`), b = el('button', '', 'Usar');
    b.onclick = async () => {
      const x = await call('rewards:adopt', rw);
      if (x.ok) { await refreshRewards(); fillForm(x.data); toast('Agora escolha a imagem, o som ou o item da biblioteca e clique em Salvar.', 'info'); }
    };
    row.append(info, b);
    box.appendChild(row);
  });
};
F('delete').onclick = async () => {
  if (!editing.id || !confirm('Excluir esta recompensa da Twitch?')) return;
  const r = await call('rewards:delete', editing.id);
  if (r.ok) { await refreshRewards(); fillForm(blank()); }
};
F('close').onclick = () => rdlg.close();

// ---- Backup e ferramentas ----
$('backup-export').onclick = async () => {
  const r = await call('backup:export');
  if (r.ok && r.data) toast('Backup salvo em: ' + r.data, 'info');
};
$('backup-import').onclick = async () => {
  const r = await call('backup:import');
  if (r.ok && r.data) { await loadSettings(); window.dispatchEvent(new Event('ui-reload')); toast('Backup restaurado. Agora clique em Conectar Twitch e Conectar Spotify.', 'info'); }
};
$('ytdlp-update').onclick = async () => {
  toast('Atualizando o yt-dlp...', 'info');
  const r = await call('ytdlp:update');
  if (r.ok) toast(String(r.data).trim().slice(-300) || 'Concluído.', 'info');
};

// ---- Pasta do mpv e do yt-dlp (fora do app instalado: sobrevive às atualizações) ----
async function binStatus() {
  const r = await api.invoke('bin:status');
  const p = $('bin-status');
  if (!p || !r.ok) return;
  const d = r.data, part = (n, v) => `${n}: ${v ? (v === 'instalado no sistema' ? v : 'ok') : 'não encontrado'}`;
  p.textContent = `${part('mpv', d.mpv)} · ${part('yt-dlp', d.ytdlp)}`;
  p.className = 'muted ' + (d.mpv && d.ytdlp ? 'ok' : 'bad');
  p.title = [d.mpv, d.ytdlp].filter(Boolean).join('\n');
  $('bin-ytdlp').hidden = !!d.ytdlp;
  if (!d.ytdlp && !binWarned) { binWarned = true; toast('O song request precisa do yt-dlp: em Configurações > Backup e ferramentas, clique em Baixar yt-dlp.', 'info'); }
}
let binWarned = false;
$('bin-ytdlp').onclick = async () => {
  $('bin-ytdlp').disabled = true;
  toast('Baixando o yt-dlp do site oficial...', 'info');
  const r = await call('bin:get-ytdlp');
  $('bin-ytdlp').disabled = false;
  if (r.ok) { toast('yt-dlp instalado. O song request já pode buscar músicas.', 'ok'); binStatus(); }
};
$('bin-open').onclick = async () => { const r = await call('bin:open'); if (r.ok) toast('Coloque o mpv.exe e o yt-dlp.exe nessa pasta e volte aqui.', 'info'); };
document.getElementById('open-settings').addEventListener('click', () => setTimeout(binStatus, 300));
setTimeout(binStatus, 4000);

// ---- Ajuda por seção ----
const HELP = {
  twitch: {
    steps: [
      'Ative a verificação em duas etapas na sua conta da Twitch (a Twitch exige isso para criar apps).',
      'Abra o Console de Desenvolvedores e clique em "Register Your Application".',
      'Name: um nome único (ex.: LiveHub-SeuNome). OAuth Redirect URLs: http://localhost. Category: Application Integration. Client Type: Public.',
      'Clique em Create, depois em Manage no app criado, e copie o Client ID.',
      'Cole o Client ID abaixo e clique em Conectar Twitch. Autorize no navegador com a conta da live.'
    ],
    links: [{ label: 'Ativar 2FA', url: 'https://www.twitch.tv/settings/security' }, { label: 'Console de apps', url: 'https://dev.twitch.tv/console/apps' }],
    copies: [{ label: 'Copiar http://localhost', value: 'http://localhost' }]
  },
  streamlabs: {
    steps: [
      'Entre no Streamlabs com a conta da sua live.',
      'Abra Settings, API Settings, e clique na aba "API Tokens" (não use "Register An App").',
      'Copie o "Your Socket API Token", cole abaixo e clique em Salvar. A bolinha Streamlabs fica verde.'
    ],
    note: 'Esse token é como uma senha: não compartilhe. Doações aparecem em Alertas; follows, subs e bits vêm direto da Twitch.',
    links: [{ label: 'Abrir API Settings', url: 'https://streamlabs.com/dashboard#/settings/api-settings' }]
  },
  spotify: {
    steps: [
      'É preciso ter conta Spotify Premium.',
      'No Dashboard de desenvolvedores, clique em Create app e preencha nome e descrição.',
      'Redirect URI: http://127.0.0.1:8888/callback (use o botão abaixo para copiar). Marque a opção Web API e salve.',
      'Abra o app criado, vá em Settings e copie o Client ID.',
      'Cole abaixo e clique em Conectar Spotify. Depois abra o Spotify e toque uma música uma vez, para ter um player ativo.'
    ],
    note: 'Os pedidos do Spotify tocam no seu Spotify aberto. Sem player ativo, o pedido falha.',
    links: [{ label: 'Abrir Dashboard do Spotify', url: 'https://developer.spotify.com/dashboard' }],
    copies: [{ label: 'Copiar Redirect URI', value: 'http://127.0.0.1:8888/callback' }]
  },
  songs: {
    steps: [
      'No chat: !sr nome da música ou link (YouTube ou Spotify). Também: !fila, !musica, !remover (último pedido da pessoa) e !skip (só moderadores).',
      'Use "yt ", "sp " ou "dz " (Deezer) antes do nome para escolher a fonte, ex.: !sr dz nome da música. Links do Deezer de uma faixa também funcionam.',
      'A fonte padrão vale para pedidos só com o nome. Links são reconhecidos sozinhos.',
      'Para pedidos por pontos, clique em Criar recompensa "Song Request". Se der nome duplicado, apague a recompensa antiga no painel da Twitch e tente de novo.',
      'Playlists: no painel Playlists, clique em Gerenciar, crie uma lista e cole links do YouTube/Spotify (ou de uma playlist inteira do YouTube). Clique em ▶ Tocar para reproduzir; ela toca sozinha quando a fila esvazia.',
      'Para mostrar a música e a próxima no OBS: no painel Song request, clique em Link do overlay, e no OBS adicione uma fonte Navegador com esse link (largura 520, altura 150).',
      'Se o YouTube parar de buscar músicas, use Atualizar yt-dlp (em Backup e ferramentas).'
    ],
    note: 'O instalador já traz yt-dlp e mpv. Os links abaixo servem só para quem roda o projeto pelo código.',
    links: [
      { label: 'Recompensas no painel da Twitch', url: 'https://dashboard.twitch.tv/viewer-rewards/channel-points/rewards' },
      { label: 'Baixar yt-dlp', url: 'https://github.com/yt-dlp/yt-dlp/releases/latest' },
      { label: 'Baixar mpv', url: 'https://github.com/shinchiro/mpv-winbuild-cmake/releases/latest' }
    ]
  },
  backup: {
    steps: [
      'Exportar backup cria a pasta GMStream-backup com configurações, recompensas, imagens e sons.',
      'Guarde fora do PC (nuvem ou pendrive). Ela contém seu token do Streamlabs: não compartilhe.',
      'Em outro PC ou depois de formatar: instale o GM Stream, clique em Importar backup e depois em Conectar Twitch e Conectar Spotify (os logins não vão no backup).',
      'Atualizar yt-dlp baixa a versão mais nova da ferramenta que busca músicas no YouTube.'
    ]
  },
  diag: {
    steps: [
      'Ativo: a Twitch está enviando aquele tipo de alerta. Falhou: copie a mensagem de erro; costuma ser permissão, então desconecte e conecte a Twitch de novo.',
      'Testar alertas na tela só simula a exibição e não prova a conexão.',
      'Sub, bits e raid só podem ser confirmados com eventos reais.'
    ]
  },
  obs: {
    steps: [
      'No OBS, em Fontes, clique em + e escolha Navegador (Browser Source).',
      'Cole a URL acima, use largura 1920 e altura 1080, e confirme.',
      'Clique em Testar no overlay (mais abaixo) para ver imagem e som no OBS.',
      'Para a saída ficar sempre ativa: nas Propriedades da fonte, DESMARQUE "Desligar fonte quando não estiver visível" e "Atualizar navegador quando a cena se tornar ativa".',
      'A fonte só funciona nas cenas onde ela está. Para valer em todas, crie uma cena "GM Stream" só com essa fonte e adicione essa cena como fonte (Fontes, +, Cena) em cada uma das suas cenas.',
      'Se algo mudar no overlay, clique com o botão direito na fonte, Propriedades, Atualizar cache da página atual.'
    ],
    note: 'O GM Stream precisa estar aberto durante a live. Se aparecer "Nenhum overlay conectado", a fonte não carregou: confira a URL.'
  },
  reward: {
    steps: [
      'Título de até 45 caracteres e custo em pontos do canal.',
      'Imagem: PNG, JPG, GIF ou WEBP. Som: MP3, WAV, OGG ou M4A (até 30 MB).',
      'O tempo na tela manda: imagem e som terminam juntos nesse tempo.',
      'No texto da tela use {user} (quem resgatou), {reward} (nome) e {input} (texto do espectador, se ativar "Pedir um texto").',
      'Testar no overlay mostra no OBS sem gastar pontos. Salvar na Twitch cria ou atualiza a recompensa no canal.'
    ],
    note: 'Só recompensas criadas pelo GM Stream podem ser editadas ou excluídas por ele.'
  }
};
HELP.youtube = {
  steps: [
    'Acesse console.cloud.google.com com a conta Google do seu canal e crie um projeto (qualquer nome).',
    'No menu, abra APIs e serviços, Biblioteca, procure "YouTube Data API v3" e clique em Ativar.',
    'Vá em Credenciais, Criar credenciais, Chave de API. Copie a chave e cole acima.',
    'Em "Link da live ou @canal" cole o link da sua live atual, ou apenas @seucanal para o GM achar a live sozinho.',
    'Clique em Salvar e depois em Reconectar YouTube quando a live começar.'
  ],
  note: 'A cota gratuita do Google permite cerca de 5 horas de chat por dia. Se acabar, volta no dia seguinte. Usar o link da live gasta menos cota que usar @canal.',
  links: [{ label: 'Abrir Google Cloud Console', url: 'https://console.cloud.google.com/' }]
};
HELP.kick = {
  steps: [
    'Digite o nome do seu canal (o que aparece em kick.com/seucanal).',
    'Clique em Salvar. O GM Stream descobre o chat sozinho.',
    'Se aparecer erro dizendo que não achou o chatroom, o Kick bloqueou a busca automática: abra kick.com/api/v2/channels/seucanal no navegador, procure "chatroom" e o "id" dentro dele, e cole esse número em "Número do chatroom".'
  ],
  note: 'O Kick não tem API oficial de chat para isso: usamos a mesma conexão do site. Funciona hoje, mas o Kick pode mudar sem avisar.',
  links: [{ label: 'Abrir Kick', url: 'https://kick.com/' }]
};
HELP.kickbot = {
  steps: [
    'Entre no Kick e abra kick.com/settings/developer (Configurações > Developer). Se pedir, ative a autenticação em dois fatores da sua conta.',
    'Clique em "Create new app". Dê um nome (ex.: GM Stream da sua conta) e em "Redirect URL" cole o endereço de retorno mostrado aqui no GM.',
    'Marque as permissões de ler usuário (user:read) e escrever no chat (chat:write) e salve.',
    'Copie o Client ID e o Client Secret do app e cole aqui. Clique em Salvar.',
    'Clique em Conectar Kick, entre com a conta do seu canal e autorize. Pronto: os comandos e o bot respondem no chat do Kick.'
  ],
  note: 'As mensagens saem com o nome da conta que você conectar. Para elas saírem com o nome de um bot, crie uma conta de bot no Kick e conecte com ela (deixe ela como moderadora do seu canal).',
  links: [{ label: 'Abrir Kick > Developer', url: 'https://kick.com/settings/developer' }]
};
HELP.tiktok = {
  steps: [
    'No terminal, dentro da pasta do projeto, rode uma vez: npm install tiktok-live-connector (no programa instalado, peça a versão com o módulo incluído).',
    'Digite seu @ do TikTok e clique em Salvar.',
    'Inicie sua live no TikTok e então clique em Reconectar TikTok.'
  ],
  note: 'Experimental: usa uma biblioteca da comunidade, sem apoio oficial do TikTok. Só conecta com a live no ar e pode parar de funcionar se o TikTok mudar algo.'
};
HELP.streamelements = {
  steps: [
    'Entre no StreamElements com a conta da sua live.',
    'Abra Account (Conta), depois Channels (Canais), e clique em "Show secrets".',
    'Copie o "JWT Token", cole abaixo e clique em Salvar. A bolinha StreamElements fica verde.'
  ],
  note: 'O JWT é como uma senha: não compartilhe. Se vazar, gere um novo no mesmo lugar. As doações aparecem em Alertas; follows, subs e bits vêm direto da Twitch. Se o botão de teste do painel não mostrar nada, faça uma doação real pequena: o app também imprime os eventos no terminal.',
  links: [{ label: 'Abrir canais do StreamElements', url: 'https://streamelements.com/dashboard/account/channels' }]
};
HELP.mod = {
  steps: [
    'Clique no nome de alguém no chat para abrir o menu rápido: timeout, banir, desbanir, apagar a mensagem, avisar, shoutout, mod e VIP.',
    'Comandos no campo do chat: /ban usuário [motivo], /unban usuário, /timeout usuário [tempo] [motivo] (tempo como 30, 10m, 1h ou 1d; padrão 10m), /warn usuário motivo, /clear.',
    'Modos: /slow [segundos], /slowoff, /followers [tempo], /followersoff, /subscribers, /subscribersoff, /emoteonly, /emoteonlyoff, /uniquechat, /uniquechatoff, /shield, /shieldoff.',
    'Equipe e canal: /mod, /unmod, /vip, /unvip, /raid usuário, /unraid, /shoutout usuário (ou /so), /announce mensagem (também /announceblue, /announcegreen, /announceorange e /announcepurple), /commercial [30 a 180].',
    'Os modos e o Shield Mode mostram o estado atual da Twitch toda vez que você abre esta janela.'
  ],
  note: 'Na primeira vez depois desta atualização, desconecte e conecte a Twitch de novo (Configurações) para liberar as novas permissões.'
};
function buildHelp(btn) {
  const h = HELP[btn.dataset.help];
  const closed = btn.textContent;
  const box = el('div', 'helpbox');
  box.hidden = true;
  const ol = el('ol');
  h.steps.forEach(s => ol.appendChild(el('li', '', s)));
  box.appendChild(ol);
  if (h.note) box.appendChild(el('p', 'muted', h.note));
  const row = el('div', 'row wrap');
  (h.links || []).forEach(l => {
    const b = el('button', '', l.label); b.type = 'button';
    b.onclick = () => call('open:url', l.url);
    row.appendChild(b);
  });
  (h.copies || []).forEach(c => {
    const b = el('button', '', c.label); b.type = 'button';
    b.onclick = () => navigator.clipboard.writeText(c.value).then(() => toast('Copiado: ' + c.value, 'info'));
    row.appendChild(b);
  });
  if (row.children.length) box.appendChild(row);
  btn.after(box);
  btn.onclick = () => { box.hidden = !box.hidden; btn.textContent = box.hidden ? closed : 'Fechar ajuda'; };
}
document.querySelectorAll('.help-btn').forEach(buildHelp);

// A primeira execução (sem Client ID da Twitch) abre o guia "Primeiros passos" (setup.js).

// ---- Moderação ----
const modDlg = $('mod-dlg');
async function modDo(action, params) {
  const r = await call('mod:do', action, params);
  if (r.ok) toast(r.data, 'ok');
  return r;
}
async function loadModState() {
  const r = await call('mod:do', 'state');
  if (!r.ok) return;
  const s = r.data.settings;
  $('m-slow').checked = !!s.slow_mode; if (s.slow_mode_wait_time) $('m-slow-v').value = s.slow_mode_wait_time;
  $('m-followers').checked = !!s.follower_mode; if (s.follower_mode_duration != null) $('m-followers-v').value = s.follower_mode_duration;
  $('m-subs').checked = !!s.subscriber_mode; $('m-emote').checked = !!s.emote_mode; $('m-unique').checked = !!s.unique_chat_mode;
  $('m-shield').checked = !!r.data.shield;
}
const MODES = {
  slow: on => (on ? { slow_mode: true, slow_mode_wait_time: Math.min(120, Math.max(3, Number($('m-slow-v').value) || 30)) } : { slow_mode: false }),
  followers: on => (on ? { follower_mode: true, follower_mode_duration: Math.max(0, Number($('m-followers-v').value) || 0) } : { follower_mode: false }),
  subs: on => ({ subscriber_mode: on }),
  emote: on => ({ emote_mode: on }),
  unique: on => ({ unique_chat_mode: on })
};
for (const k of Object.keys(MODES)) {
  const apply = async () => { const r = await modDo('settings', { settings: MODES[k]($('m-' + k).checked) }); if (!r.ok) loadModState(); };
  $('m-' + k).onchange = apply;
  if ($('m-' + k + '-v')) $('m-' + k + '-v').onchange = () => { if ($('m-' + k).checked) apply(); };
}
$('m-shield').onchange = async () => { const r = await modDo('shield', { active: $('m-shield').checked }); if (!r.ok) loadModState(); };
document.querySelectorAll('[data-act]').forEach(b => {
  b.onclick = async () => {
    const act = b.dataset.act, user = $('m-user').value.trim();
    if (act === 'ban' && !confirm(`Banir ${user || 'este usuário'}?`)) return;
    if (act === 'raid' && !confirm(`Iniciar raid para ${user || 'este canal'}?`)) return;
    await modDo(act, { user, seconds: Number($('m-dur').value), reason: $('m-reason').value.trim() });
  };
});
$('m-announce-send').onclick = async () => {
  const r = await modDo('announce', { message: $('m-announce').value.trim(), color: $('m-color').value });
  if (r.ok) $('m-announce').value = '';
};
$('m-clear').onclick = () => { if (confirm('Limpar o chat para todos os espectadores?')) modDo('clear'); };
$('btn-clear').onclick = $('m-clear').onclick;
$('m-commercial').onclick = () => modDo('commercial', { seconds: Number($('m-ad').value) });
$('btn-mod').onclick = async () => { modDlg.showModal(); await loadModState(); };
$('m-close').onclick = () => modDlg.close();

// Mensagens apagadas ou chat limpo por qualquer moderador
api.on('chat-delete', d => {
  document.querySelectorAll('#chat .msg').forEach(r => {
    if ((d.messageId && r.dataset.msg === d.messageId) || (!d.messageId && d.userId && r.dataset.uid === d.userId)) r.classList.add('deleted');
  });
});
api.on('chat-clear', () => { $('chat').replaceChildren(el('div', 'msg sys', 'O chat foi limpo.')); });

// Menu rápido ao clicar no nome de alguém no chat
let menuEl = null;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
document.addEventListener('click', e => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
function openUserMenu(ev, m) {
  ev.stopPropagation();
  closeMenu();
  const menu = el('div', 'usermenu');
  menuEl = menu;
  menu.appendChild(el('div', 'head', m.user));
  const reason = el('input');
  reason.placeholder = 'Motivo (opcional)'; reason.maxLength = 500;
  menu.appendChild(reason);
  const grid = el('div', 'grid');
  const base = () => ({ user: m.login, userId: m.userId, reason: reason.value.trim() });
  const add = (label, fn, danger) => {
    const b = el('button', danger ? 'danger' : '', label);
    b.type = 'button';
    b.onclick = async () => { const keep = await fn(); if (keep !== false) closeMenu(); };
    grid.appendChild(b);
  };
  [['Timeout 1 min', 60], ['Timeout 10 min', 600], ['Timeout 1 h', 3600], ['Timeout 1 dia', 86400]]
    .forEach(([l, s]) => add(l, () => modDo('timeout', { ...base(), seconds: s })));
  add('Banir', () => modDo('ban', base()), true);
  add('Desbanir', () => modDo('unban', base()));
  add('Apagar mensagem', () => modDo('delete', { messageId: m.id }));
  add('Avisar', () => {
    if (!reason.value.trim()) { toast('Digite o motivo do aviso.'); return false; }
    return modDo('warn', base());
  });
  add('Shoutout', () => modDo('shoutout', base()));
  add('Dar mod', () => modDo('mod', base()));
  add('Tirar mod', () => modDo('unmod', base()));
  add('Dar VIP', () => modDo('vip', base()));
  add('Tirar VIP', () => modDo('unvip', base()));
  menu.appendChild(grid);
  document.body.appendChild(menu);
  menu.style.left = Math.max(8, Math.min(ev.clientX, window.innerWidth - 276)) + 'px';
  menu.style.top = Math.max(8, Math.min(ev.clientY, window.innerHeight - 340)) + 'px';
}

$('btn-music-url').onclick = async () => {
  const { data } = await api.invoke('overlay:info');
  try { await navigator.clipboard.writeText(data.musicUrl); toast('Link copiado! No OBS: Fonte > Navegador, cole o link, largura 520 e altura 150.', 'info'); }
  catch { toast('Não consegui copiar. Link: ' + data.musicUrl, 'warn'); }
};

$('test-clip').onclick = async () => {
  const b = $('test-clip'), box = $('clip-diag');
  b.disabled = true; const old = b.textContent; b.textContent = 'Testando (uns 60 s)...';
  box.hidden = false; box.value = 'Criando clipes de teste e conferindo a resposta da Twitch...';
  const r = await call('clip:diag');
  b.disabled = false; b.textContent = old;
  box.value = r.ok ? r.data : 'Erro: ' + r.error;
  box.select();
};

$('btn-prev').onclick = () => call('songs:previous');

// ---- Cabeçalho dos painéis: ícone + título (igual em todos) ----
(() => {
  const P = {
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    events: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    redemptions: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    playlists: '<path d="M3 6h12M3 12h12M3 18h8M17 18V8l4-1"/><circle cx="15" cy="18" r="2"/>',
    obs: '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3"/>',
    scenes: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    preview: '<rect x="2" y="4" width="20" height="14" rx="2"/><circle cx="12" cy="11" r="3"/>'
  };
  document.querySelectorAll('.panel[data-panel]').forEach(p => {
    const h = p.querySelector('.phead h2'), d = P[p.dataset.panel];
    if (!h || !d || h.querySelector('svg')) return;
    h.insertAdjacentHTML('afterbegin', `<svg class="ph-ico" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`);
  });
})();

// ---- No topo, à direita: AO VIVO com o tempo de live e o olho com quem está assistindo ----
(() => {
  let started = 0, isLive = false, viewers = null, show = true;
  const pad = n => String(n).padStart(2, '0');
  function tick() {
    const t = $('lb-text');
    if (!isLive) { t.textContent = 'Offline'; return; }
    if (!started) { t.textContent = 'AO VIVO'; return; }
    const s = Math.max(0, Math.floor((Date.now() - started) / 1000));
    t.textContent = `AO VIVO ${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }
  function drawViewers() {
    const b = $('lb-view');
    b.hidden = !isLive || viewers == null;
    $('lb-count').textContent = show ? Number(viewers || 0).toLocaleString('pt-BR') : 'oculto';
    b.classList.toggle('off', !show);
    b.title = show ? 'Pessoas assistindo agora (clique para esconder)' : 'Número de espectadores escondido (clique para mostrar)';
  }
  api.on('live', s => {
    isLive = !!(s && s.live);
    started = isLive && s.startedAt ? Date.parse(s.startedAt) || 0 : 0;
    const p = $('lb-live');
    p.className = 'lb-live ' + (isLive ? 'on' : 'off');
    p.title = isLive ? (s.title || 'Ao vivo') + (s.game ? ' · ' + s.game : '') : 'Você não está ao vivo';
    if (isLive && viewers == null && s.viewers != null) viewers = s.viewers;
    tick(); drawViewers();
  });
  api.on('viewers', s => { if (s && s.total != null) viewers = s.total; if (s && 'show' in s) show = s.show !== false; drawViewers(); });
  $('lb-view').onclick = () => { show = !show; drawViewers(); $('st-viewers').click(); };   // mesmo efeito do botão antigo (esconde também no overlay)
  setInterval(tick, 1000);
  api.invoke('viewers:get').then(r => { if (r.ok && r.data) { if (r.data.total != null) viewers = r.data.total; show = r.data.show !== false; drawViewers(); } });
})();

// Aba "Live no YouTube": modelos de abertura de live e criação da transmissão pelo GM.
(() => {
  HELP.ytlive = { steps: [
    'Uma vez só, no Google Cloud (console.cloud.google.com): crie um projeto novo e, em "APIs e serviços > Biblioteca", ative a "YouTube Data API v3".',
    'Em "Tela de permissão OAuth" (ou "Google Auth Platform"), escolha o tipo Externo, preencha o nome do app e o seu e-mail. Em "Usuários de teste", adicione o e-mail da sua conta do YouTube.',
    'Em "Credenciais > Criar credenciais > ID do cliente OAuth", escolha o tipo "TV e dispositivos de entrada limitada". Copie o ID do cliente e o Segredo e cole aqui no GM; clique em "Salvar chaves".',
    'Clique em "Conectar Google": abre uma página, digite o código que o GM mostrar e aceite. O nome do seu canal aparece aqui.',
    'Para o login não expirar a cada 7 dias, em "Tela de permissão OAuth" clique em "Publicar app" (pode aparecer o aviso de app não verificado: é seu, pode seguir).',
    'Preencha título, descrição, categoria etc., salve como modelo e clique em "Criar transmissão". A live é criada usando a chave de transmissão que você já usa no OBS: é só iniciar a transmissão no OBS.'
  ], note: 'O título e a descrição aceitam {data} (vira 21/11) e {ano}. Com "Começar sozinha", a live vai ao ar assim que o OBS começar a enviar. Miniatura própria só funciona em canal verificado por celular no YouTube.' };

  const dlg = document.getElementById('yt-dlg'), body = document.getElementById('yt-body');
  let st = null, presets = [], cur = -1, form = {};
  const DEF = { name: 'Meu modelo', title: 'Live {data}', description: '', category: '20', tags: [], privacy: 'public', latency: 'low', dvr: true, autoStart: true, autoStop: true, thumb: '', useInChat: false };
  let saveTimer = 0;

  const field = (parent, label, node) => { const l = el('label', '', label); l.appendChild(node); parent.appendChild(l); return node; };
  const input = (value, type = 'text', max) => { const i = el('input'); i.type = type; i.value = value || ''; if (max) i.maxLength = max; return i; };
  const fset = (title, hint) => { const f = el('fieldset'); f.appendChild(el('legend', '', title)); if (hint) f.appendChild(el('p', 'muted', hint)); body.appendChild(f); return f; };
  const row = (p, ...n) => { const r = el('div', 'row wrap'); r.append(...n); p.appendChild(r); return r; };
  const btn = (text, fn, cls) => { const b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; };

  async function load() {
    const r = await api.invoke('ytlive:get');
    if (!r.ok) { toast(r.error || 'Não consegui carregar.'); return; }
    st = r.data; presets = st.presets.length ? st.presets.map(p => ({ ...DEF, ...p })) : [];
    form = { ...DEF, ...(st.last || {}) };
    cur = presets.findIndex(p => p.name === form.name);
  }

  function build() {
    body.textContent = '';
    // 1. Conexão
    const f1 = fset('1. Conexão com o Google', st.connected ? `Conectado como ${st.channel || 'seu canal'}.` : 'Ainda não conectado. Veja "? Como usar" para criar as chaves (é só uma vez).');
    const cid = field(f1, 'ID do cliente (Google Cloud)', input(st.clientId));
    const sec = field(f1, 'Segredo do cliente', input('', 'password')); sec.placeholder = st.hasSecret ? 'já salvo (digite só para trocar)' : '';
    row(f1,
      btn('Salvar chaves', async () => { const r = await call('ytlive:setup', { clientId: cid.value, clientSecret: sec.value }); if (r.ok) { toast('Chaves salvas.', 'ok'); await load(); build(); } else toast(r.error); }),
      btn(st.connected ? 'Conectar de novo' : 'Conectar Google', async function () {
        this.disabled = true; toast('Abrindo o Google... digite o código que vai aparecer aqui.', 'info');
        const r = await call('ytlive:login'); this.disabled = false;
        if (r.ok) { toast('Conectado: ' + r.data, 'ok'); await load(); build(); } else toast(r.error);
      }, 'primary'),
      st.connected ? btn('Desconectar', async () => { await call('ytlive:logout'); await load(); build(); }) : document.createTextNode('')
    );
    // 2. Modelos
    const f2 = fset('2. Modelo');
    const sel = el('select'); const o0 = el('option', '', presets.length ? 'Escolha um modelo salvo...' : 'Nenhum modelo salvo ainda'); o0.value = '-1'; sel.appendChild(o0);
    presets.forEach((p, i) => { const o = el('option', '', p.name); o.value = String(i); sel.appendChild(o); });
    sel.value = String(cur);
    sel.onchange = () => { cur = +sel.value; if (cur >= 0) form = { ...DEF, ...presets[cur] }; build(); };
    field(f2, 'Modelos salvos', sel);
    // 3. Dados
    const f3 = fset('3. Dados da live');
    const name = field(f3, 'Nome do modelo', input(form.name, 'text', 60)); name.oninput = () => { form.name = name.value; };
    const title = field(f3, 'Título (até 100 caracteres, aceita {data})', input(form.title, 'text', 100)); title.oninput = () => { form.title = title.value; };
    const desc = field(f3, 'Descrição (aceita {data})', el('textarea')); desc.value = form.description; desc.maxLength = 5000; desc.oninput = () => { form.description = desc.value; };
    const two = el('div', 'yt-two'); f3.appendChild(two);
    const cat = field(two, 'Categoria', el('select'));
    Object.entries(st.categories).forEach(([k, v]) => { const o = el('option', '', v); o.value = k; cat.appendChild(o); }); cat.value = form.category; cat.onchange = () => { form.category = cat.value; };
    const tags = field(two, 'Tags (separadas por vírgula)', input((form.tags || []).join(', '))); tags.oninput = () => { form.tags = tags.value.split(',').map(t => t.trim()).filter(Boolean); };
    const priv = field(two, 'Visibilidade', el('select'));
    [['public', 'Pública'], ['unlisted', 'Não listada (só quem tem o link)'], ['private', 'Privada']].forEach(([k, v]) => { const o = el('option', '', v); o.value = k; priv.appendChild(o); }); priv.value = form.privacy; priv.onchange = () => { form.privacy = priv.value; };
    const lat = field(two, 'Latência', el('select'));
    [['normal', 'Normal (melhor qualidade)'], ['low', 'Baixa (recomendada)'], ['ultraLow', 'Ultrabaixa (sem chat com atraso, menos qualidade)']].forEach(([k, v]) => { const o = el('option', '', v); o.value = k; lat.appendChild(o); }); lat.value = form.latency; lat.onchange = () => { form.latency = lat.value; };
    const chk = (label, key) => { const l = el('label', 'check'); const c = el('input'); c.type = 'checkbox'; c.checked = !!form[key]; c.onchange = () => { form[key] = c.checked; }; l.append(c, document.createTextNode(' ' + label)); f3.appendChild(l); };
    chk('Começar sozinha quando o OBS começar a transmitir', 'autoStart');
    chk('Encerrar sozinha quando o OBS parar', 'autoStop');
    chk('Permitir voltar o vídeo durante a live (DVR)', 'dvr');
    chk('Usar esta live no chat do GM (troca o link do chat do YouTube)', 'useInChat');
    const tl = el('p', 'muted', form.thumb ? 'Miniatura: ' + form.thumb.split(/[\\/]/).pop() : 'Sem miniatura (o YouTube usa a automática).');
    row(f3, btn('Escolher miniatura', async () => { const r = await call('ytlive:thumb'); if (r.ok && r.data) { form.thumb = r.data; build(); } }), form.thumb ? btn('Tirar miniatura', () => { form.thumb = ''; build(); }) : document.createTextNode(''));
    f3.appendChild(tl);
    row(f3,
      btn('Salvar como modelo', save, 'primary'),
      cur >= 0 ? btn('Excluir este modelo', async () => { presets.splice(cur, 1); cur = -1; await call('ytlive:save', { presets, last: form }); build(); toast('Modelo excluído.', 'ok'); }) : document.createTextNode(''),
      btn('Novo modelo em branco', () => { cur = -1; form = { ...DEF }; build(); })
    );
    // 4. Criar
    const f4 = fset('4. Criar a transmissão', 'Cria a live no YouTube agora (ou no horário que você escolher) e liga na sua chave de transmissão atual.');
    const when = field(f4, 'Agendar para (deixe vazio para criar agora)', input('', 'datetime-local'));
    const out = el('div', 'yt-result'); out.hidden = true;
    const go = btn('Criar transmissão', async function () {
      if (!st.connected) { toast('Conecte o Google primeiro (passo 1).'); return; }
      this.disabled = true; this.textContent = 'Criando...';
      await call('ytlive:save', { presets, last: form });
      const r = await call('ytlive:create', { preset: form, start: when.value ? new Date(when.value).toISOString() : '' });
      this.disabled = false; this.textContent = 'Criar transmissão';
      if (!r.ok) { toast(r.error || 'Não consegui criar.'); return; }
      const d = r.data; out.hidden = false; out.textContent = '';
      out.appendChild(el('p', '', `Live criada: ${d.title} (${{ public: 'pública', unlisted: 'não listada', private: 'privada' }[d.privacy]}).`));
      out.appendChild(el('p', 'muted', d.autoStart ? 'Ela começa sozinha assim que você iniciar a transmissão no OBS.' : 'No YouTube Studio, clique em "Transmitir ao vivo" depois de iniciar o OBS.'));
      d.warnings.forEach(w => out.appendChild(el('p', 'bad', w)));
      row(out, btn('Abrir no YouTube Studio', () => call('open:url', d.studioUrl)), btn('Copiar link da live', async () => { try { await navigator.clipboard.writeText(d.watchUrl); toast('Link copiado.', 'ok'); } catch { toast('Não consegui copiar: ' + d.watchUrl); } }));
      out.scrollIntoView({ block: 'nearest' });
      toast('Live criada no YouTube.', 'ok');
    }, 'primary');
    row(f4, go); f4.appendChild(out);
  }

  async function save() {
    form.name = (form.name || '').trim() || 'Modelo';
    const i = presets.findIndex(p => p.name === form.name);
    if (i >= 0) presets[i] = { ...form }; else presets.push({ ...form });
    cur = presets.findIndex(p => p.name === form.name);
    const r = await call('ytlive:save', { presets, last: form });
    if (r.ok) { toast('Modelo salvo.', 'ok'); build(); } else toast(r.error);
  }

  document.getElementById('yt-close').onclick = () => dlg.close();
  document.getElementById('open-ytlive').onclick = async () => {
    await load();
    if (!document.getElementById('yt-help').firstChild) { const b = el('button', 'help-btn', '? Como usar'); b.type = 'button'; b.dataset.help = 'ytlive'; document.getElementById('yt-help').appendChild(b); buildHelp(b); }
    dlg.showModal(); build();
  };
})();

// Controle pelo celular: liga o servidor da rede de casa e mostra o QR code para abrir no celular.
(() => {
  HELP.remote = {
    steps: [
      'Deixe o celular no mesmo Wi-Fi do computador.',
      'Marque "Ligar o controle pelo celular". Na primeira vez o Windows pergunta se o GM Stream pode usar a rede: escolha "Redes privadas" e clique em Permitir.',
      'Aponte a câmera do celular para o QR code. A página do controle abre no navegador do celular.',
      'Para virar um app: no Android, menu ⋮ > "Instalar app" ou "Adicionar à tela inicial". No iPhone (Safari), botão Compartilhar > "Adicionar à Tela de Início".',
      'Pronto: pelo ícone você troca de cena, mostra camadas, dispara as Ações na tela, controla a música, vê e manda mensagens no chat, pula alertas e controla o OBS.'
    ],
    note: 'Só funciona na rede de casa, com o GM Stream aberto. A senha vai dentro do QR code; quem não tiver o QR não entra. Se perder o celular ou mostrar o QR na live sem querer, clique em "Trocar a senha" e leia o novo QR. Se não abrir no celular, confira se o computador e o celular estão na mesma rede (não na rede de convidados) e se o Windows liberou o GM no firewall.'
  };
  const dlg = $('remote-dlg'), body = $('remote-body');
  let V = null, pick = 0;
  const btn = (t, fn, cls) => { const b = el('button', cls || '', t); b.type = 'button'; b.onclick = fn; return b; };
  async function set(patch) { const r = await call('remote:set', patch); if (r.ok) { V = r.data; draw(); } }
  function draw() {
    body.replaceChildren();
    const f = el('fieldset');
    f.appendChild(el('legend', '', 'Celular no mesmo Wi-Fi'));
    f.appendChild(el('p', 'muted', 'Controle o GM Stream pelo celular: cenas, camadas, Ações na tela, música, chat, alertas e OBS. Não precisa baixar nada: o celular abre uma página e você adiciona na tela inicial como um app.'));
    const hb = el('button', 'help-btn', '? Como usar'); hb.type = 'button'; hb.dataset.help = 'remote'; f.appendChild(hb); buildHelp(hb);
    const l = el('label', 'check'), c = el('input'); c.type = 'checkbox'; c.checked = V.enabled; c.onchange = () => set({ enabled: c.checked });
    l.append(c, document.createTextNode(' Ligar o controle pelo celular')); f.appendChild(l);
    if (V.enabled) {
      if (!V.addresses.length) f.appendChild(el('p', 'bad', 'Não encontrei a rede deste computador. Confira se ele está conectado ao Wi-Fi ou ao cabo de rede.'));
      else {
        if (pick >= V.addresses.length) pick = 0;
        const a = V.addresses[pick];
        const wrap = el('div', 'remote-qr');
        const cv = el('canvas'); window.gmQR.draw(cv, a.url, 240);
        const side = el('div', 'stack');
        side.append(el('b', '', V.running ? 'Leia com a câmera do celular' : 'Ligando...'),
          el('p', 'muted', `Endereço: http://${a.address}:${V.port}`),
          el('p', 'muted', V.phones ? `${V.phones} celular(es) conectado(s) agora.` : 'Nenhum celular conectado agora.'));
        if (V.addresses.length > 1) {
          const s = el('select');
          V.addresses.forEach((x, i) => { const o = el('option', '', `${x.address} (${x.name})`); o.value = i; s.appendChild(o); });
          s.value = pick; s.onchange = () => { pick = Number(s.value); draw(); };
          const lb = el('label', '', 'Rede (se o celular não abrir, tente outra)'); lb.appendChild(s); side.appendChild(lb);
        }
        const row = el('div', 'row wrap');
        row.append(btn('Trocar a senha', async () => { if (!confirm('Trocar a senha desconecta os celulares atuais. Depois é só ler o QR code novo. Continuar?')) return; const r = await call('remote:new-token'); if (r.ok) { V = r.data; draw(); toast('Senha trocada. Leia o QR code novo no celular.', 'info'); } }),
          btn('Atualizar', () => open()));
        side.appendChild(row);
        wrap.append(cv, side);
        f.appendChild(wrap);
        f.appendChild(el('p', 'muted', 'Não mostre este QR code na live: ele é a chave do controle.'));
      }
      const pr = el('label', '', 'Porta (mude só se der conflito)'); const pi = el('input'); pi.type = 'number'; pi.min = 1024; pi.max = 65535; pi.value = V.port;
      pi.onchange = () => set({ port: Number(pi.value) }); pr.appendChild(pi); f.appendChild(pr);
    }
    body.appendChild(f);
  }
  async function open() {
    const r = await call('remote:get'); if (!r.ok) return;
    V = r.data; draw(); if (!dlg.open) dlg.showModal();
  }
  $('open-remote').onclick = open;
  $('remote-close').onclick = () => dlg.close();
})();

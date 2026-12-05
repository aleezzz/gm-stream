// Estado da conexão com o LivePix, nas Configurações.
(() => {
  const p = document.getElementById('livepix-status');
  if (!p) return;
  const TXT = { off: 'LivePix desligado.', connecting: 'LivePix: conectando...', connected: 'LivePix: conectado. Esperando doações com o nome da música.', error: 'LivePix: problema' };
  const draw = s => { p.textContent = (TXT[s.state] || '') + (s.state === 'error' || (s.state === 'off' && s.detail) ? ' ' + s.detail : ''); p.className = s.state === 'error' ? 'bad' : 'muted'; };
  api.on('livepix', draw);
  api.invoke('livepix:get').then(r => { if (r.ok && r.data) draw(r.data); });
})();

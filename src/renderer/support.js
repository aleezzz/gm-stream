// Apoie o projeto: QR code e link do LivePix nas Configurações.
(() => {
  const URL_LIVEPIX = 'https://widget.livepix.gg/embed/e3aaeac1-1bea-4d6c-b9ea-cacca66bd544';
  const cv = document.getElementById('support-qr');
  if (!cv || !window.gmQR) return;
  try { window.gmQR.draw(cv, URL_LIVEPIX, 220); } catch (e) { cv.replaceWith(Object.assign(document.createElement('p'), { textContent: 'Não consegui gerar o QR code. Use o botão abaixo.' })); }
  document.getElementById('support-open').onclick = async () => { const r = await call('open:url', URL_LIVEPIX); if (!r.ok) toast(r.error || 'Não consegui abrir o link.'); };
  document.getElementById('support-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(URL_LIVEPIX); toast('Link copiado.', 'ok'); } catch { toast('Não consegui copiar. Use o botão Abrir.'); }
  };
})();

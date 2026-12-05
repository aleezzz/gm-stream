// Barra lateral: recolhida mostra só os ícones; expandida mostra ícone e nome.
(() => {
  const side = $('side');
  try { if (localStorage.getItem('gm.side') === 'open') side.classList.remove('collapsed'); } catch {}
  $('side-toggle').onclick = () => {
    const c = side.classList.toggle('collapsed');
    try { localStorage.setItem('gm.side', c ? 'closed' : 'open'); } catch {}
  };
})();

// Clicar fora de qualquer janela (no fundo escurecido) fecha ela.
document.querySelectorAll('dialog').forEach(d => {
  let down = false;
  d.addEventListener('mousedown', e => { down = e.target === d; });
  d.addEventListener('click', e => { if (down && e.target === d) d.close(); down = false; });
});

// Ajuste automático ao tamanho da janela: em janelas menores que o tamanho base, tudo encolhe junto
// (texto, botões, janelas) em vez de ficar apertado ou cortado; em telas muito grandes, aumenta um pouco.
(() => {
  const BASE_W = 1440, BASE_H = 860;
  let cur = 0, t = null;
  function fit() {
    // innerWidth/innerHeight já vêm divididos pelo zoom atual; volta para pixels reais da janela.
    const z = cur || 1, w = innerWidth * z, h = innerHeight * z;
    let f = Math.min(w / BASE_W, h / BASE_H);
    f = f >= 1 ? Math.min(1.25, 1 + (f - 1) * 0.5) : Math.max(0.6, f);
    f = Math.round(f * 20) / 20;
    if (f !== cur) { cur = f; api.zoom(f); }
  }
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 120); });
  fit();
})();

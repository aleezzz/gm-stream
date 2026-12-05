// Barra lateral: recolhida mostra só os ícones; expandida mostra ícone e nome.
(() => {
  const side = $('side');
  try { if (localStorage.getItem('gm.side') === 'open') side.classList.remove('collapsed'); } catch {}
  $('side-toggle').onclick = () => {
    const c = side.classList.toggle('collapsed');
    try { localStorage.setItem('gm.side', c ? 'closed' : 'open'); } catch {}
  };
})();

// Grupos no menu (ex.: Twitch = Painel Twitch, Resumo das lives, Recompensas).
// Menu aberto: o grupo abre e fecha embaixo do botão. Menu recolhido: abre ao lado, como um menu flutuante.
(() => {
  const side = $('side');
  const groups = [...document.querySelectorAll('#side .nav-group')];
  const isFly = () => side.classList.contains('collapsed');
  function close(g) {
    const sub = g.querySelector('.nav-sub'), head = g.querySelector('.nav-head');
    sub.hidden = true; sub.classList.remove('fly'); sub.style.top = sub.style.left = '';
    head.setAttribute('aria-expanded', 'false'); g.classList.remove('open');
  }
  function open(g) {
    groups.forEach(x => { if (x !== g) close(x); });
    const sub = g.querySelector('.nav-sub'), head = g.querySelector('.nav-head');
    sub.hidden = false; g.classList.add('open'); head.setAttribute('aria-expanded', 'true');
    if (isFly()) {
      const r = head.getBoundingClientRect();
      sub.classList.add('fly');
      sub.style.left = (side.getBoundingClientRect().right + 6) + 'px';
      sub.style.top = Math.min(r.top, innerHeight - sub.offsetHeight - 8) + 'px';
    }
  }
  const remember = (g, on) => { try { localStorage.setItem('gm.grp.' + g.id, on ? '1' : '0'); } catch {} };
  for (const g of groups) {
    const head = g.querySelector('.nav-head');
    head.onclick = e => { e.stopPropagation(); if (g.classList.contains('open')) { close(g); remember(g, false); } else { open(g); remember(g, !isFly()); } };
    // ao escolher um item no menu flutuante, ele fecha
    g.querySelectorAll('.nav-sub button').forEach(b => b.addEventListener('click', () => { if (isFly()) close(g); }));
    try { if (!isFly() && localStorage.getItem('gm.grp.' + g.id) === '1') open(g); } catch {}
  }
  // um aviso (ex.: painéis fechados) dentro de um grupo fechado aparece como bolinha no botão do grupo
  const dots = () => groups.forEach(g => g.querySelector('.nav-head').classList.toggle('has-badge', [...g.querySelectorAll('.nav-sub .badge')].some(b => !b.hidden)));
  groups.forEach(g => g.querySelectorAll('.nav-sub .badge').forEach(b => new MutationObserver(dots).observe(b, { attributes: true, attributeFilter: ['hidden'] })));
  dots();
  document.addEventListener('click', e => { if (isFly()) groups.forEach(g => { if (!g.contains(e.target)) close(g); }); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') groups.forEach(g => { if (g.querySelector('.nav-sub.fly')) close(g); }); });
  // ao abrir/recolher o menu, o grupo volta ao jeito certo
  $('side-toggle').addEventListener('click', () => groups.forEach(g => { const was = g.classList.contains('open'); close(g); let keep = false; try { keep = localStorage.getItem('gm.grp.' + g.id) === '1'; } catch {} if (!isFly() && (was || keep)) open(g); }));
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

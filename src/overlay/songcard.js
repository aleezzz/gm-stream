// Card da música (song request) para o OBS: capa pequena, nome, tempo embaixo do nome e quem pediu embaixo do tempo.
// O tamanho de tudo acompanha a altura da caixa (é só redimensionar no editor). Some sozinho quando não tem música.
// Usado na camada "Card de música" das Cenas, na página /musica e na prévia do editor.
(function () {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  try { css.href = new URL('songcard.css', document.currentScript.src).href; } catch { css.href = '/songcard.css'; }
  document.head.appendChild(css);
  const NOTE = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
  const mmss = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const okThumb = u => typeof u === 'string' && /^https:\/\/(i\.ytimg\.com|i\.scdn\.co|img\.youtube\.com)\//.test(u) ? u : '';
  const H = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };   // html só com o ícone fixo acima

  function mount(container, opts) {
    const root = H('div', 'gsc gsc-hide');
    const card = H('div', 'gsc-card');
    const cover = H('div', 'gsc-cover', NOTE);
    const img = H('img'); img.alt = ''; img.referrerPolicy = 'no-referrer';
    img.onerror = () => { img.removeAttribute('src'); cover.classList.remove('has-img'); };
    img.onload = () => cover.classList.add('has-img');
    cover.appendChild(img);
    const info = H('div', 'gsc-info');
    const title = H('div', 'gsc-title'), tIn = H('span');
    title.appendChild(tIn);
    const time = H('div', 'gsc-time'), tPos = H('span', 'gsc-pos'), bar = H('div', 'gsc-bar'), fill = H('i'), tDur = H('span', 'gsc-dur');
    bar.appendChild(fill); time.append(tPos, bar, tDur);
    const by = H('div', 'gsc-by'), next = H('div', 'gsc-next');
    info.append(title, time, by, next);
    card.append(cover, info);
    root.appendChild(card);
    container.appendChild(root);
    let np = { title: '' }, o = {}, thumb = '', lastTitle = null;

    function render() {
      const on = !!np.title || o.preview;
      root.classList.toggle('gsc-hide', (!on || (np.paused && !o.preview)) && o.hideIdle !== false);   // some sem música e também na pausa
      root.classList.toggle('gsc-idle', !on);
      const t = on ? (np.title || 'Nome da música') : 'Nada tocando';
      if (t !== lastTitle) {
        lastTitle = t; tIn.textContent = t;
        title.classList.remove('gsc-roll');
        requestAnimationFrame(() => { if (tIn.scrollWidth > title.clientWidth + 2) { title.style.setProperty('--roll', (title.clientWidth - tIn.scrollWidth) + 'px'); title.classList.add('gsc-roll'); } });
      }
      const th = on ? okThumb(np.thumb) : '';
      if (th !== thumb) { thumb = th; if (th) img.src = th; else { img.removeAttribute('src'); cover.classList.remove('has-img'); } }
      const dur = Number(np.duration) || 0;
      const pos = on ? Math.min(dur || Infinity, np.paused ? np.pos || 0 : (np.pos || 0) + (performance.now() - (np.at || performance.now())) / 1000) : 0;
      time.style.display = on && o.showBar !== false ? '' : 'none';
      tPos.textContent = mmss(pos); tDur.textContent = dur ? mmss(dur) : '--:--';
      fill.style.width = dur ? Math.min(100, pos / dur * 100) + '%' : '0%';
      by.style.display = on && o.showBy !== false ? '' : 'none';
      by.textContent = '';
      if (on) { if (np.fromPlaylist) by.textContent = 'Da playlist'; else { by.append('Pedida por '); const b = H('b'); b.textContent = np.user || 'Fulano'; by.appendChild(b); } }
      next.style.display = on && np.next && o.showNext ? '' : 'none';
      if (on && np.next) { next.textContent = ''; const b = H('b'); b.textContent = 'Próxima: '; next.append(b, np.next.title); }
      root.classList.toggle('gsc-paused', !!np.paused);
    }
    const timer = opts && opts.static ? null : setInterval(render, 250);   // na prévia do editor fica parado
    return {
      el: root,
      set(m) { np = { ...m, at: performance.now() }; render(); },
      style(s) {
        o = s || {};
        root.style.setProperty('--gsc-fg', o.color || '#ffffff');
        root.style.setProperty('--gsc-bg', o.bg || 'rgba(10, 12, 24, .78)');
        root.style.setProperty('--gsc-acc', o.accent || '#22d3ee');
        root.style.fontFamily = `"${String(o.font || 'Segoe UI').replace(/["\\]/g, '')}", "Segoe UI", sans-serif`;
        root.classList.toggle('gsc-cover-off', o.showCover === false);
        root.classList.toggle('gsc-with-next', !!o.showNext);
        render();
      },
      destroy() { if (timer) clearInterval(timer); root.remove(); }
    };
  }
  const api = { mount, mmss };
  window.GMSongCard = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

// Deezer: usado como catálogo de busca (a API pública não precisa de chave). O Deezer não libera a música completa para apps de
// terceiros, então o GM acha a faixa pelo Deezer e toca o áudio correspondente pelo YouTube.
const yt = require('./ytplayer');

const TRACK_URL = /deezer\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?track\/(\d+)/i;
const isDeezerUrl = q => /^https?:\/\/(?:www\.)?(?:deezer\.com|link\.deezer\.com|deezer\.page\.link)\//i.test(q);

async function api(path) {
  const r = await fetch('https://api.deezer.com' + path, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('O Deezer não respondeu (' + r.status + ').');
  const j = await r.json();
  if (j && j.error) throw new Error('Deezer: ' + (j.error.message || 'erro ao buscar.'));
  return j;
}

async function trackFromQuery(q) {
  let id = (q.match(TRACK_URL) || [])[1];
  if (!id && /^https?:\/\/(?:link\.deezer\.com|deezer\.page\.link)\//i.test(q)) {   // link curto: segue o redirecionamento até a página da faixa
    const r = await fetch(q, { redirect: 'follow', signal: AbortSignal.timeout(15000) });
    id = (String(r.url).match(TRACK_URL) || [])[1];
  }
  if (id) return api('/track/' + id);
  if (isDeezerUrl(q)) throw new Error('Esse link do Deezer não é de uma música (use o link de uma faixa).');
  const r = await api('/search?limit=1&q=' + encodeURIComponent(q));
  if (!r.data || !r.data.length) throw new Error('Nada encontrado no Deezer.');
  return r.data[0];
}

// Devolve o mesmo formato das outras fontes: { id, title, url, durationSec }.
async function search(q) {
  const t = await trackFromQuery(q);
  const artist = t.artist && t.artist.name ? t.artist.name : '';
  const title = artist ? `${artist} - ${t.title}` : t.title;
  const found = await yt.search(`${artist} ${t.title} audio`);
  return { id: found.id, title, url: found.url, durationSec: t.duration || found.durationSec, via: 'deezer', deezerId: String(t.id) };
}

module.exports = { search, isDeezerUrl };

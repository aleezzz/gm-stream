const http = require('http');
const crypto = require('crypto');
const { shell } = require('electron');
const cfg = require('./config');

const PORT = 8888;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = 'user-modify-playback-state user-read-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative';
// permissões de playlist entraram na 0.56: quem conectou antes precisa reconectar uma vez
const b64 = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function tokenRequest(params) {
  const c = cfg.get();
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.spotifyClientId, ...params })
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || 'Falha na autenticação do Spotify.');
  cfg.set({
    spotifyAccess: j.access_token,
    spotifyRefresh: j.refresh_token || c.spotifyRefresh,
    spotifyExpires: Date.now() + j.expires_in * 1000 - 60000
  });
}

// Login PKCE: não precisa de client secret.
async function login() {
  const c = cfg.get();
  if (!c.spotifyClientId) throw new Error('Informe o Client ID do Spotify nas configurações.');
  const verifier = b64(crypto.randomBytes(48));
  const challenge = b64(crypto.createHash('sha256').update(verifier).digest());
  const state = b64(crypto.randomBytes(8));
  const code = await new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, REDIRECT);
      if (u.pathname !== '/callback') return res.end();
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end('<h2>Spotify conectado! Pode fechar esta aba.</h2>');
      clearTimeout(timer); srv.close();
      if (u.searchParams.get('state') === state && u.searchParams.get('code')) resolve(u.searchParams.get('code'));
      else reject(new Error('Login do Spotify cancelado.'));
    });
    srv.on('error', e => reject(new Error('Porta 8888 ocupada: ' + e.message)));
    srv.listen(PORT, '127.0.0.1');
    const timer = setTimeout(() => { srv.close(); reject(new Error('Tempo do login do Spotify esgotado.')); }, 120000);
    shell.openExternal('https://accounts.spotify.com/authorize?' + new URLSearchParams({
      client_id: c.spotifyClientId, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPES,
      state, code_challenge_method: 'S256', code_challenge: challenge
    }));
  });
  await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, code_verifier: verifier });
}

async function api(path, opts = {}, retry = true) {
  let c = cfg.get();
  if (!c.spotifyAccess) throw new Error('Spotify não conectado.');
  if (Date.now() > c.spotifyExpires) await tokenRequest({ grant_type: 'refresh_token', refresh_token: c.spotifyRefresh });
  const r = await fetch('https://api.spotify.com/v1' + path, {
    ...opts, headers: { Authorization: 'Bearer ' + cfg.get().spotifyAccess, 'Content-Type': 'application/json' }
  });
  if (r.status === 401 && retry) {
    await tokenRequest({ grant_type: 'refresh_token', refresh_token: c.spotifyRefresh });
    return api(path, opts, false);
  }
  if (r.status === 204) return null;
  const text = await r.text();
  let j = {};
  try { j = text ? JSON.parse(text) : {}; } catch {}
  if (!r.ok) {
    const reason = (j.error && j.error.reason) || '';
    throw new Error(reason === 'NO_ACTIVE_DEVICE' ? 'Nenhum player do Spotify ativo. Abra o Spotify e toque algo uma vez.'
      : reason === 'PREMIUM_REQUIRED' ? 'O Spotify exige conta Premium para controlar o player.'
      : (j.error && j.error.message) || 'Spotify ' + r.status);
  }
  return j;
}

const coverOf = t => { const im = (t.album && t.album.images) || []; const c = im.find(i => i.width && i.width <= 320) || im[im.length - 1] || im[0]; return c && /^https:\/\/i\.scdn\.co\//.test(c.url) ? c.url : ''; };
const toItem = t => ({ id: t.id, uri: t.uri, title: `${t.artists.map(a => a.name).join(', ')} - ${t.name}`, durationSec: Math.round(t.duration_ms / 1000), image: coverOf(t) });

async function search(q) {
  const m = q.match(/(?:track\/|spotify:track:)([A-Za-z0-9]{22})/);
  if (m) return toItem(await api('/tracks/' + m[1]));
  const r = await api('/search?type=track&limit=1&q=' + encodeURIComponent(q));
  if (!r.tracks.items.length) throw new Error('Nada encontrado no Spotify.');
  return toItem(r.tracks.items[0]);
}

// ---- Playlists do Spotify (para importar no song request) ----
// Regra do Spotify desde 2026 (apps em modo de desenvolvimento): só dá para ler as músicas de playlists
// que a conta conectada criou ou em que colabora. Endpoint novo: /playlists/{id}/items (cada entrada em .item).
const PL_RE = /(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/|spotify:playlist:)([A-Za-z0-9]{22})/;
const isPlaylistLink = q => PL_RE.test(String(q || ''));
function friendly(e) {
  const m = String(e && e.message || '');
  if (/insufficient client scope|scope/i.test(m)) return new Error('Reconecte o Spotify em Configurações (o GM precisa da nova permissão de ler suas playlists).');
  if (/forbidden|not found|spotify 40[34]/i.test(m)) return new Error('O Spotify só deixa ler playlists que você criou ou em que colabora. Para usar a de outra pessoa, copie as músicas para uma playlist sua no Spotify e importe essa.');
  return e;
}
async function myPlaylists() {
  if (!cfg.get().spotifyAccess) throw new Error('Conecte o Spotify em Configurações primeiro.');
  const me = await api('/me').catch(() => null);
  const out = [];
  for (let off = 0; off < 200; off += 50) {
    const r = await api(`/me/playlists?limit=50&offset=${off}`).catch(e => { throw friendly(e); });
    for (const p of (r.items || [])) {
      if (!p) continue;
      const own = !!(me && p.owner && p.owner.id === me.id) || !!p.collaborative;
      const total = (p.items && p.items.total) != null ? p.items.total : (p.tracks && p.tracks.total) || 0;
      out.push({ id: p.id, name: p.name || 'Sem nome', total, own });
    }
    if (!r.next) break;
  }
  return out;
}
async function playlist(q, max = 500) {
  if (!cfg.get().spotifyAccess) throw new Error('Conecte o Spotify em Configurações primeiro.');
  const m = PL_RE.exec(String(q || ''));
  const id = m ? m[1] : /^[A-Za-z0-9]{22}$/.test(q) ? q : '';
  if (!id) throw new Error('Link de playlist do Spotify inválido.');
  let title = 'Playlist do Spotify';
  try { const meta = await api(`/playlists/${id}?fields=name`); if (meta && meta.name) title = meta.name; } catch (e) { throw friendly(e); }
  const items = [];
  let skipped = 0;
  for (let off = 0; off < max; off += 50) {
    let r;
    try { r = await api(`/playlists/${id}/items?limit=50&offset=${off}`); } catch (e) { throw friendly(e); }
    for (const row of (r.items || [])) {
      const t = row && (row.item || row.track);
      if (!t || t.type === 'episode' || row.is_local || t.is_local || !t.id) { skipped++; continue; }
      items.push(toItem(t));
      if (items.length >= max) break;
    }
    if (!r.next || items.length >= max) break;
  }
  return { title, items, skipped };
}

module.exports = {
  login,
  loggedIn: () => !!cfg.get().spotifyAccess,
  logout: () => cfg.set({ spotifyAccess: '', spotifyRefresh: '', spotifyExpires: 0 }),
  search, playlist, myPlaylists, isPlaylistLink,
  play: uri => api('/me/player/play', { method: 'PUT', body: JSON.stringify({ uris: [uri] }) }),
  state: () => api('/me/player'),
  pause: () => api('/me/player/pause', { method: 'PUT' }),
  resume: () => api('/me/player/play', { method: 'PUT' }),
  setVolume: v => api('/me/player/volume?volume_percent=' + v, { method: 'PUT' })
};

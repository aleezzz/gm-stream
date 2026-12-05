const http = require('http');
const crypto = require('crypto');
const { shell } = require('electron');
const cfg = require('./config');

const PORT = 8888;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = 'user-modify-playback-state user-read-playback-state user-read-currently-playing';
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

const toItem = t => ({ id: t.id, uri: t.uri, title: `${t.artists.map(a => a.name).join(', ')} - ${t.name}`, durationSec: Math.round(t.duration_ms / 1000) });

async function search(q) {
  const m = q.match(/(?:track\/|spotify:track:)([A-Za-z0-9]{22})/);
  if (m) return toItem(await api('/tracks/' + m[1]));
  const r = await api('/search?type=track&limit=1&q=' + encodeURIComponent(q));
  if (!r.tracks.items.length) throw new Error('Nada encontrado no Spotify.');
  return toItem(r.tracks.items[0]);
}

module.exports = {
  login,
  loggedIn: () => !!cfg.get().spotifyAccess,
  logout: () => cfg.set({ spotifyAccess: '', spotifyRefresh: '', spotifyExpires: 0 }),
  search,
  play: uri => api('/me/player/play', { method: 'PUT', body: JSON.stringify({ uris: [uri] }) }),
  state: () => api('/me/player'),
  pause: () => api('/me/player/pause', { method: 'PUT' }),
  resume: () => api('/me/player/play', { method: 'PUT' }),
  setVolume: v => api('/me/player/volume?volume_percent=' + v, { method: 'PUT' })
};

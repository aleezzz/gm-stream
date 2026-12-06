// Playlists do song request: listas de músicas guardadas para tocar quando a fila de pedidos esvazia.
const cfg = require('./config');

const MAX_LISTS = 30, MAX_ITEMS = 500;
const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const keyOf = it => `${it.src}:${it.id}`;
const cleanItem = it => {
  const src = it && it.src === 'spotify' ? 'spotify' : 'youtube';
  const url = String((it && it.url) || '').slice(0, 400);
  return {
    src, id: String((it && it.id) || '').slice(0, 80), title: String((it && it.title) || 'Sem título').slice(0, 200),
    url: /^https?:\/\//i.test(url) ? url : '', uri: String((it && it.uri) || '').slice(0, 100),
    durationSec: Math.max(0, Math.round(Number(it && it.durationSec) || 0)), by: String((it && it.by) || '').slice(0, 40),
    // q: música importada do Spotify para tocar pelo YouTube: o vídeo é procurado na hora de tocar
    ...(src === 'youtube' && it && it.q ? { q: String(it.q).slice(0, 200) } : {}),
    ...(src === 'spotify' && it && /^https:\/\/i\.scdn\.co\/[\w/.-]{1,200}$/.test(it.image || '') ? { image: it.image } : {})
  };
};
const all = () => (cfg.get().playlists || []);
const save = lists => cfg.set({ playlists: lists });
const find = id => all().find(p => p.id === id);
const settings = () => ({ active: '', autoplay: false, shuffle: true, saveRequests: false, interrupt: true, ...(cfg.get().srPlaylist || {}) });

function mutate(id, fn) {
  const lists = all().map(p => ({ ...p, items: [...p.items] }));
  const pl = lists.find(p => p.id === id);
  if (!pl) throw new Error('Playlist não encontrada.');
  const r = fn(pl);
  save(lists);
  return r;
}
module.exports = {
  settings, find, keyOf,
  state: () => ({ playlists: all(), settings: settings() }),
  create(name) {
    name = String(name || '').trim().slice(0, 60);
    if (!name) throw new Error('Dê um nome para a playlist.');
    if (all().length >= MAX_LISTS) throw new Error(`Máximo de ${MAX_LISTS} playlists.`);
    const pl = { id: newId(), name, items: [] };
    save([...all(), pl]);
    return pl.id;
  },
  rename(id, name) {
    name = String(name || '').trim().slice(0, 60);
    if (!name) throw new Error('Dê um nome para a playlist.');
    mutate(id, pl => { pl.name = name; });
  },
  remove(id) {
    save(all().filter(p => p.id !== id));
    if (settings().active === id) cfg.set({ srPlaylist: { ...settings(), active: '', autoplay: false } });
  },
  // adiciona músicas; ignora repetidas. Devolve quantas entraram.
  add(id, items) {
    return mutate(id, pl => {
      const have = new Set(pl.items.map(keyOf));
      let n = 0;
      for (const raw of [].concat(items)) {
        const it = cleanItem(raw);
        if (!it.id || have.has(keyOf(it))) continue;
        if (pl.items.length >= MAX_ITEMS) throw new Error(`A playlist chegou no limite de ${MAX_ITEMS} músicas.`);
        pl.items.push(it); have.add(keyOf(it)); n++;
      }
      return n;
    });
  },
  removeItem(id, key) { mutate(id, pl => { pl.items = pl.items.filter(i => keyOf(i) !== key); }); },
  move(id, key, dir) {
    mutate(id, pl => {
      const i = pl.items.findIndex(x => keyOf(x) === key), j = i + (dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= pl.items.length) return;
      [pl.items[i], pl.items[j]] = [pl.items[j], pl.items[i]];
    });
  },
  clear(id) { mutate(id, pl => { pl.items = []; }); },
  setSettings(patch) {
    const s = settings(), n = { ...s };
    if ('active' in patch) n.active = find(patch.active) ? patch.active : '';
    for (const k of ['autoplay', 'shuffle', 'saveRequests', 'interrupt']) if (k in patch) n[k] = !!patch[k];
    cfg.set({ srPlaylist: n });
  }
};

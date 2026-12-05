// Emotes no chat: Twitch (vêm na mensagem), BetterTTV e FrankerFaceZ (carregados pelo GM).
(() => {
  let map = {}, on = true;
  const box = document.getElementById('chat-emotes');
  const img = (src, name) => {
    const i = document.createElement('img');
    i.className = 'emote'; i.src = src; i.alt = name; i.title = name; i.loading = 'lazy'; i.referrerPolicy = 'no-referrer'; i.decoding = 'async';
    i.onerror = () => i.replaceWith(document.createTextNode(name));   // se a imagem não carregar, volta a mostrar o texto
    return i;
  };
  const words = (text, frag) => {   // troca palavras que são emotes de terceiros
    text.split(/(\s+)/).forEach(w => {
      const e = Object.prototype.hasOwnProperty.call(map, w) ? map[w] : null;
      frag.appendChild(e ? img(e.u, w) : document.createTextNode(w));
    });
  };
  window.gmEmotes = {
    render(m) {
      if (!on) return document.createTextNode(m.text);
      const frag = document.createDocumentFragment();
      if (Array.isArray(m.fragments) && m.fragments.length) {
        for (const f of m.fragments) {
          if (f.emote && /^[\w-]+$/.test(f.emote)) frag.appendChild(img(`https://static-cdn.jtvnw.net/emoticons/v2/${f.emote}/default/dark/2.0`, f.text));
          else words(String(f.text || ''), frag);
        }
      } else words(String(m.text || ''), frag);
      return frag;
    }
  };
  async function load() {
    const r = await api.invoke('emotes:get');
    if (r.ok && r.data) { on = r.data.enabled; map = r.data.map || {}; box.checked = on; }
  }
  box.onchange = async () => { await call('cfg:set', { chatEmotes: box.checked }); load(); };
  api.on('emotes', load);
  load();
})();

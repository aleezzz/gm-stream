// Imagens animadas (SVG em loop, fundo transparente) e sons prontos para os alertas do GM.
// Tudo feito pelo próprio GM (sem direitos de terceiros) e já vem no instalador.
(function () {
  const IMAGES = [
    ['coracao', 'Coração'], ['estrela', 'Estrela'], ['coroa', 'Coroa'], ['presente', 'Presente'], ['diamante', 'Diamante'], ['foguete', 'Foguete'],
    ['moedas', 'Chuva de moedas'], ['confete', 'Confete'], ['raio', 'Raio neon'], ['fogos', 'Fogos'], ['trofeu', 'Troféu']
  ].map(([id, name]) => ({ id, name, file: id + '.svg' }));
  const SOUNDS = [
    ['sino', 'Sino'], ['dingdong', 'Ding dong'], ['fofo', 'Fofo'], ['levelup', 'Level up'], ['fanfarra', 'Fanfarra'], ['magia', 'Magia'],
    ['moeda', 'Moeda'], ['pop', 'Pop'], ['whoosh', 'Whoosh'], ['laser', 'Laser'], ['tambor', 'Tambor e prato'], ['sirene', 'Sirene']
  ].map(([id, name]) => ({ id, name, file: id + '.mp3' }));
  // Pacotes: imagem + som + animação para cada tipo de alerta.
  const PACKS = [
    { id: 'festa', name: 'Festa', types: {
      follow: ['coracao', 'fofo', 'bounce'], sub: ['estrela', 'levelup', 'zoom'], resub: ['coroa', 'fanfarra', 'bounce'], gift: ['presente', 'magia', 'bounce'],
      bits: ['diamante', 'moeda', 'zoom'], raid: ['foguete', 'sirene', 'up'], superchat: ['moedas', 'moeda', 'down'] } },
    { id: 'classico', name: 'Clássico', types: {
      follow: ['estrela', 'dingdong', 'fade'], sub: ['trofeu', 'sino', 'up'], resub: ['coroa', 'tambor', 'zoom'], gift: ['presente', 'sino', 'up'],
      bits: ['diamante', 'magia', 'fade'], raid: ['confete', 'fanfarra', 'zoom'], superchat: ['trofeu', 'dingdong', 'up'] } },
    { id: 'neon', name: 'Neon', types: {
      follow: ['raio', 'laser', 'left'], sub: ['fogos', 'whoosh', 'zoom'], resub: ['fogos', 'levelup', 'zoom'], gift: ['confete', 'pop', 'bounce'],
      bits: ['diamante', 'laser', 'right'], raid: ['raio', 'tambor', 'zoom'], superchat: ['moedas', 'whoosh', 'down'] } }
  ];
  const api = { IMAGES, SOUNDS, PACKS, find: id => IMAGES.concat(SOUNDS).find(x => x.id === id) || null };
  if (typeof window !== 'undefined') window.GMPresets = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

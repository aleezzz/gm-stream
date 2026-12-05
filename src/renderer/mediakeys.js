// Teclas de mídia do teclado (anterior, pausar/continuar, próxima) controlando o song request.
(() => {
  const box = $('sr-mediakeys'), msg = $('sr-mediakeys-msg');
  async function load() {
    const r = await call('media:status');
    if (!r.ok) return;
    box.checked = r.data.on;
    msg.textContent = r.data.on && r.data.fail ? '(outro programa está usando alguma tecla de mídia)' : '';
  }
  box.onchange = async () => { await call('cfg:set', { mediaKeys: box.checked }); load(); };
  load();
})();

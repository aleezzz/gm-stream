// Camada "Câmera" das cenas do GM: a fonte Navegador do OBS não tem acesso à webcam, então quem mostra a câmera
// é o próprio OBS. A cada troca de cena o GM coloca a fonte de vídeo escolhida (webcam) na cena do OBS que tem a
// fonte do GM, no lugar e no tamanho da camada, e esconde a câmera nas cenas do GM que não têm essa camada.
const CAM_KIND = /^(dshow_input|av_capture_input|macos-avcapture|v4l2_input|pipewire-camera|ndi_source|decklink-input)/;
const AUDIO_KIND = /^(wasapi|pulse_|coreaudio|alsa|jack|sndio|oss_|audio_line|sck_audio)/;
const GM_URL = /^https?:\/\/(127\.0\.0\.1|localhost):\d+\/overlay(\b|$|\?)/i;
const NEW_KIND = { win32: 'dshow_input', darwin: 'av_capture_input_v2', linux: 'v4l2_input' };

let chain = Promise.resolve(), timer = null, lastErr = '', lastErrAt = 0;
let last = null;   // resultado da última vez que a câmera foi colocada no OBS (aparece no Editor de cenas)

const CAP_KIND = /^(monitor_capture|window_capture|game_capture|screen_capture|display_capture|xshm_input|xcomposite_input|pipewire-(desktop|screen|window)-capture)/;
async function listInputs(obs) {
  const r = await obs.request('GetInputList');
  const inputs = (r.inputs || [])
    .filter(i => !AUDIO_KIND.test(i.inputKind || '') && i.inputKind !== 'browser_source')
    .map(i => ({ name: i.inputName, kind: i.inputKind || '', camera: CAM_KIND.test(i.inputKind || ''), capture: CAP_KIND.test(i.inputKind || '') }))
    .sort((a, b) => (b.camera - a.camera) || (b.capture - a.capture) || a.name.localeCompare(b.name));
  // cenas do OBS também podem entrar como fonte (cena dentro de cena)
  const sl = await obs.request('GetSceneList').catch(() => ({ scenes: [] }));
  const scenes = (sl.scenes || []).map(x => ({ name: x.sceneName, kind: 'scene', scene: true })).sort((a, b) => a.name.localeCompare(b.name));
  return [...inputs, ...scenes];
}

async function programScene(obs) {
  const r = await obs.request('GetCurrentProgramScene');
  return r.sceneName || r.currentProgramSceneName || '';
}

// Acha a fonte Navegador do GM (link 127.0.0.1:porta/overlay) na cena do OBS.
async function findGm(obs, items) {
  for (const it of items.filter(i => i.inputKind === 'browser_source')) {
    const s = await obs.request('GetInputSettings', { inputName: it.sourceName }).catch(() => null);
    if (s && GM_URL.test((s.inputSettings && s.inputSettings.url) || '')) return it;
  }
  return null;
}

async function setTransform(obs, sceneName, id, t) {
  try { await obs.request('SetSceneItemTransform', { sceneName, sceneItemId: id, sceneItemTransform: { ...t, cropToBounds: true } }); }
  catch { await obs.request('SetSceneItemTransform', { sceneName, sceneItemId: id, sceneItemTransform: t }); }   // OBS antigo, sem "cortar nos limites"
}

// active: camadas de câmera visíveis da cena atual do GM. all: todas as camadas de câmera (de todas as cenas).
async function apply(obs, active, all, flips) {
  if (!obs.state || !obs.state.connected || !all.length) return { skipped: 'off' };
  const sceneName = await programScene(obs);
  if (!sceneName) return { skipped: 'scene' };
  let items = (await obs.request('GetSceneItemList', { sceneName })).sceneItems || [];
  const gm = await findGm(obs, items);
  if (!gm) return { skipped: 'nogm', sceneName };   // cena do OBS sem a fonte do GM (ex.: uma cena própria do OBS): não mexe

  // camada sem fonte escolhida: usa a primeira câmera do OBS
  let auto = '';
  if (all.some(l => !l.source && l.kind !== 'src')) { const cams = (await listInputs(obs)).filter(i => i.camera); auto = cams.length ? cams[0].name : ''; }
  const src = l => l.source || (l.kind === 'src' ? '' : auto);
  const managed = new Set(all.map(src).filter(Boolean));
  const v = await obs.request('GetVideoSettings');
  const W = v.baseWidth || 1920, H = v.baseHeight || 1080;
  const problems = [], placed = [];

  // a fonte dentro de um grupo do OBS: o GM não consegue mexer nela de lá (ela ficaria parada, grande ou pequena)
  for (const g of items.filter(i => i.isGroup)) {
    const kids = (await obs.request('GetGroupSceneItemList', { sceneName: g.sourceName }).catch(() => ({ sceneItems: [] }))).sceneItems || [];
    for (const k of kids) if (managed.has(k.sourceName) && k.sceneItemEnabled) problems.push(`"${k.sourceName}" está dentro do grupo "${g.sourceName}" no OBS e fica parada lá. Tire ela do grupo ou esconda essa cópia`);
  }
  // 1) tira da tela o que não está na cena atual do GM. Não desliga no OBS: só leva para fora da tela.
  //    Desligada, a webcam e a captura de tela/jogo levam 1 a 2 s para voltar (tela preta ou câmera atrasada);
  //    fora da tela elas continuam ligadas e voltam na hora.
  const want = new Map();   // fonte -> camada (a primeira da cena atual que usa a fonte)
  for (const l of active) { const n = src(l); if (n && !want.has(n)) want.set(n, l); }
  for (const name of managed) {
    if (want.has(name)) continue;
    const it = items.find(i => i.sourceName === name);
    if (!it) continue;
    await obs.request('SetSceneItemTransform', { sceneName, sceneItemId: it.sceneItemId, sceneItemTransform: { positionX: -3 * W, positionY: -3 * H, alignment: 5 } }).catch(() => {});
    if (!it.sceneItemEnabled) await obs.request('SetSceneItemEnabled', { sceneName, sceneItemId: it.sceneItemId, sceneItemEnabled: true });
  }
  // 2) coloca as da cena atual. A ordem segue o editor: atrás do GM, a camada de cima no editor fica mais perto do GM;
  //    na frente do GM, a de cima no editor fica por cima de tudo.
  const list = [...want.entries()];
  const order = [...list.filter(([, l]) => !l.front), ...list.filter(([, l]) => l.front).reverse()];
  const idx = async id => (await obs.request('GetSceneItemIndex', { sceneName, sceneItemId: id })).sceneItemIndex;
  for (const [name, lay] of order) {
    let it = items.find(i => i.sourceName === name);
    if (!it) {
      try {
        const r = await obs.request('CreateSceneItem', { sceneName, sourceName: name, sceneItemEnabled: true });
        it = { sceneItemId: r.sceneItemId, sourceName: name };
        const fl = flips && flips[name];   // câmera espelhada em Som e imagem: a nova cópia também
        if (fl && (fl.flipH || fl.flipV)) await obs.request('SetSceneItemTransform', { sceneName, sceneItemId: it.sceneItemId, sceneItemTransform: { scaleX: fl.flipH ? -1 : 1, scaleY: fl.flipV ? -1 : 1 } }).catch(() => {});
        items = [...items, { ...it, sceneItemEnabled: true }];
      } catch (e) { problems.push(/scene|cena|recurs|itself/i.test(e.message) ? `a cena "${name}" não pode entrar dentro dela mesma` : `a fonte "${name}" não existe no OBS`); continue; }
    }
    // Corte feito no GM (Alt + borda): em pixels da fonte do OBS
    let crop = { cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 };
    if (lay.crop) {
      const tr = await obs.request('GetSceneItemTransform', { sceneName, sceneItemId: it.sceneItemId }).catch(() => null);
      const sw = tr && tr.sceneItemTransform && tr.sceneItemTransform.sourceWidth, sh = tr && tr.sceneItemTransform && tr.sceneItemTransform.sourceHeight;
      if (sw && sh) crop = { cropLeft: Math.round(lay.crop.l * sw), cropTop: Math.round(lay.crop.t * sh), cropRight: Math.round(lay.crop.r * sw), cropBottom: Math.round(lay.crop.b * sh) };
    }
    const want2 = {
      positionX: (lay.x / 100) * W, positionY: (lay.y / 100) * H, alignment: 5, rotation: 0, ...crop,
      boundsType: lay.fit === 'fit' ? 'OBS_BOUNDS_SCALE_INNER' : 'OBS_BOUNDS_SCALE_OUTER', boundsAlignment: 0,
      boundsWidth: Math.max(2, (lay.w / 100) * W), boundsHeight: Math.max(2, (lay.h / 100) * H)
    };
    // a mesma fonte aparece mais de uma vez nesta cena do OBS: todas vão para o mesmo lugar (senão uma cópia fica grande)
    const copies = items.filter(i => i.sourceName === name && i.sceneItemId !== it.sceneItemId);
    for (const cp of [it, ...copies]) await setTransform(obs, sceneName, cp.sceneItemId, want2);
    // confere se o OBS aceitou; se não, tenta de novo do jeito mais simples
    const got = await obs.request('GetSceneItemTransform', { sceneName, sceneItemId: it.sceneItemId }).then(r => r.sceneItemTransform || {}).catch(() => null);
    const off = got && (Math.abs((got.positionX || 0) - want2.positionX) > 2 || Math.abs((got.positionY || 0) - want2.positionY) > 2 || Math.abs((got.boundsWidth || 0) - want2.boundsWidth) > 2 || Math.abs((got.boundsHeight || 0) - want2.boundsHeight) > 2);
    if (off) {
      await obs.request('SetSceneItemTransform', { sceneName, sceneItemId: it.sceneItemId, sceneItemTransform: { boundsType: want2.boundsType, boundsWidth: want2.boundsWidth, boundsHeight: want2.boundsHeight, boundsAlignment: 0 } }).catch(() => {});
      await obs.request('SetSceneItemTransform', { sceneName, sceneItemId: it.sceneItemId, sceneItemTransform: { positionX: want2.positionX, positionY: want2.positionY, alignment: 5 } }).catch(() => {});
      const again = await obs.request('GetSceneItemTransform', { sceneName, sceneItemId: it.sceneItemId }).then(r => r.sceneItemTransform || {}).catch(() => null);
      if (again && Math.abs((again.boundsWidth || 0) - want2.boundsWidth) > 2) problems.push(`o OBS não aceitou mudar o tamanho de "${name}" (está ${Math.round(again.boundsWidth || again.width || 0)}x${Math.round(again.boundsHeight || again.height || 0)}). Confira se ela não está travada (cadeado) no OBS`);
    }
    for (const cp of copies) await obs.request('SetSceneItemEnabled', { sceneName, sceneItemId: cp.sceneItemId, sceneItemEnabled: false }).catch(() => {});
    placed.push({ name, x: Math.round(want2.positionX), y: Math.round(want2.positionY), w: Math.round(want2.boundsWidth), h: Math.round(want2.boundsHeight), copies: copies.length });
    const [ci, gi] = [await idx(it.sceneItemId), await idx(gm.sceneItemId)];
    if (lay.front) { if (ci !== gi + 1) await obs.request('SetSceneItemIndex', { sceneName, sceneItemId: it.sceneItemId, sceneItemIndex: ci < gi ? gi : gi + 1 }); }
    else if (ci !== gi - 1) await obs.request('SetSceneItemIndex', { sceneName, sceneItemId: it.sceneItemId, sceneItemIndex: ci > gi ? gi : gi - 1 });
    await obs.request('SetSceneItemEnabled', { sceneName, sceneItemId: it.sceneItemId, sceneItemEnabled: true });
  }
  if (all.some(l => !l.source && l.kind !== 'src') && !auto) problems.push('não achei nenhuma câmera no OBS');
  return { sceneName, problems, placed };
}

// Agenda uma sincronização (várias trocas seguidas viram uma só) e roda uma de cada vez.
function sync(obs, active, all, onProblem, flips) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    chain = chain.then(() => apply(obs, active, all, flips)).then(r => {
      last = { at: Date.now(), ...(r || {}) };
      if (r && r.problems && r.problems.length && onProblem) {
        const msg = 'Câmera: ' + r.problems.join('; ') + '. Escolha a fonte certa na camada Câmera (Editor de cenas).';
        if (msg !== lastErr || Date.now() - lastErrAt > 60000) { lastErr = msg; lastErrAt = Date.now(); onProblem(msg); }
      }
    }).catch(e => {
      last = { at: Date.now(), error: e.message };
      if (onProblem && (e.message !== lastErr || Date.now() - lastErrAt > 20000)) { lastErr = e.message; lastErrAt = Date.now(); onProblem('Câmera no OBS: ' + e.message); }
    });
  }, 150);
}

// Cria no OBS uma webcam ou uma captura (tela, janela, jogo) e devolve a lista de aparelhos/telas/janelas para escolher.
const NEW = {
  camera: { name: 'Câmera (GM)', kind: { win32: 'dshow_input', darwin: 'av_capture_input_v2', linux: 'v4l2_input' } },
  screen: { name: 'Captura de tela (GM)', kind: { win32: 'monitor_capture', darwin: 'screen_capture', linux: 'xshm_input' } },
  window: { name: 'Captura de janela (GM)', kind: { win32: 'window_capture', darwin: 'screen_capture', linux: 'xcomposite_input' }, settings: { darwin: { type: 1 } } },
  game: { name: 'Captura de jogo (GM)', kind: { win32: 'game_capture' }, settings: { win32: { capture_mode: 'any_fullscreen' } } }
};
async function create(obs, what) {
  if (!obs.state || !obs.state.connected) throw new Error('Conecte o OBS primeiro (painel OBS).');
  const n = NEW[what] || NEW.camera;
  const kind = n.kind[process.platform];
  if (!kind) throw new Error('A captura de jogo só existe no OBS do Windows. Use a captura de tela ou de janela.');
  const inputName = n.name;
  const existing = await listInputs(obs);
  if (!existing.some(i => i.name === inputName)) {
    const sceneName = await programScene(obs);
    await obs.request('CreateInput', { sceneName, inputName, inputKind: kind, inputSettings: (n.settings && n.settings[process.platform]) || {}, sceneItemEnabled: false });
  }
  const devs = what === 'game' ? [] : await devices(obs, inputName);
  if (devs.length && what !== 'window') await setDevice(obs, inputName, devs[0].value);   // janela: a pessoa escolhe
  return { name: inputName, devices: devs };
}
const DEV_PROP = {
  dshow_input: ['video_device_id'], v4l2_input: ['device_id'], av_capture_input_v2: ['device'], av_capture_input: ['device'], 'macos-avcapture': ['device'],
  monitor_capture: ['monitor_id', 'monitor'], window_capture: ['window'], game_capture: ['window'], screen_capture: ['display_uuid', 'window'], display_capture: ['display_uuid', 'display'],
  xshm_input: ['screen'], xcomposite_input: ['capture_window']
};
async function devProps(obs, inputName) {
  const k = (await obs.request('GetInputSettings', { inputName })).inputKind || 'dshow_input';
  return DEV_PROP[k] || ['video_device_id'];
}
async function devices(obs, inputName) {
  for (const propertyName of await devProps(obs, inputName)) {
    const r = await obs.request('GetInputPropertiesListPropertyItems', { inputName, propertyName }).catch(() => ({ propertyItems: [] }));
    const list = (r.propertyItems || []).filter(i => i.itemEnabled !== false && i.itemValue !== '' && i.itemValue != null).map(i => ({ label: i.itemName, value: i.itemValue, prop: propertyName }));
    if (list.length) return list;
  }
  return [];
}
async function setDevice(obs, inputName, value) {
  const list = await devices(obs, inputName);
  const hit = list.find(d => String(d.value) === String(value));
  const propertyName = hit ? hit.prop : (await devProps(obs, inputName))[0];
  await obs.request('SetInputSettings', { inputName, inputSettings: { [propertyName]: hit ? hit.value : value } });
}

module.exports = { listInputs, sync, apply, create, devices, setDevice, status: () => last };

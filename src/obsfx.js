// Som e imagem: filtros do OBS para a voz e a câmera, calibração do microfone e verificação da live.
// Todos os filtros que o GM cria começam com "GM · ", então dá para mexer e remover só os nossos.
const P = 'GM · ';
const VOICE = ['Ruído', 'Noise gate', 'Ganho', 'Compressor', 'Limitador'];   // ordem da cadeia
const CAM = ['Cor', 'Nitidez'];
const MIC_KIND = /^(wasapi_input_capture|pulse_input_capture|coreaudio_input_capture|alsa_input_capture|jack_input_client|sndio_input|oss_input_capture)/;

const db = v => (v > 0 ? 20 * Math.log10(v) : -100);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;

async function audioInputs(obs) {
  const [list, spec] = await Promise.all([obs.request('GetInputList'), obs.request('GetSpecialInputs').catch(() => ({}))]);
  const mics = [spec.mic1, spec.mic2, spec.mic3, spec.mic4].filter(Boolean);
  return (list.inputs || [])
    .filter(i => MIC_KIND.test(i.inputKind || '') || mics.includes(i.inputName))
    .map(i => ({ name: i.inputName, kind: i.inputKind, mic: i.inputName === spec.mic1 }))
    .sort((a, b) => (b.mic - a.mic) || a.name.localeCompare(b.name));
}

async function gmFilters(obs, sourceName) {
  const r = await obs.request('GetSourceFilterList', { sourceName });
  return (r.filters || []).filter(f => (f.filterName || '').startsWith(P));
}

// Cria ou atualiza um filtro nosso (e liga/desliga)
async function put(obs, sourceName, name, kind, settings, enabled) {
  const filterName = P + name;
  const have = await obs.request('GetSourceFilter', { sourceName, filterName }).catch(() => null);
  if (!have) await obs.request('CreateSourceFilter', { sourceName, filterName, filterKind: kind, filterSettings: settings });
  else await obs.request('SetSourceFilterSettings', { sourceName, filterName, filterSettings: settings, overlay: true });
  await obs.request('SetSourceFilterEnabled', { sourceName, filterName, filterEnabled: enabled !== false });
}
// Põe os nossos filtros no fim da lista, na ordem certa (depois dos filtros que a pessoa já tinha)
async function order(obs, sourceName, names) {
  const all = (await obs.request('GetSourceFilterList', { sourceName })).filters || [];
  const ours = names.map(n => P + n).filter(n => all.some(f => f.filterName === n));
  let idx = all.length - ours.length;
  for (const filterName of ours) await obs.request('SetSourceFilterIndex', { sourceName, filterName, filterIndex: idx++ });
}
async function removeOurs(obs, sourceName) {
  const ours = await gmFilters(obs, sourceName);
  for (const f of ours) await obs.request('RemoveSourceFilter', { sourceName, filterName: f.filterName });
  return ours.length;
}

// ---- Voz ----
// v: { noise: 'off'|'light'|'strong', gain: dB, gate: bool, gateOpen: dB, comp: 'off'|'light'|'medium'|'strong', limiter: bool }
const VOICE_DEF = { noise: 'strong', gain: 0, gate: true, gateOpen: -36, comp: 'medium', limiter: true };
function voiceNorm(v) {
  v = { ...VOICE_DEF, ...(v || {}) };
  return {
    noise: ['off', 'light', 'strong'].includes(v.noise) ? v.noise : 'strong', gain: round(clamp(Number(v.gain) || 0, -20, 30)),
    gate: !!v.gate, gateOpen: round(clamp(Number(v.gateOpen) || -36, -70, -10)), comp: ['off', 'light', 'medium', 'strong'].includes(v.comp) ? v.comp : 'medium', limiter: v.limiter !== false
  };
}
const COMP = { light: { ratio: 2.5, threshold: -16 }, medium: { ratio: 4, threshold: -18 }, strong: { ratio: 6, threshold: -22 } };

async function applyVoice(obs, sourceName, v) {
  v = voiceNorm(v);
  await put(obs, sourceName, 'Ruído', 'noise_suppress_filter_v2', v.noise === 'light' ? { method: 'speex', suppress_level: -20 } : { method: 'rnnoise' }, v.noise !== 'off');
  await put(obs, sourceName, 'Noise gate', 'noise_gate_filter', { open_threshold: v.gateOpen, close_threshold: v.gateOpen - 6, attack_time: 25, hold_time: 200, release_time: 150 }, v.gate);
  await put(obs, sourceName, 'Ganho', 'gain_filter', { db: v.gain }, v.gain !== 0);
  const c = COMP[v.comp] || COMP.medium;
  await put(obs, sourceName, 'Compressor', 'compressor_filter', { ratio: c.ratio, threshold: c.threshold, attack_time: 6, release_time: 60, output_gain: 0, sidechain_source: 'none' }, v.comp !== 'off');
  await put(obs, sourceName, 'Limitador', 'limiter_filter', { threshold: -1, release_time: 60 }, v.limiter);
  await order(obs, sourceName, VOICE);
  return v;
}
async function readVoice(obs, sourceName) {
  const fl = await gmFilters(obs, sourceName);
  if (!fl.length) return { applied: false, settings: { ...VOICE_DEF } };
  const f = n => fl.find(x => x.filterName === P + n);
  const v = { ...VOICE_DEF };
  const r = f('Ruído'); if (r) v.noise = !r.filterEnabled ? 'off' : (r.filterSettings && r.filterSettings.method === 'speex' ? 'light' : 'strong');
  const g = f('Noise gate'); if (g) { v.gate = !!g.filterEnabled; v.gateOpen = (g.filterSettings && g.filterSettings.open_threshold) != null ? g.filterSettings.open_threshold : v.gateOpen; }
  const gn = f('Ganho'); if (gn) v.gain = gn.filterEnabled ? ((gn.filterSettings && gn.filterSettings.db) || 0) : 0;
  const c = f('Compressor'); if (c) { const ratio = (c.filterSettings && c.filterSettings.ratio) || 4; v.comp = !c.filterEnabled ? 'off' : ratio <= 3 ? 'light' : ratio >= 5.5 ? 'strong' : 'medium'; }
  const l = f('Limitador'); if (l) v.limiter = !!l.filterEnabled;
  return { applied: true, settings: voiceNorm(v), filters: fl.map(x => ({ name: x.filterName.slice(P.length), on: !!x.filterEnabled })) };
}

// Calibração: liga só a remoção de ruído, escuta ~10 s e calcula ganho e noise gate para a voz da pessoa.
// samples: lista de [magnitudeDb, peakDb] do medidor do OBS (depois dos filtros ligados e do volume do mixer).
function calibrate(samples, faderDb) {
  const pre = samples.map(([m, p]) => [m - faderDb, p - faderDb]).filter(([m]) => m > -95);
  if (pre.length < 20) throw new Error('Não ouvi nada no microfone. Confira se é o microfone certo e se ele não está mudo no OBS.');
  const mags = pre.map(x => x[0]).sort((a, b) => a - b);
  const q = (arr, p) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(p * (arr.length - 1))))];
  const noise = q(mags, 0.15);
  const peaks = pre.map(x => x[1]).filter(p => p > noise + 12).sort((a, b) => a - b);
  if (peaks.length < 10) throw new Error('Quase não ouvi a sua voz. Repita falando normalmente durante os 10 segundos.');
  const speech = q(peaks, 0.9);   // pico típico da fala
  const gain = round(clamp(-9 - speech, -20, 30));   // fala chegando perto de -9 dB antes do compressor
  const gateOpen = round(clamp(Math.max(noise + 10, speech - 32), -70, -20));
  return { noise: round(noise), speech: round(speech), gain, gateOpen, verdict: speech < -45 ? 'baixo' : speech > -6 ? 'alto' : 'ok' };
}

// ---- Câmera ----
// c: { brightness -0.5..0.5, contrast -1..1, saturation -1..1, temp -50..50, sharp 0..0.5 }
const CAM_PRESETS = {
  natural: { brightness: 0.02, contrast: 0.12, saturation: 0.1, temp: 0, sharp: 0.08 },
  quente: { brightness: 0.03, contrast: 0.12, saturation: 0.14, temp: 22, sharp: 0.08 },
  frio: { brightness: 0.02, contrast: 0.14, saturation: 0.05, temp: -20, sharp: 0.08 },
  vibrante: { brightness: 0.03, contrast: 0.22, saturation: 0.35, temp: 6, sharp: 0.1 }
};
function camNorm(c) {
  c = { ...CAM_PRESETS.natural, ...(c || {}) };
  return { brightness: round(clamp(+c.brightness || 0, -0.5, 0.5), 3), contrast: round(clamp(+c.contrast || 0, -1, 1), 3), saturation: round(clamp(+c.saturation || 0, -1, 1), 3), temp: Math.round(clamp(+c.temp || 0, -50, 50)), sharp: round(clamp(+c.sharp || 0, 0, 0.5), 3) };
}
// temperatura -> multiplicador de cor (formato do OBS: 0xAABBGGRR)
function tempColor(t) {
  const k = t / 50;   // -1 (frio) .. 1 (quente)
  const r = Math.round(255 * (k < 0 ? 1 + k * 0.12 : 1));
  const g = Math.round(255 * (1 - Math.abs(k) * 0.03));
  const b = Math.round(255 * (k > 0 ? 1 - k * 0.16 : 1));
  return ((0xff << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
async function applyCam(obs, sourceName, c) {
  c = camNorm(c);
  await put(obs, sourceName, 'Cor', 'color_filter_v2', { brightness: c.brightness, contrast: c.contrast, saturation: c.saturation, gamma: 0, hue_shift: 0, opacity: 1, color_multiply: tempColor(c.temp), color_add: 0xff000000 }, true);
  await put(obs, sourceName, 'Nitidez', 'sharpness_filter_v2', { sharpness: c.sharp }, c.sharp > 0);
  await order(obs, sourceName, CAM);
  return c;
}
async function readCam(obs, sourceName) {
  const fl = await gmFilters(obs, sourceName);
  const cor = fl.find(x => x.filterName === P + 'Cor'), sh = fl.find(x => x.filterName === P + 'Nitidez');
  if (!cor) return { applied: false, settings: { ...CAM_PRESETS.natural } };
  const s = cor.filterSettings || {};
  const mul = Number(s.color_multiply) || 0xffffffff, r = mul & 255, b = (mul >> 16) & 255;
  const temp = r < 255 ? -Math.round((1 - r / 255) / 0.12 * 50) : b < 255 ? Math.round((1 - b / 255) / 0.16 * 50) : 0;
  return { applied: true, settings: camNorm({ brightness: s.brightness || 0, contrast: s.contrast || 0, saturation: s.saturation || 0, temp, sharp: sh && sh.filterEnabled ? ((sh.filterSettings && sh.filterSettings.sharpness) || 0) : 0 }) };
}
async function shot(obs, sourceName) {
  const r = await obs.request('GetSourceScreenshot', { sourceName, imageFormat: 'jpg', imageWidth: 480, imageCompressionQuality: 70 });
  return r.imageData || '';
}

// ---- Verificação da live (Twitch) ----
const HW = /nvenc|amf|amd|qsv|quicksync|apple|vt_|videotoolbox|vaapi/i;
async function check(obs) {
  const out = [];
  const add = (level, title, detail) => out.push({ level, title, detail });
  const v = await obs.request('GetVideoSettings');
  const fps = v.fpsNumerator && v.fpsDenominator ? v.fpsNumerator / v.fpsDenominator : 0;
  const oh = v.outputHeight || 0;
  if (oh) add([1080, 936, 900, 720].includes(oh) ? 'ok' : 'warn', `Resolução de saída: ${v.outputWidth}x${oh}`, [1080, 936, 900, 720].includes(oh) ? 'Boa para a Twitch.' : 'Para a Twitch, use 1920x1080, 1664x936, 1600x900 ou 1280x720 (Configurações > Vídeo > Resolução de saída).');
  if (v.baseHeight && v.baseHeight < oh) add('warn', 'A tela base é menor que a saída', 'A resolução base (tela) está menor que a de saída: a imagem é esticada. Deixe a base igual ou maior que a saída.');
  if (fps) add(Math.round(fps) === 60 || Math.round(fps) === 30 ? 'ok' : 'warn', `Quadros por segundo: ${round(fps, 2)}`, Math.round(fps) === 60 ? 'Ótimo para jogos.' : Math.round(fps) === 30 ? 'Funciona; 60 fps deixa jogos mais suaves se o PC e a internet aguentarem.' : 'Use 30 ou 60 fps (Configurações > Vídeo > Valores comuns de FPS).');
  const gp = (category, name) => obs.request('GetProfileParameter', { parameterCategory: category, parameterName: name }).then(r => r.parameterValue).catch(() => null);
  const mode = await gp('Output', 'Mode');
  let bitrate = null, enc = null;
  if (mode === 'Simple' || !mode) { bitrate = Number(await gp('SimpleOutput', 'VBitrate')) || null; enc = await gp('SimpleOutput', 'StreamEncoder'); }
  else enc = await gp('AdvOut', 'Encoder');
  if (bitrate) {
    const ideal = oh >= 1080 && fps > 50 ? [6000, 6000] : oh >= 900 ? [4500, 6000] : [3000, 4500];
    add(bitrate > 6000 ? 'bad' : bitrate < ideal[0] ? 'warn' : 'ok', `Taxa de bits do vídeo: ${bitrate} kbps`,
      bitrate > 6000 ? 'A Twitch recomenda no máximo 6000 kbps; acima disso quem assiste pode travar. Baixe para 6000.' : bitrate < ideal[0] ? `Para ${oh}p${Math.round(fps)}, use de ${ideal[0]} a ${ideal[1]} kbps se a sua internet de upload aguentar (uns 30% a mais que isso de folga).` : 'Dentro do recomendado.');
  } else add('info', 'Taxa de bits do vídeo', 'No modo Avançado o OBS não informa a taxa de bits por aqui. Confira em Configurações > Saída > Transmissão: até 6000 kbps para a Twitch.');
  if (enc) add(HW.test(enc) ? 'ok' : 'warn', `Codificador: ${enc}`, HW.test(enc) ? 'Codificador da placa de vídeo: o jogo não perde desempenho.' : 'Codificador do processador (x264). Se o jogo engasgar, troque para o da placa de vídeo (NVENC, AMF ou QuickSync) em Configurações > Saída.');
  const sr = Number(await gp('Audio', 'SampleRate'));
  if (sr) add(sr === 48000 ? 'ok' : 'warn', `Áudio: ${sr / 1000} kHz`, sr === 48000 ? 'Recomendado.' : 'Use 48 kHz (Configurações > Áudio) para evitar chiado e áudio fora de sincronia.');
  const st = await obs.request('GetStats').catch(() => null);
  if (st) {
    const rs = st.renderTotalFrames ? st.renderSkippedFrames / st.renderTotalFrames * 100 : 0;
    const os = st.outputTotalFrames ? st.outputSkippedFrames / st.outputTotalFrames * 100 : 0;
    add(rs > 1 ? 'bad' : 'ok', `Quadros perdidos por desenho: ${round(rs, 2)}%`, rs > 1 ? 'A placa de vídeo está no limite. Limite o FPS do jogo ou abra o OBS como administrador.' : 'Sem problema.');
    add(os > 1 ? 'bad' : 'ok', `Quadros perdidos pela codificação: ${round(os, 2)}%`, os > 1 ? 'O codificador não está dando conta. Use o da placa de vídeo ou baixe a resolução/FPS.' : 'Sem problema.');
    if (st.cpuUsage != null) add(st.cpuUsage > 80 ? 'warn' : 'ok', `Uso do processador pelo OBS: ${round(st.cpuUsage, 0)}%`, st.cpuUsage > 80 ? 'Alto. Feche programas e prefira o codificador da placa de vídeo.' : 'Normal.');
  }
  const spec = await obs.request('GetSpecialInputs').catch(() => ({}));
  if (spec.mic1) {
    const fl = await gmFilters(obs, spec.mic1).catch(() => []);
    add(fl.length ? 'ok' : 'info', `Microfone: ${spec.mic1}`, fl.length ? 'Com os filtros de voz do GM.' : 'Sem os filtros de voz do GM. Use a aba Voz para melhorar o som.');
  }
  return out;
}

// ---- Efeitos da câmera ----
// fx: { flipH, flipV, shape: 'rect'|'round'|'circle', zoom: 0..40 (%), bg: 'none'|'remove'|'blur'|'green', bgStrength: 0..1 }
const FX_DEF = { flipH: false, flipV: false, shape: 'rect', zoom: 0, bg: 'none', bgStrength: 0.5 };
function fxNorm(f) {
  f = { ...FX_DEF, ...(f || {}) };
  return { flipH: !!f.flipH, flipV: !!f.flipV, shape: ['rect', 'round', 'circle'].includes(f.shape) ? f.shape : 'rect', zoom: Math.round(clamp(+f.zoom || 0, 0, 40)), bg: ['none', 'remove', 'blur', 'green'].includes(f.bg) ? f.bg : 'none', bgStrength: round(clamp(f.bgStrength == null ? 0.5 : +f.bgStrength, 0, 1), 2) };
}
// Quais filtros de fundo existem neste OBS (NVIDIA vem com o OBS em placas RTX; o outro é o plugin Background Removal)
async function bgProviders(obs) {
  const r = await obs.request('GetSourceFilterKindList').catch(() => null);
  if (!r || !Array.isArray(r.sourceFilterKinds)) return { known: false, nvidia: false, nvidiaBlur: false, plugin: false };
  const k = r.sourceFilterKinds;
  return { known: true, nvidia: k.includes('nv_greenscreen_filter'), nvidiaBlur: k.includes('nv_background_blur_filter'), plugin: k.includes('background_removal') };
}
// PNG (RGBA) gerado aqui mesmo, para a máscara de formato (círculo / cantos arredondados)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(w, h, alpha) {
  const zlib = require('zlib');
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 4 + 1) + 1 + x * 4; raw[o] = raw[o + 1] = raw[o + 2] = 255; raw[o + 3] = alpha(x + 0.5, y + 0.5); } }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function maskFile(dir, shape, w, h) {
  const fs = require('fs'), path = require('path');
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `gm_mascara_${shape}_${w}x${h}.png`);
  if (fs.existsSync(f)) return f;
  const r = Math.min(w, h) * 0.12, aa = v => Math.round(clamp(v, 0, 1) * 255);
  fs.writeFileSync(f, png(w, h, shape === 'circle'
    ? (x, y) => aa(w / 2 - Math.hypot(x - w / 2, y - h / 2) + 0.5)
    : (x, y) => { const dx = Math.max(r - x, 0, x - (w - r)), dy = Math.max(r - y, 0, y - (h - r)); return dx && dy ? aa(r - Math.hypot(dx, dy) + 0.5) : 255; }));
  return f;
}
async function sourceSize(obs, sourceName) {
  const sl = await obs.request('GetSceneList');
  for (const sc of sl.scenes || []) {
    const items = (await obs.request('GetSceneItemList', { sceneName: sc.sceneName })).sceneItems || [];
    const it = items.find(i => i.sourceName === sourceName);
    if (it) { const t = (await obs.request('GetSceneItemTransform', { sceneName: sc.sceneName, sceneItemId: it.sceneItemId })).sceneItemTransform || {}; if (t.sourceWidth) return { w: t.sourceWidth, h: t.sourceHeight }; }
  }
  return { w: 1920, h: 1080 };
}
// espelhar / de cabeça para baixo: é a escala negativa do item nas cenas (o OBS faz assim no "Espelhar horizontalmente")
async function applyFlip(obs, sourceName, fx) {
  const sl = await obs.request('GetSceneList');
  let n = 0;
  for (const sc of sl.scenes || []) {
    const items = (await obs.request('GetSceneItemList', { sceneName: sc.sceneName })).sceneItems || [];
    for (const it of items.filter(i => i.sourceName === sourceName)) {
      const t = (await obs.request('GetSceneItemTransform', { sceneName: sc.sceneName, sceneItemId: it.sceneItemId })).sceneItemTransform || {};
      const sx = Math.abs(t.scaleX || 1) * (fx.flipH ? -1 : 1), sy = Math.abs(t.scaleY || 1) * (fx.flipV ? -1 : 1);
      if (sx !== t.scaleX || sy !== t.scaleY) { await obs.request('SetSceneItemTransform', { sceneName: sc.sceneName, sceneItemId: it.sceneItemId, sceneItemTransform: { scaleX: sx, scaleY: sy } }); n++; }
    }
  }
  return n;
}
async function drop(obs, sourceName, name) { await obs.request('RemoveSourceFilter', { sourceName, filterName: P + name }).catch(() => {}); }
async function applyEffects(obs, sourceName, fx, mediaDir) {
  fx = fxNorm(fx);
  const warn = [];
  await applyFlip(obs, sourceName, fx);
  // fundo
  const prov = await bgProviders(obs);
  const prevFundo = await obs.request('GetSourceFilter', { sourceName, filterName: P + 'Fundo' }).catch(() => null);
  const want = fx.bg === 'none' ? null
    : fx.bg === 'green' ? { kind: 'chroma_key_filter_v2', s: { key_color_type: 'green', similarity: Math.round(300 + fx.bgStrength * 300), smoothness: 80, spill: 100 } }
    : fx.bg === 'blur' ? (prov.nvidiaBlur ? { kind: 'nv_background_blur_filter', s: { intensity: fx.bgStrength } } : prov.plugin || !prov.known ? { kind: 'background_removal', s: { v2_BlurBg: true, v2_BlurBg_Factor: round(2 + fx.bgStrength * 14), blur_background: Math.round(2 + fx.bgStrength * 14) } } : null)
    : (prov.nvidia ? { kind: 'nv_greenscreen_filter', s: { mode: 0, threshold: round(0.5 + fx.bgStrength * 0.5, 2) } } : prov.plugin || !prov.known ? { kind: 'background_removal', s: { v2_BlurBg: false, blur_background: 0 } } : null);
  if (fx.bg !== 'none' && !want) warn.push('nofilter');
  if (prevFundo && (!want || prevFundo.filterKind !== want.kind)) await drop(obs, sourceName, 'Fundo');
  if (want) {
    try { await put(obs, sourceName, 'Fundo', want.kind, want.s, true); }
    catch (e) { warn.push('nofilter'); }
  }
  // enquadrar (zoom) e formato
  const { w, h } = await sourceSize(obs, sourceName);
  let L = 0, R = 0, T = 0, B = 0;
  if (fx.shape === 'circle' && w > h) { L = R = Math.floor((w - h) / 2); }
  const cw = w - L - R, ch = h - T - B, z = fx.zoom / 100;
  L += Math.floor(cw * z / 2); R += Math.floor(cw * z / 2); T += Math.floor(ch * z / 2); B += Math.floor(ch * z / 2);
  if (L || R || T || B) await put(obs, sourceName, 'Enquadrar', 'crop_filter', { relative: true, left: L, right: R, top: T, bottom: B }, true);
  else await drop(obs, sourceName, 'Enquadrar');
  if (fx.shape !== 'rect' && mediaDir) {
    const mw = fx.shape === 'circle' ? 512 : Math.round(512 * (w - L - R) / Math.max(1, h - T - B)), mh = 512;
    await put(obs, sourceName, 'Formato', 'mask_filter_v2', { type: 'mask_alpha_filter.effect', image_path: maskFile(mediaDir, fx.shape, mw, mh), color: 0xffffffff, opacity: 1 }, true);
  } else await drop(obs, sourceName, 'Formato');
  await order(obs, sourceName, ['Fundo', 'Enquadrar', 'Formato', 'Cor', 'Nitidez']);
  return { fx, providers: prov, warn };
}
async function readEffects(obs, sourceName, saved) {
  const fl = await gmFilters(obs, sourceName).catch(() => []);
  const f = n => fl.find(x => x.filterName === P + n);
  const fx = fxNorm(saved);
  const fundo = f('Fundo');
  if (!fundo) fx.bg = 'none';
  if (!f('Formato')) fx.shape = 'rect';
  return { fx, providers: await bgProviders(obs) };
}

module.exports = { fxNorm, applyEffects, readEffects, bgProviders, png, maskFile, P, audioInputs, applyVoice, readVoice, voiceNorm, calibrate, applyCam, readCam, camNorm, CAM_PRESETS, shot, check, removeOurs, db, tempColor };

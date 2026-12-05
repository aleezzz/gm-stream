// Modelo de voz (Vosk, português) dos comandos de voz: baixa o .zip oficial, converte para .tar.gz
// (o formato que o reconhecedor usa) e guarda em userData/voice/model.tar.gz.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const URL_PT = 'https://alphacephei.com/vosk/models/vosk-model-small-pt-0.3.zip';

// ---- zip (só o necessário: diretório central + "stored"/"deflate") ----
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('O arquivo não é um .zip válido.');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Zip corrompido.');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8');
    p += 46 + nlen + elen + clen;
    if (name.endsWith('/')) continue;
    if (name.includes('..') || path.isAbsolute(name)) throw new Error('Zip com caminho inválido.');
    const lnlen = buf.readUInt16LE(off + 26), lelen = buf.readUInt16LE(off + 28);
    const raw = buf.slice(off + 30 + lnlen + lelen, off + 30 + lnlen + lelen + csize);
    const data = method === 0 ? raw : method === 8 ? zlib.inflateRawSync(raw) : null;
    if (!data) throw new Error('Zip com compressão não suportada.');
    files.push({ name, data });
  }
  return files;
}

// ---- tar (ustar) ----
function tarHeader(name, size, isDir) {
  const h = Buffer.alloc(512);
  let prefix = '';
  if (Buffer.byteLength(name) > 100) { const i = name.lastIndexOf('/', 154); prefix = name.slice(0, i); name = name.slice(i + 1); }
  h.write(name, 0, 100, 'utf8');
  h.write(isDir ? '0000755\0' : '0000644\0', 100); h.write('0000000\0', 108); h.write('0000000\0', 116);
  h.write(size.toString(8).padStart(11, '0') + '\0', 124);
  h.write(Math.floor(Date.now() / 1000).toString(8).padStart(11, '0') + '\0', 136);
  h.write('        ', 148); h.write(isDir ? '5' : '0', 156); h.write('ustar\0', 257); h.write('00', 263);
  if (prefix) h.write(prefix, 345, 155, 'utf8');
  let sum = 0; for (let i = 0; i < 512; i++) sum += h[i];
  h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  return h;
}
function toTarGz(files) {
  const parts = [];
  // entradas de pasta antes dos arquivos: o extrator do reconhecedor não cria pastas sozinho
  const dirs = new Set();
  for (const f of files) { const seg = f.name.split('/'); for (let i = 1; i < seg.length; i++) dirs.add(seg.slice(0, i).join('/') + '/'); }
  for (const d of [...dirs].sort()) parts.push(tarHeader(d, 0, true));
  for (const f of files) {
    parts.push(tarHeader(f.name, f.data.length), f.data);
    const pad = (512 - (f.data.length % 512)) % 512;
    if (pad) parts.push(Buffer.alloc(pad));
  }
  parts.push(Buffer.alloc(1024));
  return zlib.gzipSync(Buffer.concat(parts));
}

function dir(userData) { return path.join(userData, 'voice'); }
function file(userData) { return path.join(dir(userData), 'model.tar.gz'); }
function status(userData) {
  const f = file(userData);
  return fs.existsSync(f) ? { ready: true, size: fs.statSync(f).size } : { ready: false };
}
// zip -> model.tar.gz (confere se parece um modelo do Vosk)
function install(userData, zipBuf) {
  const files = unzip(zipBuf);
  if (!files.some(f => /final\.mdl$/.test(f.name)) || !files.some(f => /mfcc\.conf$/.test(f.name))) throw new Error('Esse zip não parece um modelo de voz do Vosk.');
  fs.mkdirSync(dir(userData), { recursive: true });
  const out = file(userData);
  fs.writeFileSync(out + '.part', toTarGz(files));
  fs.renameSync(out + '.part', out);
  return status(userData);
}
async function download(userData, onProgress) {
  const r = await fetch(URL_PT, { redirect: 'follow' });
  if (!r.ok || !r.body) throw new Error('O site do Vosk respondeu ' + r.status + '. Tente de novo mais tarde.');
  const total = Number(r.headers.get('content-length')) || 32453112;
  const chunks = []; let got = 0, last = 0;
  for await (const c of r.body) {
    chunks.push(Buffer.from(c)); got += c.length;
    if (onProgress && Date.now() - last > 300) { last = Date.now(); onProgress(Math.min(99, Math.round(got / total * 100))); }
  }
  const st = install(userData, Buffer.concat(chunks));
  if (onProgress) onProgress(100);
  return st;
}
module.exports = { status, install, download, file, unzip, toTarGz, URL_PT };

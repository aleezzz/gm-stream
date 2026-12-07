// Gera dist/gm-versao.json para subir no Drive junto com o instalador.
// Uso: node tools/versao-json.js  (depois do build)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const pkg = require(path.join(root, 'package.json'));
const v = pkg.version;
const links = JSON.parse(fs.readFileSync(path.join(root, 'build', 'atualizacao-links.json'), 'utf8'));
const src = fs.readFileSync(path.join(root, 'src', 'renderer', 'novidades.js'), 'utf8');
const a = src.indexOf('const CHANGELOG = ['), b = src.indexOf('\n  ];', a);
const log = Function('return ' + src.slice(a + 'const CHANGELOG = '.length, b + 4))();
const top = log.find(e => e.v === v) || log[0];
const exe = path.join(root, 'dist', `GMStream-Setup-${v}.exe`);
const buf = fs.readFileSync(exe);
const out = {
  versao: v,
  data: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }),
  titulo: top.title,
  notas: top.items,
  windows: { arquivo: links.windows, sha256: crypto.createHash('sha256').update(buf).digest('hex'), tamanho: buf.length },
  linux: { appimage: links.appimage, deb: links.deb, pasta: links.pasta }
};
fs.copyFileSync(exe, path.join(root, 'dist', 'GMStream-Setup.exe'));   // nome fixo para o Drive: ao subir, "Substituir o arquivo existente" mantém o link
fs.writeFileSync(path.join(root, 'dist', 'gm-versao.json'), JSON.stringify(out, null, 2));
console.log('dist/gm-versao.json', v, out.windows.sha256.slice(0, 12));

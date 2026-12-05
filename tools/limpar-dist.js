// Limpa a pasta dist.
//   node tools/limpar-dist.js            -> apaga tudo (usado antes de gerar um instalador novo, para sobrar só a versão nova)
//   node tools/limpar-dist.js --manter   -> mantém só o instalador mais recente e apaga as versões antigas
const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '..', 'dist');
if (path.basename(dist) !== 'dist') process.exit(0);   // trava de segurança: só mexe na pasta "dist" do projeto
if (!fs.existsSync(dist)) { console.log('Pasta dist não existe, nada a limpar.'); process.exit(0); }

const keepLatest = process.argv.includes('--manter');
const entries = fs.readdirSync(dist, { withFileTypes: true });
const installers = entries.filter(e => e.isFile() && /^(GMStream|LiveHub)-Setup-.*\.exe$/i.test(e.name))
  .map(e => ({ name: e.name, t: fs.statSync(path.join(dist, e.name)).mtimeMs })).sort((a, b) => b.t - a.t);
const keep = new Set();
if (keepLatest && installers.length) { keep.add(installers[0].name); keep.add(installers[0].name + '.blockmap'); keep.add('win-unpacked'); keep.add('builder-debug.yml'); keep.add('builder-effective-config.yaml'); }

let removed = 0;
for (const e of entries) {
  if (keep.has(e.name)) continue;
  try { fs.rmSync(path.join(dist, e.name), { recursive: true, force: true }); removed++; console.log('Apagado: ' + e.name); }
  catch (err) { console.log('Não consegui apagar ' + e.name + ': ' + err.message); }
}
console.log(keepLatest && installers.length ? `Pronto. Ficou só a versão mais recente: ${installers[0].name}` : `Pronto. ${removed} item(ns) removido(s).`);

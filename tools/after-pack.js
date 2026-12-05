// Coloca o ícone do GM Stream dentro do .exe (o electron-builder não faz isso quando "signAndEditExecutable" está desligado).
// Assim o atalho da área de trabalho, o menu iniciar e a barra de tarefas mostram o ícone certo.
const path = require('path');
const fs = require('fs');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const exe = path.join(context.appOutDir, context.packager.appInfo.productFilename + '.exe');
  const icon = path.join(context.packager.projectDir, 'build', 'icon.ico');
  if (!fs.existsSync(exe) || !fs.existsSync(icon)) { console.log('[ícone] .exe ou icon.ico não encontrado, pulando.'); return; }
  let rcedit;
  try { const m = require('rcedit'); rcedit = m.rcedit || m.default || m; }
  catch { console.log('[ícone] pacote "rcedit" não instalado: rode "npm install" e gere de novo para o .exe levar o ícone.'); return; }
  try {
    await rcedit(exe, { icon, 'version-string': { ProductName: 'GM Stream', FileDescription: 'GM Stream', CompanyName: 'Aleezzz' } });
    console.log('[ícone] ícone embutido no .exe');
  } catch (e) { console.log('[ícone] não consegui embutir o ícone: ' + e.message); }
};

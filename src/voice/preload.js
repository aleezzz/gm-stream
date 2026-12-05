// Janela escondida dos comandos de voz: só pode ler a config de voz, executar um comando de voz e mandar avisos.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('voiceApi', {
  config: () => ipcRenderer.invoke('voice:get'),
  run: cmd => ipcRenderer.invoke('voice:run', cmd),
  event: d => ipcRenderer.send('voice:event', d),
  onMode: fn => ipcRenderer.on('voice:mode', (_, m) => fn(m))
});

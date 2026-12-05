const { contextBridge, ipcRenderer, webFrame } = require('electron');
contextBridge.exposeInMainWorld('api', {
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  zoom: f => { const z = Number(f); if (z >= 0.5 && z <= 1.6) webFrame.setZoomFactor(z); },
  on: (channel, fn) => ipcRenderer.on(channel, (_, data) => fn(data))
});

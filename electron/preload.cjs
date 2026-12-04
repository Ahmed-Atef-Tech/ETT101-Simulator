const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ett', {
  links: ipcRenderer.sendSync('ett:links'),
  version: ipcRenderer.sendSync('ett:version'),
  openExternal: url => ipcRenderer.invoke('ett:open', url),
  checkUpdate: () => ipcRenderer.invoke('ett:checkUpdate'),     // only in the installed program; see setupUpdates()
  installUpdate: () => ipcRenderer.invoke('ett:installUpdate'),
});

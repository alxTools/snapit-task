// Narrow, context-isolated bridge. The renderer never receives Node or Electron APIs.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('arsenal', {
  boot: () => ipcRenderer.invoke('arsenal:boot'),
  status: () => ipcRenderer.invoke('arsenal:status'),
  launchTwin: () => ipcRenderer.invoke('arsenal:launch-twin'),
  openTerminal: () => ipcRenderer.invoke('arsenal:open-terminal'),
  openFolder: () => ipcRenderer.invoke('arsenal:open-folder'),
  openCommit: () => ipcRenderer.invoke('arsenal:open-commit'),
  openFork: () => ipcRenderer.invoke('arsenal:open-fork')
});
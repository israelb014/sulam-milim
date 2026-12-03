// Minimal, safe bridge (contextIsolation on, nodeIntegration off).
const { contextBridge, ipcRenderer } = require('electron');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1];

contextBridge.exposeInMainWorld('sulamDesktop', {
  platform: process.platform,
  version: arg('sm-version'),
  isDeb: arg('sm-deb') === '1',
  openExternal: (url) => ipcRenderer.send('sm:open-external', String(url)),
  quitAndInstall: () => ipcRenderer.send('sm:quit-and-install'),
  onUpdateStatus: (cb) => {
    ipcRenderer.invoke('sm:update-status').then((s) => s && cb(s));
    ipcRenderer.on('sm:update-status', (_e, s) => cb(s));
  },
});

// Electron shell for סולם מילים – the game (with its dictionary) is bundled in the app and works offline.
// Served from app://sulam/ (a privileged, secure scheme with fetch support). Updates: electron-updater (exe / AppImage)
// or an in-app banner (.deb).
const { app, BrowserWindow, shell, ipcMain, Menu, session, protocol, net } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { SCHEME, START_URL, isAppUrl, isExternalLink, resolveAppFile, mimeOf, updateMode, allowPermission } = require('./lib.cjs');
const crash = require('./crash-reporter.cjs');

crash.install(app, { version: app.getVersion(), enabled: app.isPackaged && !process.env.SM_HIDDEN && !process.env.SM_NO_CRASH_REPORT });

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

const WEB_ROOT = path.join(__dirname, 'web');
const isDeb = updateMode({ isPackaged: true, platform: process.platform, appImage: process.env.APPIMAGE }) === 'deb-banner';
let win = null;
let updateInfo = null;

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function createWindow() {
  win = new BrowserWindow({
    width: 1100, height: 860, minWidth: 380, minHeight: 600,
    title: 'סולם מילים',
    backgroundColor: '#120E0B',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      additionalArguments: [`--sm-version=${app.getVersion()}`, `--sm-deb=${isDeb ? 1 : 0}`],
    },
  });
  Menu.setApplicationMenu(null);
  if (!process.env.SM_HIDDEN) win.once('ready-to-show', () => win.show()); // SM_HIDDEN: automated smoke tests

  win.webContents.setWindowOpenHandler(({ url }) => { if (isExternalLink(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    if (isAppUrl(url)) return;
    e.preventDefault();
    if (isExternalLink(url)) shell.openExternal(url);
  });
  win.loadURL(START_URL);
}

ipcMain.on('sm:open-external', (_e, url) => { if (isExternalLink(url)) shell.openExternal(url); });
ipcMain.on('sm:quit-and-install', () => { try { require('electron-updater').autoUpdater.quitAndInstall(true, true); } catch {} });
ipcMain.handle('sm:update-status', () => updateInfo);

function initAutoUpdate() {
  if (updateMode({ isPackaged: app.isPackaged, platform: process.platform, appImage: process.env.APPIMAGE }) !== 'auto') return; // .deb: in-app banner instead
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch { return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // silent, applied on restart
  autoUpdater.on('update-downloaded', (info) => {
    updateInfo = { type: 'downloaded', version: info.version };
    win?.webContents.send('sm:update-status', updateInfo);
  });
  autoUpdater.on('error', (e) => console.warn('updater:', e?.message));
  autoUpdater.checkForUpdates().catch(() => {});
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 6 * 3600 * 1000);
}

app.whenReady().then(() => {
  protocol.handle(SCHEME, async (req) => {
    const file = resolveAppFile(req.url, WEB_ROOT);
    if (!file) return new Response('not found', { status: 404 });
    try {
      const res = await net.fetch(pathToFileURL(file).toString());
      return new Response(res.body, { status: res.status, headers: { 'content-type': mimeOf(file) } });
    } catch { return new Response('not found', { status: 404 }); }
  });
  // microphone (walkie-talkie) only for the bundled game; every other permission request is denied
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => callback(allowPermission(permission, details?.requestingUrl || wc?.getURL(), details)));
  session.defaultSession.setPermissionCheckHandler((wc, permission, origin, details) => allowPermission(permission, details?.requestingUrl || origin || wc?.getURL(), details));
  createWindow();
  initAutoUpdate();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

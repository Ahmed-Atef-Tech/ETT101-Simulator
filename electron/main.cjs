// Electron shell for the Telecoms-Trainer 101 simulator (Windows 10/11 and macOS)
const { app, BrowserWindow, shell, session, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const REPO = 'Ahmed-Atef-Tech/ETT101-Simulator';
const IS_MAC = process.platform === 'darwin';
let win = null;

// ---- security: the window may only ever show our own page, and only that page may talk to this process ----
const PAGE = pathToFileURL(path.join(__dirname, 'index.html'));
const isOurs = u => { try { const x = new URL(u); return x.protocol === 'file:' && decodeURIComponent(x.pathname) === decodeURIComponent(PAGE.pathname); } catch (e) { return false; } };
const fromUs = e => !!(e && e.senderFrame && isOurs(e.senderFrame.url));
// links leave the program only to the web browser, only as https, and only when they look like a normal address
const safeWeb = u => { try { const x = new URL(String(u)); return x.protocol === 'https:' && String(u).length < 2048 && !x.username && !x.password; } catch (e) { return false; } };
const openWeb = u => { if (safeWeb(u)) shell.openExternal(String(u)); };

function loadLinks() {
  // help-links.json next to the .exe lets the instructor add YouTube links without rebuilding
  const dirs = [process.env.PORTABLE_EXECUTABLE_DIR, path.dirname(process.execPath)].filter(Boolean);
  const candidates = [...dirs.map(d => path.join(d, 'help-links.json')), path.join(__dirname, 'help-links.json')];
  for (const p of candidates) {
    try { // only plain https video links get through; anything else in the file is ignored
      const raw = JSON.parse(fs.readFileSync(p, 'utf8')), out = {};
      if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) if (/^[\w.-]{1,64}$/.test(k) && typeof v === 'string' && safeWeb(v)) out[k] = v;
      return out;
    } catch (e) { }
  }
  return {};
}

function create() {
  // macOS needs an app menu for Cmd+Q / copy-paste; Windows gets none
  Menu.setApplicationMenu(IS_MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  const title = `Telecoms-Trainer 101 Simulator  v${app.getVersion()}`;
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 1100, minHeight: 650, show: false, backgroundColor: '#1d2229',
    title, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, webviewTag: false, navigateOnDragDrop: false, spellcheck: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  win.on('page-title-updated', e => e.preventDefault());
  // the microphone (audio only) for our own page; nothing else, for nobody else
  const micOnly = (perm, d) => perm === 'audioCapture' || (perm === 'media' && !!d && (Array.isArray(d.mediaTypes) ? d.mediaTypes.length > 0 && d.mediaTypes.every(t => t === 'audio') : d.mediaType === 'audio'));
  // the page is one self-contained file: it may load itself and nothing else from the disk
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['file://*/*'] }, (d, cb) => cb({ cancel: !isOurs(d.url) }));
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb(isOurs((d && d.requestingUrl) || wc.getURL()) && micOnly(perm, d)));
  session.defaultSession.setPermissionCheckHandler((wc, perm, origin, d) => !!wc && isOurs(wc.getURL()) && micOnly(perm, d));
  win.webContents.setWindowOpenHandler(({ url }) => { openWeb(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!isOurs(url)) { e.preventDefault(); openWeb(url); } });
  win.webContents.on('will-redirect', (e, url) => { if (!isOurs(url)) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.type === 'keyDown' && input.key === 'F12' && input.control && input.shift) win.webContents.openDevTools({ mode: 'detach' });
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
}

// ---- automatic updates from GitHub Releases ----
// Windows: the new version downloads in the background and installs when the app closes (or on "Restart now").
// macOS: Apple only allows self-install for apps signed with a paid Apple Developer ID, so we tell the user and open the download page.
function setupUpdates() {
  if (!app.isPackaged) return;
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { return; }
  autoUpdater.autoDownload = !IS_MAC;
  autoUpdater.autoInstallOnAppQuit = !IS_MAC;
  const told = new Set();
  let manual = false, ready = null;
  // the Settings button "Check for updates": answers { state, version } to the page
  //   latest | downloading (Windows: it downloads, then asks to restart) | ready | mac (open the download page) | error
  const newer = (a, b) => { const p = v => String(v).split('.').map(Number); const x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  ipcMain.handle('ett:checkUpdate', async e => {
    if (!fromUs(e)) return { state: 'error', message: 'not allowed' };
    if (ready) return { state: 'ready', version: ready };
    manual = true;
    try {
      const r = await autoUpdater.checkForUpdates();
      const v = r && r.updateInfo && r.updateInfo.version;
      if (!v || !newer(v, app.getVersion())) return { state: 'latest', version: app.getVersion() };
      return { state: IS_MAC ? 'mac' : ready ? 'ready' : 'downloading', version: v };
    } catch (e) { return { state: 'error', message: String(e && e.message || e) }; }
    finally { manual = false; }
  });
  ipcMain.handle('ett:installUpdate', e => { if (fromUs(e) && ready) setImmediate(() => autoUpdater.quitAndInstall(true, true)); });
  const ask = (opts) => dialog.showMessageBox(win && !win.isDestroyed() ? win : undefined, { type: 'info', defaultId: 0, cancelId: 1, noLink: true, ...opts });

  autoUpdater.on('update-available', async info => {
    if (!IS_MAC || manual || told.has('a' + info.version)) return; // a check from the Settings button answers inside the program
    told.add('a' + info.version);
    const r = await ask({
      title: 'تحديث جديد / Update available',
      message: `توجد نسخة جديدة: ${info.version}\nA new version is available: ${info.version}`,
      detail: `نسختك الحالية: ${app.getVersion()}\nاضغط "تنزيل" لفتح صفحة التحميل. نزّل ملف dmg واسحب البرنامج إلى Applications بدلاً من النسخة القديمة.`,
      buttons: ['تنزيل / Download', 'لاحقاً / Later'],
    });
    if (r.response === 0) shell.openExternal('https://ahmed-atef-tech.github.io/ETT101-Simulator/'); // the download page; it always links the latest release
  });

  autoUpdater.on('update-downloaded', async info => {
    ready = info.version;
    if (told.has('d' + info.version)) return;
    told.add('d' + info.version);
    const r = await ask({
      title: 'التحديث جاهز / Update ready',
      message: `نُزّلت النسخة ${info.version} وهي جاهزة.\nVersion ${info.version} has been downloaded.`,
      detail: 'إذا اخترت "لاحقاً"، فستُثبَّت تلقائياً عند إغلاق البرنامج.\nIf you choose Later, it installs automatically when you close the app.',
      buttons: ['إعادة التشغيل الآن / Restart now', 'لاحقاً / Later'],
    });
    if (r.response === 0) setImmediate(() => autoUpdater.quitAndInstall(true, true));
  });

  autoUpdater.on('error', e => console.log('[update]', e && e.message)); // offline or no release yet: stay quiet
  const check = () => autoUpdater.checkForUpdates().catch(() => { });
  setTimeout(check, 4000);               // shortly after start
  setInterval(check, 60 * 60 * 1000);    // and every hour while it stays open
}

ipcMain.handle('ett:open', (e, url) => { if (fromUs(e)) openWeb(url); });
ipcMain.on('ett:links', e => { e.returnValue = fromUs(e) ? loadLinks() : {}; });
ipcMain.on('ett:version', e => { e.returnValue = app.getVersion(); });
// no other window, frame or <webview> can ever be opened inside the program
app.on('web-contents-created', (ev, wc) => {
  wc.on('will-attach-webview', e => e.preventDefault());
  wc.setWindowOpenHandler(({ url }) => { openWeb(url); return { action: 'deny' }; });
});
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { create(); setupUpdates(); });
  app.on('window-all-closed', () => app.quit());
}

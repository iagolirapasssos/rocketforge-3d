// RocketForge 3D desktop app (Electron). Opens the same app as the website, from local files,
// so it works offline. Links to other sites open in the default browser.
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('node:path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#050810',
    title: 'RocketForge 3D',
    icon: path.join(__dirname, 'app', 'icons', 'icon-512.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));

  // `RF_SMOKE=1`: print page errors, check that the app started, then quit (used by CI).
  if (process.env.RF_SMOKE) {
    let errors = 0;
    win.webContents.on('console-message', (event, legacyLevel, legacyMessage) => {
      const level = event.level ?? legacyLevel;
      const message = event.message ?? legacyMessage;
      if ((level === 'error' || level === 3) && !/WebGL context/.test(message)) { errors++; console.error('page error:', message); }
    });
    win.webContents.on('did-finish-load', () => setTimeout(async () => {
      const ok = await win.webContents.executeJavaScript(
        "!!document.querySelector('#component-tree .tree-item, #component-tree [data-comp]') && typeof THREE !== 'undefined'");
      console.log(`smoke: title="${win.getTitle()}" app started=${ok} errors=${errors}`);
      app.exit(ok && errors === 0 ? 0 : 1);
    }, 4000));
  }

  // Open web links in the user's browser instead of inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) { event.preventDefault(); shell.openExternal(url); }
  });
}

if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
// Test machines have no GPU: use the software renderer for the smoke check.
if (process.env.RF_SMOKE) app.commandLine.appendSwitch('enable-unsafe-swiftshader');

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

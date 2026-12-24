// © 2026 Isaac Flake. All Rights Reserved.
/* Torcain's Run as an app: one window, the whole game inside it (nothing is fetched from the web to play), full graphics.
   Your run is kept by the app itself; sign in from the title screen and it is shared with the website. */
const { app, BrowserWindow, protocol, net, shell, Menu, ipcMain } = require('electron');
const path = require('path'), { pathToFileURL } = require('url'), fs = require('fs');

const ROOT = fs.existsSync(path.join(__dirname, 'game')) ? path.join(__dirname, 'game') : path.resolve(__dirname, '../..');   // packed, or straight from the repository
const HOST = 'game', HOME = `app://${HOST}/rpg/index.html`, SITE = 'https://dyaakara-yak.web.app/';
const OURS = /^\/(rpg\/|index\.html$|$)/;   // the game and the sign-in page; every other page of the site opens in the browser

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('force_high_performance_gpu');   // on a laptop with two, the strong one
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();

const stateFile = () => path.join(app.getPath('userData'), 'window.json');
const readState = () => { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return { full: true }; } };

let win = null;
function open() {
  const st = readState();
  win = new BrowserWindow({
    width: st.w || 1280, height: st.h || 760, minWidth: 800, minHeight: 500, fullscreen: st.full !== false && !process.env.TORCAIN_WINDOW, backgroundColor: '#0d1424', title: 'Torcain’s Run', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('close', () => { try { const [w, h] = win.getNormalBounds ? [win.getNormalBounds().width, win.getNormalBounds().height] : win.getSize(); fs.writeFileSync(stateFile(), JSON.stringify({ w, h, full: win.isFullScreen() })); } catch (e) { /* not worth stopping for */ } });
  win.on('closed', () => { win = null; });
  const outside = url => { try { const u = new URL(url); if (u.protocol === 'app:') shell.openExternal(SITE + u.pathname.slice(1)); else if (u.protocol === 'https:') shell.openExternal(u.href); } catch (e) { /* not an address */ } };
  win.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { const u = new URL(url); if (u.protocol === 'app:' && u.host === HOST && OURS.test(u.pathname)) return; e.preventDefault(); outside(url); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL(HOME + (process.env.TORCAIN_QUERY || ''));
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const u = new URL(req.url); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.normalize(path.join(ROOT, p));
    if (u.host !== HOST || !(f + path.sep).startsWith(ROOT + path.sep) || !fs.existsSync(f)) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(f).toString());
  });
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  ipcMain.on('quit', () => app.quit());
  open();
  app.on('activate', () => { if (!win) open(); });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

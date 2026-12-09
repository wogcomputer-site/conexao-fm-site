const { app, BrowserWindow, Tray, Menu, nativeImage } = require("electron");
const SITE_PLAYER = "https://conexao-fm-site.pages.dev/player.html";
let win;
let tray;
let quitting = false;

function createWindow() {
  win = new BrowserWindow({
    width: 470, height: 390, minWidth: 390, minHeight: 340,
    title: "Rádio Conexão FM",
    autoHideMenuBar: true,
    backgroundColor: "#06132f",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.loadURL(SITE_PLAYER);
  win.on("close", event => {
    if (!quitting) { event.preventDefault(); win.hide(); }
  });
}
function createTray() {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#06132f" stroke="#ffc400" stroke-width="3"/><path d="M14 27a18 18 0 0 1 36 0M20 27a12 12 0 0 1 24 0" fill="none" stroke="#00c9ff" stroke-width="3" stroke-linecap="round"/><text x="32" y="44" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="#fff">FM</text></svg>';
  const icon = nativeImage.createFromDataURL("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
  tray = new Tray(icon);
  tray.setToolTip("Rádio Conexão FM");
  const menu = Menu.buildFromTemplate([
    { label: "Abrir Rádio Conexão FM", click: () => { win.show(); win.focus(); } },
    { label: "Reproduzir / Pausar", click: () => win.webContents.executeJavaScript("document.getElementById('playButton')?.click()") },
    { type: "separator" },
    { label: "Sair da Rádio", click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu);
  tray.on("double-click", () => { win.show(); win.focus(); });
}
app.whenReady().then(() => { createWindow(); createTray(); });
app.on("before-quit", () => { quitting = true; });
app.on("window-all-closed", () => { if (process.platform !== "darwin" && quitting) app.quit(); });

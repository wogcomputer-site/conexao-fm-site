const { app, BrowserWindow, Tray, Menu, nativeImage } = require("electron");
const path = require("node:path");
const SITE_PLAYER = "https://conexaofm.online/player.html";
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
  const iconPath = path.join(__dirname, "..", "assets", "radio-logo.webp");
  const icon = nativeImage.createFromPath(iconPath);
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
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

const { app, BrowserWindow, protocol, net, session, shell, Menu } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");

const APP_DIR = path.join(__dirname, "app");
const TI_VENDOR = 0x0451; // Texas Instruments

// Serve the site from a secure custom origin: WebUSB and ES modules need one, file:// is not enough.
protocol.registerSchemesAsPrivileged([{ scheme: "casos", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

function createWindow() {
  const win = new BrowserWindow({
    width: 980, height: 900, minWidth: 420, minHeight: 600,
    title: "CAS OS",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadURL("casos://app/index.html");
  // Links to other sites (OpenRouter docs, GitHub...) open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  // The page's own file pickers and downloads work as normal. USB: pick the TI calculator automatically.
  win.webContents.session.on("select-usb-device", (event, details, callback) => {
    event.preventDefault();
    const ti = details.deviceList.filter((d) => d.vendorId === TI_VENDOR);
    callback(ti.length ? ti[0].deviceId : undefined);
  });
}

app.whenReady().then(() => {
  protocol.handle("casos", (req) => {
    const u = new URL(req.url);
    let rel = decodeURIComponent(u.pathname);
    if (rel === "/" || rel === "") rel = "/index.html";
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR + path.sep)) return new Response("Not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler((wc, permission) => permission === "usb" || permission === "clipboard-sanitized-write" || permission === "clipboard-read");
  ses.setDevicePermissionHandler((details) => details.deviceType === "usb" && details.device.vendorId === TI_VENDOR);
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(["usb", "clipboard-sanitized-write", "clipboard-read"].includes(permission)));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: "appMenu" }, { role: "editMenu" }, { role: "viewMenu" }, { role: "windowMenu" },
  ]));
  createWindow();
  app.on("activate", () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });

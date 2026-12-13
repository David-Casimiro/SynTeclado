"use strict";

/* SynTeclado Desktop — Electron empacotando o mesmo site do GitHub Pages.
   O site continua no ar; este app só serve os mesmos arquivos localmente
   (offline, tela cheia de palco, sem aba de navegador).
   Servidor HTTP local em 127.0.0.1 porque AudioWorklet, service worker e
   manifest se comportam como na web — em file:// nem tudo funciona. */

const { app, BrowserWindow, session, shell } = require("electron");
const http = require("http");
const fs = require("fs");
const path = require("path");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

/* No app empacotado os arquivos do site ficam em app/ (copiados no build).
   Rodando do repositório (npm start), serve a raiz do repo. */
function siteDir() {
  const bundled = path.join(__dirname, "app");
  if (fs.existsSync(path.join(bundled, "index.html"))) return bundled;
  return path.join(__dirname, "..");
}

function startServer(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const file = path.normalize(path.join(root, rel));
      if (!file.startsWith(root)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      fs.readFile(file, (err, data) => {
        if (err) {
          res.writeHead(404).end("Not found");
          return;
        }
        res.writeHead(200, {
          "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
          "Cache-Control": "no-store",
        });
        res.end(data);
      });
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

/* Microfone (entrada do teclado) e MIDI (pedal) liberados sem prompt:
   é um app local de palco, não um site qualquer. */
function allowStagePermissions() {
  const allowed = new Set(["media", "midi", "midiSysex"]);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(allowed.has(permission));
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission) =>
    allowed.has(permission)
  );
}

async function createWindow() {
  const port = await startServer(siteDir());
  const win = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#020617",
    autoHideMenuBar: true,
    title: "SynTeclado",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  await win.loadURL(`http://127.0.0.1:${port}/`);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    allowStagePermissions();
    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on("window-all-closed", () => app.quit());
}

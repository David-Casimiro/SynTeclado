"use strict";

/* Copia os arquivos do site (raiz do repositório) para desktop/app/,
   que é o que o Electron empacota. O site no GitHub Pages não muda. */

const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..", "..");
const appDir = path.resolve(__dirname, "..", "app");
const FILES = ["index.html", "icon.svg", "manifest.webmanifest", "sw.js"];

fs.mkdirSync(appDir, { recursive: true });
for (const name of FILES) {
  const src = path.join(repoRoot, name);
  if (!fs.existsSync(src)) {
    console.error(`Falta ${name} na raiz do repositório — build abortado.`);
    process.exit(1);
  }
  fs.copyFileSync(src, path.join(appDir, name));
  console.log(`copiado: ${name}`);
}

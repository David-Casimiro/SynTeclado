"use strict";

/* Gera desktop/build/icon.png (512x512) a partir do icon.svg da raiz.
   Se falhar, avisa e segue: o electron-builder usa o ícone padrão. */

const fs = require("fs");
const path = require("path");

try {
  const { Resvg } = require("@resvg/resvg-js");
  const svg = fs.readFileSync(path.resolve(__dirname, "..", "..", "icon.svg"), "utf8");
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 512 } }).render().asPng();
  const buildDir = path.resolve(__dirname, "..", "build");
  fs.mkdirSync(buildDir, { recursive: true });
  fs.writeFileSync(path.join(buildDir, "icon.png"), png);
  console.log("ícone gerado: build/icon.png");
} catch (err) {
  console.warn("não consegui gerar o ícone, seguindo com o padrão:", err.message);
}

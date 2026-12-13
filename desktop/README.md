# SynTeclado Desktop (Electron)

O SynTeclado como executável Windows, para rodar nativamente no notebook:
entrada de áudio via USB (teclado/interface) e saída P2 ou pela interface.

**O site continua no ar** no GitHub Pages — esta pasta não muda nada nele.
O app empacota os mesmos arquivos da raiz (`index.html`, `icon.svg`,
`manifest.webmanifest`, `sw.js`) e os serve localmente em `127.0.0.1`,
então funciona offline e o AudioWorklet se comporta igual ao da web.

## Baixar

O instalador e a versão portátil são compilados automaticamente pelo
GitHub Actions e publicados na release **desktop-latest**:

https://github.com/David-Casimiro/SynTeclado/releases/tag/desktop-latest

- `SynTeclado-Setup-*.exe` — instalador (cria atalho, abre como app)
- `SynTeclado-Portable-*.exe` — portátil, roda sem instalar

O Windows pode mostrar "O Windows protegeu o computador" porque o
executável não é assinado: **Mais informações → Executar assim mesmo**.

## Como funciona

- `main.js` — janela do Electron + servidor HTTP local servindo o site
  empacotado; permissão de microfone e MIDI liberadas sem prompt.
- `scripts/copy-app.js` — copia os arquivos do site da raiz para `app/`
  antes de empacotar. É isso que mantém site e app sempre iguais.
- `scripts/make-icon.js` — gera o ícone do executável a partir do
  `icon.svg` da raiz.
- `.github/workflows/build-desktop.yml` — compila no Windows a cada
  mudança no site ou nesta pasta, e atualiza a release.

## Rodar do código-fonte

```bash
cd desktop
npm install
npm start        # abre o app servindo a raiz do repositório
npm run dist     # gera instalador + portátil em desktop/dist/
```

## Latência (honesto)

Por dentro é WebAudio/Chromium, igual ao navegador: no Windows não há
ASIO, então a latência é a mesma do Chrome (ida e volta típica de
20–40 ms com interface decente). O ganho aqui é prático — app de palco
offline, sem aba, atalhos e tela cheia. Se um dia a latência incomodar
de verdade, o próximo passo é um motor de áudio nativo (ASIO/WASAPI
exclusivo) com esta mesma interface web por cima.

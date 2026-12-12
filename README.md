# SynTeclado — Stage Synth Mobile

O celular como processador de efeitos para teclado ao vivo: ligou via USB, abriu o app, tocou — filtro, tremolo, phaser, delay e reverb em tempo real.

**Site:** https://david-casimiro.github.io/SynTeclado/

## O problema

Ter efeitos de palco para o teclado sem carregar pedaleira nem notebook: só o celular e um cabo USB.

## A solução

PWA de um arquivo só (`index.html`), com o grafo de áudio montado na Web Audio API:

- **Efeitos**: filtro passa-baixas (cutoff), tremolo (mix/rate), phaser (mix), delay (mix/tempo, com repetições) e reverb (mix) — delay e reverb como sends paralelos de verdade.
- **Entrada e master** com limitador de proteção, medidor de nível (verde/amarelo/vermelho) e **INPUT ON/OFF** que silencia a entrada sem desligar o app.
- **Presets**: salva e restaura os 9 controles, com exclusão.
- Instalável e offline (manifest + service worker + ícone); erro de microfone negado aparece na tela.

## Como usar

1. Conecte o teclado ao celular via USB (adaptador USB-C/Lightning + interface ou cabo USB do teclado).
2. Abra o app, toque em **LIGAR** e libere o acesso ao áudio quando o navegador pedir.
3. Ajuste os efeitos e salve em **PRESET** para carregar depois.

No Android/Chrome dá para instalar como app (PWA); no iPhone, use "Adicionar à Tela de Início" no Safari.

## Stack

HTML · CSS · JavaScript (arquivo único, sem framework) · Web Audio API · PWA · GitHub Pages

Arquivos: `index.html` (o app inteiro), `manifest.webmanifest` + `sw.js` + `icon.svg` (PWA), `test-smoke.cjs` (teste automático do grafo de áudio: `node test-smoke.cjs`).

## O que aprendi

A revisão de 2026-12-07 refez o grafo de áudio porque vários efeitos **pareciam** funcionar e não funcionavam:

- Reverb criado mas nunca ligado na cadeia (o controle só abaixava o volume) → virou send paralelo.
- Delay em série e sem repetição: tudo saía atrasado e mix 0 silenciava o instrumento → send paralelo com feedback.
- Phaser que só mudava o texto na tela, tremolo jogando o ganho a valores negativos, botão INPUT ON/OFF sem função, preset que não restaurava o phaser.

Lição: efeito de áudio precisa de teste do grafo (daí o `test-smoke.cjs`), não só de ouvido e boa vontade.

## Limitações honestas

- Depende de entrada de áudio USB reconhecida pelo navegador do celular; latência varia por aparelho.
- É um processador de efeitos, não um sintetizador: o som vem do teclado.

# SynTeclado — Stage Synth Mobile

Usa o celular como processador de efeitos para teclado ao vivo.
Liga o teclado no celular (USB audio), abre o app e toca: o som passa por
filtro, tremolo, phaser, delay e reverb em tempo real, com WebAudio.

## Como usar

1. Conecte o teclado ao celular via USB (adaptador USB-C/Lightning + interface ou cabo USB do teclado).
2. Abra o app e toque em **LIGAR**. Libere o acesso ao microfone/áudio quando o navegador pedir.
3. Ajuste os efeitos. **INPUT ON/OFF** silencia a entrada sem desligar o app.
4. Salve seus ajustes em **PRESET** para carregar depois.

Dica: no Android/Chrome dá para instalar como app (PWA). No iPhone, use
"Adicionar à Tela de Início" no Safari.

## Controles

- **Entrada** — volume do sinal que entra do teclado
- **Master** — volume de saída (com limitador de proteção)
- **Filter Cutoff** — filtro passa-baixas
- **Tremolo** — mix (profundidade) e rate (velocidade)
- **Phaser** — mix
- **Delay** — mix e tempo (com repetições)
- **Reverb** — mix
- **Medidor de nível** — verde/amarelo/vermelho; vermelho = saturando

## Arquivos

- `index.html` — o app inteiro (um arquivo só)
- `manifest.webmanifest` + `sw.js` + `icon.svg` — PWA (instalável e offline)
- `test-smoke.cjs` — teste automático do grafo de áudio (`node test-smoke.cjs`)

## Revisão 2026-12-07

O grafo de áudio foi refeito porque vários efeitos não funcionavam:

- **Reverb não soava**: o convolver era criado mas nunca ligado na cadeia; o controle só abaixava o volume. Agora o reverb é um send paralelo de verdade.
- **Delay matava o som seco**: o delay estava em série e sem repetição — tudo saía 350 ms atrasado e mix 0 silenciava o instrumento. Agora é send paralelo com feedback.
- **Phaser não mudava nada**: o controle só mudava o texto na tela. Agora é mix seco/molhado de verdade.
- **Tremolo errado**: o LFO jogava o ganho até valores negativos. Agora a profundidade é escalada e o ganho fica sempre entre (1 − mix) e 1.
- **INPUT ON/OFF não fazia nada**: o botão não tinha função. Agora silencia a entrada.
- **Presets incompletos**: ao carregar, o phaser não era restaurado. Agora os 9 controles são salvos e restaurados, e dá para excluir preset.
- **Novos**: ganho de entrada, limitador na saída, medidor de nível, tratamento de erro se o microfone for negado, PWA de verdade (manifest + service worker + ícone).

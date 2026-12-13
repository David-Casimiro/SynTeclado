# SynTeclado — Stage Synth

O celular (ou o notebook) como rack de efeitos para teclado ao vivo: ligou via USB, abriu o app, tocou. Nasceu da operação de áudio ao vivo (mesas analógicas e digitais, Soundcraft Ui24): o celular no lugar da pedaleira e do notebook de plugins.

**Site:** https://david-casimiro.github.io/SynTeclado/

**Download Windows (executável):** [aba Actions](https://github.com/David-Casimiro/SynTeclado/actions/workflows/build-desktop.yml) — abra a execução mais recente e baixe o artifact **SynTeclado-Windows** (instalador + versão portátil; precisa estar logado no GitHub). A [release desktop-latest](https://github.com/David-Casimiro/SynTeclado/releases/tag/desktop-latest) recebe os mesmos arquivos automaticamente a cada build. Detalhes em [`desktop/`](desktop/README.md).

## O problema

Efeitos de palco para o teclado sem carregar pedaleira nem notebook — e sem perder o estéreo do instrumento, sem delay fora do tempo da música e sem a tela apagar no meio do culto.

## A solução

PWA de um arquivo só (`index.html`, sem framework e sem CDN — offline de verdade), grafo de áudio na Web Audio API, otimizado para celular instalado e para notebook:

- **Entrada estéreo** (fallback mono avisado na tela) e **medidor honesto**: alvo −18 dB, picos até −6, clip que fica aceso até limpar, latência estimada de saída na tela.
- **EQ de palco**: high-pass (60–250 Hz tira a lama do pad), graves, corte de lama ~250 Hz, presença ~3,5 kHz, tone opcional e **compressor leve** que segura o nível entre músicas.
- **Chorus estéreo** (dois delays modulados em fase oposta), phaser e tremolo.
- **Delay com tap tempo**, BPM salvo no preset, subdivisões (semínima, colcheia pontuada, colcheia), feedback e tone das repetições ajustáveis.
- **Reverb de verdade**: sala/hall/plate por impulso procedural, decay 0,5–4 s, predelay e damping. **Shimmer** granular (+12 semitons só na cauda, via AudioWorklet), **freeze** que segura a cauda como pad e **swell automático** experimental.
- **Setlist**: preset por música (nome, BPM, volume e todos os efeitos), ordem editável, anterior/próxima grandes e **spillover** — a cauda de delay/reverb não corta ao trocar de música. Presets antigos (v1) são migrados sem perder o som. Quem não tem preset ganha Limpo/Pad/Grande de fábrica.
- **Snapshots** Limpo/Pad/Grande para mudar a intensidade sem trocar de música.
- **Modo palco**: tela cheia, nome da música enorme, próxima visível, tela acesa (Wake Lock), só anterior/próxima/tap/input.
- **Pedal MIDI USB** (Web MIDI): expressão (CC), próxima/anterior, tap, com aprendizado por toque; Program Change carrega pela posição na setlist.
- **Interface em duas telas**, na linguagem visual da Casium (grafite + cobre, mesmos tokens do site da empresa) e no padrão de componentes dos espaços: no celular, **Tocar** mostra só o que se usa com a mão no teclado — música atual/próxima, anterior/próxima grandes, snapshots, master e tap tempo — e **Ajustar** guarda o ajuste fino em grupos recolhíveis por função (Entrada e EQ, Modulação, Delay, Reverb e ambiente, Músicas e setlist, Pedal/MIDI, Como usar). Status, medidor e clip ficam sempre visíveis nas duas telas; a tela escolhida é lembrada. No notebook as duas ficam lado a lado, com os grupos abertos em painéis.
- **Notebook**: layout em grade que usa a tela larga e atalhos — `Espaço` liga/desliga, `←`/`→` preset, `T` tap, `P` palco, `I` input.
- Erro sempre visível com próximo passo (microfone negado, shimmer/MIDI indisponíveis, service worker).

## Como usar

1. Conecte o teclado ao celular/notebook via USB (interface ou cabo USB do teclado).
2. Abra o app, toque em **LIGAR** e libere o acesso ao áudio.
3. Ajuste a **ENTRADA** mirando a marca −18 dB do medidor (picos até −6, sem acender o CLIP).
4. Monte a **setlist** salvando cada música; no culto/show, abra o **Palco** e só avance.
5. Saída para PA/monitor **com fio**. Bluetooth adiciona 120–240 ms — só serve para controle MIDI.

No Android/Chrome dá para instalar como app (PWA); no iPhone, "Adicionar à Tela de Início" no Safari (sem Web MIDI no iOS).

## Stack

HTML · CSS · JavaScript (arquivo único, sem framework, sem CDN) · Web Audio API (+ AudioWorklet) · Web MIDI · Wake Lock · PWA · GitHub Pages

Arquivos: `index.html` (o app inteiro), `manifest.webmanifest` + `sw.js` (network-first: versão nova sem ficar preso em cache) + `icon.svg`, `test-smoke.cjs` (teste automático do grafo, migração, setlist, tap, MIDI e shimmer: `node test-smoke.cjs`).

## O que aprendi

- A revisão de 2026-12-07 refez o grafo porque vários efeitos **pareciam** funcionar e não funcionavam (reverb nunca ligado, delay em série mutando o seco, phaser só mudando o texto). Lição: efeito de áudio precisa de teste do grafo, não só de ouvido.
- A rodada de 2026-12-13 partiu de pesquisa de operação de áudio/sonoplastia, cadeia de pedais e plugins, cruzada com o guia de XR18 + VST: teclado na mix se resolve com high-pass, corte de lama e compressão leve antes de mais efeito; delay de palco sem tap tempo é enfeite fora do tempo; spillover em WebAudio é quase grátis com unidades duplas em crossfade.

## Limitações honestas

- **Latência é o limite central**: WebAudio no celular fica tipicamente em 30–100 ms e o navegador não informa a latência de entrada. O app mostra a estimativa de saída; o número real só se prova tocando no aparelho com o cabo/interface reais. Piano rítmico sente atraso que pad/swell não sentem.
- Depende de entrada de áudio USB reconhecida pelo navegador; escolher saída separada da entrada é limitado no Android — o fluxo realista é interface USB única ou saída com fio.
- Shimmer granular tem artefato em acorde (mascarado por viver só na cauda); swell automático é aproximação — pedal de expressão faz melhor.
- Web MIDI: Chrome/Edge (Android e desktop). Bluetooth MIDI é bônus, não promessa.
- É um processador de efeitos, não um sintetizador: o som vem do teclado.

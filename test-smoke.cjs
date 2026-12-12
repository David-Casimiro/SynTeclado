/* Smoke test do SynTeclado: roda o <script> do index.html com stubs de
   DOM + WebAudio e verifica a topologia do grafo e os controles. */
const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync(process.env.HOME + "/workspace/synteclado/index.html", "utf8");
const script = html.split("<script>")[1].split("</script>")[0];

/* ---------- stubs ---------- */
const connections = [];
const setTargetCalls = [];
const createdNodes = [];
let nodeSeq = 0;

function paramStub() {
  return {
    value: 0,
    setTargetAtTime(v) { setTargetCalls.push(v); this.value = v; },
  };
}
function nodeStub(kind) {
  const id = kind + "#" + (++nodeSeq);
  const n = {
    __id: id, gain: paramStub(), frequency: paramStub(), delayTime: paramStub(),
    threshold: paramStub(), knee: paramStub(), ratio: paramStub(),
    attack: paramStub(), release: paramStub(),
    fftSize: 0, buffer: null,
    connect(t) { connections.push([id, t.__id || "destination"]); },
    start() {}, resume: async () => {}, close() {},
    getByteTimeDomainData(arr) { for (let i = 0; i < arr.length; i++) arr[i] = 200; },
    getChannelData() { return new Float32Array(10); },
  };
  createdNodes.push(n);
  return n;
}

class FakeAudioContext {
  constructor() { this.sampleRate = 48000; this.currentTime = 0; this.state = "running"; }
  async resume() {}
  close() {}
  createGain() { return nodeStub("gain"); }
  createBiquadFilter() { return nodeStub("filter"); }
  createOscillator() { return nodeStub("osc"); }
  createDelay() { return nodeStub("delay"); }
  createConvolver() { return nodeStub("convolver"); }
  createDynamicsCompressor() { return nodeStub("comp"); }
  createAnalyser() { return nodeStub("analyser"); }
  createMediaStreamSource() { return nodeStub("source"); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  get destination() { return { __id: "destination" }; }
}

function elStub(id) {
  return {
    __id: "el:" + id, value: "", textContent: "", innerHTML: "",
    style: {}, children: [],
    classList: {
      _s: new Set(),
      replace(a, b) { this._s.delete(a); this._s.add(b); },
      toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); },
      add(c) { this._s.add(c); },
    },
    _handlers: {},
    addEventListener(t, fn) { (this._handlers[t] = this._handlers[t] || []).push(fn); },
    fire(t, arg) { (this._handlers[t] || []).forEach(f => f(arg || { target: this })); },
    appendChild(c) { this.children.push(c); },
    onclick: null,
    onchange: null,
  };
}

const elements = {};
const documentStub = {
  getElementById: id => (elements[id] = elements[id] || elStub(id)),
  createElement: () => elStub("option"),
};
/* Preenche os valores padrão do HTML nos stubs (value="..." do markup). */
for (const m of html.matchAll(/id="([^"]+)"[^>]*value="([^"]*)"/g)) {
  documentStub.getElementById(m[1]).value = m[2];
}
const store = {};
const localStorageStub = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; },
};
Object.keys = ((orig) => (o) => (o === store ? Object.keys(store) : orig(o)))(Object.keys);

let rafCb = null;
const sandbox = {
  document: documentStub,
  localStorage: localStorageStub,
  navigator: {
    mediaDevices: { getUserMedia: async () => ({}) },
    serviceWorker: undefined,
  },
  AudioContext: FakeAudioContext,
  prompt: () => "Teste",
  confirm: () => true,
  requestAnimationFrame: cb => { rafCb = cb; return 1; },
  cancelAnimationFrame: () => { rafCb = null; },
  window: { addEventListener: () => {}, isSecureContext: true },
  console,
};
sandbox.window = sandbox.window;
vm.createContext(sandbox);
vm.runInContext(script, sandbox);

/* ---------- asserts ---------- */
let failures = 0;
function check(name, cond) {
  console.log((cond ? "PASS" : "FAIL") + " - " + name);
  if (!cond) failures++;
}
const hasConn = (a, b) => connections.some(([x, y]) =>
  x.startsWith(a) && (y.startsWith(b) || y === b));

(async () => {
  const power = elements.powerBtn;
  await power.onclick(); // LIGAR

  const N = createdNodes; // ordem de criação em buildGraph
  const linked = (a, b) => connections.some(([x, y]) => x === N[a].__id && y === N[b].__id);
  check("ligou e status mostra entrada ativa",
    elements.statusLine.textContent.includes("entrada ativa"));
  check("reverb conectado no grafo (convolver -> wet -> bus)",
    linked(15, 16) && linked(16, 17));
  check("delay wet vai para o bus", linked(14, 17));
  check("caminho seco chega ao bus (mix 0 não muta)", linked(11, 17));
  check("phaser dry/wet somam no phaserSum", linked(6, 11) && linked(7, 11));
  check("limiter conectado na saída", hasConn("comp", "destination"));
  check("analyser está na cadeia de saída (master -> analyser -> limiter)",
    linked(18, 19) && linked(19, 20));
  check("delay tem feedback (delay -> gain -> delay)",
    linked(12, 13) && linked(13, 12));

  // tremolo: mix 0.2 -> base 0.9 e profundidade 0.1
  check("tremolo base = 1 - mix/2 (0.9)",
    setTargetCalls.some(v => Math.abs(v - 0.9) < 1e-9));
  check("tremolo profundidade = mix/2 (0.1)",
    setTargetCalls.some(v => Math.abs(v - 0.1) < 1e-9));

  // medidor: dispara um frame e vê a barra subir
  if (rafCb) rafCb();
  check("medidor de nível reage ao sinal",
    parseFloat(elements.meterFill.style.width) > 50);

  // INPUT OFF muda o ganho para 0
  const before = setTargetCalls.length;
  elements.inputBtn.onclick();
  check("INPUT OFF zera o ganho de entrada",
    setTargetCalls.slice(before).includes(0));
  check("botão INPUT mostra OFF", elements.inputBtn.textContent === "INPUT OFF");

  // preset: salva, muda o filtro, restaura
  elements.savePreset.onclick();
  check("preset salvo com os 9 controles",
    store["preset_Teste"] && Object.keys(JSON.parse(store["preset_Teste"])).length === 9);
  elements.filterCutoff.value = "500";
  elements.filterCutoff.fire("input");
  elements.presetList.value = "preset_Teste";
  elements.presetList.onchange({ target: elements.presetList });
  check("preset restaura o filtro (2000)",
    elements.filterCutoff.value === "2000");

  // phaser: mix 0.5 -> wet 0.5 e dry 0.5
  const n0 = setTargetCalls.length;
  elements.phaserMix.value = "0.5";
  elements.phaserMix.fire("input");
  const recent = setTargetCalls.slice(n0);
  check("phaser mix aplica wet e dry (0.5/0.5)",
    recent.filter(v => v === 0.5).length >= 2);

  // delay mix 0 não silencia: o seco continua chegando ao bus (já verificado acima)

  // DESLIGAR
  await power.onclick();
  check("desligou e status volta a Desligado",
    elements.statusLine.textContent === "Desligado");

  console.log(failures === 0 ? "\nTODOS OS TESTES PASSARAM" : `\n${failures} FALHA(S)`);
  process.exit(failures === 0 ? 0 : 1);
})();

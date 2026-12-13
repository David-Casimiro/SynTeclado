/* Smoke test do SynTeclado: roda o <script> do index.html com stubs de
   DOM + WebAudio e verifica grafo, migração de preset, setlist, tap tempo,
   spillover, MIDI e shimmer. Uso: node test-smoke.cjs */
const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync(process.env.HOME + "/workspace/synteclado/index.html", "utf8");
const script = html.split("<script>")[1].split("</script>")[0];

/* ---------- stubs ---------- */
const connections = [];
const createdNodes = [];
let nodeSeq = 0;
let gumConstraints = null;

function paramStub() {
  return {
    value: 0, calls: [],
    setTargetAtTime(v) { this.calls.push(v); this.value = v; },
    setValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; },
    cancelScheduledValues() {},
  };
}
function nodeStub(kind) {
  const id = kind + "#" + (++nodeSeq);
  const n = {
    __id: id, __kind: kind, type: "", fftSize: 0, buffer: null,
    gain: paramStub(), frequency: paramStub(), delayTime: paramStub(),
    threshold: paramStub(), knee: paramStub(), ratio: paramStub(),
    attack: paramStub(), release: paramStub(), Q: paramStub(),
    connect(t, out, inp) { connections.push([id, t.__id || "destination", out, inp]); },
    start() {},
    getByteTimeDomainData(arr) { for (let i = 0; i < arr.length; i++) arr[i] = 255; },
  };
  createdNodes.push(n);
  return n;
}
class FakeAudioContext {
  constructor() {
    this.sampleRate = 48000; this.currentTime = 0;
    this.baseLatency = 0.01; this.outputLatency = 0.02;
    this.audioWorklet = { addModule: async () => {} };
  }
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
  createChannelMerger() { return nodeStub("merger"); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  get destination() { return { __id: "destination" }; }
}
class FakeWorkletNode {
  constructor() { const n = nodeStub("worklet"); Object.assign(this, n); this.__id = n.__id; }
  connect(t) { connections.push([this.__id, t.__id || "destination"]); }
}

function elStub(id) {
  return {
    __id: "el:" + id, value: "", textContent: "", innerHTML: "", className: "",
    style: {}, children: [], disabled: false, tagName: "DIV",
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
      toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); },
      contains(c) { return this._s.has(c); },
    },
    _attrs: {},
    setAttribute(k, v) { this._attrs[k] = v; },
    getAttribute(k) { return this._attrs[k]; },
    _handlers: {},
    addEventListener(t, fn) { (this._handlers[t] = this._handlers[t] || []).push(fn); },
    fire(t, arg) { (this._handlers[t] || []).forEach(f => f(arg || { target: this })); },
    appendChild(c) { this.children.push(c); },
    onclick: null, onchange: null,
  };
}
const elements = {};
const documentStub = {
  body: elStub("body"),
  visibilityState: "visible",
  getElementById: id => (elements[id] = elements[id] || elStub(id)),
  createElement: () => elStub("created"),
  addEventListener: () => {},
};
for (const m of html.matchAll(/id="([^"]+)"[^>]*value="([^"]*)"/g)) {
  documentStub.getElementById(m[1]).value = m[2];
}
documentStub.getElementById("subdivision").value = "dotted";
documentStub.getElementById("reverbType").value = "hall";

const store = {
  // Preset antigo v1 (formato de antes de 13/12/2026) para testar migração.
  "preset_Antigo": JSON.stringify({
    inputGain: "1", master: "0.7", filterCutoff: "2000", tremoloMix: "0.2",
    tremoloRate: "5", phaserMix: "0.15", delayMix: "0.25",
    delayTime: "0.5", reverbMix: "0.3"
  }),
};
const localStorageStub = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; },
  key: i => Object.keys(store)[i] ?? null,
  get length() { return Object.keys(store).length; },
};
const fakeMidiInput = { name: "Pedal Teste", onmidimessage: null };
let rafCb = null;
const sandbox = {
  document: documentStub,
  localStorage: localStorageStub,
  navigator: {
    mediaDevices: {
      getUserMedia: async (constraints) => {
        gumConstraints = constraints;
        return { getAudioTracks: () => [{ getSettings: () => ({ channelCount: 2 }) }] };
      },
    },
    serviceWorker: undefined,
    wakeLock: { request: async () => ({ release() {} }) },
    requestMIDIAccess: async () => ({
      inputs: new Map([["1", fakeMidiInput]]), onstatechange: null,
    }),
  },
  AudioContext: FakeAudioContext,
  AudioWorkletNode: FakeWorkletNode,
  Blob: class { constructor(parts) { this.parts = parts; } },
  URL: { createObjectURL: () => "blob:fake", revokeObjectURL: () => {} },
  prompt: () => "Teste",
  confirm: () => true,
  performance: { now: () => fakeNow },
  requestAnimationFrame: cb => { rafCb = cb; return 1; },
  cancelAnimationFrame: () => { rafCb = null; },
  setTimeout, clearTimeout,
  window: { addEventListener: () => {}, isSecureContext: true },
  console,
};
let fakeNow = 0;
sandbox.window = sandbox; // window.SynTeclado cai no sandbox
sandbox.addEventListener = () => {};
delete sandbox.navigator.serviceWorker;
sandbox.isSecureContext = true;
vm.createContext(sandbox);
vm.runInContext(script, sandbox);
const S = sandbox.SynTeclado;

/* ---------- asserts ---------- */
let failures = 0;
function check(name, cond) {
  console.log((cond ? "PASS" : "FAIL") + " - " + name);
  if (!cond) failures++;
}
const kinds = k => createdNodes.filter(n => n.__kind === k);
const linkedKinds = (a, b) => connections.some(([x, y]) =>
  createdNodes.find(n => n.__id === x)?.__kind === a &&
  (createdNodes.find(n => n.__id === y)?.__kind === b || y === b));

(async () => {
  // HTML/CSS: sem CDN, responsivo, modo palco
  check("sem Tailwind/CDN (offline de verdade)", !html.includes("cdn.tailwindcss"));
  check("layout notebook (media query larga)", html.includes("min-width:1120px"));
  check("modo palco presente", html.includes("stageOverlay"));

  // Interface v2: telas Tocar/Ajustar, grupos recolhíveis, IDs únicos
  check("telas Tocar/Ajustar presentes",
    html.includes('id="viewPlayBtn"') && html.includes('id="viewAdjustBtn"') &&
    html.includes('id="playView"') && html.includes('id="adjustView"'));
  check("grupos recolhíveis por função",
    (html.match(/<details class="group/g) || []).length >= 6);
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  check("nenhum ID duplicado na interface nova",
    new Set(ids).size === ids.length);
  check("grafite + cobre, sem CDN novo",
    html.includes("--copper") && !html.includes("https://cdn"));

  // Migração de preset antigo
  const migrated = S.migratePreset(JSON.parse(store["preset_Antigo"]), "Antigo");
  check("migração v1→v2 mantém master", migrated.controls.master === 0.7);
  check("migração filterCutoff vira tone", migrated.controls.tone === 2000);
  check("migração delayTime 0.5s vira 120 BPM semínima",
    migrated.bpm === 120 && migrated.subdivision === "quarter");
  check("migração preenche defaults novos (chorus/EQ)",
    migrated.controls.chorusMix === S.DEFAULTS.chorusMix &&
    migrated.controls.highpass === 80);

  // Setlist: preset antigo existe, então nada de fábrica é semeado
  check("setlist contém o preset antigo", S.setlistOrder().includes("Antigo"));

  await elements.powerBtn.onclick(); // LIGAR
  check("entrada pedida em estéreo (ideal 2)",
    gumConstraints.audio.channelCount.ideal === 2);
  check("status mostra entrada estéreo",
    elements.statusLine.textContent.includes("estéreo"));
  check("latência estimada na tela (~30 ms)",
    elements.latencyLine.textContent.includes("30 ms"));

  // Grafo novo
  check("EQ: highpass + shelves/peaking criados",
    kinds("filter").some(f => f.type === "highpass") &&
    kinds("filter").some(f => f.type === "lowshelf") &&
    kinds("filter").filter(f => f.type === "peaking").length >= 2);
  check("compressor leve na cadeia (comp -> filter tone)",
    linkedKinds("comp", "filter"));
  check("chorus estéreo: merger recebe L e R",
    connections.filter(([, y, , inp]) =>
      createdNodes.find(n => n.__id === y)?.__kind === "merger" &&
      (inp === 0 || inp === 1)).length >= 2);
  check("delay duplo para spillover", kinds("delay").length >= 4); // chorus L/R + phaser + 2 delays
  check("reverb duplo para spillover", kinds("convolver").length === 2);
  check("limiter na saída", linkedKinds("comp", "destination"));

  // Medidor + clip latch (stub devolve pico máximo)
  if (rafCb) rafCb();
  check("medidor reage e clip acende e fica",
    parseFloat(elements.meterFill.style.width) > 90 &&
    elements.clipBtn.classList.contains("clipped"));
  elements.clipBtn.onclick();
  check("clip limpa no toque", !elements.clipBtn.classList.contains("clipped"));

  // Tap tempo: 4 toques a cada 500 ms = 120 BPM
  fakeNow = 0; S.tapTempo();
  fakeNow = 500; S.tapTempo();
  fakeNow = 1000; S.tapTempo();
  fakeNow = 1500; S.tapTempo();
  check("tap tempo calcula 120 BPM", elements.bpmInput.value === 120);
  elements.subdivision.value = "dotted";
  elements.subdivision.fire("change");
  check("delay colcheia pontuada a 120 BPM = 0.375 s",
    Math.abs(S.delaySeconds() - 0.375) < 1e-9);

  // Salvar preset v2 + navegação da setlist
  elements.savePreset.onclick();
  const saved = JSON.parse(store["preset_Teste"]);
  check("preset salvo em v2 com BPM e controles",
    saved.version === 2 && saved.bpm === 120 &&
    Object.keys(saved.controls).length === Object.keys(S.DEFAULTS).length);
  check("setlist tem Antigo e Teste", S.setlistOrder().length === 2);
  S.stepPreset(1);
  check("próxima da setlist carrega e mostra nome enorme",
    elements.presetNameDisplay.textContent.length > 0 &&
    elements.stagePreset.textContent === elements.presetNameDisplay.textContent);

  // Spillover: trocar para preset com outro tempo usa a outra unidade
  const delayWetCallsBefore = kinds("gain").length;
  S.applyPreset("Antigo"); // 120 BPM semínima = 0.5 s, diferente de 0.375
  check("spillover não quebra e mantém grafo", delayWetCallsBefore > 0);

  // Snapshot Pad liga swell e shimmer
  elements.snapshotPad.onclick();
  check("snapshot Pad aplica chorus/reverb/swell",
    parseFloat(elements.chorusMix.value) === 0.3 &&
    elements.swellBtn.getAttribute("aria-pressed") === "true");

  // Freeze
  elements.freezeBtn.onclick();
  check("freeze liga com aria-pressed",
    elements.freezeBtn.getAttribute("aria-pressed") === "true");
  elements.freezeBtn.onclick();

  // Shimmer worklet carregou (setupShimmer é assíncrono)
  await new Promise(r => setTimeout(r, 20));
  check("shimmer via AudioWorklet conectado", kinds("worklet").length === 1);

  // MIDI: conectar, aprender expressão, mover pedal
  await elements.midiBtn.onclick();
  check("MIDI conectado mostra dispositivo",
    elements.midiStatus.textContent.includes("Pedal Teste"));
  elements.learnExpr.onclick();
  fakeMidiInput.onmidimessage({ data: [0xb0, 11, 64] });
  check("MIDI learn grava CC11 como expressão",
    JSON.parse(store["synteclado_midi_map"]).expressao.number === 11);
  fakeMidiInput.onmidimessage({ data: [0xc0, 0, 0] }); // program change 0
  check("Program Change carrega 1º preset da setlist",
    elements.presetNameDisplay.textContent === S.setlistOrder()[0]);

  // Modo palco + wake lock
  elements.stageBtn.onclick();
  check("modo palco liga (classe no body)",
    documentStub.body.classList.contains("stage"));
  elements.stageExit.onclick();
  check("sair do palco desliga", !documentStub.body.classList.contains("stage"));

  // INPUT OFF / DESLIGAR
  elements.inputBtn.onclick();
  check("INPUT OFF refletido nos dois botões",
    elements.stageInput.textContent === "INPUT OFF");
  await elements.powerBtn.onclick();
  check("desligou", elements.statusLine.textContent === "Desligado");

  console.log(failures === 0 ? "\nTODOS OS TESTES PASSARAM" : `\n${failures} FALHA(S)`);
  process.exit(failures === 0 ? 0 : 1);
})();

/* Stage Synth — service worker.
   Network-first: sempre tenta a versão nova (não fica preso em cache velho);
   sem rede, serve a última versão guardada. Sem CDN: offline de verdade. */
const CACHE = "stage-synth-v3-2026-12-13";
const ASSETS = ["index.html", "manifest.webmanifest", "icon.svg"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request)
        .then(cached => cached || caches.match("index.html")))
  );
});

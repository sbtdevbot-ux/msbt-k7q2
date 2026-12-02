/* Mitos SBT · service worker.
 * Archivos propios: se guardan al instalar (se puede jugar sin internet).
 * Imágenes externas (LoL, Coppermind, AniList): caché en tiempo de ejecución. */
const VERSION = "mitos-sbt-v5";
const RUNTIME = "mitos-sbt-img-v1";
const CORE = [
  "./", "index.html", "styles.css", "app.js", "cards.js", "catalog.js", "engine.js",
  "data/cards_data.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "art/logo.webp", "art/sobre_normal.webp", "art/sobre_epico.webp", "art/reverso.jpg", "art/fondo.jpg",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== RUNTIME).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // propios: primero caché, y se actualiza en segundo plano
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(r => {
        if (r && r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return r;
      }).catch(() => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined));
      return hit || net;
    }));
    return;
  }
  if (req.destination === "image") {
    // imágenes externas: caché al vuelo
    e.respondWith(caches.open(RUNTIME).then(cache => cache.match(req).then(hit => hit ||
      fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) cache.put(req, r.clone()); return r; }))));
  }
});

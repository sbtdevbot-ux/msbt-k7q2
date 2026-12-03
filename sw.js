/* Mitos SBT · service worker.
 * Archivos propios: se guardan al instalar (se puede jugar sin internet).
 * Imágenes externas (LoL, Coppermind, AniList): caché en tiempo de ejecución. */
const VERSION = "mitos-sbt-v10";
const RUNTIME = "mitos-sbt-img-v1";
const CORE = [
  "./", "index.html", "styles.css", "app.js", "cards.js", "catalog.js", "engine.js",
  "data/cards_data.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "art/logo.webp", "art/sobre_normal.webp", "art/sobre_epico.webp", "art/sobre_legendario.webp", "art/reverso.jpg", "art/fondo.jpg",
  "icons/ui/book.svg", "icons/ui/cards.svg", "icons/ui/castle.svg", "icons/ui/check.svg", "icons/ui/clash.svg", "icons/ui/clock.svg", "icons/ui/crown.svg", "icons/ui/fire.svg", "icons/ui/gem.svg", "icons/ui/ghost.svg", "icons/ui/gold.svg", "icons/ui/grave.svg", "icons/ui/hands.svg", "icons/ui/heal.svg", "icons/ui/home.svg", "icons/ui/laurel.svg", "icons/ui/lock.svg", "icons/ui/magic.svg", "icons/ui/mute.svg", "icons/ui/pack.svg", "icons/ui/pass.svg", "icons/ui/practice.svg", "icons/ui/random.svg", "icons/ui/rank.svg", "icons/ui/shield.svg", "icons/ui/skull.svg", "icons/ui/sleep.svg", "icons/ui/sound.svg", "icons/ui/sparkle.svg", "icons/ui/spell.svg", "icons/ui/star.svg", "icons/ui/sword.svg", "icons/ui/tools.svg", "icons/ui/totem.svg", "icons/ui/tower.svg", "icons/ui/trophy.svg", "icons/ui/weapon.svg",
  "fonts/Cinzel-Bold.woff", "fonts/Cinzel-Black.woff", "fonts/AlegreyaSans-Regular.woff", "fonts/AlegreyaSans-Medium.woff", "fonts/AlegreyaSans-Bold.woff", "fonts/AlegreyaSans-Italic.woff",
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
      const net = fetch(req, { cache: "no-cache" }).then(r => {   // revalida contra GitHub, sin la caché HTTP de 10 min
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

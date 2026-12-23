/* Mitos SBT · service worker.
 * Archivos propios: se guardan al instalar (se puede jugar sin internet).
 * Imágenes externas (LoL, Coppermind, AniList): caché en tiempo de ejecución. */
const VERSION = "mitos-sbt-v63";
const RUNTIME = "mitos-sbt-img-v1";
const OFFLINE = "mitos-sbt-offline";          // v60: lo que se baja desde Ajustes › Jugar sin internet (no se borra al cambiar de versión)
const EXT = /(^|\.)(ddragon\.leagueoflegends\.com|coppermind\.net|anilist\.co|communitydragon\.org)$/;
const CORE = [
  "./", "index.html", "styles.css", "app.js", "cards.js", "catalog.js", "engine.js", "vfx.js",
  "data/cards_data.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "art/logo.webp", "sounds/lol/index.json", "art/sobre_normal.webp", "art/sobre_epico.webp", "art/sobre_legendario.webp", "art/reverso.jpg", "art/fondo.jpg", "art/oro_131.jpg", "art/oro_132.jpg", "art/oro_133.jpg", "art/oro_134.jpg", "art/oro_135.jpg", "art/oro_136.jpg", "art/oro_137.jpg", "art/oro_138.jpg", "data/hp_data.js", "art/coin_139.svg", "art/coinm_139.svg", "icons/ui/g_hp.svg", "art/hp_gryffindor.svg", "art/hp_slytherin.svg", "art/hp_ravenclaw.svg", "art/hp_hufflepuff.svg", "art/hp_durmstrang.svg", "art/hp_beauxbatons.svg", "art/hp_orden.svg", "art/hp_mortifagos.svg", "art/hp_criaturas.svg", "art/hp_hogwarts.svg", "art/coin_140.svg", "art/coin_164.svg", "art/coin_165.svg", "art/coin_166.svg", "art/coin_167.svg", "art/coinm_164.svg", "art/coinm_165.svg", "art/coinm_166.svg", "art/coinm_167.svg", "art/oro_164.jpg", "art/oro_165.jpg", "art/oro_166.jpg", "art/oro_167.jpg", "icons/ui/g_gi.svg", "icons/ui/g_hsr.svg", "art/oro_139.jpg", "art/oro_140.jpg", "art/coinm_140.svg", "art/obj_141.jpg", "art/obj_142.jpg", "art/obj_143.jpg", "art/obj_144.jpg", "art/obj_145.jpg", "art/obj_146.jpg", "art/obj_151.jpg", "art/obj_152.jpg", "art/obj_153.jpg", "art/obj_154.jpg", "art/obj_161.jpg", "art/obj_162.jpg", "art/obj_163.jpg", "art/hpc_1.jpg", "art/hpc_2.jpg", "art/hpc_3.jpg", "art/hpc_4.jpg", "art/hpc_5.jpg", "art/hpc_6.jpg", "art/hpc_7.jpg", "art/hpc_8.jpg", "art/hpc_9.jpg", "art/hpc_10.jpg", "art/hpc_11.jpg", "art/hpc_12.jpg", "art/hpc_13.jpg", "art/hpc_14.jpg", "art/hpc_15.jpg", "art/hpc_16.jpg", "art/hpc_17.jpg", "art/hpc_18.jpg", "art/hpc_19.jpg", "art/hpc_20.jpg", "art/hpc_21.jpg", "art/hpc_22.jpg", "art/hpc_23.jpg", "art/hpc_24.jpg", "art/hpc_25.jpg", "art/hpc_26.jpg", "art/hpc_27.jpg", "art/hpc_28.jpg", "art/hpc_29.jpg", "art/hpc_30.jpg", "art/hpc_31.jpg", "art/hpc_32.jpg", "art/hpc_33.jpg", "art/hpc_34.jpg", "art/hpc_35.jpg", "art/hpc_36.jpg", "art/hpc_37.jpg", "art/hpc_38.jpg", "art/hpc_39.jpg", "art/hpc_40.jpg", "art/hpc_41.jpg", "art/hpc_42.jpg", "art/hpc_43.jpg", "art/hpc_44.jpg", "art/hpc_45.jpg", "art/hpc_46.jpg", "art/hpc_47.jpg", "art/hpc_48.jpg", "art/hpc_49.jpg", "art/hpc_50.jpg", "art/hpc_51.jpg", "art/hpc_52.jpg", "art/gem_atk.svg", "art/gem_def.svg", "art/carga_barra.jpg", "art/carga_emblema.webp", "art/carga_portal.webp",
  "icons/ui/e_lion.svg", "icons/ui/e_snake.svg", "icons/ui/e_eagle.svg", "icons/ui/e_badger.svg", "icons/ui/e_moon.svg", "icons/ui/e_bolt.svg", "icons/ui/e_dragon.svg", "icons/ui/e_ice.svg", "icons/ui/e_mecha.svg", "icons/ui/e_grad.svg", "icons/ui/e_axe.svg", "icons/ui/e_leaf.svg", "icons/ui/e_cog.svg", "icons/ui/e_sun.svg", "icons/ui/e_shoot.svg", "icons/ui/e_portal.svg", "icons/ui/e_pirate.svg", "icons/ui/e_mush.svg", "icons/ui/e_laurel.svg", "icons/ui/e_metal.svg", "icons/ui/e_rainbow.svg", "icons/ui/e_storm.svg", "icons/ui/book.svg", "icons/ui/cards.svg", "icons/ui/castle.svg", "icons/ui/check.svg", "icons/ui/clash.svg", "icons/ui/clock.svg", "icons/ui/crown.svg", "icons/ui/fire.svg", "icons/ui/gem.svg", "icons/ui/ghost.svg", "icons/ui/gold.svg", "icons/ui/grave.svg", "icons/ui/hands.svg", "icons/ui/heal.svg", "icons/ui/home.svg", "icons/ui/laurel.svg", "icons/ui/lock.svg", "icons/ui/magic.svg", "icons/ui/mute.svg", "icons/ui/pack.svg", "icons/ui/pass.svg", "icons/ui/practice.svg", "icons/ui/random.svg", "icons/ui/rank.svg", "icons/ui/shield.svg", "icons/ui/skull.svg", "icons/ui/sleep.svg", "icons/ui/sound.svg", "icons/ui/sparkle.svg", "icons/ui/spell.svg", "icons/ui/star.svg", "icons/ui/sword.svg", "icons/ui/tools.svg", "icons/ui/totem.svg", "icons/ui/tower.svg", "icons/ui/trophy.svg", "icons/ui/weapon.svg",
  "icons/ui/g_anime.svg", "icons/ui/g_clan.svg", "icons/ui/g_cosmere.svg", "icons/ui/g_guerrero.svg", "icons/ui/g_lol.svg", "icons/ui/g_muralla.svg", "icons/ui/g_sabio.svg", "icons/ui/g_sanador.svg", "art/coin_0.svg", "art/coin_131.svg", "art/coin_132.svg", "art/coin_133.svg", "art/coin_134.svg", "art/coin_135.svg", "art/coin_136.svg", "art/coin_137.svg", "art/coin_138.svg", "art/coinm_0.svg", "art/coinm_131.svg", "art/coinm_132.svg", "art/coinm_133.svg", "art/coinm_134.svg", "art/coinm_135.svg", "art/coinm_136.svg", "art/coinm_137.svg", "art/coinm_138.svg", "sounds/drop_1.m4a", "sounds/drop_2.m4a", "sounds/drop_3.m4a", "sounds/heavy_1.m4a", "sounds/heavy_2.m4a", "sounds/heavy_3.m4a", "sounds/castle_1.m4a", "sounds/castle_2.m4a", "sounds/castle_3.m4a", "sounds/win_1.m4a", "sounds/win_2.m4a", "sounds/lose_1.m4a", "sounds/legend_1.m4a", "sounds/fuse_start.m4a", "sounds/fuse.m4a", "sounds/open_1.m4a", "sounds/ui_1.m4a", "sounds/ui_2.m4a", "sounds/ui_3.m4a", "sounds/ui_4.m4a",
  "fonts/Cinzel-Bold.woff", "fonts/Cinzel-Black.woff", "fonts/IMFellEnglishSC.woff", "art/ui/borde_torre.png", "sounds/vo/f_atk_1.m4a", "sounds/vo/f_atk_2.m4a", "sounds/vo/f_inv_1.m4a", "sounds/vo/m_atk_1.m4a", "sounds/vo/m_atk_2.m4a", "sounds/vo/m_atk_3.m4a", "sounds/vo/m_atk_4.m4a", "sounds/vo/m_atk_5.m4a", "sounds/vo/m_atk_6.m4a", "sounds/vo/m_die_1.m4a", "sounds/vo/m_die_2.m4a", "sounds/vo/m_die_3.m4a", "sounds/vo/m_die_4.m4a", "sounds/vo/m_die_5.m4a", "sounds/vo/m_inv_1.m4a", "sounds/vo/m_inv_2.m4a", "sounds/vo/m_inv_3.m4a", "sounds/vo/m_inv_4.m4a", "sounds/vo/m_inv_5.m4a", "sounds/vo/m_inv_6.m4a", "sounds/vo/m_inv_7.m4a", "art/fx/k_fire1.webp", "art/fx/k_fire2.webp", "art/fx/k_wisp1.webp", "art/fx/k_flame.webp", "art/fx/k_glow.webp", "art/fx/k_star.webp", "art/fx/k_twirl.webp", "art/fx/k_smoke.webp", "art/mesa/cuero.webp", "art/mesa/nogal.webp", "art/ui/borde_placa.png", "art/ui/divisor.png", "art/ui/borde_panel.png", "art/ui/borde_boton.png", "art/ui/borde_boton_osc.png", "art/ui/borde_juego.png", "art/ui/borde_juego_boton.png", "art/ui/borde_hoja.png", "fonts/AlegreyaSans-Regular.woff", "fonts/AlegreyaSans-Medium.woff", "fonts/AlegreyaSans-Bold.woff", "fonts/AlegreyaSans-Italic.woff",
];

self.addEventListener("install", e => {
  // cache: "reload" = baja cada archivo de nuevo desde GitHub; sin esto el celular podía guardar en la versión nueva
  // un vfx.js/app.js viejo de su caché de 10 minutos (salía "v33" pero con efectos de la anterior)
  // v63: uno por uno y con reintento; si algo menor falla igual se instala (antes un solo archivo caído dejaba el teléfono pegado en la versión vieja)
  const MUST = ["./", "index.html", "app.js", "engine.js", "cards.js", "catalog.js", "vfx.js", "styles.css", "data/cards_data.js"];
  const get = (c, u, n) => fetch(new Request(u, { cache: "reload" })).then(r => { if (!r.ok) throw r.status; return c.put(u, r); })
    .catch(err => n > 0 ? new Promise(ok => setTimeout(ok, 800)).then(() => get(c, u, n - 1)) : Promise.reject(err));
  e.waitUntil(caches.open(VERSION).then(c => {
    const all = CORE.map(u => get(c, u, 2).catch(err => { if (MUST.includes(u)) throw err; }));
    return Promise.all(all);
  }).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== RUNTIME && k !== OFFLINE).map(k => caches.delete(k))))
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
    // imágenes externas: primero lo guardado (al vuelo o bajado para jugar sin internet), si no, internet
    e.respondWith(caches.match(req.url).then(hit => hit ||
      fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) { const copy = r.clone(); caches.open(RUNTIME).then(c => c.put(req, copy)); } return r; })));
    return;
  }
  if (EXT.test(url.hostname) && url.hostname !== "graphql.anilist.co") {
    // v60: voces de LoL y demás archivos externos: si se bajaron, salen del teléfono
    if (req.headers.has("range")) { e.respondWith(fetch(req).catch(() => caches.match(req.url))); return; }
    e.respondWith(caches.match(req.url).then(hit => hit || fetch(req)));
  }
});

/* Mitos SBT · de dónde salen los aliados.
 * LoL y Cosmere vienen en data/cards_data.js (generado desde el bot).
 * Anime se pide a AniList en el momento (API pública, sin clave) y se guarda en la colección.
 */
(function (root) {
  const C = root.SBT_CARDS || (typeof require !== "undefined" ? require("./cards.js") : null);
  const D = root.SBT_DATA || (typeof require !== "undefined" ? require("./data/cards_data.js") : null);
  const HP = root.SBT_HP || (typeof require !== "undefined" ? require("./data/hp_data.js") : null);
  // Dibujos de fans de DeviantArt: el servidor del juego pide la imagen con la API pública de DeviantArt (oEmbed)

  const LOL_LOADING_BASE = "https://ddragon.leagueoflegends.com/cdn/img/champion/loading/";
  const ANILIST_URL = "https://graphql.anilist.co";
  const ANILIST_QUERY = `query ($page: Int) { Page(page: $page, perPage: 50) {
    characters(sort: FAVOURITES_DESC) { id gender name { full } image { large }
      media(perPage: 1, sort: POPULARITY_DESC) { nodes { title { romaji english } } } } } }`;
  // Páginas de AniList según la rareza (igual que el bot: el puesto en el ranking da el valor)
  const ANIME_PAGES = { legendario: [1, 2], epico: [3, 10], raro: [11, 30], comun: [31, 100] };
  // Qué fuente sale en un sobre
  const SOURCE_WEIGHTS = { anime: 32, lol: 30, cosmere: 10, hp: 10, gi: 9, hsr: 9 };

  function tierOfValue(v) { return v >= 300 ? "legendario" : v >= 92 ? "epico" : v >= 45 ? "raro" : "comun"; }

  function fromLol(row) {
    const [id, name, champ, region, tier, value, role, splash] = row;
    return C.makeAlly({ id, name, source: "lol", race: "lol:" + region, raceLabel: region, tier, value, role,
      // Arte vertical de carga (308x560, personaje centrado); el splash horizontal queda para vistas anchas
      image: LOL_LOADING_BASE + splash, splash: D.lol_splash_base + splash,
      credit: "Arte © Riot Games", extra: "League of Legends · " + champ });
  }

  function fromCosmere(row) {
    const [id, name, world, book, tier, value, role, image, artist, official] = row;
    return C.makeAlly({ id, name, source: "cosmere", race: "cos:" + world, raceLabel: world, tier, value, role,
      image, credit: official ? "Arte oficial · Coppermind" : `Arte: ${artist || "desconocido"} · Coppermind`,
      extra: "Cosmere · " + world + (book ? " · " + book : "") });
  }

  function fromHp(row) {
    const [id, name, group, crest, book, tier, value, role, student, art] = row;
    // v45: cada carta trae su ilustración en art/hpc_<n>.jpg (hechas con IA); art = artista si es de un fan
    const a = C.makeAlly({ id, name, source: "hp", race: "hp:" + group, raceLabel: group, tier, value, role,
      image: "art/hpc_" + (id - 6000000) + ".jpg",
      credit: art ? `Arte: ${art} · DeviantArt` : "Ilustración fan art hecha con IA",
      extra: "Harry Potter · " + group + " · " + book + (student ? " · alumno de Hogwarts" : "") });
    a.shield = "art/hp_" + crest + ".svg";
    return a;
  }

  function fromAnime(c, rank) {
    const nodes = (c.media && c.media.nodes) || [];
    const t = nodes.length ? nodes[0].title : {};
    const series = t.english || t.romaji || "Desconocido";
    const value = Math.floor(20 + 980 / (1 + rank / 40));
    return C.makeAlly({ id: c.id, name: c.name.full, source: "anime", race: "anime:" + series, raceLabel: series,
      tier: tierOfValue(value), value, role: null, image: c.image.large,
      credit: "Ilustración vía AniList · © " + series, extra: series, gender: genderOf(c.gender) });
  }
  // v57: hombre/mujer según AniList, para la voz al bajar la carta ("m", "f" o null si no lo dice)
  function genderOf(g) { g = String(g || "").toLowerCase(); return g === "male" ? "m" : g === "female" ? "f" : null; }
  async function animeGenders(ids) {      // para cartas guardadas antes de v57, que no traen el dato
    const out = {};
    for (let i = 0; i < ids.length; i += 50) {
      const resp = await fetch(ANILIST_URL, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: "query ($ids: [Int]) { Page(perPage: 50) { characters(id_in: $ids) { id gender } } }", variables: { ids: ids.slice(i, i + 50) } }) });
      if (!resp.ok) throw new Error("AniList " + resp.status);
      const d = await resp.json();
      for (const c of d.data.Page.characters) out[c.id] = genderOf(c.gender) || "?";
    }
    return out;
  }

  /* v58: Genshin Impact y Honkai: Star Rail (arte y voz japonesa en art/gi, art/hsr, sounds/gi, sounds/hsr; ver tools/hoyo)
     [id, nombre, elemento, región o facción, rareza, valor, rol, género, extra] */
  const HOYO = {"gi": [[7000030, "Zhongli", "Geo", "Liyue", "legendario", 361, "tanque", "m"], [7000052, "Raiden Shogun", "Electro", "Inazuma", "legendario", 339, "dano", "f"], [7000022, "Venti", "Anemo", "Mondstadt", "legendario", 370, "soporte", "m"], [7000073, "Nahida", "Dendro", "Sumeru", "legendario", 403, "soporte", "f"], [7000089, "Furina", "Hydro", "Fontaine", "legendario", 326, "soporte", "f"], [7000106, "Mavuika", "Pyro", "Natlan", "legendario", 329, "dano", "f"], [7000046, "Hu Tao", "Pyro", "Liyue", "epico", 237, "dano", "f"], [7000047, "Kaedehara Kazuha", "Anemo", "Inazuma", "epico", 124, "soporte", "m"], [7000037, "Ganyu", "Cryo", "Liyue", "epico", 193, "dano", "f"], [7000026, "Xiao", "Anemo", "Liyue", "epico", 249, "dano", "m"], [7000016, "Diluc", "Pyro", "Mondstadt", "epico", 114, "dano", "m"], [7000087, "Neuvillette", "Hydro", "Fontaine", "epico", 229, "dano", "m"], [7000096, "Arlecchino", "Pyro", "Snezhnaya", "epico", 154, "dano", "f"], [7000058, "Yae Miko", "Electro", "Inazuma", "epico", 109, "dano", "f"], [7000002, "Kamisato Ayaka", "Cryo", "Inazuma", "epico", 122, "dano", "f"], [7000078, "Alhaitham", "Dendro", "Sumeru", "epico", 211, "dano", "m"], [7000033, "Tartaglia", "Hydro", "Snezhnaya", "epico", 207, "dano", "m"], [7000029, "Klee", "Pyro", "Mondstadt", "epico", 117, "dano", "f"], [7000042, "Keqing", "Electro", "Liyue", "epico", 161, "dano", "f"], [7000032, "Bennett", "Pyro", "Mondstadt", "raro", 55, "soporte", "m"], [7000025, "Xingqiu", "Hydro", "Liyue", "raro", 85, "soporte", "m"], [7000023, "Xiangling", "Pyro", "Liyue", "raro", 77, "dano", "f"], [7000031, "Fischl", "Electro", "Mondstadt", "raro", 53, "dano", "f"], [7000015, "Kaeya", "Cryo", "Mondstadt", "raro", 86, "dano", "m"], [7000006, "Lisa", "Electro", "Mondstadt", "raro", 57, "dano", "f"], [7000024, "Beidou", "Electro", "Liyue", "raro", 64, "tanque", "f"], [7000039, "Diona", "Cryo", "Mondstadt", "raro", 87, "soporte", "f"], [7000056, "Kujou Sara", "Electro", "Inazuma", "raro", 53, "soporte", "f"], [7000050, "Thoma", "Pyro", "Inazuma", "raro", 86, "tanque", "m"], [7000021, "Amber", "Pyro", "Mondstadt", "comun", 38, "dano", "f"], [7000034, "Noelle", "Geo", "Mondstadt", "comun", 32, "tanque", "f"], [7000014, "Barbara", "Hydro", "Mondstadt", "comun", 21, "soporte", "f"], [7000020, "Razor", "Electro", "Mondstadt", "comun", 27, "dano", "m"], [7000044, "Xinyan", "Pyro", "Liyue", "comun", 21, "tanque", "f"], [7000027, "Ningguang", "Geo", "Liyue", "comun", 37, "dano", "f"], [7000036, "Chongyun", "Cryo", "Liyue", "comun", 24, "dano", "m"], [7000053, "Sayu", "Anemo", "Inazuma", "comun", 29, "soporte", "f"], [7000067, "Collei", "Dendro", "Sumeru", "comun", 33, "dano", "f"], [7000072, "Candace", "Hydro", "Sumeru", "comun", 24, "tanque", "f"]], "hsr": [[8001005, "Kafka", "Rayo", "Cazadores de Stellaron", "legendario", 389, "dano", "f"], [8001308, "Acheron", "Rayo", "Viajeros", "legendario", 335, "dano", "f"], [8001310, "Firefly", "Fuego", "Cazadores de Stellaron", "legendario", 393, "tanque", "f"], [8001204, "Jing Yuan", "Rayo", "Xianzhou", "legendario", 359, "dano", "m"], [8001205, "Blade", "Viento", "Cazadores de Stellaron", "legendario", 391, "tanque", "m"], [8001006, "Silver Wolf", "Cuántico", "Cazadores de Stellaron", "legendario", 407, "dano", "f"], [8001003, "Himeko", "Fuego", "Expreso Astral", "epico", 146, "dano", "f"], [8001004, "Welt", "Imaginario", "Expreso Astral", "epico", 126, "dano", "m"], [8001102, "Seele", "Cuántico", "Belobog", "epico", 248, "dano", "f"], [8001101, "Bronya", "Viento", "Belobog", "epico", 246, "soporte", "f"], [8001212, "Jingliu", "Hielo", "Xianzhou", "epico", 148, "dano", "f"], [8001213, "Dan Heng • Imbibitor Lunae", "Imaginario", "Xianzhou", "epico", 195, "dano", "m"], [8001303, "Ruan Mei", "Hielo", "Estación Herta", "epico", 124, "soporte", "f"], [8001307, "Black Swan", "Viento", "Viajeros", "epico", 240, "dano", "f"], [8001306, "Sparkle", "Cuántico", "Viajeros", "epico", 116, "soporte", "f"], [8001217, "Huohuo", "Viento", "Xianzhou", "epico", 244, "soporte", "f"], [8001304, "Aventurine", "Imaginario", "Viajeros", "epico", 115, "tanque", "m"], [8001305, "Dr. Ratio", "Imaginario", "Viajeros", "epico", 258, "dano", "m"], [8001001, "March 7th", "Hielo", "Expreso Astral", "raro", 63, "tanque", "f"], [8001002, "Dan Heng", "Viento", "Expreso Astral", "raro", 81, "dano", "m"], [8001013, "Herta", "Hielo", "Estación Herta", "raro", 84, "dano", "f"], [8001009, "Asta", "Fuego", "Estación Herta", "raro", 77, "soporte", "f"], [8001106, "Pela", "Hielo", "Belobog", "raro", 70, "dano", "f"], [8001202, "Tingyun", "Rayo", "Xianzhou", "raro", 79, "soporte", "f"], [8001201, "Qingque", "Cuántico", "Xianzhou", "raro", 87, "dano", "f"], [8001301, "Gallagher", "Fuego", "Penacony", "raro", 79, "soporte", "m"], [8001210, "Guinaifen", "Fuego", "Xianzhou", "raro", 73, "dano", "f"], [8001111, "Luka", "Físico", "Belobog", "raro", 69, "dano", "m"], [8001008, "Arlan", "Rayo", "Estación Herta", "comun", 27, "tanque", "m"], [8001103, "Serval", "Rayo", "Belobog", "comun", 25, "dano", "f"], [8001105, "Natasha", "Físico", "Belobog", "comun", 42, "soporte", "f"], [8001108, "Sampo", "Viento", "Belobog", "comun", 27, "dano", "m"], [8001109, "Hook", "Fuego", "Belobog", "comun", 22, "dano", "f"], [8001110, "Lynx", "Cuántico", "Belobog", "comun", 38, "soporte", "f"], [8001206, "Sushang", "Físico", "Xianzhou", "comun", 29, "dano", "f"], [8001207, "Yukong", "Imaginario", "Xianzhou", "comun", 36, "soporte", "f"], [8001312, "Misha", "Hielo", "Penacony", "comun", 35, "tanque", "m"], [8001214, "Xueyi", "Cuántico", "Xianzhou", "comun", 30, "dano", "f"], [8001215, "Hanya", "Físico", "Xianzhou", "comun", 43, "soporte", "f"], [8001223, "Moze", "Rayo", "Xianzhou", "comun", 34, "dano", "m"]]};
  function fromGi(row) {
    const [id, name, elem, region, tier, value, role, gender] = row, n = id - 7000000;
    return C.makeAlly({ id, name, source: "gi", race: "gi:" + region, raceLabel: region, tier, value, role, gender, elem,
      image: "art/gi/" + n + ".webp", credit: "Arte © HoYoverse · Genshin Impact", extra: "Genshin Impact · " + elem + " · " + region });
  }
  function fromHsr(row) {
    const [id, name, elem, faction, tier, value, role, gender] = row, n = id - 8000000;
    return C.makeAlly({ id, name, source: "hsr", race: "hsr:" + faction, raceLabel: faction, tier, value, role, gender, elem,
      image: "art/hsr/" + n + ".webp", credit: "Arte © HoYoverse · Honkai: Star Rail", extra: "Honkai: Star Rail · " + elem + " · " + faction });
  }

  const byId = {};
  const byTier = { lol: {}, cosmere: {}, hp: {}, gi: {}, hsr: {} };
  for (const r of HOYO.gi) { const a = fromGi(r); byId[a.id] = a; (byTier.gi[a.tier] = byTier.gi[a.tier] || []).push(a); }
  for (const r of HOYO.hsr) { const a = fromHsr(r); byId[a.id] = a; (byTier.hsr[a.tier] = byTier.hsr[a.tier] || []).push(a); }
  if (D) {
    for (const r of D.lol) { const a = fromLol(r); byId[a.id] = a; (byTier.lol[a.tier] = byTier.lol[a.tier] || []).push(a); }
    for (const r of D.cosmere) { const a = fromCosmere(r); byId[a.id] = a; (byTier.cosmere[a.tier] = byTier.cosmere[a.tier] || []).push(a); }
  }
  if (HP) {
    for (const r of HP.hp) { const a = fromHp(r); byId[a.id] = a; (byTier.hp[a.tier] = byTier.hp[a.tier] || []).push(a); }
  }

  async function animePage(page) {
    const resp = await fetch(ANILIST_URL, { method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { page } }) });
    if (!resp.ok) throw new Error("AniList " + resp.status);
    const data = await resp.json();
    animeStore(page, data.data.Page.characters);
    return data.data.Page.characters.map((c, i) => fromAnime(c, (page - 1) * 50 + i + 1));
  }
  /* v60: sin internet. Cada página de AniList que llega se guarda en el teléfono (caché "mitos-sbt-offline"); sin conexión,
     los sobres pueden dar personajes de anime de esas páginas, pero solo los que ya tienen su imagen guardada. */
  const OFF_CACHE = "mitos-sbt-offline", ANIME_KEY = "__offline/anime-";
  function hasCaches() { return typeof caches !== "undefined"; }
  function animeStore(page, chars) {
    if (!hasCaches()) return;
    caches.open(OFF_CACHE).then(c => c.put(ANIME_KEY + page + ".json", new Response(JSON.stringify(chars), { headers: { "content-type": "application/json" } }))).catch(() => { });
  }
  async function offlineAnime(tier, rng = Math.random) {
    if (!hasCaches()) return null;
    try {
      const c = await caches.open(OFF_CACHE), [lo, hi] = ANIME_PAGES[tier], cand = [];
      for (const req of await c.keys()) {
        const m = /__offline\/anime-(\d+)\.json$/.exec(req.url); if (!m) continue;
        const page = +m[1]; if (page < lo || page > hi) continue;
        const chars = await (await c.match(req)).json();
        chars.forEach((ch, i) => cand.push(fromAnime(ch, (page - 1) * 50 + i + 1)));
      }
      const list = cand.filter(a => a.tier === tier);
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      for (const a of list.slice(0, 15)) if (await caches.match(a.image)) return a;     // solo si la imagen ya está en el teléfono
    } catch (e) { }
    return null;
  }
  /* Sobre sin internet: misma mezcla de sagas que con internet; anime solo si hay alguno guardado con imagen */
  async function offlinePick(tier, rng = Math.random) {
    let src = pickSource(rng);
    if (src === "anime") { const a = await offlineAnime(tier, rng); if (a) return a; }
    while (src === "anime" || !(byTier[src] && byTier[src][tier] && byTier[src][tier].length)) src = pickSource(rng);
    return pick(byTier[src][tier], rng);
  }

  function pick(list, rng) { return list[Math.floor(rng() * list.length)]; }
  function pickSource(rng) {
    let r = rng() * 100;
    for (const [k, w] of Object.entries(SOURCE_WEIGHTS)) { if ((r -= w) < 0) return k; }
    return "lol";
  }

  /* Un aliado al azar de esa rareza. Si AniList no responde, sale de LoL o Cosmere. */
  async function randomAlly(tier, rng = Math.random, source = null) {
    source = source || pickSource(rng);
    if (source === "anime") {
      try {
        const [lo, hi] = ANIME_PAGES[tier];
        for (let i = 0; i < 3; i++) {
          const list = (await animePage(lo + Math.floor(rng() * (hi - lo + 1)))).filter(a => a.tier === tier);
          if (list.length) return pick(list, rng);
        }
      } catch (e) { /* sin internet o AniList caído: seguimos con lo que hay en el teléfono */ }
      source = rng() < 0.6 ? "lol" : rng() < 0.5 ? "cosmere" : "hp";
    }
    const list = byTier[source][tier] || byTier.lol[tier];
    return pick(list, rng);
  }

  /* Aliado al azar sin internet (lo usa la Torre para los mazos del rival). */
  function offlineAlly(tier, rng = Math.random) {
    const r = rng(), src = r < 0.7 ? "lol" : r < 0.85 ? "cosmere" : "hp";
    return pick(byTier[src][tier] || byTier.lol[tier], rng);
  }

  const api = { fromLol, fromCosmere, fromHp, fromAnime, animeGenders, randomAlly, offlineAlly, offlinePick, offlineAnime, byId, byTier, tierOfValue, SOURCE_WEIGHTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SBT_CATALOG = api;
})(typeof window !== "undefined" ? window : globalThis);

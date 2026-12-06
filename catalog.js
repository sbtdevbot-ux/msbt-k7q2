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
    characters(sort: FAVOURITES_DESC) { id name { full } image { large }
      media(perPage: 1, sort: POPULARITY_DESC) { nodes { title { romaji english } } } } } }`;
  // Páginas de AniList según la rareza (igual que el bot: el puesto en el ranking da el valor)
  const ANIME_PAGES = { legendario: [1, 2], epico: [3, 10], raro: [11, 30], comun: [31, 100] };
  // Qué fuente sale en un sobre
  const SOURCE_WEIGHTS = { anime: 40, lol: 35, cosmere: 12, hp: 13 };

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
    // art = "usuario/id" de DeviantArt: la app pide la imagen a DeviantArt (v43) y mientras tanto se ve el escudo de la casa
    const artist = art ? art.split("/")[0] : "";
    const a = C.makeAlly({ id, name, source: "hp", race: "hp:" + group, raceLabel: group, tier, value, role,
      image: "art/hp_" + crest + ".svg",
      credit: art ? `Arte: ${artist} · DeviantArt` : "Escudo propio de Mitos SBT",
      extra: "Harry Potter · " + group + " · " + book + (student ? " · alumno de Hogwarts" : "") });
    a.shield = a.image; if (art) a.devart = art;
    return a;
  }

  function fromAnime(c, rank) {
    const nodes = (c.media && c.media.nodes) || [];
    const t = nodes.length ? nodes[0].title : {};
    const series = t.english || t.romaji || "Desconocido";
    const value = Math.floor(20 + 980 / (1 + rank / 40));
    return C.makeAlly({ id: c.id, name: c.name.full, source: "anime", race: "anime:" + series, raceLabel: series,
      tier: tierOfValue(value), value, role: null, image: c.image.large,
      credit: "Ilustración vía AniList · © " + series, extra: series });
  }

  const byId = {};
  const byTier = { lol: {}, cosmere: {}, hp: {} };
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
    return data.data.Page.characters.map((c, i) => fromAnime(c, (page - 1) * 50 + i + 1));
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

  const api = { fromLol, fromCosmere, fromHp, fromAnime, randomAlly, offlineAlly, byId, byTier, tierOfValue, SOURCE_WEIGHTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SBT_CATALOG = api;
})(typeof window !== "undefined" ? window : globalThis);

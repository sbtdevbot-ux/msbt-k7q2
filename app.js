/* Mitos SBT · interfaz móvil (PWA). JavaScript puro, sin dependencias.
 * Las reglas viven en engine.js; aquí solo se dibuja el estado y se llama a su API. */
(function () {
  "use strict";
  const C = window.SBT_CARDS, E = window.SBT_ENGINE, K = window.SBT_CATALOG;
  const KEY = "mitos_sbt_v1";
  // Contraseña del modo pruebas: se guarda solo su SHA-256 (el repositorio es público). "PENDIENTE" = menú no configurado.
  const ADMIN_HASH = "b5d2fc7eebdccf7e2da43fd113eb5a9f82f747a2ccadc6bdd9df15b4ae5f811d";
  const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const AI_PAUSE = 700;
  const DUP_POINTS = { comun: 10, raro: 25, epico: 60, legendario: 150 };
  const PRACTICE_MAX = 10, PRACTICE_REWARD = 5;
  /* Íconos: SVG blancos de icons/ui/<nombre>.svg pintados con "mask" (toman el color del texto). Si no hay archivo, se usa el emoji de la tabla. */
  const ICONS = { sword: "⚔️", shield: "🛡️", gold: "🪙", star: "⭐", castle: "🏰", grave: "🪦", tower: "🗼", pack: "🎁", home: "🏠", cards: "🃏", tools: "🛠️",
    practice: "🎯", crown: "👑", gem: "💎", lock: "🔒", check: "✓", spell: "📜", totem: "🚩", weapon: "🗡️", clock: "⏳", trophy: "🏆", skull: "💀", fire: "🔥", sparkle: "✨", pass: "🎖️", book: "📖",
    heal: "💚", ghost: "👻", hands: "🤝", sleep: "💤", sound: "🔊", mute: "🔇", clash: "💥", magic: "🔮", laurel: "🌿", rank: "🥇", random: "🎲" };
  const ICON_FILES = new Set(["e_lion", "e_snake", "e_eagle", "e_badger", "e_moon", "e_bolt", "e_dragon", "e_ice", "e_mecha", "e_grad", "e_axe", "e_leaf", "e_cog", "e_sun", "e_shoot", "e_portal", "e_pirate", "e_mush", "e_laurel", "e_metal", "e_rainbow", "e_storm", "book", "cards", "castle", "check", "clash", "clock", "crown", "fire", "g_anime", "g_clan", "g_cosmere", "g_hp", "g_gi", "g_hsr", "g_guerrero", "g_lol", "g_muralla", "g_sabio", "g_sanador", "gem", "ghost", "gold", "grave", "hands", "heal", "home", "laurel", "lock", "magic", "mute", "pack", "pass", "practice", "random", "rank", "shield", "skull", "sleep", "sound", "sparkle", "spell", "star", "sword", "tools", "totem", "tower", "trophy", "weapon"]);
  function icon(name, cls) {
    if (ICON_FILES.has(name)) return h("span", { class: "ico svg " + (cls || ""), "data-ic": name, style: `-webkit-mask-image:url(icons/ui/${name}.svg);mask-image:url(icons/ui/${name}.svg)` });
    return h("span", { class: "ico " + (cls || "") }, ICONS[name] || name);
  }
  const ic = name => ICONS[name] || name;      // texto plano (para mensajes)
  /* Convierte los emojis sueltos de la interfaz en íconos SVG (no toca las cartas ni el arte). */
  const EMO2ICON = { "⚔️": "sword", "⚔": "sword", "🛡️": "shield", "🛡": "shield", "🪙": "gold", "⭐": "star", "🏰": "castle", "🪦": "grave", "🗼": "tower", "🎁": "pack", "🏠": "home", "🃏": "cards", "🛠️": "tools", "🛠": "tools",
    "🎯": "practice", "👑": "crown", "💎": "gem", "🔒": "lock", "🚩": "totem", "🗡️": "weapon", "🗡": "weapon", "⏳": "clock", "🏆": "trophy", "💀": "skull", "🔥": "fire", "✨": "sparkle", "🎖️": "pass", "🎖": "pass", "📖": "book",
    "💚": "heal", "👻": "ghost", "🤝": "hands", "💤": "sleep", "🔊": "sound", "🔇": "mute", "💥": "clash", "📜": "spell",
    // v46: Estandartes y arquetipos con íconos dibujados (game-icons.net) en vez de emojis
    "🦁": "e_lion", "🐍": "e_snake", "🦅": "e_eagle", "🦡": "e_badger", "🌑": "e_moon", "⚡": "e_bolt", "🐉": "e_dragon", "❄️": "e_ice", "❄": "e_ice",
    "🤖": "e_mecha", "🎓": "e_grad", "🪓": "e_axe", "🍃": "e_leaf", "⚙️": "e_cog", "⚙": "e_cog", "☀️": "e_sun", "☀": "e_sun", "🌠": "e_shoot",
    "🕳️": "e_portal", "🕳": "e_portal", "🏴‍☠️": "e_pirate", "🍄": "e_mush", "🌿": "e_laurel", "🔩": "e_metal", "🌈": "e_rainbow" };
  const EMO_RE = new RegExp(Object.keys(EMO2ICON).sort((a, b) => b.length - a.length).join("|"), "g");
  const EMO_SKIP = ".card, .mini, .coin, .pm, .pfly, .ico, .fe, input, textarea, script, style, [data-noicon], .pk-in, .tear-hint";
  function iconify(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 3)) return;
    const todo = [];
    if (root.nodeType === 3) todo.push(root);
    else { const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n = walker.nextNode(); n; n = walker.nextNode()) todo.push(n); }
    for (const t of todo) {
      const v = t.nodeValue; if (!v || !t.parentElement) continue;
      EMO_RE.lastIndex = 0; if (!EMO_RE.test(v)) continue;
      if (t.parentElement.closest(EMO_SKIP)) continue;
      EMO_RE.lastIndex = 0;
      const frag = document.createDocumentFragment(); let last = 0, m;
      while ((m = EMO_RE.exec(v))) { if (m.index > last) frag.append(v.slice(last, m.index)); frag.append(icon(EMO2ICON[m[0]])); last = m.index + m[0].length; }
      if (last < v.length) frag.append(v.slice(last));
      t.replaceWith(frag);
    }
  }
  const ABIL_ICON = { furia: "fire", guardian: "shield", sanador: "heal", imbloqueable: "ghost", leyenda: "star", hermandad: "hands" };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fx = ms => sleep(RM ? Math.min(ms, 80) : ms);       // pausas de animación (se acortan con movimiento reducido)

  /* ---------------------------------------------------------------- utilidades */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const $ = s => document.querySelector(s);
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2400);
  }
  const today = () => new Date().toLocaleDateString("en-CA");
  const fmt = n => Number(n).toLocaleString("es-CL");

  /* ---------------------------------------------------------------- guardado */
  const DEF = () => ({ v: 1, player: "", points: 0, allies: {}, objects: {}, deck: [], floor: 1,
    packs: { normal: 0, epico: 0, legendario: 0 }, pass: null, titles: [], title: "", dailyWin: "", practice: { date: "", n: 0 }, welcomed: false, sound: true, music: true, vib: true, speed: "normal", admin: false });
  /* v43: dibujos de fans de DeviantArt para las cartas de Harry Potter. DeviantArt bloquea al servidor,
     así que el celular le pide la imagen directo (oEmbed JSONP) y la guarda una semana. Sin imagen: escudo de la casa. */
  const DEVART_KEY = "mitos_devart", DEVART_TTL = 7 * 864e5;
  let DEVART = {}; try { DEVART = JSON.parse(localStorage.getItem(DEVART_KEY) || "{}") || {}; } catch (e) { DEVART = {}; }
  const DEVART_THUMB = new Map();        // imagen grande -> miniatura (para cartas chicas)
  function devartApply(c) {
    const e = c && c.devart && DEVART[c.devart];
    if (!e || !e.u) return false;
    c.image = e.u; if (e.t) DEVART_THUMB.set(e.u, e.t);
    if (e.a) c.credit = `Arte: ${String(e.a).slice(0, 60)} · DeviantArt`;
    return true;
  }
  for (const c of Object.values(K.byId)) if (c.devart) devartApply(c);
  function devartOne(key) {
    return new Promise(res => {
      const cb = "__da" + Math.random().toString(36).slice(2), sc = document.createElement("script");
      let tm = 0;
      const done = v => { clearTimeout(tm); try { delete window[cb]; } catch (e) { window[cb] = undefined; } sc.remove(); res(v); };
      tm = setTimeout(() => { window[cb] = () => { }; done(null); }, 12000);
      window[cb] = d => done(d && typeof d === "object" ? d : null);
      sc.onerror = () => done(null);
      const [user, id] = key.split("/");
      sc.src = "https://backend.deviantart.com/oembed?format=jsonp&callback=" + cb + "&url=" +
        encodeURIComponent(`https://www.deviantart.com/${user}/art/x-${id}`);
      document.head.append(sc);
    });
  }
  let devartBusy = false;
  async function devartRefresh() {
    if (devartBusy || navigator.onLine === false) return; devartBusy = true;
    try {
      const now = Date.now();
      const keys = [...new Set(Object.values(K.byId).filter(c => c.devart).map(c => c.devart))];
      const todo = keys.filter(k => !DEVART[k] || now - (DEVART[k].at || 0) > (DEVART[k].u ? DEVART_TTL : 864e5));
      let changed = 0;
      for (let i = 0; i < todo.length; i += 4) {
        const part = todo.slice(i, i + 4), res = await Promise.all(part.map(devartOne));
        res.forEach((d, j) => {
          const k = part[j];
          if (!d) return;                                                     // sin respuesta: se reintenta la próxima vez
          const ok = d.safety !== "adult" && /^https:\/\//.test(d.url || "") && (d.type === "photo" || d.type === "rich" || d.url);
          DEVART[k] = ok ? { u: d.url, t: /^https:\/\//.test(d.thumbnail_url || "") ? d.thumbnail_url : "", a: d.author_name || k.split("/")[0], at: now } : { at: now };
          changed++;
        });
      }
      if (!changed) return;
      try { localStorage.setItem(DEVART_KEY, JSON.stringify(DEVART)); } catch (e) { }
      for (const c of Object.values(K.byId)) if (c.devart) { if (!devartApply(c)) { c.image = c.shield || c.image; } }
      let mine = 0;
      for (const a of Object.values(S.allies)) if (a && a.source === "hp" && K.byId[a.id]) { const c = K.byId[a.id]; if (a.image !== c.image) { a.image = c.image; a.credit = c.credit; mine++; } }
      if (mine) save();
      if (UI.screen !== "game") render();
    } finally { devartBusy = false; }
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return Object.assign(DEF(), { gift38: true, gift48: true });   // partida nueva: el regalo de la v38 ya viene en el sobre de bienvenida
      const o = JSON.parse(raw), d = DEF();
      // al cargar: las cartas de LoL y Cosmere toman imagen, splash y crédito actuales del catálogo
      for (const a of Object.values(o.allies || {})) {
        if (a && (a.source === "lol" || a.source === "cosmere" || a.source === "hp" || a.source === "gi" || a.source === "hsr") && K.byId[a.id]) { const c = K.byId[a.id]; a.image = c.image; a.splash = c.splash || null; a.credit = c.credit; }
      }
      return Object.assign(d, o, { packs: Object.assign(d.packs, o.packs || {}), practice: Object.assign(d.practice, o.practice || {}),
        allies: o.allies || {}, objects: o.objects || {}, deck: Array.isArray(o.deck) ? o.deck : [] });
    } catch (e) { return DEF(); }
  }
  let S = load();
  function seedOf(c) { return String(c && c.id).split("").reduce((n, ch) => (n * 131 + ch.charCodeAt(0)) >>> 0, 17); }
  function volOf() { const v = S.vol || {}; const f = x => (typeof x === "number" ? Math.max(0, Math.min(1, x)) : 1); return { all: f(v.all), sfx: f(v.sfx), voice: f(v.voice), music: f(v.music) }; }
  /* v57: hombre o mujer de las cartas de anime (para la voz al bajarlas). Las cartas guardadas antes no lo traen: se pregunta a AniList una vez. */
  function animeGender(card) {
    if (!card || card.source !== "anime") return null;
    const own = S.allies && S.allies[card.id];
    const g = card.gender || (own && own.gender);
    if (g === "m" || g === "f") return g;
    return null;
  }
  /* v57: voz de cada carta (hombre / mujer / sin voz) para los gritos al bajar, atacar y caer */
  const LOL_F = new Set(["Ahri", "Akali", "Ambessa", "Anivia", "Annie", "Ashe", "Aurora", "Belveth", "Briar", "Caitlyn", "Camille", "Cassiopeia", "Diana", "Elise", "Evelynn", "Fiora", "Gwen", "Illaoi", "Irelia", "Janna", "Jinx", "Kaisa", "Kalista", "Karma", "Katarina", "Kayle", "Leblanc", "Leona", "Lillia", "Lissandra", "Lulu", "Lux", "Mel", "MissFortune", "Morgana", "Naafiri", "Nami", "Neeko", "Nidalee", "Nilah", "Orianna", "Poppy", "Qiyana", "Quinn", "RekSai", "Rell", "Renata", "Riven", "Samira", "Sejuani", "Senna", "Seraphine", "Shyvana", "Sivir", "Sona", "Soraka", "Syndra", "Taliyah", "Tristana", "Vayne", "Vex", "Vi", "Xayah", "Yunara", "Yuumi", "Zeri", "Zoe", "Zyra"]), LOL_O = new Set(["Blitzcrank", "Fiddlesticks", "Kindred", "Nocturne", "Velkoz", "Zac"]);
  const COS_F = /^(Vin|Marasi|Steris|Shallan|Jasnah|Navani|Syl|Venli|Lift|Vivenna|Siri|Khriss|Sarene|Shai|Tress|Yumi)\b/;
  const COS_O = /^(Sangre Nocturna)/;
  const HP_F = /^(Hermione|Minerva|Bellatrix|Luna|Ginny|Nymphadora|Fleur|Dolores|Molly|Cho|Pomona|Hannah|Padma)\b/;
  const HP_O = /^(Fawkes|Colacuerno|Buckbeak|Nagini|Hedwig)\b/;
  function cardGender(card) {
    if (!card || card.type !== "aliado") return null;
    const hsh = () => (String(card.id).split("").reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) & 1) ? "f" : "m";
    if (card.source === "anime") { const g = animeGender(card); return g || hsh(); }
    if (card.source === "lol") { const m = /\/([A-Za-z]+)_\d+\.jpg/.exec(card.image || card.splash || ""); const k = m && m[1];
      return !k ? "m" : LOL_O.has(k) ? null : LOL_F.has(k) ? "f" : "m"; }
    if (card.source === "cosmere") return COS_O.test(card.name) ? null : COS_F.test(card.name) ? "f" : "m";
    if (card.source === "hp") return HP_O.test(card.name) ? null : HP_F.test(card.name) ? "f" : "m";
    if (card.source === "gi" || card.source === "hsr") { const k = K.byId[card.id]; return (k && k.gender) || card.gender || hsh(); }
    return hsh();
  }
  async function fillAnimeGenders() {
    const miss = Object.values(S.allies || {}).filter(a => a && a.source === "anime" && !a.gender).map(a => a.id);
    if (!miss.length || !navigator.onLine || !K.animeGenders) return;
    try {
      const got = await K.animeGenders(miss.slice(0, 500));
      for (const [id, g] of Object.entries(got)) if (S.allies[id]) S.allies[id].gender = g;
      save(true);
    } catch (e) { /* sin internet o AniList caído: se intenta en la próxima apertura */ }
  }
  setTimeout(fillAnimeGenders, 4000);
  const totalPacks = () => S.packs.normal + S.packs.epico + (S.packs.legendario || 0);
  function save(noCloud) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("No se pudo guardar tu progreso"); } if (!noCloud && typeof cloudSoon === "function") cloudSoon(); }

  /* v48: tamaño del texto (accesibilidad): 0 normal, 1 grande, 2 muy grande */
  function applyFs() { const r = document.documentElement; r.classList.toggle("fs-1", S.fs === 1); r.classList.toggle("fs-2", S.fs === 2); }
  applyFs();

  /* ---------------------------------------------------------------- pase de batalla (estado) */
  function ensurePass() {
    const sid = E.seasonId();
    if (!S.pass || S.pass.season !== sid) {
      const had = !!S.pass; S.pass = E.passAddXp(null, 0);
      if (had) UI.newSeason = E.seasonInfo().name;
      save();
    }
    return S.pass;
  }
  /* suma XP por un evento ("tower_win", "pack_open"...) y devuelve {n, before, after} para mostrar la barra */
  function awardXp(ev, arg) {
    ensurePass();
    const f = ev === "mission" ? (n => n) : E.PASS_XP_GAIN[ev]; if (!f) return { n: 0, before: E.passLevel(S.pass), after: E.passLevel(S.pass), xp0: S.pass.xp, xp1: S.pass.xp };
    const n = f(arg), xp0 = S.pass.xp, before = E.passLevel(S.pass);
    S.pass = E.passAddXp(S.pass, n); save();
    return { n: S.pass.xp - xp0, before, after: E.passLevel(S.pass), xp0, xp1: S.pass.xp };
  }

  /* ---------------------------------------------------------------- mazo y colección */
  const aKey = id => "a" + id, oKey = id => "o" + id;
  function deckCards() {
    const out = [], used = {};
    for (const k of S.deck) {
      if (k[0] === "a") { const c = S.allies[k.slice(1)]; if (c) out.push(c); }
      else { const id = k.slice(1), c = C.OBJECTS[id]; used[id] = (used[id] || 0) + 1; if (c && used[id] <= (S.objects[id] || 0)) out.push(c); }
    }
    return out;
  }
  function setDeckFromCards(cards) { S.deck = cards.map(c => c.type === "aliado" ? aKey(c.id) : oKey(c.id)); }
  function deckCheck() { return E.validateDeck(deckCards()); }
  /* cuántas cartas jugables le faltan al mazo y cuántas podrías sumar con tu colección */
  function deckRoom() {
    const cards = deckCards(), nonGold = cards.filter(c => c.type !== "oro").length, need = Math.max(0, E.MAX_NON_GOLD - nonGold);
    if (!need) return { need: 0, can: 0 };
    return { need, can: completeDeckCards(cards).filter(c => c.type !== "oro").length - nonGold };
  }
  function completeDeckCards(cards) {
    const out = cards.slice(), nonGold = () => out.filter(c => c.type !== "oro").length;
    const inDeck = new Set(out.filter(c => c.type === "aliado").map(c => c.id)), used = {};
    for (const c of out) if (c.type !== "aliado") used[c.id] = (used[c.id] || 0) + 1;
    // primero lo que elegiría "Armar automático" y después el resto de tus aliados, de los más baratos
    const sugg = E.autoDeck(Object.values(S.allies), S.objects, null).filter(c => c.type !== "oro");
    const extra = Object.values(S.allies).sort((a, b) => (a.cost - b.cost) || (b.str - a.str));
    for (const c of sugg.concat(extra)) {
      if (nonGold() >= E.MAX_NON_GOLD) break;
      if (c.type === "aliado") { if (inDeck.has(c.id)) continue; inDeck.add(c.id); out.push(c); }
      else { const n = used[c.id] || 0; if (n >= Math.min(E.MAX_OBJ_COPIES, S.objects[c.id] || 0)) continue; used[c.id] = n + 1; out.push(c); }
    }
    return out;
  }
  function completeDeck() {
    const before = deckCards().filter(c => c.type !== "oro").length;
    setDeckFromCards(completeDeckCards(deckCards())); ensureSlots(); S.deckSlots[S.slot].deck = S.deck.slice(); save();
    const added = deckCards().filter(c => c.type !== "oro").length - before;
    SFX.play("shuffle"); toast(added ? `Se sumaron ${added} carta${added > 1 ? "s" : ""}: ahora tienes ${E.DECK_SIZE - E.MAX_NON_GOLD + Math.max(0, E.MAX_NON_GOLD - before - added)} oros` : "No tienes más cartas para sumar"); render();
  }
  function autoBuild(theme) {
    setDeckFromCards(E.autoDeck(Object.values(S.allies), S.objects, theme || null));
    try { ensureSlots(); const opts = E.bannerOptions(deckCards()); if (theme && opts.some(o => o.key === theme)) S.deckSlots[S.slot].banner = theme; } catch (e) { }
    save();
  }
  /* cuántos aliados tienes de cada temática (para elegir con qué armar) */
  function themeCounts() {
    const cnt = {};
    for (const c of Object.values(S.allies)) for (const k of E.themesOf(c)) cnt[k] = (cnt[k] || 0) + 1;
    return E.themeList().map(t => ({ ...t, n: cnt[t.key] || 0 })).filter(t => t.n > 0).sort((a, b) => (b.n >= b.need) - (a.n >= a.need) || b.n / b.need - a.n / a.need);
  }
  function autoThemeSheet() {
    const list = themeCounts();
    const row = (t) => h("button", { class: "theme-opt" + (t.n >= t.need ? "" : " short"), onclick: () => { ov.remove(); autoBuild(t.key); toast(`Mazo ${t.name} armado`); render(); } },
      h("span", { class: "to-e" }, t.emoji), h("span", { class: "to-t" }, h("b", null, t.name), h("small", null, t.text)),
      h("span", { class: "to-n" }, t.n >= t.need ? `${t.n} cartas` : `${t.n}/${t.need}`));
    const ov = openOverlay(h("div", { class: "sheet theme-sheet", "data-noicon": "" },
      h("h3", null, "✨ Armar mazo automático"), h("p", { class: "sub" }, "Elige una temática: se arma con todas tus cartas de ese tipo y se completa con las mejores. Si alcanza, queda como Estandarte."),
      h("button", { class: "theme-opt best", onclick: () => { ov.remove(); autoBuild(null); toast("Mazo armado con lo más fuerte"); render(); } },
        h("span", { class: "to-e" }, "💪"), h("span", { class: "to-t" }, h("b", null, "Lo más fuerte"), h("small", null, "Sin temática: las mejores cartas con una buena curva de costes.")), h("span", { class: "to-n" }, "")),
      h("div", { class: "theme-list" }, list.map(row)),
      h("button", { class: "btn ghost block", style: "margin-top:10px", onclick: () => ov.remove() }, "Cancelar")));
  }
  /* fila de temáticas en el armado: tocar una muestra todas tus cartas de esa temática */
  function themeBar(f, cards, rerender) {
    const inDeck = {}; for (const c of cards) for (const k of E.themesOf(c)) inDeck[k] = (inDeck[k] || 0) + 1;
    const list = themeCounts();
    const chips = h("div", { class: "chips theme-chips", "data-noicon": "" },
      h("button", { class: "chip" + (!f.theme ? " on" : ""), onclick: () => { f.theme = null; rerender(); } }, "Todas"),
      ...list.map(t => h("button", { class: "chip" + (f.theme === t.key ? " on" : ""), onclick: () => { f.theme = f.theme === t.key ? null : t.key; rerender(); } }, `${t.emoji} ${t.name} · ${t.n}`)));
    const box = h("div", { class: "theme-bar" }, h("b", null, "🎯 Temática"), chips);
    if (f.theme) { const t = list.find(x => x.key === f.theme) || E.themeList().find(x => x.key === f.theme);
      if (t) { const n = inDeck[t.key] || 0;
        box.append(h("div", { class: "theme-info" }, h("small", null, t.text),
          h("div", { class: "row", style: "gap:8px;margin-top:6px;align-items:center" },
            h("span", { class: "theme-prog" + (n >= t.need ? " ok" : "") }, n >= t.need ? `✓ En tu mazo: ${n} (Estandarte listo)` : `En tu mazo: ${n}/${t.need} para el Estandarte`),
            h("button", { class: "btn gold sm", onclick: () => { autoBuild(t.key); toast(`Mazo ${t.name} armado`); render(); } }, "✨ Armar con esta")))); } }
    return box;
  }
  function ownedList(f, excludeDeck) {
    const inDeck = {};
    if (excludeDeck) for (const k of S.deck) inDeck[k] = (inDeck[k] || 0) + 1;
    const list = [];
    for (const c of Object.values(S.allies)) {
      if (excludeDeck && inDeck[aKey(c.id)]) continue;
      list.push({ card: c, count: 1 });
    }
    for (const [id, n] of Object.entries(S.objects)) {
      const c = C.OBJECTS[id]; if (!c) continue;
      const left = n - (inDeck[oKey(id)] || 0);
      if (left > 0 || (!excludeDeck && n > 0)) list.push({ card: c, count: excludeDeck ? left : n });
    }
    if (f.miss) {      // v46: álbum: también las que no tienes (en blanco y negro); anime no tiene lista fija
      for (const c of Object.values(K.byId)) if (!S.allies[c.id]) list.push({ card: c, count: 0, miss: true });
      for (const c of Object.values(C.OBJECTS)) if (c && c.id && !(S.objects[c.id] > 0) && c !== C.ORO) list.push({ card: c, count: 0, miss: true });
    }
    const q = (f.q || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const out = list.filter(x => (!f.src || (x.card.type === "aliado" && x.card.source === f.src)) &&
      (!f.tier || x.card.tier === f.tier) && (!f.type || x.card.type === f.type) &&
      (!f.role || (x.card.type === "aliado" && x.card.role === f.role)) &&
      (!f.arch || C.archetypesOf(x.card).includes(f.arch)) &&
      (!f.theme || E.themesOf(x.card).includes(f.theme) || (x.card.type === "oro" && f.theme.startsWith("fr:") && x.card.effect === "oro_" + f.theme.slice(3))) &&
      (!f.dup || x.count > 1) && (f.miss !== "falta" || x.miss) && (!q || norm(x.card.name).includes(q)));
    const tierOrd = x => C.RARITIES[x.card.tier].order, isA = x => x.card.type === "aliado" ? 0 : 1;
    const byName = (a, b) => a.card.name.localeCompare(b.card.name, "es");
    const SORTS = {
      rareza: (a, b) => (tierOrd(b) - tierOrd(a)) || (isA(a) - isA(b)) || byName(a, b),
      nombre: byName,
      fuerza: (a, b) => ((b.card.str || 0) - (a.card.str || 0)) || (tierOrd(b) - tierOrd(a)) || byName(a, b),
      coste: (a, b) => ((a.card.cost || 0) - (b.card.cost || 0)) || (tierOrd(b) - tierOrd(a)) || byName(a, b),
    };
    return out.sort(SORTS[f.sort] || SORTS.rareza);
  }

  /* ---------------------------------------------------------------- componente carta */
  const IMG_OK = new Set(), IMG_BAD = new Set();     // v7: imágenes que ya cargaron (o fallaron) en esta sesión
  /* versión chica de la imagen para cartas normales (las originales de Coppermind llegan a 2000 px y el celular las decodifica en cada redibujo) */
  function smallSrc(u) {
    if (DEVART_THUMB.has(u)) return DEVART_THUMB.get(u);       // v43: miniatura de DeviantArt
    const m = /^https:\/\/uploads\.coppermind\.net\/([^/]+\.(?:jpe?g|png|webp))$/i.exec(u || "");
    return m ? `https://uploads.coppermind.net/thumb/${m[1]}/400px-${m[1]}` : u;
  }
  const IMG_POOL = new Map();          // <img> ya cargadas del dibujo anterior: se mueven al nuevo en vez de crearlas (no se vuelven a decodificar)
  function harvestImgs(root) { IMG_POOL.clear(); if (!root || root.__patched) return; for (const im of root.querySelectorAll("img.ok")) { const k = im.getAttribute("src"); if (!IMG_POOL.has(k)) IMG_POOL.set(k, []); IMG_POOL.get(k).push(im); } }
  function imgFor(card, lazy, big) {      // el respaldo solo se ve si la imagen falla; si ya cargó antes, aparece al tiro (sin parpadeo)
    const orig = card.image, small = big ? orig : smallSrc(orig), src0 = IMG_BAD.has(small) ? orig : small;
    const pool = IMG_POOL.get(src0); if (pool && pool.length) { const im = pool.pop(); im.style.cssText = ""; return im; }
    const src = src0, known = IMG_OK.has(src);
    const img = h("img", { alt: "", loading: lazy && !known ? "lazy" : "eager", decoding: known ? "sync" : "async", referrerpolicy: "no-referrer", class: known ? "ok inst" : null });
    img.addEventListener("load", () => { IMG_OK.add(src); img.classList.add("ok"); const p = img.parentNode; if (p && p.classList) p.classList.add("ok"); });
    img.addEventListener("error", () => {
      if (IMG_OK.has(src)) return; IMG_BAD.add(src);
      if (src !== orig && !IMG_BAD.has(orig)) { img.src = orig; return; }       // si no hay versión chica, la original
      { const sm = smallSrc(orig); if (src === orig && sm !== orig && !IMG_BAD.has(sm)) { img.src = sm; return; } }   // v60: sin internet, la chica guardada
      const p = img.parentNode; img.remove(); if (p && p.classList) p.classList.add("err");
    });
    img.addEventListener("load", () => { if (img.getAttribute("src") !== src) IMG_OK.add(img.getAttribute("src")); });
    img.src = src;
    return img;
  }
  /* opts: compact, big, str (fuerza a mostrar), count, extra (clases), hideCredit */
  /* color del destello según la causa del cambio: dorado = Hermandad/Aura/Formación, color de franquicia = Grieta/Nakama, ámbar = Linaje */
  const SRC_COLOR = { lol: "#35a7ff", anime: "#ff6fae", cosmere: "#b58cff", hp: "#e0a33a" };
  function POP_COLOR(cause, src) {
    if (cause === "hermandad" || cause === "aura" || cause === "formacion") return "#ffd24a";
    if (cause === "grieta") return SRC_COLOR.lol;
    if (cause === "perm") return SRC_COLOR.anime;
    if (cause === "linaje") return "#ffa030";
    return null;
  }
  const GOLD_ART = Object.fromEntries([131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 164, 165, 166, 167].map(id => [id, `art/oro_${id}.jpg`]));   // v7: pinturas de J. W. Bjerk (CC-BY 3.0)
  /* Caché de cartas: armar una carta cuesta ~4 ms en un celular (gemas, marco, textos); si se ve igual que antes,
     se copia la ya armada (copiar es nativo y casi gratis) y se le pone la misma imagen ya cargada del dibujo anterior. */
  const CE = new Map();
  function cardEl(card, opts = {}) {
    if (!card || opts.big || opts.lazy || (opts.pops && Object.keys(opts.pops).length)) return cardElBuild(card, opts);
    const key = (card.id || card.name) + "|" + (card.image || "") + "|" + JSON.stringify([opts.compact, opts.str, opts.dual, opts.broPlus, opts.costNow, opts.hideCredit, opts.extra, opts.count]);
    const c = CE.get(key);
    if (c) {
      const el = c.cloneNode(true), im = el.querySelector("img[data-src]");
      if (im) {
        const src = im.getAttribute("data-src"), pool = IMG_POOL.get(src);
        if (pool && pool.length) { const live = pool.pop(); live.style.cssText = ""; im.replaceWith(live); }
        else { im.removeAttribute("data-src"); im.src = src; }
      }
      return el;
    }
    const el = cardElBuild(card, opts), art = el.querySelector(".art");
    if (!art || art.classList.contains("ok") || art.classList.contains("err") || !art.querySelector("img")) {      // solo se guardan cartas con su imagen ya lista
      const keep = el.cloneNode(true), im = keep.querySelector(".art img");
      if (im) { im.setAttribute("data-src", im.getAttribute("src")); im.removeAttribute("src"); }
      CE.set(key, keep); if (CE.size > 400) CE.delete(CE.keys().next().value);
    }
    return el;
  }
  function cardElBuild(card, opts = {}) {
    const isAlly = card.type === "aliado";
    const cls = ["card", "t-" + card.tier, isAlly ? "ally src-" + card.source : "obj t-" + card.type, card.type === "oro" && GOLD_ART[card.id] ? "oro-art" : "", opts.compact ? "compact" : "", opts.big ? "big" : "", opts.extra || ""];
    const el = h("div", { class: cls.join(" ") });
    const frame = h("div", { class: "cf" });
    const art = h("div", { class: "art" });
    if (isAlly) art.append(h("span", { class: "fb" }, ICON_FILES.has("g_" + card.source) ? icon("g_" + card.source) : "🃏"));
    else art.append(h("span", { class: "fb" }, card.emoji));
    // El oro básico usa la moneda redonda (coinm_*.svg, fondo transparente); coin_*.svg trae un recuadro oscuro detrás
    const pic = card.type === "oro" ? (GOLD_ART[card.id] || card.coin || "art/coinm_0.svg") : card.image;
    const picS = opts.big ? pic : smallSrc(pic);
    if (pic && !(IMG_BAD.has(picS) && IMG_BAD.has(pic))) { art.append(imgFor({ image: pic }, opts.lazy, opts.big)); if (IMG_OK.has(picS) || IMG_OK.has(pic)) art.classList.add("ok"); } else art.classList.add("err");
    frame.append(art, h("div", { class: "shade" }));
    if (card.type !== "oro") { const cn = opts.costNow != null ? opts.costNow : card.cost; frame.append(h("div", { class: "cost" + (cn < card.cost ? " less" : "") }, h("b", null, cn))); }
    // Nombres largos: el paréntesis pasa a una segunda línea chica y la letra se achica para que no se salga de la carta
    const nm = /^(.*?)\s*\((.+)\)\s*$/.exec(card.name), main = nm ? nm[1] : card.name;
    const longest = Math.max(...main.split(/\s+/).map(w => w.length));
    const nmCls = "name" + (main.length > 22 || longest > 12 ? " nm-xl" : main.length > 14 || longest > 9 ? " nm-l" : "");
    const info = h("div", { class: "info" }, h("div", { class: nmCls, title: card.name }, main, nm ? h("small", { class: "nm-sub" }, nm[2]) : null));
    if (isAlly) {
      const ar = C.archetypesOf(card).map(k => C.ARCHETYPES[k].emoji + " " + C.ARCHETYPES[k].name);
      info.append(h("div", { class: "ribbon", "data-noicon": "" }, ar.concat(card.raceLabel ? [card.raceLabel] : []).join(" · ")));
    }
    if (isAlly) {
      frame.append(h("div", { class: "abils" }, card.abil.map(a => h("i", { title: C.ABILITIES[a].name }, icon(ABIL_ICON[a]))),
        C.archetypesOf(card).map(k => h("i", { class: "arch", title: C.ARCHETYPES[k].name, "data-noicon": "" }, C.ARCHETYPES[k].emoji)),
        C.FERUCHEMY[card.id] ? h("i", { class: "arch metal", title: "Feruquimista", "data-noicon": "" }, "🧠") : null,
        C.metalOf(card) ? h("i", { class: "arch metal", title: C.METALS[C.metalOf(card)].who, "data-noicon": "" }, C.METALS[C.metalOf(card)].emoji) : null));
      info.append(h("div", { class: "race" }, C.ROLES[card.role].emoji + " " + card.raceLabel));
      if (card.credit && !opts.hideCredit) info.append(h("div", { class: "credit" }, card.credit));
      const s = opts.str != null ? opts.str : card.str;
      /* v5: ataque (círculo abajo a la derecha) y defensa/bloqueo (arriba a la derecha), como en Hearthstone */
      const dv = opts.dual || { atk: s, blk: s };
      const mk = (k, iname, val) => {
        const rel = val > card.str ? " up" : val < card.str ? " down" : "", pp = opts.pops && opts.pops[k];
        return h("div", { class: "sn " + k + rel + (pp ? " pop " + pp.dir : ""), "data-k": k, "data-v": val, style: pp ? `animation-delay:-${pp.el}ms` + (pp.color ? `;--fl:${pp.color}` : "") : null },
          h("span", { class: "ic" }, icon(iname)), h("b", null, val), val > card.str ? h("i", { class: "plus" }, "+") : null);
      };
      frame.append(h("div", { class: "sv" + (opts.dual ? " dual" : "") }, mk("blk", "shield", dv.blk), mk("atk", "sword", dv.atk)));
      if (opts.broPlus > 0) frame.append(h("div", { class: "bro-plus", title: "Bonus de sinergia al entrar" }, "+" + opts.broPlus));
    } else {
      frame.append(h("div", { class: "tlab" }, C.TYPE_LABEL[card.type]));
      info.append(h("div", { class: "race" }, C.TYPE_LABEL[card.type]), h("div", { class: "otext" }, card.text));
      const cr = card.credit || (card.type === "oro" && GOLD_ART[card.id] ? "Arte: J. W. Bjerk · CC-BY 3.0" : null);
      if (cr && !opts.hideCredit) info.append(h("div", { class: "credit" }, cr));
    }
    frame.append(info, h("div", { class: "sheen" }), h("i", { class: "fring" }));
    if (card.tier === "epico" || card.tier === "legendario") frame.append(h("i", { class: "fgem" }));
    if (card.tier === "legendario") frame.append(...["tl", "tr", "bl", "br"].map(k => h("i", { class: "fdia " + k })));
    if (!opts.compact && (card.tier === "epico" || card.tier === "legendario")) frame.append(h("div", { class: "holo" }, h("i")));
    if (opts.count > 1) frame.append(h("div", { class: "cnt" }, "×" + opts.count));
    el.append(frame);
    return el;
  }

  /* ---------------------------------------------------------------- modales */
  const modalRoot = () => $("#modal");
  /* ---------------------------------------------------------------- inclinación 3D y brillo holográfico */
  function attachTilt(el, strong) {
    if (RM) return;
    const max = strong ? 16 : 9;
    let raf = 0, nx = .5, ny = .5, active = false;
    const apply = () => {
      raf = 0;
      el.style.transform = active ? `perspective(650px) rotateX(${((.5 - ny) * max).toFixed(2)}deg) rotateY(${((nx - .5) * max).toFixed(2)}deg) scale(${strong ? 1.03 : 1.04})` : "";
      el.style.setProperty("--mx", nx.toFixed(3)); el.style.setProperty("--my", ny.toFixed(3));
    };
    const move = e => { const r = el.getBoundingClientRect(); nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); active = true; if (!raf) raf = requestAnimationFrame(apply); };
    const end = () => { active = false; nx = ny = .5; el.style.removeProperty("--mx"); el.style.removeProperty("--my"); if (!raf) raf = requestAnimationFrame(apply); };
    el.addEventListener("pointerdown", move); el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("pointerleave", end);
    el.classList.add("tilty");
  }
  (function gyro() {        // giroscopio solo donde no pide permiso (Android); en iOS queda el dedo
    if (RM || !window.DeviceOrientationEvent || typeof DeviceOrientationEvent.requestPermission === "function") return;
    let raf = 0, gx = .5, gy = .5;
    window.addEventListener("deviceorientation", e => {
      if (e.gamma == null) return;
      gx = .5 + Math.max(-.5, Math.min(.5, e.gamma / 60)); gy = .5 + Math.max(-.5, Math.min(.5, (e.beta - 45) / 60));
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; const r = document.documentElement.style; r.setProperty("--gx", gx.toFixed(3)); r.setProperty("--gy", gy.toFixed(3)); });
    }, { passive: true });
  })();

  function closeModal(all) { const m = modalRoot(); if (all) m.replaceChildren(); else if (m.lastChild) m.lastChild.remove(); }
  function openOverlay(content, cls = "") {
    const ov = h("div", { class: "overlay " + cls }, content);
    if (!(G && G.busy)) SFX.play("open");
    ov.addEventListener("click", e => { if (e.target === ov && !ov.dataset.sticky) ov.remove(); });
    modalRoot().append(ov);
    return ov;
  }
  function confirmBox(title, text, okLabel, onOk, danger) {
    const ov = openOverlay(h("div", { class: "sheet", style: "max-width:360px" },
      h("h3", null, title), h("p", { class: "sub", style: "margin-top:8px" }, text),
      h("div", { class: "row" },
        h("button", { class: "btn ghost grow", onclick: () => ov.remove() }, "Cancelar"),
        h("button", { class: "btn grow " + (danger ? "red" : "gold"), onclick: () => { ov.remove(); onOk(); } }, okLabel))));
  }
  /* Detalle de carta: grande, con texto, habilidades y crédito. actions: [{label, cls, disabled, reason, onClick}] */
  function howToGet(card) {        // v47: para las cartas del álbum que todavía no tienes
    if (card.type === "aliado") {
      if (S.allies[card.id]) return null;
      const W = t => Object.entries(E.PACKS).filter(([, P]) => P.weights[t]).map(([, P]) => `${P.name} (${P.weights[t]}%)`).join(", ");
      return `🔒 Todavía no la tienes. Sale en: ${W(card.tier)}. También en los sobres de la Torre.`;
    }
    if (card.type === "oro" || (S.objects[card.id] || 0) > 0) return null;
    return "🔒 Todavía no la tienes. Sale como objeto en los sobres (los épicos y legendarios traen los más raros).";
  }
  function openCard(card, o = {}) {
    const d = h("div", { class: "desc" });
    { const how = howToGet(card); if (how) d.append(h("div", { class: "ab how" }, how)); }
    if (card.type === "aliado") {
      d.append(h("div", null, h("b", null, card.name), " · ", C.RARITIES[card.tier].emoji, " ", C.RARITIES[card.tier].name,
        " · ", C.ROLES[card.role].emoji, " ", C.ROLES[card.role].name));
      d.append(h("div", { class: "muted" }, `Coste ${card.cost} · Fuerza ${card.str} · ${card.raceLabel}`));
      if (card.extra) d.append(h("div", { class: "muted" }, card.extra));
      for (const a of card.abil) d.append(h("div", { class: "ab" }, icon(ABIL_ICON[a]), " ", h("b", null, C.ABILITIES[a].name), ": ", C.ABILITIES[a].text));
      if (C.FERUCHEMY[card.id]) { const [n, ...r] = C.FERU_TEXT.split(":"); d.append(h("div", { class: "ab" }, "🧠 ", h("b", null, n), ": ", r.join(":").trim())); }
      if (C.metalOf(card)) { const M = C.METALS[C.metalOf(card)]; d.append(h("div", { class: "ab" }, M.emoji + " ", h("b", null, `Alomancia · ${M.who} (${M.name})`), ": ", M.text)); }
      for (const k of C.archetypesOf(card)) { const A = C.ARCHETYPES[k], [n, ...r] = A.text.split(":"); d.append(h("div", { class: "ab" }, A.emoji + " ", h("b", null, `${A.name} · ${n}`), " (con Estandarte ", A.name, "): ", r.join(":").trim())); }
      const inv = (e, k) => { const [n, ...r] = C.SYNERGY_TEXT[k].split(":"); d.append(h("div", { class: "ab" }, e + " ", h("b", null, n), ": ", r.join(":").trim())); };
      if (card.tier === "legendario") inv("📯", "llamado");
      d.append(h("div", { class: "ab" }, "🏰 ", h("b", null, "Clan"), `: ${C.ABILITIES.hermandad.text.replace(/^Siempre: /, "")}`));
      if (o.live) for (const l of o.live) d.append(h("div", { class: "ab" }, l));
      d.append(h("div", { class: "cr" }, "🖼️ " + (card.credit || "Sin crédito")));
    } else {
      d.append(h("div", null, h("b", null, card.name), " · ", C.TYPE_LABEL[card.type], card.type !== "oro" ? ` · ${C.RARITIES[card.tier].emoji} ${C.RARITIES[card.tier].name}` : ""));
      if (card.type !== "oro") d.append(h("div", { class: "muted" }, `Coste ${card.cost}`));
      d.append(h("div", { class: "ab" }, card.text));
    }
    const reason = h("div", { class: "reason" });
    const acts = h("div", { class: "acts" });
    let ov;
    for (const a of (o.actions || [])) {
      const b = h("button", { class: "btn " + (a.cls || ""), disabled: !!a.disabled, onclick: () => { ov.remove(); a.onClick(); } }, a.label);
      acts.append(b);
      if (a.disabled && a.reason) reason.textContent = a.reason;
    }
    acts.append(h("button", { class: "btn ghost", onclick: () => ov.remove() }, "Cerrar"));
    const big = cardEl(card, { big: true, str: o.str });
    ov = openOverlay(h("div", { class: "zoom" }, h("div", { class: "bigcard" }, big), d, reason, acts));
    if (card.splash) {      // fondo difuminado con el splash horizontal
      const bg = h("div", { class: "ov-bg" }); bg.style.backgroundImage = `url("${card.splash}")`;
      ov.prepend(bg);
    }
    attachTilt(big, true);
    return ov;
  }

  /* ---------------------------------------------------------------- navegación */
  const UI = { newSeason: null, screen: "home", f: { src: null, tier: null, type: null }, df: { src: null, tier: null, type: null }, deckTab: "deck", practiceFloor: 1, installEv: null };
  const TABS = [["home", ic("home"), "Inicio"], ["tower", ic("tower"), "Torre"], ["packs", ic("pack"), "Sobres"], ["pass", ic("pass"), "Pase"], ["collection", ic("cards"), "Colección"], ["deck", ic("tools"), "Mazo"]];
  function go(screen) {
    const from = TABS.findIndex(t => t[0] === UI.screen), to = TABS.findIndex(t => t[0] === screen);
    UI.dir = to >= from || to < 0 || from < 0 ? 1 : -1; UI.anim = true;
    UI.screen = screen; render(); $("#view").scrollTop = 0;
  }
  function renderNav() {
    const nav = $("#nav");
    const hide = UI.screen === "game" || UI.screen === "welcome";
    nav.classList.toggle("hidden", hide);
    if (!nav.firstChild) {
      nav.append(h("i", { class: "nav-ind" }));
      TABS.forEach(([id, ic, lab]) => nav.append(h("button", { "data-tab": id, onclick: () => { if (UI.screen !== id) go(id); }, "aria-label": lab }, h("span", { class: "ic" }, ic), lab)));
      // versión instalada (la que guardó el service worker): sirve para ver si el celular ya se actualizó
      const ver = h("span", { class: "nav-ver", "data-noicon": "" }, "");
      nav.append(ver);
      const showVer = () => { try { caches.keys().then(ks => { const v = ks.map(k => /^mitos-sbt-v(\d+)$/.exec(k)).filter(Boolean).map(m => +m[1]).sort((x, y) => y - x)[0]; ver.textContent = v ? "v" + v : ""; }).catch(() => { }); } catch (e) { } };
      showVer(); setTimeout(showVer, 4000);
      if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("controllerchange", () => setTimeout(showVer, 500));
    }
    const idx = TABS.findIndex(t => t[0] === UI.screen);
    nav.querySelectorAll("button").forEach((b, i) => {
      b.classList.toggle("on", i === idx);
      let dot = b.querySelector(".dot"); const n = totalPacks();
      const cnt = b.dataset.tab === "packs" ? n : b.dataset.tab === "pass" && S.welcomed ? passClaimCount() : 0;
      if (cnt > 0) { if (!dot) { dot = h("span", { class: "dot" }); b.append(dot); } dot.textContent = cnt; } else if (dot) dot.remove();
    });
    const ind = nav.querySelector(".nav-ind");
    ind.style.opacity = idx < 0 ? 0 : 1;
    if (idx >= 0) ind.style.transform = `translateX(${idx * 100}%)`;
  }
  function passClaimCount() { ensurePass(); let n = 0; for (let l = 1; l <= E.PASS_LEVELS; l++) for (const t of ["free", "premium"]) if (passClaimable(t, l)) n++; return n; }
  function render() {
    try { hoverPrevHide(); } catch (e) { }
    const view = $("#view");
    if (UI.screen !== "pass") document.querySelectorAll(".ptip").forEach(x => x.remove());
    if (S.welcomed) { ensurePass(); ensureMesas(); }
    view.classList.toggle("game-view", UI.screen === "game");
    document.documentElement.classList.toggle("ingame", UI.screen === "game");   // v48: ventanas y botones de partida con su propio marco
    renderNav();
    const dust = $("#dust"); if (dust) dust.style.display = UI.screen === "game" ? "none" : "";
    if (UI.screen === "game") { Music.sync(); return; }      // la mesa se dibuja sola
    if (!S.welcomed) UI.screen = "welcome";
    const fn = SCREENS[UI.screen] || SCREENS.home;
    const root = fn();
    view.replaceChildren(root);
    if (UI.anim && !RM) {
      root.classList.add("screen-in"); root.style.setProperty("--dir", UI.dir || 1);
      [...root.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 9)));
    }
    UI.anim = false;
    Music.sync();
    if (UI.newSeason) { UI.newSeason = null; setTimeout(seasonSign, 350); }
    runCounters(root);
    renderNav();
  }
  /* contadores que suben animados cuando cambian */
  const shown = {};
  function runCounters(root) {
    root.querySelectorAll("[data-count]").forEach(el => {
      const key = el.dataset.count, to = Number(el.dataset.value), pre = el.dataset.pre || "", from = shown[key] != null ? shown[key] : 0;
      shown[key] = to;
      if (RM || from === to) { el.textContent = pre + fmt(to); return; }
      const t0 = performance.now(), dur = Math.min(1100, 400 + Math.abs(to - from) * 8);
      el.textContent = pre + fmt(from);
      const step = now => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = pre + fmt(Math.round(from + (to - from) * e));
        if (k < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------------------------------------------------------------- Bienvenida */
  function screenWelcome() {
    const input = h("input", { type: "text", id: "player-name", maxlength: "16", placeholder: "Tu nombre de jugador", autocomplete: "off", value: S.player || "" });
    return h("div", { class: "center", style: "padding-top:7vh" },
      h("h1", { class: "logo img" }, h("img", { src: "art/logo.webp", alt: "Mitos SBT" })),
      h("p", { class: "sub", style: "margin:10px 4px 22px" }, "Un juego de cartas de fans, estilo Mitos y Leyendas. Arma tu mazo, sube la Torre y derrota a todos los rivales."),
      h("div", { class: "panel", style: "margin-bottom:16px" },
        h("p", { style: "margin:0 0 10px;font-weight:800" }, "¿Cómo te llamas?"), input),
      h("p", { class: "sub" }, "🎁 Te regalamos un sobre de bienvenida con 12 aliados y varios talismanes y armas."),
      h("button", { class: "btn gold block", id: "btn-welcome", style: "min-height:58px;font-size:18px", onclick: () => doWelcome(input.value.trim()) }, "Recibir mi regalo"));
  }
  async function doWelcome(name) {
    S.player = name || "Jugador";
    const ov = spinLoader("Preparando tu sobre…");
    ov.dataset.sticky = "1";
    const tiers = [];
    for (const [t, n] of Object.entries(E.STARTER_ALLIES)) for (let i = 0; i < n; i++) tiers.push(t);
    const cards = await resolveAllies(tiers);
    // sin repetidas dentro del sobre de bienvenida
    const seen = new Set();
    for (let i = 0; i < cards.length; i++) {
      for (let tries = 0; seen.has(cards[i].id) && tries < 30; tries++) cards[i] = K.offlineAlly(tiers[i], Math.random);
      seen.add(cards[i].id);
    }
    for (const c of cards) S.allies[c.id] = c;
    const items = cards.map(c => ({ card: c, isNew: true }));
    for (const [id, n] of Object.entries(E.STARTER_OBJECTS)) { S.objects[id] = (S.objects[id] || 0) + n; items.push({ card: C.OBJECTS[id], count: n, isNew: true }); }
    autoBuild();
    S.welcomed = true; save();
    ov.remove();
    await packReveal("Sobre de bienvenida", items, "gold");
    UI.screen = "home"; render();
  }

  /* ---------------------------------------------------------------- Inicio */
  function homePassCard() {
    const P = ensurePass(), lv = E.passLevel(P), info = E.seasonInfo(), n = passClaimCount();
    const into = lv >= E.PASS_LEVELS ? 100 : (P.xp % E.PASS_XP) / E.PASS_XP * 100;
    return h("button", { class: "pass-card", id: "home-pass", onclick: () => go("pass") },
      h("div", { class: "pc-ic" }, icon("pass")),
      h("div", { class: "grow" }, h("div", { class: "pc-t" }, `Pase · ${info.name}`, n ? h("span", { class: "pc-n" }, n + " por reclamar") : null),
        h("div", { class: "xp-bar" }, h("i", { style: `width:${into}%` })), h("div", { class: "xp-row" }, h("span", null, `Nivel ${lv} / ${E.PASS_LEVELS}`), h("span", { class: "muted" }, lv >= E.PASS_LEVELS ? "Máximo" : `${P.xp % E.PASS_XP}/${E.PASS_XP} XP`))));
  }
  function homePlaques(chk, packs) {     // botones de Inicio como placas de juego
    const deck = deckCards().filter(c => c.type === "aliado");
    const pool = deck.length ? deck : Object.values(S.allies);
    const star = pool.slice().sort((a, b) => (C.RARITIES[b.tier].order - C.RARITIES[a.tier].order) || ((b.value || 0) - (a.value || 0)))[0];
    const frame = () => [h("i", { class: "pl-frame" }), h("i", { class: "pl-c tl" }), h("i", { class: "pl-c tr" }), h("i", { class: "pl-c bl" }), h("i", { class: "pl-c br" })];
    const txt = (t, sub) => h("span", { class: "pl-txt" }, h("b", { class: "pl-t" }, t), h("small", null, sub));
    const ti = E.towerInfo ? E.towerInfo(S.floor) : null;
    return h("div", { class: "plaques" },
      h("button", { class: "plaque pl-tower", id: "home-tower", onclick: () => go("tower") },
        h("span", { class: "pl-art", style: 'background-image:url("art/fondo.jpg")' }), h("span", { class: "pl-shade" }),
        h("span", { class: "pl-emb" }, icon("tower")),
        txt("La Torre", `Piso ${S.floor}${ti && ti.zone ? " · " + ti.zone.name : ""}${ti && ti.boss ? " · Jefe" : ""}`),
        h("span", { class: "pl-go" }, "Subir ›"), ...frame()),
      h("button", { class: "plaque pl-tower pl-duel", id: "home-duel", onclick: () => go("online") },
        h("span", { class: "pl-art", style: 'background-image:url("art/carga_portal.webp");filter:hue-rotate(-30deg) saturate(1.2)' }), h("span", { class: "pl-shade" }),
        h("span", { class: "pl-emb" }, "⚔️"),
        txt("Amigos", INV.list.length ? `${INV.list.length} invitación${INV.list.length > 1 ? "es" : ""} esperando` : "Duelos e intercambios de cartas"),
        INV.list.length ? h("span", { class: "badge" }, INV.list.length) : null,
        h("span", { class: "pl-go" }, "Entrar ›"), ...frame()),
      h("button", { class: "plaque pl-packs", id: "home-packs", onclick: () => go("packs") },
        h("span", { class: "pl-art pl-packbg" }),
        h("img", { class: "pl-pk pk2", src: PACK_ART.epic, alt: "", draggable: "false" }),
        h("img", { class: "pl-pk pk1", src: PACK_ART.normal, alt: "", draggable: "false" }),
        h("span", { class: "pl-shade" }), txt("Sobres", "Abrir y comprar"),
        packs ? h("span", { class: "badge" }, packs) : null, ...frame()),
      h("button", { class: "plaque pl-deck", id: "home-deck", onclick: () => go("deck") },
        h("span", { class: "pl-art pl-deckbg" }),
        h("span", { class: "pl-fan" }, [0, 1, 2].map(i => h("span", { class: "pl-back b" + i, style: 'background-image:url("art/reverso.jpg")' }))),
        h("span", { class: "pl-shade" }), txt("Mazo", chk.ok ? "Listo ✓" : "Por arreglar"),
        chk.ok ? null : h("span", { class: "badge warn" }, "!"), ...frame()),
      h("button", { class: "plaque pl-prac", id: "home-practice", onclick: () => go("practice") },
        h("span", { class: "pl-art pl-pracbg" }),
        h("span", { class: "pl-mine t-" + (star ? star.tier : "comun"), style: 'background-image:url("art/reverso.jpg")' }, star ? imgFor(star) : null),
        h("span", { class: "pl-shade" }), txt("Práctica", "Sin presión"), ...frame()),
      homeMesaPlaque(frame, txt));
  }
  function homeMesaPlaque(frame, txt) {
    ensureMesas();
    const m = MESAS[S.mesa] || MESAS.clasico, own = S.mesas.length, all = Object.keys(MESAS).length;
    const canBuy = Object.entries(MESAS).some(([id, x]) => !S.mesas.includes(id) && x.price && S.points >= x.price);
    return h("button", { class: "plaque pl-mesas", id: "home-mesas", onclick: () => go("mesas") },
      h("span", { class: "pl-art pl-mesabg" }, mesaPreview(S.mesa)), h("span", { class: "pl-shade" }),
      h("span", { class: "pl-mesa-props", "data-noicon": "" }, propFig(m.props[0], "pf"), propFig(m.props[1], "pf")),
      txt("Mesas", `${m.name} · ${own} de ${all} desbloqueadas`),
      h("span", { class: "pl-go" }, canBuy ? "¡Nueva! ›" : "Ver ›"), canBuy ? h("span", { class: "badge" }, "!") : null, ...frame());
  }
  function screenHome() {
    const chk = deckCheck();
    const packs = totalPacks();
    const v = h("div", null,
      h("div", { class: "hero" }, h("h1", { class: "logo img", id: "logo", onclick: logoTap }, h("img", { src: "art/logo.webp", alt: "Mitos SBT", draggable: "false" })), h("p", { class: "sub", style: "margin:2px 0 0" }, `¡Hola, ${S.player || "jugador"}!`), S.title ? h("p", { class: "title-tag" }, icon("crown"), " " + S.title) : null),
      h("div", { class: "stats" },
        h("div", { class: "stat" }, h("b", { "data-count": "points", "data-value": S.points, "data-pre": ic("star") + " " }, ic("star") + " " + fmt(S.points)), h("span", null, "SBT points")),
        h("div", { class: "stat" }, h("b", { "data-count": "floor", "data-value": S.floor, "data-pre": ic("tower") + " " }, ic("tower") + " " + S.floor), h("span", null, "Piso de la Torre")),
        h("div", { class: "stat" }, h("b", { "data-count": "packs", "data-value": packs, "data-pre": ic("pack") + " " }, ic("pack") + " " + packs), h("span", null, "Sobres sin abrir"))),
      invitesPanel(true),
      homePassCard(),
      chk.ok ? null : h("div", { class: "panel", style: "margin-bottom:12px;border-color:var(--bad)" },
        h("div", { class: "err" }, "⚠️ Tu mazo no está listo: " + chk.errors[0]),
        h("button", { class: "btn sm gold", onclick: () => go("deck") }, "Arreglar mazo")),
      homePlaques(chk, packs),
      missionsPanel(),
      h("div", { class: "panel settings", style: "margin-top:14px" },
        h("div", { class: "row" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Tamaño del texto", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, "Menús, fichas de cartas y nombres en la mesa"))),
        h("div", { class: "chips", style: "padding:6px 0 10px" }, [["Normal", 0], ["Grande", 1], ["Muy grande", 2]].map(([t, k]) =>
          h("button", { class: "chip grow" + ((S.fs || 0) === k ? " on" : ""), "data-fs": k, style: `font-size:${13 + k}px`, onclick: () => { S.fs = k; save(); applyFs(); render(); } }, "Aa " + t))),
        h("div", { class: "row" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Velocidad del combate")),
        h("div", { class: "chips", style: "padding:6px 0 4px" }, Object.keys(SPEED_NAME).map(k =>
          h("button", { class: "chip grow" + (S.speed === k ? " on" : ""), "data-speed": k, onclick: () => { S.speed = k; save(); render(); } }, `${SPEED_ICON[k]} ${SPEED_NAME[k]}`))),
        h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Sonido", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, "Efectos de cartas y combate")),
          h("button", { class: "chip" + (S.sound === false ? "" : " on"), id: "home-sound", onclick: toggleSound }, S.sound === false ? "🔇 Sin sonido" : "🔊 Sonido")),
        h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Música", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, "Orquestal de Scott Buckley")),
          h("button", { class: "chip" + (S.music === false ? "" : " on"), id: "home-music", onclick: toggleMusic }, S.music === false ? "Sin música" : "♪ Música")),
        h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Voces", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, "LoL, Cosmere, Genshin y Star Rail hablan al bajar; las demás cartas gritan al bajar, atacar y caer")),
          h("button", { class: "chip" + (S.voices === false ? "" : " on"), id: "home-voices", onclick: () => { S.voices = S.voices === false; save(); render(); } }, S.voices === false ? "Sin voces" : "🗣️ Voces")),
        soundMixer(),
        (() => {        // v61: calidad de los efectos (fuego, humo, chispas)
          const q = (window.VFX && VFX.quality) ? VFX.quality() : { mode: "auto", lite: false };
          const L = { auto: "Automático", lite: "Ligeros", full: "Completos" }, nx = { auto: "lite", lite: "full", full: "auto" };
          const sub = q.mode === "auto" ? (q.lite ? "Este equipo va mejor con efectos ligeros" : "Se aligeran solos si el equipo no da abasto") : q.mode === "lite" ? "Menos humo y partículas: más fluido en equipos modestos" : "Todo el fuego y el humo";
          return h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Efectos visuales", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, sub)),
            h("button", { class: "chip on", onclick: () => { if (window.VFX && VFX.setQuality) VFX.setQuality(nx[q.mode] || "auto"); render(); } }, L[q.mode] || "Automático"));
        })(),
        h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Jugar sin internet", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, S.offDl ? "Bajado el " + new Date(S.offDl.t).toLocaleDateString("es-CL") + (S.offDl.all ? " · todas las cartas" : " · tus cartas") : "Baja las imágenes y voces de las cartas")),
          h("button", { class: "chip" + (S.offDl ? " on" : ""), id: "home-offline", onclick: () => offlineSheet() }, "📥 Bajar")),
        h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Respaldo en la nube", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, S.cloud ? "Código " + S.cloud.code + (S.cloud.t ? " · guardado " + new Date(S.cloud.t).toLocaleDateString("es-CL") : "") : "Para no perder tu colección si cambias de teléfono")),
          h("button", { class: "chip" + (S.cloud ? " on" : ""), id: "home-cloud", onclick: () => cloudSheet() }, "☁️ Respaldo")),
        h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Mecha de turno", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, "75 s por turno; arde en los últimos 20 s")),
          h("button", { class: "chip" + (S.timer === false ? "" : " on"), id: "home-timer", onclick: () => { S.timer = S.timer === false; save(); render(); } }, S.timer === false ? "Sin mecha" : [icon("clock"), " Mecha"])),
        h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Vibración", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, navigator.vibrate ? "Al rasgar sobres y en el combate" : "Puede no funcionar en todos los iPhone")),
          h("button", { class: "chip" + (S.vib === false ? "" : " on"), id: "home-vib", onclick: () => { S.vib = S.vib === false; save(); render(); haptic("medium"); } }, S.vib === false ? "Sin vibración" : "📳 Vibración")),
      ),
      S.admin ? h("button", { class: "btn ghost block sm", style: "margin-top:12px", id: "btn-admin-home", onclick: () => go("admin") }, "🛠️ Modo pruebas") : null,
      h("div", { class: "row", style: "margin-top:16px" },
        h("button", { class: "btn ghost grow sm", onclick: () => go("credits") }, "📖 Cómo se juega y créditos"),
        UI.installEv ? h("button", { class: "btn gold grow sm", onclick: installApp }, "📲 Instalar") : null));
    return v;
  }
  function installApp() { const e = UI.installEv; if (!e) return; e.prompt(); e.userChoice.finally(() => { UI.installEv = null; render(); }); }

  /* ---------------------------------------------------------------- Torre */
  function rewardChips(info) {
    const r = info.reward;
    return h("div", { class: "prizes" }, h("span", { class: "prize" }, `⭐ ${r.points} puntos`),
      r.pack === "normal" ? h("span", { class: "prize" }, "🎁 1 sobre") : null,
      r.pack === "epico" ? h("span", { class: "prize" }, "🎁 1 sobre épico") : null);
  }
  function screenTower() {
    const info = E.towerInfo(S.floor), td = E.towerDeck(S.floor, K.offlineAlly);
    const now = h("div", { class: "floor-now" + (info.boss ? " boss" : "") },
      h("div", { class: "zone" }, `${info.zone.emoji} ${info.zone.name}`),
      h("h2", null, info.boss ? `👹 Piso ${S.floor} · Jefe` : `Piso ${S.floor}`),
      h("div", { class: "muted" }, info.boss ? td.name.replace(/^.*Jefe: /, "Jefe: ") : "Rival de la zona"),
      info.theme ? h("div", { class: "muted", "data-noicon": "" }, `Mazo ${themeName(info.theme)}${info.boss ? "" : " (en parte)"} · ${info.theme === "alomancia" ? "🌫️" : C.ARCHETYPES[info.theme].emoji}`) : null,
      h("div", { class: "muted", style: "font-size:12px" }, info.aiLevel >= 2 ? "🔥 Rival agresivo" : "Rival tranquilo"),
      h("div", { style: "margin-top:8px;font-size:13px;font-weight:700" }, "Premio al ganar:"), rewardChips(info),
      h("button", { class: "btn gold block", id: "btn-fight", style: "min-height:56px;font-size:18px", onclick: () => startGame("tower", S.floor) }, "⚔️ Combatir"),
      h("p", { class: "sub", style: "margin:8px 0 0;font-size:12px" }, "Si pierdes no pasa nada: puedes reintentar cuantas veces quieras."));
    const list = h("div", { class: "floors" });
    const top = Math.max(S.floor + 7, 12);
    for (let f = top; f >= 1; f--) {
      const i = E.towerInfo(f), st = f < S.floor ? "done" : f === S.floor ? "now" : "locked";
      list.append(h("div", { class: `fl ${st} ${i.boss ? "boss" : ""}` },
        h("div", { class: "n" }, st === "done" ? "✓" : f),
        h("div", { class: "grow" }, h("b", null, `${i.zone.emoji} ${i.boss ? "Jefe · " : ""}Piso ${f}`), h("small", null, i.zone.name)),
        h("div", { class: "muted", style: "font-size:12px;text-align:right" }, `⭐${i.reward.points}`, i.reward.pack === "epico" ? " 🎁✨" : i.reward.pack ? " 🎁" : "")));
    }
    return h("div", null, h("h1", { class: "title" }, "🗼 La Torre"), h("p", { class: "sub" }, "Sube piso a piso. Cada 3 pisos hay un sobre y cada 5 un jefe con sobre épico."), now,
      h("h2", { class: "sec" }, "Todos los pisos"), list);
  }

  /* ---------------------------------------------------------------- Sobres */
  function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("tiempo")), ms))]); }
  async function resolveAlly(tier) {
    try {
      if (navigator.onLine === false) throw new Error("sin conexión");
      const a = await withTimeout(K.randomAlly(tier, Math.random), 5000);
      if (a) return a;
    } catch (e) { /* sin internet: lo que esté en el teléfono (v60) */ }
    try { const a = await withTimeout(K.offlinePick(tier, Math.random), 3000); if (a) return a; } catch (e) { }
    return K.offlineAlly(tier, Math.random);
  }
  async function resolveAllies(tiers) {      // en tandas, para no pedir decenas de veces a AniList a la vez
    const out = new Array(tiers.length); let next = 0;
    const worker = async () => { while (next < tiers.length) { const i = next++; out[i] = await resolveAlly(tiers[i]); } };
    await Promise.all(Array.from({ length: Math.min(6, tiers.length) }, worker));
    return out;
  }

  function screenPacks() {
    const box = (kind, cls, icon) => {
      const P = E.PACKS[kind], n = S.packs[kind];
      const openBtns = [1, 5, 10].filter(k => n >= k && (k === 1 || n > k - 0)).map(k => h("button", { class: "btn gold sm", id: k === 1 ? "open-" + kind : `open${k}-${kind}`, onclick: () => openPack(kind, k) }, `Abrir ${k}`));
      if (n > 1) openBtns.push(h("button", { class: "btn gold sm", id: "openall-" + kind, onclick: () => openPack(kind, n) }, `Abrir todos (${n})`));
      if (n < 1) openBtns.push(h("button", { class: "btn gold sm", id: "open-" + kind, disabled: true }, "Abrir 1"));
      const buy = k => h("button", { class: "btn sm", id: k === 1 ? "buy-" + kind : `buy${k}-${kind}`, disabled: S.points < P.price * k, onclick: () => buyPack(kind, k) }, `Comprar ${k} · ⭐${fmt(P.price * k)}`);
      return h("div", { class: "panel packbox" },
        h("div", { class: "pack art " + cls, style: `background-image:url("${PACK_ART[cls === "epic" ? "epic" : cls === "leg" ? "legend" : "normal"]}")` }),
        h("div", { class: "grow" },
          h("h3", null, `${P.name} `, h("span", { class: "muted", style: "font-size:13px" }, `(${n} sin abrir)`)),
          h("p", { class: "sub", style: "margin:2px 0 8px;font-size:13px" }, `${P.allies} aliados + ${P.objects} objeto${P.objects > 1 ? "s" : ""}` + (P.guarantee ? `. Al menos un ${P.guarantee === "legendario" ? "legendario" : "épico"}.` : ".")),
          h("div", { class: "row", style: "flex-wrap:wrap;gap:6px" }, openBtns),
          h("div", { class: "row", style: "flex-wrap:wrap;gap:6px;margin-top:6px" }, buy(1), buy(5))));
    };
    return h("div", null, h("h1", { class: "title" }, "🎁 Sobres"),
      h("p", { class: "sub" }, `Tienes ⭐ ${fmt(S.points)} SBT points. Si te sale un aliado repetido, se convierte en puntos.`),
      box("normal", "", "🎴"), box("epico", "epic", "👑"), box("legendario", "leg", "💎"),
      h("div", { class: "legal" }, "Repetidas: común ⭐10 · raro ⭐25 · épico ⭐60 · legendario ⭐150."));
  }
  function buyPack(kind, k = 1) {
    const P = E.PACKS[kind];
    if (S.points < P.price * k) return toast("Te faltan puntos");
    S.points -= P.price * k; S.packs[kind] += k; save(); toast(`Compraste ${k} ${P.name}${k > 1 ? "s" : ""}`); render();
  }
  async function openPack(kind, count = 1) {
    count = Math.min(count, S.packs[kind]);
    if (count < 1) return;
    missionAdd("packs3", count);
    const ov = spinLoader(count > 1 ? `Abriendo ${count} sobres…` : "Abriendo sobre…");
    ov.dataset.sticky = "1";
    const slots = [];
    for (let i = 0; i < count; i++) slots.push(...E.packSlots(kind));
    const allyIdx = slots.map((s, i) => s.kind === "ally" ? i : -1).filter(i => i >= 0);
    const cards = await resolveAllies(allyIdx.map(i => slots[i].tier));
    offGrab(cards);       // v60: si ya bajaste para jugar sin internet, también sus voces
    let items = [], dups = [], ptsGain = 0, ci = 0;
    const seen = new Set(Object.keys(S.allies)), objCount = {};
    for (const s of slots) {
      if (s.kind === "ally") {
        const c = cards[ci++];
        if (seen.has(String(c.id))) { const p = DUP_POINTS[c.tier]; ptsGain += p; dups.push({ card: c, dup: p }); }
        else { seen.add(String(c.id)); S.allies[c.id] = c; items.push({ card: c, isNew: true }); }
      } else { S.objects[s.id] = (S.objects[s.id] || 0) + 1; objCount[s.id] = (objCount[s.id] || 0) + 1; }
    }
    if (count === 1) {
      items = []; ci = 0;     // un solo sobre: se muestran las repetidas como carta con su aviso
      const seen2 = new Set(); const seq = [];
      for (const s of slots) {
        if (s.kind === "ally") { const c = cards[ci++]; const d = dups.find(x => x.card === c); seq.push(d ? { card: c, dup: d.dup } : { card: c, isNew: true }); }
        else seq.push({ card: C.OBJECTS[s.id] });
      }
      items = seq;
    } else {
      for (const [id, n] of Object.entries(objCount)) items.push({ card: C.OBJECTS[id], count: n });
      const ord = x => C.RARITIES[x.card.tier].order * 10 + (x.card.type === "aliado" ? 1 : 0);
      items.sort((a, b) => ord(b) - ord(a) || a.card.name.localeCompare(b.card.name, "es"));
    }
    S.packs[kind] -= count; S.points += ptsGain; save();
    ov.remove();
    for (let i = 0; i < count; i++) awardXp("pack_open");
    await packReveal(count > 1 ? `${count} × ${E.PACKS[kind].name}` : E.PACKS[kind].name, items, PACK_KIND[kind] || "", ptsGain,
      count > 1 ? { stack: count, dupInfo: { n: dups.length, pts: ptsGain } } : {});
    render();
  }

  /* ----- sobre 2.5D en capas (SVG + CSS): borde con dientes de sello, franja superior que se rasga, laminado holográfico ----- */
  const PK_H = 414;                       // alto interno del sobre (ancho 220), igual a la ilustración
  const PACK_ART = { normal: "art/sobre_normal.webp", epic: "art/sobre_epico.webp", gold: "art/sobre_normal.webp",
    legend: "art/sobre_legendario.webp" };
  const PACK_KIND = { normal: "", epico: "epic", legendario: "legend" };
  let pkUid = 0, pkD = null;
  function pkGeom() {
    if (pkD) return pkD;
    const H = PK_H, X0 = 3, X1 = 217, SY = 58;
    const zig = (yA, yB, dx) => { const pts = []; let i = 0, x = X0; for (; x < X1 - .1; x += dx, i++) pts.push([x, i % 2 ? yB : yA]); pts.push([X1, i % 2 ? yB : yA]); return pts; };
    const P = pts => pts.map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" L"), rev = a => a.slice().reverse();
    const top = zig(5, 0, 5.5), bot = zig(H - 5, H, 5.5), jag = zig(SY + 3, SY - 3, 7);
    return (pkD = { full: `M${P(top)} L${P(rev(bot))} Z`, strip: `M${P(top)} L${P(rev(jag))} Z`, body: `M${P(jag)} L${P(rev(bot))} Z`, jag: `M${P(jag)}` });
  }
  const RUNES = ["M2,0 V14 M2,3 L8,7 L2,10", "M2,0 V14 M2,0 L8,5 L2,8", "M1,0 L9,14 M9,0 L1,14", "M5,0 V14 M1,4 L5,0 L9,4", "M2,0 V14 M8,0 V14 M2,4 L8,10", "M2,14 V0 L8,5 L2,10 L8,14", "M5,0 L9,7 L5,14 L1,7 Z", "M1,14 L5,0 L9,14 M2.5,9 H7.5"];
  function pkSvgMarkup(kind, label, id) {
    if (PACK_ART[kind]) {
      const gold = kind === "gold" ? `<rect width="220" height="${PK_H}" fill="#ffc642" opacity=".28" style="mix-blend-mode:color"/>` : "";
      return `<svg class="${kind === "legend" ? "leg" : ""}" width="220" height="${PK_H}" viewBox="0 0 220 ${PK_H}" xmlns="http://www.w3.org/2000/svg"><image href="${PACK_ART[kind]}" x="0" y="0" width="220" height="${PK_H}" preserveAspectRatio="xMidYMid slice"/>${gold}</svg>`;
    }
    const pal = kind === "epic" ? { a: "#a45bff", b: "#521fa6", c: "#1e0a4d", glow: "#e0b8ff" } : kind === "gold" ? { a: "#ffdc7a", b: "#d38a00", c: "#5e3400", glow: "#fff2b0" } : { a: "#4a82ff", b: "#1c3dab", c: "#0a1450", glow: "#a8ccff" };
    const dk = kind === "gold" ? "#3a2000" : pal.c;
    const g = pkGeom(), stars = [[86, 240], [103, 208], [127, 215], [141, 191], [123, 246], [99, 264], [139, 255]];
    let ridges = ""; for (let x = 7; x < 214; x += 4.5) ridges += `<path d="M${x},10 V42" stroke="#fff" stroke-opacity=".16" stroke-width="1.4"/><path d="M${x + 2},10 V42" stroke="#000" stroke-opacity=".2" stroke-width="1.4"/>`;
    let runes = ""; for (let i = 0; i < 8; i++) { const a = i * 45; runes += `<g transform="rotate(${a} 110 224)"><circle cx="110" cy="160" r="10.5" fill="${dk}" stroke="url(#${id}au)" stroke-width="1.2"/><path transform="translate(105 153)" d="${RUNES[i]}" fill="none" stroke="url(#${id}au)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>`; }
    const crown = kind === "epic" ? `<path transform="translate(110 94) scale(.9)" d="M-16,0 L-16,-14 L-8,-6 L0,-17 L8,-6 L16,-14 L16,0 Z" fill="url(#${id}au)" stroke="#5a3a00" stroke-width=".8"/>` : `<path transform="translate(110 90)" d="M0,-9 L5,0 L0,9 L-5,0 Z" fill="url(#${id}au)" stroke="#5a3a00" stroke-width=".8"/>`;
    return `<svg width="220" height="340" viewBox="0 0 220 340" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="${id}bg" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${pal.a}"/><stop offset=".45" stop-color="${pal.b}"/><stop offset="1" stop-color="${pal.c}"/></linearGradient>
<linearGradient id="${id}au" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f5c542"/><stop offset="1" stop-color="#b8860b"/></linearGradient>
<linearGradient id="${id}sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient>
<radialGradient id="${id}gl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${pal.glow}" stop-opacity=".85"/><stop offset="1" stop-color="${pal.glow}" stop-opacity="0"/></radialGradient>
<pattern id="${id}pt" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="4" height="9" fill="#fff" fill-opacity=".05"/></pattern>
</defs>
<rect width="220" height="340" fill="url(#${id}bg)"/><rect width="220" height="340" fill="url(#${id}pt)"/>
${ridges}<rect x="0" y="45" width="220" height="3" fill="url(#${id}au)" opacity=".85"/>
<path d="${g.jag}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1" stroke-dasharray="3 3"/>
<rect x="12" y="70" width="196" height="258" rx="13" fill="none" stroke="url(#${id}au)" stroke-width="2.2"/><rect x="17" y="75" width="186" height="248" rx="10" fill="none" stroke="url(#${id}au)" stroke-width=".7" opacity=".6"/>
${crown}
<text x="110" y="124" text-anchor="middle" font-family="system-ui,'Segoe UI',Roboto,Arial,sans-serif" font-weight="900" font-size="35" letter-spacing="3" fill="url(#${id}au)" stroke="#4a2c00" stroke-width="1" paint-order="stroke">MITOS</text>
<text x="110" y="143" text-anchor="middle" font-family="system-ui,'Segoe UI',Roboto,Arial,sans-serif" font-weight="800" font-size="14" letter-spacing="13" fill="#fff" opacity=".92">SBT</text>
<circle cx="110" cy="224" r="70" fill="url(#${id}gl)" opacity=".7"/>
<circle cx="110" cy="224" r="64" fill="none" stroke="url(#${id}au)" stroke-width="1.8"/><circle cx="110" cy="224" r="52" fill="none" stroke="#fff" stroke-opacity=".5" stroke-dasharray="2 4"/>
${runes}
<polyline points="${stars.map(q => q.join(",")).join(" ")}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><path d="M103,208 L141,191 M127,215 L123,246" stroke="#fff" stroke-opacity=".35"/>
${stars.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${i === 1 ? 4.2 : 2.6}" fill="#fff"/><circle cx="${q[0]}" cy="${q[1]}" r="${i === 1 ? 9 : 5.5}" fill="${pal.glow}" opacity=".3"/>`).join("")}
<text x="110" y="313" text-anchor="middle" font-family="system-ui,Arial,sans-serif" font-weight="800" font-size="11" letter-spacing="3" fill="#fff" opacity=".9">${label.toUpperCase().replace(/[<&]/g, "")}</text>
<path d="${g.full}" fill="none" stroke="url(#${id}sh)" stroke-width="3"/>
</svg>`;
  }
  function pkInner(kind, label, id, d) {
    const el = h("div", { class: "pk-in", style: `clip-path:path('${d}')` }); el.innerHTML = pkSvgMarkup(kind, label, "pk" + id) + '<i class="holo"></i><i class="gloss"></i>'; return el;
  }
  function pkSvgEl(kind, label, id) { const el = h("div", { style: "position:absolute;inset:0" }); el.innerHTML = pkSvgMarkup(kind, label, "pk" + id) + '<i class="gloss"></i>'; return el; }

  /* Apertura de sobre: se rasga deslizando el dedo por la franja de arriba (o tocando varias veces),
   * las cartas salen boca abajo en abanico y cada una se da vuelta con anticipación según su rareza. */
  function packReveal(title, items, packCls, ptsGain = 0, opts = {}) {
    return new Promise(resolve => {
      const root = h("div", { class: "reveal rv3" });
      const ov = openOverlay(root); ov.dataset.sticky = "1"; ov.style.alignItems = "stretch"; ov.style.background = "radial-gradient(100% 60% at 50% 30%, #2a1f78, #07061a)";
      const kind = packCls === "epic" ? "epic" : packCls === "gold" ? "gold" : packCls === "legend" ? "legend" : "normal";
      const legend = kind === "legend";
      const label = title.replace(/^\d+ × /, "");
      const uid = ++pkUid;
      const G_ = pkGeom();
      const layer = (cls, d, n) => h("div", { class: "pk-ly " + cls }, pkInner(kind, label, uid + "" + n, d));
      const hole = h("div", { class: "pk-ly hole" }, h("div", { class: "pk-in hole", style: `clip-path:path('${G_.strip}')` }));
      const body = layer("body", G_.body, "b"), sL = layer("sL", G_.strip, "l"), sM = layer("sM", G_.strip, "m"), sR = layer("sR", G_.strip, "r");
      const strips = h("div", { class: "pk-strips" }, sL, sR, sM);
      const cut = h("div", { class: "cutline" }); cut.innerHTML = `<svg width="220" height="${PK_H}" viewBox="0 0 220 ${PK_H}"><path d="${G_.jag}" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="bevel"/></svg>`;
      const zone = h("div", { class: "tear-zone" });
      const hint = h("div", { class: "tear-hint" }, h("span", null, "👆"), " Desliza por la franja de arriba");
      const peek = h("div", { class: "pk-peek" }, h("div", { class: "pk-peekcard", style: "transform:rotate(-4deg)" }), h("div", { class: "pk-peekcard", style: "transform:rotate(3deg)" }), h("div", { class: "pk-peekcard" }));
      const tilt = h("div", { class: "pk-tilt" }, hole, peek, body, strips, cut, zone, hint);
      const wob = h("div", { class: "pk-wob" }, h("div", { class: "pk-shadow" }), tilt);
      const behind = opts.stack > 1 ? [1, 2].map(n => h("div", { class: "pk-behind b" + (3 - n) }, h("div", { class: "pk-in", style: `clip-path:path('${G_.full}')` }, pkSvgEl(kind, label, uid + "z" + n)))) : [];
      const sc = h("div", { class: "pk-scale" }, behind, wob, opts.stack > 1 ? h("div", { class: "pk-badge" }, "×" + opts.stack) : null);
      const pk = h("div", { class: "pk3d", id: "pack-tap", role: "button", "aria-label": "Rasgar el sobre" }, sc);
      const tip = h("p", { class: "tap-hint" }, "Rasga el sobre deslizando el dedo por arriba, o toca 3 veces");
      root.append(h("h2", null, title), h("div", { class: "stage-pack" }, h("div", { class: "pk-col" }, pk, tip)));
      if (legend) {      // más ceremonia: pantalla oscura, rayos dorados y aura antes de rasgar
        ov.style.background = "radial-gradient(90% 55% at 50% 42%, #4a3406, #050309 75%)";
        const stg = root.querySelector(".stage-pack"); stg.classList.add("legend");
        stg.prepend(h("div", { class: "pk-rays" }), h("div", { class: "pk-aura" }));
        SFX.play("gemdeep");
      }
      // el sobre se escala al ancho disponible (coordenadas internas fijas 220 x PK_H)
      const fit = () => { const s = Math.max(.7, Math.min(1.35, innerWidth * .66 / 220, (innerHeight - 330) / PK_H)); sc.style.transform = `scale(${s})`; pk.style.width = 220 * s + "px"; pk.style.height = PK_H * s + "px"; };
      fit();

      let p = 0, L = 0, R = 0, seeded = false, done = false, dragging = false, startX = 0, startY = 0, moved = 0, lastGx = 0, lastT = 0, hapAt = 0, alive = true;
      const tg = { x: .5, y: .5, on: false, gx: null, gy: null };     // inclinación objetivo: dedo, giroscopio o balanceo suave
      const tcur = { x: 0, y: 0 };
      const clipRange = (el, l, r) => { el.style.clipPath = `inset(0 ${((1 - r) * 100).toFixed(2)}% 0 ${(l * 100).toFixed(2)}%)`; };
      const showCut = () => {
        clipRange(cut, L, R); clipRange(sM, L, R); clipRange(sL, 0, L); clipRange(sR, R, 1); clipRange(hole, L, R);
        sM.style.setProperty("--lift", (R > L ? Math.min(1, .3 + (R - L) * .9) : 0).toFixed(3));
      };
      clipRange(cut, 0, 0); clipRange(sL, 0, 1); clipRange(sR, 1, 1); clipRange(sM, 0, 0); clipRange(hole, 0, 0);
      const trem = () => { wob.classList.remove("trem"); void wob.offsetWidth; wob.classList.add("trem"); };
      const fracX = e => { const r = pk.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
      const fracY = e => { const r = pk.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); };
      const grow = (x) => {     // el corte crece desde sus extremos; empezar por el otro lado también vale
        if (!seeded) { L = R = x; seeded = true; return; }
        if (x > R && x - R < .24) R = x; else if (x < L && L - x < .24) L = x;
      };
      const progress = () => { p = Math.max(p, R - L); if (p > .02) hint.style.opacity = 0; };
      const hapStep = () => { const q = Math.floor(p * 4); if (q > hapAt) { hapAt = q; haptic("soft"); } };

      // inclinación 3D (el sobre sigue al dedo, hasta ~15 grados)
      const tick = t => {
        if (!alive || !pk.isConnected) return;
        let ax, ay;
        if (tg.on) { ax = tg.x; ay = tg.y; }
        else if (tg.gx != null) { ax = .5 + tg.gx; ay = .5 + tg.gy; }
        else { ax = .5 + Math.sin(t / 900) * .22; ay = .5 + Math.cos(t / 1300) * .16; }
        const kf = 1 - Math.pow(.84, Math.min(4, (t - (tcur.t || t)) / 16.67 || 1)); tcur.t = t;      // igual de suave a 60 y a 120 Hz
        tcur.x += (ax - tcur.x) * kf || 0; tcur.y += (ay - tcur.y) * kf || 0;
        if (!tcur.init) { tcur.x = ax; tcur.y = ay; tcur.init = 1; }
        const ry = Math.max(-15, Math.min(15, (tcur.x - .5) * 30)), rx = Math.max(-15, Math.min(15, -(tcur.y - .5) * 30));
        tilt.style.setProperty("--rx", rx.toFixed(2) + "deg"); tilt.style.setProperty("--ry", ry.toFixed(2) + "deg");
        tilt.style.setProperty("--hx", (tcur.x * 100).toFixed(1) + "%"); tilt.style.setProperty("--hy", (tcur.y * 100).toFixed(1) + "%");
        tilt.style.setProperty("--hp", (100 - tcur.x * 100).toFixed(1) + "%"); tilt.style.setProperty("--hq", (100 - tcur.y * 100).toFixed(1) + "%");
        requestAnimationFrame(tick);
      };
      if (!RM) requestAnimationFrame(tick);
      const gyro = e => { if (e.gamma == null) return; tg.gx = Math.max(-.5, Math.min(.5, e.gamma / 60)); tg.gy = Math.max(-.5, Math.min(.5, (e.beta - 45) / 60)); };
      const gyroOK = typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission !== "function";
      if (gyroOK) window.addEventListener("deviceorientation", gyro);
      const closeUp = () => { alive = false; window.removeEventListener("deviceorientation", gyro); window.removeEventListener("resize", fit); };
      window.addEventListener("resize", fit);

      pk.addEventListener("pointerdown", e => {
        if (done) return;
        SFX.resume(); dragging = true; moved = 0; startX = e.clientX; startY = e.clientY;
        pk._inZone = fracY(e) < .26;
        tg.on = true; tg.x = fracX(e); tg.y = fracY(e);
        lastGx = fracX(e); lastT = performance.now();
        if (pk._inZone) grow(fracX(e));
        try { pk.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
      });
      pk.addEventListener("pointermove", e => {
        if (!dragging || done) return;
        tg.x = fracX(e); tg.y = fracY(e);
        moved = Math.max(moved, Math.hypot(e.clientX - startX, e.clientY - startY));
        if (!pk._inZone) return;
        const x = fracX(e), now = performance.now(), dx = Math.abs(x - lastGx);
        if (dx > .02) { SFX.play("tearGrain", dx / Math.max(1, now - lastT) * 90); lastGx = x; lastT = now; }
        grow(x); progress(); showCut(); hapStep();
        if (p >= .85) complete();
      });
      const up = () => {
        if (!dragging) return; dragging = false; tg.on = false;
        if (!done && moved < 10) {      // toque: cada toque corta un tercio
          if (!seeded || R - L < .001) { L = 0; R = .34; seeded = true; } else if (R < 1) R = Math.min(1, R + .34); else L = Math.max(0, L - .34);
          progress(); showCut();
          for (let i = 0; i < 3; i++) setTimeout(() => SFX.play("tearGrain", .8), i * 45);
          haptic("light"); trem();
          if (p >= .85 || R - L >= .85) complete();
        }
      };
      pk.addEventListener("pointerup", up); pk.addEventListener("pointercancel", up);

      async function complete() {
        if (done) return; done = true; p = 1; L = 0; R = 1; showCut(); tg.on = false; hint.style.opacity = 0;
        SFX.play("rip"); haptic("strong"); if (legend) SFX.play("gemdeep");
        const burst = h("div", { class: "pk-burst" }); tilt.append(burst);
        anim2(burst, [{ opacity: 0, transform: "scaleY(.2)" }, { opacity: 1, transform: "scaleY(1)", offset: .3 }, { opacity: 0, transform: "scaleY(1.8)" }], 650);
        hole.remove(); zone.remove();
        await flyStrips();
        SFX.play("takeout");
        await anim2(peek, [{ transform: "translateY(40px)" }, { transform: "translateY(-120px)" }], 520, "cubic-bezier(.2,.8,.3,1)");
        anim2(body, [{ transform: "translateY(0) rotate(0)", opacity: 1 }, { transform: "translateY(480px) rotate(5deg)", opacity: 0 }], 520, "cubic-bezier(.5,0,.9,.4)");
        anim2(peek, [{ opacity: 1 }, { opacity: 0 }], 420);
        await fx(430); burst.remove(); closeUp();
        if (opts.stack > 10) summary(); else stage2();
      }
      /* la franja sale volando con rotación y gravedad simulada */
      function flyStrips() {
        return new Promise(res => {
          if (RM) { strips.remove(); return res(); }
          const dir = (R + L) / 2 > .5 ? 1 : -1;
          let x = 0, y = 0, vx = 170 * dir + (Math.random() - .5) * 90, vy = -560, rot = 0, vr = (240 + Math.random() * 180) * dir, last = performance.now(), t0 = last;
          const step = now => {
            const dt = Math.min(.034, (now - last) / 1000); last = now;
            vy += 1900 * dt; x += vx * dt; y += vy * dt; rot += vr * dt;
            const age = now - t0;
            strips.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
            strips.style.opacity = Math.max(0, 1 - Math.max(0, age - 380) / 360);
            if (age > 760 || !pk.isConnected) { strips.remove(); return res(); }
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      }
      function anim2(el, kf, dur, easing = "ease-out") { if (RM || !el.animate) return Promise.resolve(); return el.animate(kf, { duration: dur, easing, fill: "forwards" }).finished.catch(() => { }); }

      /* ---------- vista resumen (más de 10 sobres): grilla de miniaturas que se revelan en cascada, sin bloquear la interfaz ---------- */
      function summary() {
        const TCOL = { comun: "#9aa0b4", raro: "#3aa0ff", epico: "#b45cff", legendario: "#ffd24a" };
        const tiles = items.map((it, i) => {
          const c = it.card, ally = c.type === "aliado";
          const art = h("div", { class: "sm-art" }, h("span", { class: "sm-fb" }, ally ? ((C.SOURCES[c.source] || {}).emoji || "🃏") : c.emoji));
          if (c.image) { const im = imgFor(c); art.append(im); }
          const front = h("div", { class: "sm-f sm-face" }, h("span", null, "SBT"));
          const back = h("div", { class: "sm-b sm-face" }, art, h("div", { class: "sm-n" }, c.name),
            it.count > 1 ? h("div", { class: "sm-c" }, "×" + it.count) : null, it.isNew && ally ? h("div", { class: "sm-new" }, "NUEVA") : null);
          const t = h("div", { class: "sm-t t-" + c.tier, style: `--tc:${TCOL[c.tier] || "#9aa0b4"}` }, h("div", { class: "sm-in" }, front, back));
          t.addEventListener("click", () => { if (t.classList.contains("on")) openCard(c); });
          return { t, it, tier: c.tier, on: false };
        });
        const rare = items.filter(i => i.card.tier !== "comun").length, nuevas = items.filter(i => i.isNew && i.card.type === "aliado").length;
        const counter = h("div", { class: "pk-count" }, `0 / ${items.length}`);
        const dupLine = opts.dupInfo && opts.dupInfo.n ? h("div", { class: "dup-line" }, `♻️ Repetidas (${opts.dupInfo.n}) → +${opts.dupInfo.pts} SBT points`) : null;
        const grid = h("div", { class: "sm-grid", id: "sum-grid" }, tiles.map(x => x.t));
        const foot = h("div", { class: "foot" });
        const btnSkip = h("button", { class: "btn ghost", id: "btn-skip-reveal", onclick: () => finishAll() }, "⏩ Saltar");
        foot.append(btnSkip);
        root.replaceChildren(h("h2", null, title), counter,
          h("p", { class: "sub center", style: "margin:0 0 4px;font-size:12px" }, `${nuevas} aliado${nuevas === 1 ? "" : "s"} nuevo${nuevas === 1 ? "" : "s"} · ${rare} raras o mejores`), h("div", { class: "cards-stage" }, dupLine, grid), foot);
        let next = 0, nextAt = 0, done = false, doneN = 0, startedTs = [], raf = 0;
        const finish = () => {
          if (done) return; done = true; cancelAnimationFrame(raf); counter.textContent = `${items.length} / ${items.length}`;
          foot.replaceChildren(h("div", { style: "width:100%" },
            ptsGain ? h("p", { class: "okmsg center", style: "margin:2px 0 8px" }, `Repetidas → +${ptsGain} SBT points`) : null,
            h("button", { class: "btn gold block", id: "btn-pack-done", onclick: () => { ov.remove(); resolve(); } }, "¡Listo!")));
        };
        function flip(x, inst) {
          if (x.on) return; x.on = true; x.t.classList.add("on"); doneN++;
          if (inst) return;
          if (x.tier !== "comun") { x.t.classList.add("shine"); SFX.play("reveal", x.tier); if (x.tier === "legendario" || x.tier === "epico") haptic("light"); }
          else if (doneN % 3 === 0) SFX.play("flip");
        }
        function finishAll() { grid.classList.add("inst"); while (next < tiles.length) flip(tiles[next++], true); SFX.play("reveal", "epico"); finish(); }
        function pump(now) {
          if (done) return;
          if (!ov.isConnected) return;
          startedTs = startedTs.filter(ts => now - ts < 450);
          let guard = 0;
          while (next < tiles.length && now >= nextAt && startedTs.length < 12 && guard++ < 4) {      // tope de ~12 animaciones a la vez
            const x = tiles[next++]; flip(x); startedTs.push(now);
            nextAt = now + (x.tier === "comun" ? 28 : x.tier === "raro" ? 90 : 160);
          }
          counter.textContent = `${doneN} / ${items.length}`;
          if (next >= tiles.length) return setTimeout(finish, 480);
          raf = requestAnimationFrame(pump);
        }
        SFX.play("fan");
        setTimeout(() => { if (!done) raf = requestAnimationFrame(pump); }, 450);
      }
      /* ---------- cartas ---------- */
      function stage2() {
        const fan = items.length <= 8 && !opts.stack;
        const slots = items.map((it, i) => {
          const card = cardEl(it.card, { count: it.count });
          const fc = h("div", { class: "flipc t-" + it.card.tier + (it.dup ? " dup" : "") },
            h("div", { class: "glowl" }),
            h("div", { class: "in" }, h("div", { class: "face front" }, h("span", null, "SBT")), h("div", { class: "face back" }, card)));
          if (it.dup) fc.append(h("div", { class: "dupnote" }, `Repetida → +${it.dup} ⭐`));
          const slot = h("div", { class: "slot3" }, fc);
          const rec = { it, fc, slot, on: false, busy: false, i };
          slot.addEventListener("click", () => { if (rec.on) openCard(it.card); else reveal(rec, false); });
          return rec;
        });
        let stage;
        if (fan) {
          const n = slots.length, spread = Math.min(11, 66 / Math.max(1, n - 1)), mid = (n - 1) / 2;
          stage = h("div", { class: "fan", id: "fan" });
          slots.forEach((r, i) => { r.angle = (i - mid) * spread; r.slot.style.transform = `rotate(${r.angle}deg)`; r.slot.style.zIndex = i; stage.append(r.slot); });
        } else {
          const dupLine = opts.dupInfo && opts.dupInfo.n ? h("div", { class: "dup-line" }, `♻️ Repetidas (${opts.dupInfo.n}) → +${opts.dupInfo.pts} SBT points`) : null;
          stage = h("div", { class: "cards-stage" }, dupLine, h("div", { class: "grid" }, slots.map(r => r.slot)));
        }
        const foot = h("div", { class: "foot" });
        const btnAll = h("button", { class: "btn gold", id: "btn-reveal-all", onclick: revealAll }, "Voltear todas");
        const btnSkip = h("button", { class: "btn ghost", id: "btn-skip-reveal", style: "display:none", onclick: () => { skipAll = true; if (spotDismiss) spotDismiss(); } }, "⏩ Saltar");
        foot.append(btnAll, btnSkip);
        let skipAll = false, spotDismiss = null;
        const counter = h("div", { class: "pk-count" }, `0 / ${items.length}`);
        root.replaceChildren(h("h2", null, title), counter, stage, h("p", { class: "tap-hint", style: "min-height:20px" }, "Toca una carta para darla vuelta"), foot);
        // las cartas salen del sobre en abanico
        SFX.play("fan");
        if (!RM) slots.forEach((r, i) => { r.slot.animate([{ transform: `translateY(260px) scale(.4) rotate(0deg)`, opacity: 0 }, { transform: `rotate(${r.angle || 0}deg)`, opacity: 1 }], { duration: 650, delay: i * 90, easing: "cubic-bezier(.2,1.2,.4,1)", fill: "backwards" }); if (i < 6) setTimeout(() => SFX.play("draw"), i * 90); });
        let finished = false;
        const checkDone = () => {
          const n = slots.filter(r => r.on).length; counter.textContent = `${n} / ${items.length}`;
          if (n < items.length || finished) return; finished = true;
          const dups = items.filter(i => i.dup), nd = opts.dupInfo ? opts.dupInfo.n : dups.length;
          foot.replaceChildren(h("div", { style: "width:100%" },
            nd ? h("p", { class: "okmsg center", style: "margin:2px 0 8px" }, opts.dupInfo ? `Repetidas → +${ptsGain} SBT points` : `${nd} repetida${nd > 1 ? "s" : ""} convertida${nd > 1 ? "s" : ""} en ⭐ ${ptsGain} SBT points`) : null,
            h("button", { class: "btn gold block", id: "btn-pack-done", onclick: () => { ov.remove(); resolve(); } }, "¡Listo!")));
        };
        async function reveal(r, auto) {
          if (r.on || r.busy) return; r.busy = true;
          const tier = r.it.card.tier;
          r.slot.style.zIndex = 50;
          r.fc.classList.add("ant");
          if (skipAll) { /* sin anticipación */ }
          else if (tier === "legendario") { await legendary(r, auto); }
          else if (tier === "epico") {
            SFX.play("flip");          // antes "gem" y al voltear otra vez "gem": sonaba doble
            await anim2(r.slot, [{ transform: `rotate(${r.angle || 0}deg) translateX(0) scale(1.06)` }, { transform: `rotate(${r.angle || 0}deg) translateX(-5px) scale(1.1)` }, { transform: `rotate(${r.angle || 0}deg) translateX(5px) scale(1.12)` }, { transform: `rotate(${r.angle || 0}deg) translateX(-3px) scale(1.14)` }, { transform: `rotate(${r.angle || 0}deg) translateX(0) scale(1.1)` }], 800);
          } else if (tier === "raro") await fx(opts.stack ? 200 : 380);
          else await fx(opts.stack ? 30 : 90);
          r.fc.classList.add("on"); r.on = true; r.busy = false;
          if (!skipAll || tier === "legendario" || tier === "epico") SFX.play("reveal", tier);
          if (!skipAll && (tier === "epico" || tier === "legendario")) sparks(r.fc);
          if (!skipAll && tier === "epico") haptic("medium");
          if (!skipAll && tier === "raro") haptic("light");
          setTimeout(() => { r.slot.style.zIndex = r.i; }, 500);
          checkDone();
        }
        async function legendary(r, auto) {
          const card = cardEl(r.it.card, { big: true });
          const sc = h("div", { class: "spot-card" }, h("div", { class: "in" }, h("div", { class: "face front" }, h("span", null, "SBT")), h("div", { class: "face back" }, card)));
          const dark = h("div", { class: "spot-dark" }), flash = h("div", { class: "spot-flash" });
          const nm = h("div", { class: "spot-name" }, h("div", { class: "sn1" }, "¡LEGENDARIA!"), h("div", { class: "sn2" }, r.it.card.name));
          const hint2 = h("div", { class: "spot-hint" }, "Toca para continuar");
          const fire = legendFire();          // v52: fuego de verdad (Kenney Particle Pack, CC0) en vez de los rayos
          const sp = h("div", { class: "spot spot-fire" }, dark, fire.back, sc, fire.front, flash, nm, hint2);
          ov.append(sp); fire.start(sp, sc);
          anim2(dark, [{ opacity: 0 }, { opacity: .94 }], 500);
          SFX.play("fire"); await fx(550);          // antes "gemdeep" (el mismo archivo que la revelación: sonaba doble)
          if (!RM) {
            sc.animate([{ transform: "translate(0,0) scale(1)" }, { transform: "translate(-3px,2px) scale(1.02)" }, { transform: "translate(4px,-3px) scale(1.04)" }, { transform: "translate(-6px,4px) scale(1.06)" },
              { transform: "translate(7px,-5px) scale(1.08)" }, { transform: "translate(-9px,6px) scale(1.1)" }, { transform: "translate(0,0) scale(1.12)" }], { duration: 1300, easing: "ease-in", fill: "forwards" });
          }
          haptic([40, 40, 60, 40, 90]);
          await fx(1300);
          SFX.play("reveal", "legendario");
          sc.classList.add("on"); fire.burst(); anim2(flash, [{ opacity: 0 }, { opacity: .6, offset: .12 }, { opacity: 0 }], 600);
          anim2(nm, [{ opacity: 0, transform: "translateY(20px) scale(.8)" }, { opacity: 1, transform: "translateY(0) scale(1)" }], 700, "cubic-bezier(.2,1.4,.4,1)");
          haptic([120]);
          await fx(900); hint2.style.opacity = 1;
          await new Promise(res => { let t; const go2 = () => { clearTimeout(t); spotDismiss = null; res(); }; spotDismiss = go2; if (auto && !opts.stack) t = setTimeout(go2, 1800); sp.addEventListener("click", go2, { once: true }); });
          fire.calm(); await anim2(sp, [{ opacity: 1 }, { opacity: 0 }], 350); fire.stop(); sp.remove();
        }
        async function revealAll() {
          btnAll.disabled = true; btnSkip.style.display = opts.stack ? "" : "none";
          const queue = slots.filter(r => !r.on && !r.busy);
          await new Promise(res => {
            let active = 0, ceremony = false, lastStart = 0, tries = 0;
            const gap = opts.stack ? 45 : 240;
            const pump = now => {
              if (!queue.length && active === 0) return res();
              if (!ov.isConnected) return res();
              if (skipAll) { while (queue.length) reveal(queue.shift(), true); }
              else {
                let guard = 0;
                while (queue.length && !ceremony && active < 12 && now - lastStart >= gap && guard++ < 3) {
                  const r = queue[0], t = r.it.card.tier, big = t === "epico" || t === "legendario";
                  if (big && active > 0) break;                  // las ceremonias van solas
                  queue.shift(); lastStart = now; active++; if (big) ceremony = true;
                  const el = r.slot; if (guard === 1 && el.scrollIntoView) el.scrollIntoView({ block: "nearest", behavior: "auto" });
                  reveal(r, true).finally(() => { active--; if (big) ceremony = false; });
                }
              }
              requestAnimationFrame(pump);
            };
            requestAnimationFrame(pump);
          });
          btnSkip.style.display = "none";
        }
      }
    });
  }
  function sparks(el) {
    if (RM) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const s = h("div", { class: "spark", style: `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--dx:${(Math.random() - .5) * 220}px;--dy:${(Math.random() - .5) * 220}px` }, "✨");
      document.body.append(s); setTimeout(() => s.remove(), 1000);
    }
  }

  /* ---------------------------------------------------------------- Colección y filtros */
  function filterBar(f, rerender, withType = true) {
    const mk = (label, key, val, cls = "") => h("button", { class: `chip ${cls} ${f[key] === val ? "on" : ""}`, onclick: () => { f[key] = f[key] === val ? null : val; rerender(); } }, label);
    return h("div", null,
      h("div", { class: "chips" }, mk("Todas", "src", null), ...Object.entries(C.SOURCES).map(([k, s]) => mk(`${s.emoji} ${s.name}`, "src", k))),
      h("div", { class: "chips" }, ...C.TIERS.map(t => mk(`${C.RARITIES[t].emoji} ${C.RARITIES[t].name}`, "tier", t, "t-" + t))),
      withType ? h("div", { class: "chips" }, ...Object.entries({ aliado: "Aliados", talisman: "Talismanes", arma: "Armas", totem: "Tótems", oro: "Oros" }).map(([t, l]) => mk(l, "type", t))) : null);
  }
  /* v47: respaldo en la nube con un código (sin cuentas ni permisos). El servidor guarda la partida completa bajo ese código. */
  const CLOUD_URL = "https://mitos-sbt.sbtdevbot.workers.dev/respaldo";
  function cloudData() { const o = Object.assign({}, S); delete o.netToken; delete o.cloud; return JSON.stringify(o); }
  async function cloudPush(quiet) {
    try {
      const r = await fetch(S.cloud ? CLOUD_URL + "/" + S.cloud.code : CLOUD_URL, { method: S.cloud ? "PUT" : "POST", headers: { "content-type": "application/json" }, body: cloudData() });
      const j = await r.json(); if (!j.ok) throw new Error(j.msg || "error");
      S.cloud = { code: j.code, t: j.t }; save(true); if (!quiet) toast("☁️ Respaldo guardado"); return true;
    } catch (e) { if (!quiet) toast("No se pudo guardar el respaldo (¿sin internet?)"); return false; }
  }
  var cloudTimer = 0;
  function cloudSoon() { if (!S.cloud) return; clearTimeout(cloudTimer); cloudTimer = setTimeout(() => cloudPush(true), 30000); }
  async function cloudRestore(code) {
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!/^[A-Z2-9]{12}$/.test(code)) return toast("El código tiene 12 letras y números");
    try {
      const j = await (await fetch(CLOUD_URL + "/" + code)).json();
      if (!j.ok) return toast(j.msg || "No hay respaldo con ese código");
      const o = JSON.parse(j.data); o.cloud = { code, t: j.t }; if (S.netToken) o.netToken = S.netToken;
      localStorage.setItem(KEY, JSON.stringify(o)); toast("✅ Colección recuperada"); setTimeout(() => location.reload(), 700);
    } catch (e) { toast("No se pudo recuperar (¿sin internet?)"); }
  }
  function cloudSheet() {
    const inp = h("input", { class: "cf-q", placeholder: "Código de 12 letras", maxlength: 14, autocomplete: "off", style: "text-transform:uppercase" });
    const body = h("div", { class: "sheet" }, h("h3", null, "☁️ Respaldo en la nube"),
      h("p", { class: "sub" }, "No necesita cuentas ni permisos: tu colección se guarda con un código secreto. Anótalo; con él la recuperas en otro teléfono. No lo compartas."),
      S.cloud ? h("div", { class: "cloud-code" }, S.cloud.code) : null,
      h("button", { class: "btn gold block", onclick: async e => { e.currentTarget.disabled = true; await cloudPush(); closeModal(); cloudSheet(); render(); } }, S.cloud ? "Guardar ahora" : "Crear mi código de respaldo"),
      S.cloud ? h("button", { class: "btn ghost block", onclick: () => { navigator.clipboard && navigator.clipboard.writeText(S.cloud.code).then(() => toast("Código copiado")); } }, "Copiar código") : null,
      h("h4", { style: "margin:16px 0 6px" }, "Recuperar en este teléfono"),
      h("p", { class: "sub", style: "margin:0 0 6px" }, "Reemplaza la colección de este teléfono por la del código."),
      inp, h("button", { class: "btn ghost block", style: "margin-top:8px", onclick: () => { if (confirmCloud()) cloudRestore(inp.value); } }, "Recuperar"),
      h("button", { class: "btn ghost block", onclick: () => closeModal() }, "Cerrar"));
    function confirmCloud() { return !Object.keys(S.allies).length || window.__cloudOk || (window.__cloudOk = true, toast("Toca Recuperar otra vez para confirmar: se reemplaza tu colección actual"), false); }
    return openOverlay(body);
  }
  /* v60: jugar sin internet. Baja al teléfono (caché "mitos-sbt-offline" del service worker) las imágenes y voces
     de las cartas, la música y los sonidos. Lo propio del juego ya queda guardado al instalar; esto suma lo externo
     (LoL, Cosmere, AniList, voces de LoL) y lo que no está en el núcleo (arte de Genshin/Star Rail/HP, voces, música). */
  const OFF_CACHE = "mitos-sbt-offline";
  const OFF = { run: false, stop: false, done: 0, total: 0, fail: 0, all: false };
  function offCardFiles(c, out) {
    if (!c) return;
    if (c.image) out.push(smallSrc(c.image));
    if (c.coin) out.push(c.coin);
    if (GOLD_ART[c.id]) out.push(GOLD_ART[c.id]);
    const vu = voiceUrls(c); if (vu) out.push(vu.length > 1 ? vu : vu[0]);      // LoL: la del repo, o español, o la original
    for (const u of [...(lolDie(c, true) || []), ...(lolAtk(c, true) || [])]) out.push(u);
    if (c.source === "gi") out.push(`sounds/gi/${c.id - 7000000}_atk.m4a`);
    if (COS_VO[c.id]) for (const k of ["inv", "leg", "sel"]) out.push(`voices/${COS_VO[c.id]}_${k}.m4a`);
  }
  function offList(all) {
    const out = ["music/menu.m4a", "music/battle.m4a", "music/boss.m4a"];
    for (const n of Object.values(SOUND_GROUPS).flat()) if (n !== "fuse_end") out.push(`sounds/${n}.m4a`);
    const cards = new Map();
    for (const c of Object.values(S.allies)) cards.set("a" + c.id, c);
    for (const id of Object.keys(S.objects || {})) if (C.OBJECTS[id]) cards.set("o" + id, C.OBJECTS[id]);
    if (all) { for (const c of Object.values(K.byId)) cards.set("a" + c.id, c); for (const c of Object.values(C.OBJECTS)) cards.set("o" + c.id, c); }
    for (const c of cards.values()) offCardFiles(c, out);
    const seen = new Set();
    return out.filter(u => { const k = [].concat(u)[0]; if (!k || seen.has(k)) return false; seen.add(k); return true; });
  }
  async function offHave(u) { for (const x of [].concat(u)) if (await caches.match(x, { ignoreSearch: true })) return true; return false; }
  async function offGet(cache, u) {
    if (await offHave(u)) return true;
    for (const x of [].concat(u)) {
      const own = new URL(x, location.href).origin === location.origin;
      try { const r = await fetch(x, { mode: own ? "same-origin" : "cors", cache: "no-cache" }); if (r.ok) { await cache.put(x, r); return true; } }
      catch (e) {
        if (own) continue;
        try { const r = await fetch(x, { mode: "no-cors" }); if (r.type === "opaque") { await cache.put(x, r); return true; } } catch (e2) { }
      }
    }
    return false;
  }
  async function offRun(all, list) {
    if (OFF.run || !("caches" in window)) return;
    Object.assign(OFF, { run: true, stop: false, done: 0, fail: 0, all });
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { }   // que el teléfono no lo borre cuando le falte espacio
    list = list || offList(all); OFF.total = list.length; offPaint();
    const cache = await caches.open(OFF_CACHE);
    let i = 0;
    const worker = async () => { while (!OFF.stop && i < list.length) { const u = list[i++]; if (!(await offGet(cache, u))) OFF.fail++; OFF.done++; if (OFF.done % 5 === 0 || OFF.done === OFF.total) offPaint(); } };
    await Promise.all(Array.from({ length: 6 }, worker));
    OFF.run = false;
    if (!list.silent) { S.offDl = { t: Date.now(), all: all || (S.offDl && S.offDl.all) || false }; save(); }
    offPaint();
    if (!list.silent) toast(OFF.stop ? "Descarga detenida" : OFF.fail ? `Listo · ${OFF.fail} archivo(s) no se pudieron bajar` : "📥 Listo: ya puedes jugar sin internet");
  }
  /* cartas nuevas (sobres, intercambios): si ya bajaste para jugar sin internet, se bajan solas en segundo plano */
  function offGrab(cards) {
    if (!S.offDl || OFF.run || navigator.onLine === false || !("caches" in window)) return;
    const out = []; for (const c of cards || []) offCardFiles(c, out);
    if (!out.length) return; out.silent = true;
    setTimeout(() => offRun(false, out), 1500);
  }
  async function offSize() {
    try { const e = await navigator.storage.estimate(); return e.usage || 0; } catch (e) { return 0; }
  }
  function offPaint() {
    const el = document.getElementById("off-prog"); if (!el) return;
    const pct = OFF.total ? Math.round(100 * OFF.done / OFF.total) : 0;
    el.querySelector("i").style.width = pct + "%";
    el.querySelector("small").textContent = OFF.run ? `Bajando… ${OFF.done} de ${OFF.total} (${pct} %)` : OFF.total ? `Listo: ${OFF.done - OFF.fail} de ${OFF.total} archivos` : "";
    const b = document.getElementById("off-stop"); if (b) b.style.display = OFF.run ? "" : "none";
  }
  function offlineSheet() {
    const mine = offList(false).length, all = offList(true).length;
    const used = h("b", null, "…");
    offSize().then(n => { used.textContent = (n / 1048576).toFixed(0) + " MB"; });
    const body = h("div", { class: "sheet" }, h("h3", null, "📥 Jugar sin internet"),
      h("p", { class: "sub" }, "Sin internet ya puedes jugar contra la máquina, la Torre y abrir sobres. Lo que falta son las imágenes y voces de las cartas que no has visto: bájalas aquí con wifi. Los duelos con amigos, los intercambios y el respaldo siguen necesitando internet."),
      h("p", { class: "sub", style: "margin:6px 0" }, "Guardado en este teléfono: ", used, S.offDl ? ` · última descarga ${new Date(S.offDl.t).toLocaleDateString("es-CL")}` : ""),
      h("button", { class: "btn gold block", onclick: () => offRun(false) }, `Bajar mis cartas (${mine} archivos)`),
      h("button", { class: "btn ghost block", onclick: () => offRun(true) }, `Bajar todas las cartas (${all} archivos, ~${Math.round(all * 0.055)} MB)`),
      h("p", { class: "sub", style: "margin:2px 0 8px;font-size:11px" }, "Todas = cada carta de LoL, Cosmere, Harry Potter, Genshin y Star Rail con sus voces, más tus cartas de anime. Usa wifi. Las de anime que no tienes no se pueden bajar todas (son miles): las que veas con internet quedan guardadas y luego pueden salir en sobres sin conexión."),
      h("div", { id: "off-prog", class: "off-prog" }, h("div", { class: "bar" }, h("i", { style: "width:0" })), h("small", null, "")),
      h("button", { class: "btn ghost block", id: "off-stop", style: "display:none", onclick: () => { OFF.stop = true; } }, "Detener"),
      S.offDl ? h("p", { class: "sub", style: "margin:8px 0 0;font-size:11px" }, "Las cartas nuevas que consigas se bajan solas mientras tengas internet.") : null,
      h("button", { class: "btn ghost block", style: "margin-top:10px", onclick: async () => {
        if (!window.__offDel) { window.__offDel = true; toast("Toca otra vez para borrar las descargas"); return; }
        window.__offDel = false; OFF.stop = true; try { await caches.delete(OFF_CACHE); } catch (e) { } S.offDl = null; save(); closeModal(); toast("Descargas borradas"); } }, "Borrar descargas"),
      h("button", { class: "btn ghost block", onclick: () => closeModal() }, "Cerrar"));
    const ov = openOverlay(body); setTimeout(offPaint, 0); return ov;
  }
  /* v47: logros de colección: completar un grupo (casa de Hogwarts, región de LoL, mundo del Cosmere) da puntos y un título */
  function collSets() {
    const G2 = {};
    for (const c of Object.values(K.byId)) { const k = c.source + ":" + c.raceLabel; (G2[k] = G2[k] || { k, src: c.source, name: c.raceLabel, cards: [] }).cards.push(c); }
    const got = S.achv || {};
    return Object.values(G2).filter(x => x.cards.length >= 3).map(x => {
      const have = x.cards.filter(c => S.allies[c.id]).length, n = x.cards.length;
      return Object.assign(x, { have, n, done: have >= n, got: !!got[x.k], pts: Math.min(3000, 100 + n * 40), title: "Coleccionista de " + x.name });
    }).sort((a, b) => (b.done && !b.got) - (a.done && !a.got) || b.have / b.n - a.have / a.n || a.n - b.n);
  }
  function setsSheet() {
    const list = collSets();
    const row = x => h("div", { class: "set-row" + (x.got ? " got" : "") },
      h("div", { class: "grow" }, h("b", null, `${(C.SOURCES[x.src] || {}).emoji || ""} ${x.name}`),
        h("div", { class: "bar" }, h("i", { style: `width:${Math.round(100 * x.have / x.n)}%` })),
        h("small", null, x.got ? `✓ Reclamado · título “${x.title}”` : `${x.have}/${x.n} cartas · premio ${fmt(x.pts)} SBT points + título`)),
      x.done && !x.got ? h("button", { class: "btn gold sm", onclick: () => {
        S.achv = S.achv || {}; S.achv[x.k] = 1; S.points += x.pts; S.titles = S.titles || [];
        if (!S.titles.includes(x.title)) S.titles.push(x.title);
        save(); SFX.play("coins"); toast(`🏅 ${x.name} completa: +${fmt(x.pts)} SBT points`); closeModal(); setsSheet(); render(); } }, "Reclamar") : null);
    const ov = openOverlay(h("div", { class: "sheet sets" }, h("h3", null, "🏅 Colecciones"),
      h("p", { class: "sub" }, "Completa un grupo (una casa, región o mundo) y gana puntos y un título."),
      h("div", { class: "set-list" }, list.slice(0, 80).map(row)),
      h("button", { class: "btn ghost block", onclick: () => closeModal() }, "Cerrar")));
    return ov;
  }
  function screenCollection() {
    const f = UI.f, wrap = h("div", { class: "coll" }), body = h("div");
    const total = ownedList({}, false).length;
    const count = h("span", { class: "cf-count", id: "coll-count" });
    const chipSets = [];
    const mk = (label, key, val, cls = "") => {
      const b = h("button", { class: `chip sm ${cls}`, "data-k": key, onclick: () => { f[key] = f[key] === val ? null : val; sync(); UI.collPage = 0; draw(); } }, label);
      chipSets.push({ b, key, val }); return b;
    };
    const sync = () => chipSets.forEach(x => x.b.classList.toggle("on", f[x.key] === x.val));
    const search = h("input", { class: "cf-q", id: "coll-q", type: "search", placeholder: "Buscar por nombre…", value: f.q || "", autocomplete: "off", enterkeyhint: "search" });
    let tq; search.addEventListener("input", () => { clearTimeout(tq); tq = setTimeout(() => { f.q = search.value; UI.collPage = 0; draw(); }, 140); });
    const sortSel = h("select", { class: "cf-sort", id: "coll-sort", "aria-label": "Ordenar" },
      [["rareza", "Rareza"], ["nombre", "Nombre"], ["fuerza", "Fuerza"], ["coste", "Coste"]].map(([k, l]) => h("option", { value: k }, "Orden: " + l)));
    sortSel.value = f.sort || "rareza";
    sortSel.addEventListener("change", () => { f.sort = sortSel.value; UI.collPage = 0; draw(); });
    const SRC_SHORT = { gi: "Genshin", hsr: "Star Rail", anime: "Anime", lol: "LoL", cosmere: "Cosmere", hp: "Harry Potter" };
    const sep = () => h("i", { class: "cf-sep" });
    const bar = h("div", { class: "cfbar", id: "coll-bar" },
      h("div", { class: "cf-row" }, search, sortSel),
      h("div", { class: "chips cf-chips" },
        mk("♻️ Solo repetidas", "dup", true, "dupc"), mk("📖 Todas", "miss", "todas"), mk("🔒 Me faltan", "miss", "falta"), sep(),
        ...C.TIERS.map(t => mk(`${C.RARITIES[t].emoji} ${C.RARITIES[t].name}`, "tier", t, "t-" + t)), sep(),
        ...Object.entries(C.ROLES).map(([k, r]) => mk(`${r.emoji} ${r.name}`, "role", k))),
      h("div", { class: "chips cf-chips" },
        ...Object.entries(C.SOURCES).map(([k, x]) => mk(`${x.emoji} ${SRC_SHORT[k] || x.name}`, "src", k)), sep(),
        ...Object.entries({ aliado: "Aliado", talisman: "Talismán", arma: "Arma", totem: "Tótem", oro: "Oro" }).map(([t, l]) => mk(l, "type", t))),
      h("div", { class: "chips cf-chips" }, ...Object.entries(C.ARCHETYPES).map(([k, A]) => mk(`${A.emoji} ${A.name}`, "arch", k))),
      h("div", { class: "cf-foot" }, count,
        h("button", { class: "cf-clear", id: "coll-clear", onclick: () => { for (const k of ["q", "src", "tier", "type", "role", "dup", "arch", "miss"]) f[k] = null; search.value = ""; sync(); UI.collPage = 0; draw(); } }, "Limpiar filtros")));
    function draw() {
      const list = ownedList(f, false);
      const active = ["q", "src", "tier", "type", "role", "dup", "arch", "miss"].some(k => f[k]);
      const own = list.filter(x => !x.miss).length;
      count.replaceChildren(h("b", null, fmt(own)), f.miss ? ` de ${fmt(list.length)} (tienes / existen)` : ` de ${fmt(total)} cartas`);
      bar.querySelector("#coll-clear").style.visibility = active ? "visible" : "hidden";
      const PER = 30, pages = Math.max(1, Math.ceil(list.length / PER));     // v46: de a páginas (más liviano que cargar todo)
      UI.collPage = Math.min(Math.max(0, UI.collPage || 0), pages - 1);
      const go = d => { UI.collPage += d; draw(); bar.scrollIntoView({ block: "start" }); };
      const pager = () => pages > 1 ? h("div", { class: "pager" },
        h("button", { class: "btn ghost sm", disabled: UI.collPage === 0, onclick: () => go(-1) }, "‹ Anterior"),
        h("span", null, `Página ${UI.collPage + 1} de ${pages}`),
        h("button", { class: "btn ghost sm", disabled: UI.collPage >= pages - 1, onclick: () => go(1) }, "Siguiente ›")) : "";
      const page = list.slice(UI.collPage * PER, UI.collPage * PER + PER);
      body.replaceChildren(
        list.length ? h("div", { class: "grid" }, page.map(x => {
          const el = cardEl(x.card, { count: x.miss ? 0 : x.count, lazy: true });
          if (x.miss) el.classList.add("missing");
          el.addEventListener("click", () => openCard(x.card)); attachTilt(el); return el;
        })) : h("div", { class: "empty" }, total || f.miss ? "No hay cartas con esos filtros." : "Todavía no tienes cartas. ¡Abre un sobre!"),
        pager());
    }
    sync();
    const sets = collSets(), ready = sets.filter(x => x.done && !x.got).length;
    const setsBtn = h("button", { class: "btn ghost block coll-sets", onclick: () => setsSheet() },
      `🏅 Colecciones · ${sets.filter(x => x.got).length}/${sets.length}`, ready ? h("span", { class: "dot" }, ` ${ready} por reclamar`) : null);
    wrap.append(h("h1", { class: "title" }, "🃏 Colección"), setsBtn, bar, body);
    draw();
    return wrap;
  }

  /* ---------------------------------------------------------------- Mazo */
  function bannerPicker(cards) {      // Estandarte del mazo
    ensureSlots();
    const opts = E.bannerOptions(cards), slot = S.deckSlots[S.slot];
    const cur = opts.some(o => o.key === slot.banner) ? slot.banner : (opts[0] ? opts[0].key : null);
    const box = h("div", { class: "banner-pick", "data-noicon": "" }, h("b", null, "🚩 Estandarte del mazo"));
    if (!opts.length) { box.append(h("small", { class: "muted" }, `Ninguno todavía: junta ${E.BANNER_MIN.arch} aliados de un arquetipo (🐉 Dragón, 🌑 Sombra…), ${E.BANNER_MIN.id} de una región o mundo, o ${E.BANNER_MIN.fr} de una franquicia.`)); return box; }
    box.append(h("div", { class: "chips" }, opts.slice(0, 8).map(o => { const B = E.bannerInfo(o.key);
      return h("button", { class: "chip" + (o.key === cur ? " on" : ""), onclick: () => { slot.banner = o.key; save(); render(); } }, `${B.emoji} ${B.name} (${o.n})`); })));
    const B = E.bannerInfo(cur); box.append(h("small", null, B.text));
    return box;
  }
  function deckCurve(cards, golds) {      // curva de costes: ayuda a que el mazo no quede caro
    const play = cards.filter(c => c.type !== "oro"), bins = [0, 0, 0, 0, 0], lab = ["0-1", "2", "3", "4", "5+"];
    for (const c of play) bins[Math.min(4, Math.max(0, (c.cost || 0) - 1))]++;
    const avg = play.length ? play.reduce((t, c) => t + (c.cost || 0), 0) / play.length : 0, mx = Math.max(1, ...bins);
    const tip = !play.length ? "" : avg > 3.2 ? "Tu mazo es caro: suma cartas de coste 1-2 para jugar desde el principio." :
      avg < 1.6 ? "Mazo muy barato: aguanta poco al final; mete algún épico o legendario." : "Buena curva ✓";
    return h("div", { class: "curve" },
      h("div", { class: "cv-bars" }, bins.map((n, i) => h("div", { class: "cv-col" }, h("small", null, n || ""), h("i", { style: `height:${Math.round(100 * n / mx)}%` }), h("span", null, lab[i])))),
      h("div", { class: "cv-info" }, h("b", null, `Coste promedio ${avg.toFixed(1)}`), h("small", null, `${golds} oros en el mazo · partes con 1 oro en reserva`), h("small", { class: avg > 3.2 ? "bad" : "" }, tip)));
  }
  /* Mazos guardados: hasta 5 (por ejemplo tu mazo Dragón y tu mazo Sombra) */
  const SLOTS_MAX = 5;
  function ensureSlots() {
    if (!Array.isArray(S.deckSlots) || !S.deckSlots.length) S.deckSlots = [{ name: "Mazo 1", deck: S.deck.slice() }];
    if (!(S.slot >= 0 && S.slot < S.deckSlots.length)) S.slot = 0;
    S.deckSlots[S.slot].deck = S.deck.slice();        // el mazo activo siempre queda guardado en su espacio
  }
  function deckSlotsBar() {
    ensureSlots();
    const bar = h("div", { class: "chips slots", "data-noicon": "" },
      S.deckSlots.map((sl, i) => h("button", { class: "chip" + (i === S.slot ? " on" : ""), onclick: () => {
        if (i === S.slot) return renameSlot(i);
        S.deckSlots[S.slot].deck = S.deck.slice(); S.slot = i; S.deck = S.deckSlots[i].deck.slice(); save(); SFX.play("shuffle"); toast(`Mazo: ${sl.name}`); render();
      } }, (i === S.slot ? "✏️ " : "") + sl.name)),
      S.deckSlots.length < SLOTS_MAX ? h("button", { class: "chip", id: "btn-slot-new", onclick: () => {
        S.deckSlots[S.slot].deck = S.deck.slice(); S.deckSlots.push({ name: "Mazo " + (S.deckSlots.length + 1), deck: [] });
        S.slot = S.deckSlots.length - 1; S.deck = []; save(); toast("Mazo nuevo vacío: arma uno o usa ✨ Armar automático"); render();
      } }, "＋ Nuevo") : null);
    return bar;
  }
  function renameSlot(i) {
    const inp = h("input", { class: "cf-q", value: S.deckSlots[i].name, maxlength: "20", style: "width:100%;margin:10px 0" });
    const ov = openOverlay(h("div", { class: "sheet", style: "max-width:340px" }, h("h3", null, "Nombre del mazo"), inp,
      h("div", { class: "row", style: "gap:8px" },
        S.deckSlots.length > 1 ? h("button", { class: "btn red", onclick: () => { S.deckSlots.splice(i, 1); S.slot = 0; S.deck = S.deckSlots[0].deck.slice(); save(); ov.remove(); render(); } }, "Borrar") : null,
        h("button", { class: "btn gold grow", onclick: () => { S.deckSlots[i].name = (inp.value || "").trim().slice(0, 20) || S.deckSlots[i].name; save(); ov.remove(); render(); } }, "Guardar"))));
    setTimeout(() => inp.focus(), 50);
  }
  function screenDeck() {
    const cards = deckCards(), chk = E.validateDeck(cards), nonGold = cards.filter(c => c.type !== "oro").length, spec = cards.length - nonGold;
    const wrap = h("div", null, h("h1", { class: "title" }, "🛠️ Tu mazo"), deckSlotsBar());
    wrap.append(h("div", { class: "counter", id: "deck-counter" },
      h("div", { class: "row" }, h("div", { class: "grow" }, h("b", { id: "deck-count" }, `${nonGold}/${E.MAX_NON_GOLD} cartas`), ` · ${spec} oros especiales (máx. ${E.MAX_SPECIAL_GOLD}) · ${chk.gold} oros básicos = ${E.DECK_SIZE}`),
        chk.ok ? h("span", { class: "okmsg" }, "Listo ✓") : null),
      h("div", { class: "meter" }, h("i", { style: `width:${Math.min(100, nonGold / E.MAX_NON_GOLD * 100)}%` }))));
    const room = deckRoom();
    if (room.need) wrap.append(h("div", { class: "row deck-fill", style: "gap:10px;align-items:center;margin:10px 0;padding:10px 12px;border-radius:12px;background:#2a1f0a;border:1px solid #c9a55a66" },
      h("div", { class: "grow" }, h("b", null, `🪙 Tu mazo tiene ${room.need} oro${room.need > 1 ? "s" : ""} de más`),
        h("small", { style: "display:block;opacity:.85;margin-top:2px" }, room.can ? `Con tu colección puedes sumar ${room.can} carta${room.can > 1 ? "s" : ""} jugable${room.can > 1 ? "s" : ""} y robar menos oros.` : "Consigue más cartas en sobres o en la Torre para bajar los oros.")),
      room.can ? h("button", { class: "btn gold", onclick: completeDeck }, "Completar") : null));
    wrap.append(deckCurve(cards, spec + chk.gold));
    wrap.append(bannerPicker(cards));
    if (!chk.ok) wrap.append(h("div", { id: "deck-errors", style: "margin-top:8px" }, chk.errors.map(e => h("div", { class: "err" }, "⚠️ " + e))));
    wrap.append(h("div", { class: "row", style: "margin:10px 0" },
      h("button", { class: "btn gold grow", id: "btn-auto", onclick: autoThemeSheet }, "✨ Armar automático"),
      h("button", { class: "btn ghost", onclick: () => confirmBox("Vaciar mazo", "Se quitan todas las cartas del mazo (siguen en tu colección).", "Vaciar", () => { S.deck = []; save(); render(); }, true) }, "Vaciar")));
    wrap.append(h("h2", { class: "sec" }, "En el mazo (toca para quitar)"));
    const ord = c => c.type === "aliado" ? 0 : c.type === "oro" ? 2 : 1;
    const sorted = cards.slice().sort((a, b) => ord(a) - ord(b) || a.cost - b.cost);
    wrap.append(sorted.length ? h("div", { class: "grid g5" }, sorted.map(c => deckTile(c, "remove"))) : h("div", { class: "empty" }, "Tu mazo está vacío. Toca \"Armar automático\" o agrega cartas abajo."));
    wrap.append(h("h2", { class: "sec" }, "Agregar desde tu colección"), themeBar(UI.df, cards, () => keepScroll(render)), filterBar(UI.df, () => render()));
    const avail = ownedList(UI.df, true);
    wrap.append(avail.length ? h("div", { class: "grid g4" }, avail.slice(0, 80).map(x => deckTile(x.card, "add", x.count))) : h("div", { class: "empty" }, "No quedan cartas con esos filtros."));
    if (avail.length > 80) wrap.append(h("p", { class: "sub center" }, "Usa los filtros para ver el resto."));
    return wrap;
  }
  function deckTile(card, mode, count) {
    const el = cardEl(card, { compact: true, count, lazy: true });
    const key = card.type === "aliado" ? aKey(card.id) : oKey(card.id);
    el.append(h("button", { class: "infobtn", "aria-label": "Ver carta", onclick: e => { e.stopPropagation(); openCard(card); } }, "i"));
    el.addEventListener("click", () => {
      if (mode === "remove") { S.deck.splice(S.deck.indexOf(key), 1); save(); keepScroll(render); return; }
      const cur = deckCards();
      if (card.type === "oro") { if (cur.filter(c => c.type === "oro").length >= E.MAX_SPECIAL_GOLD) return toast(`Máximo ${E.MAX_SPECIAL_GOLD} oros especiales`); }
      else if (cur.filter(c => c.type !== "oro").length >= E.MAX_NON_GOLD) return toast(`Máximo ${E.MAX_NON_GOLD} cartas que no sean oro`);
      if (card.type !== "aliado" && S.deck.filter(k => k === key).length >= E.MAX_OBJ_COPIES) return toast(`Máximo ${E.MAX_OBJ_COPIES} copias de ${card.name}`);
      S.deck.push(key); save(); keepScroll(render);
    });
    return el;
  }
  function keepScroll(fn) { const v = $("#view"), y = v.scrollTop; fn(); v.scrollTop = y; }

  /* ---------------------------------------------------------------- Práctica */
  function practiceLeft() { return S.practice.date === today() ? Math.max(0, PRACTICE_MAX - S.practice.n) : PRACTICE_MAX; }
  function screenPractice() {
    if (!UI.practiceFloor) UI.practiceFloor = Math.min(S.floor, 40);
    const lbl = h("b", { style: "font-size:30px;color:var(--gold)" }, "Piso " + UI.practiceFloor);
    const info = () => E.towerInfo(UI.practiceFloor);
    const zone = h("div", { class: "muted" }, "");
    const upd = () => { lbl.textContent = "Piso " + UI.practiceFloor; zone.textContent = `${info().zone.emoji} ${info().zone.name}${info().boss ? " · Jefe" : ""}`; };
    upd();
    const step = d => () => { UI.practiceFloor = Math.max(1, Math.min(40, UI.practiceFloor + d)); upd(); };
    return h("div", null, h("h1", { class: "title" }, "🎯 Práctica"),
      h("p", { class: "sub" }, `Juega contra un mazo de cualquier piso. Ganar da ⭐ ${PRACTICE_REWARD} (máximo ${PRACTICE_MAX} veces al día) y no sube la Torre.`),
      h("div", { class: "panel center" }, h("p", { style: "margin:0 0 6px" }, "Elige el piso del rival"),
        h("div", { class: "row", style: "justify-content:center;gap:18px" },
          h("button", { class: "btn ghost", "aria-label": "Piso anterior", onclick: step(-1) }, "−"), lbl,
          h("button", { class: "btn ghost", "aria-label": "Piso siguiente", onclick: step(1) }, "+")), zone,
        h("p", { class: "muted", style: "font-size:13px" }, `Premios de práctica hoy: ${practiceLeft()} de ${PRACTICE_MAX} disponibles.`)),
      h("button", { class: "btn gold block", id: "btn-practice", style: "margin-top:14px;min-height:56px;font-size:18px", onclick: () => startGame("practice", UI.practiceFloor) }, "🎯 Jugar práctica"));
  }


  /* ---------------------------------------------------------------- pantallas de carga (v7) */
  // Giratoria: Ozzy en su emblema gira como moneda sobre el portal. Se usa cuando hay que esperar (sobres, AniList).
  function spinLoader(text) {
    const el = h("div", { class: "loader spin", role: "status", "aria-live": "polite", "data-noicon": "" },
      h("div", { class: "ld-sky" }),
      h("div", { class: "ld-stage" },
        h("div", { class: "ld-portal" }, h("img", { src: "art/carga_portal.webp", alt: "" })),
        h("div", { class: "ld-beam" }),
        h("div", { class: "ld-coin" }, h("img", { class: "f", src: "art/carga_emblema.webp", alt: "" }), h("img", { class: "b", src: "art/carga_emblema.webp", alt: "" })),
        h("div", { class: "ld-orbit" }, [0, 1, 2, 3, 4, 5].map(i => h("i", { style: `--i:${i}` })))),
      h("div", { class: "ld-txt" }, String(text).replace(/…$/, ""), h("span", { class: "ld-dots" }, h("i", null, "."), h("i", null, "."), h("i", null, "."))));
    document.body.append(el);
    const t0 = performance.now(), rm = Element.prototype.remove.bind(el);
    el.remove = () => {
      const wait = Math.max(0, 650 - (performance.now() - t0));
      setTimeout(() => { el.classList.add("out"); setTimeout(rm, 320); }, wait);
    };
    return el;
  }
  // Barra: se ve al abrir la app mientras se cargan las imágenes principales.
  /* fondo de la mesa "desenfocado" sin filtro: la imagen se achica a 64 px y el navegador la estira (queda suave sola).
     Un filtro blur en vivo se recalculaba en cada temblor de pantalla. */
  function softBackdrop() {
    const im = new Image();
    im.onload = () => {
      try {
        const w = 64, hh = Math.max(1, Math.round(64 * im.naturalHeight / im.naturalWidth)), c = document.createElement("canvas"); c.width = w; c.height = hh;
        const x = c.getContext("2d"); x.drawImage(im, 0, 0, w, hh);
        document.documentElement.style.setProperty("--fondo-suave", `url("${c.toDataURL("image/jpeg", .85)}")`);
        document.documentElement.classList.add("fondo-suave");
      } catch (e) { }
    };
    im.src = "art/fondo.jpg";
  }
  softBackdrop();
  function bootFinish() {
    const boot = document.getElementById("boot"); if (!boot) return;
    const fill = boot.querySelector(".ld-fill"), knob = boot.querySelector(".ld-knob");
    const set = p => { const v = Math.round(18 + p * 82); if (fill) fill.style.width = v + "%"; if (knob) knob.style.left = v + "%"; };
    const list = ["art/logo.webp", "art/fondo.jpg", "art/reverso.jpg", "art/sobre_normal.webp", "art/sobre_epico.webp", "art/gem_atk.svg", "art/gem_def.svg", "art/carga_emblema.webp", "art/carga_portal.webp"];
    let done = 0; const t0 = performance.now();
    const one = src => new Promise(res => { const i = new Image(); i.onload = i.onerror = () => { done++; set(done / list.length); res(); }; i.src = src; });
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => { }) : Promise.resolve();
    Promise.race([Promise.all(list.map(one).concat(fonts)), new Promise(r => setTimeout(r, 6000))]).then(() => {
      set(1);
      setTimeout(() => { boot.classList.add("out"); setTimeout(() => boot.remove(), 450); }, Math.max(350, 1300 - (performance.now() - t0)));
    });
  }
  /* ---------------------------------------------------------------- Misiones del día (v7) */
  const MISSIONS = {
    win:    { t: "Gana 1 partida", goal: 1, pts: 150, xp: 40, e: "🏆" },
    wins3:  { t: "Gana 3 partidas", goal: 3, pts: 300, xp: 80, e: "🏆" },
    tower:  { t: "Gana 2 pisos de la Torre", goal: 2, pts: 250, xp: 60, e: "🗼" },
    arch3:  { t: "Ten 3 aliados de un mismo arquetipo en la mesa", goal: 1, pts: 200, xp: 50, e: "🐉" },
    kill5:  { t: "Destruye 5 aliados rivales", goal: 5, pts: 200, xp: 50, e: "⚔️" },
    talis3: { t: "Usa 3 talismanes", goal: 3, pts: 150, xp: 40, e: "📜" },
    packs3: { t: "Abre 3 sobres", goal: 3, pts: 120, xp: 30, e: "🎁" },
    legend: { t: "Baja un aliado Legendario", goal: 1, pts: 150, xp: 40, e: "👑" },
    metal:  { t: "Baja a un alomante o feruquimista", goal: 1, pts: 150, xp: 40, e: "🌫️" },
    props:  { t: "Toca 6 adornos de la mesa", goal: 6, pts: 80, xp: 20, e: "🕯️" },
  };
  function ensureMissions() {
    const d = today();
    if (S.missions && S.missions.date === d) return S.missions;
    const keys = Object.keys(MISSIONS); let x = 0; for (const ch of d) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
    const pick = []; while (pick.length < 3) { x = (x * 1103515245 + 12345) >>> 0; const k = keys[x % keys.length]; if (!pick.includes(k)) pick.push(k); }
    S.missions = { date: d, list: pick.map(id => ({ id, prog: 0, claimed: false })) }; save();
    return S.missions;
  }
  function missionAdd(id, n = 1, setMax) {
    const M = ensureMissions(), m = M.list.find(x => x.id === id); if (!m || m.claimed) return;
    const goal = MISSIONS[id].goal, before = m.prog;
    m.prog = Math.min(goal, setMax != null ? Math.max(m.prog, setMax) : m.prog + n);
    if (m.prog !== before) { save(); if (m.prog >= goal && before < goal) toast(`${MISSIONS[id].e} ¡Misión lista! ${MISSIONS[id].t}`); }
  }
  function missionsWatchBoard(g) {       // se llama al dibujar la partida
    const p = g.players[0]; if (!p) return;
    const cnt = {}; for (const a of p.allies) for (const k of C.archetypesOf(a.card)) cnt[k] = (cnt[k] || 0) + 1;
    if (Object.values(cnt).some(n => n >= 3)) missionAdd("arch3", 0, 1);
    if (p.allies.some(a => a.card.tier === "legendario")) missionAdd("legend", 0, 1);
    if (p.allies.some(a => C.metalOf(a.card) || C.FERUCHEMY[a.card.id])) missionAdd("metal", 0, 1);
  }
  function missionsPanel() {
    const M = ensureMissions();
    return h("div", { class: "panel missions", id: "home-missions", "data-noicon": "" },
      h("div", { class: "row" }, h("b", { class: "grow", style: "font-family:'Fell SC',serif;font-weight:400;font-size:18px" }, "📜 Misiones del día"), h("small", { class: "muted" }, "Cambian a medianoche")),
      M.list.map(m => {
        const d = MISSIONS[m.id], ok = m.prog >= d.goal;
        return h("div", { class: "ms" + (ok && !m.claimed ? " ready" : "") + (m.claimed ? " done" : "") },
          h("span", { class: "ms-e" }, d.e),
          h("div", { class: "grow" }, h("div", { class: "ms-t" }, d.t), h("div", { class: "meter" }, h("i", { style: `width:${100 * m.prog / d.goal}%` })),
            h("small", { class: "muted" }, `${m.prog}/${d.goal} · ⭐ ${d.pts} y ${d.xp} XP del pase`)),
          m.claimed ? h("span", { class: "ms-ok" }, "✓") : !ok ? h("span", { class: "ms-wait" }, `${Math.round(100 * m.prog / d.goal)}%`) : h("button", { class: "btn sm gold", onclick: () => {
            m.claimed = true; S.points += d.pts; awardXp("mission", d.xp); save(); SFX.play("coin"); confetti(); toast(`+${d.pts} SBT points y +${d.xp} XP`); render();
          } }, ok ? "Reclamar" : "…"));
      }));
  }

  /* ---------------------------------------------------------------- Mesas (v7) */
  // Se compran con SBT points o se ganan en el pase. Cada una tiene dos adornos que reaccionan al tocarlos.
  const MESAS = {
    clasico:  { name: "Tapete Real",       tier: "comun",      desc: "Cuero cosido sobre una mesa de nogal.", props: ["candle", "hourglass"] },
    taberna:  { name: "Taberna del Gato",  tier: "raro",       price: 1500, desc: "Cubierta de nogal, piso de tablones y luz de farol.", props: ["mug", "dice"] },
    altar:    { name: "Altar de Piedra",   tier: "epico",      price: 3000, desc: "Losas de castillo sobre piso de piedra.", props: ["brazier", "gong"] },
    sakura:   { name: "Jardín de Sakura",  tier: "epico",      pass: ["free", 20], desc: "Pétalos que caen sobre el templo.", props: ["lantern", "bell"] },
    tormenta: { name: "Tormenta Eterna",   tier: "legendario", price: 8000, desc: "Lluvia, rayos y esferas de luz tormentosa.", props: ["sphere", "rod"] },
    forja:    { name: "Forja del Dragón",  tier: "legendario", pass: ["premium", 40], desc: "Grietas de lava, brasas y el ojo del dragón.", props: ["anvil", "eye"] },
  };
  const PASS_MESAS = {};
  for (const [id, m] of Object.entries(MESAS)) if (m.pass) PASS_MESAS[m.pass[0] + ":" + m.pass[1]] = id;
  function passRew(l, t) { const r = Object.assign({}, E.passReward(l, t)); const m = PASS_MESAS[t + ":" + l]; if (m) r.mesa = m; return r; }
  function ensureMesas() {
    if (!Array.isArray(S.mesas)) S.mesas = ["clasico"];
    if (!S.mesas.includes("clasico")) S.mesas.unshift("clasico");
    if (!MESAS[S.mesa]) S.mesa = "clasico";
    const P = S.pass;            // premios de mesa de niveles ya reclamados antes de esta versión
    if (P && P.claimed) for (const [k, id] of Object.entries(PASS_MESAS)) { const [t, l] = k.split(":"); if (P.claimed[t] && P.claimed[t].includes(+l) && !S.mesas.includes(id)) S.mesas.push(id); }
  }
  function mesaHow(id) {
    const m = MESAS[id];
    if (S.mesas.includes(id)) return S.mesa === id ? "Equipada" : "Tuya";
    if (m.pass) return `Pase ${m.pass[0] === "premium" ? "Premium" : "gratis"} · nivel ${m.pass[1]}`;
    return "⭐ " + fmt(m.price);
  }
  /* adornos de la mesa dibujados como figuras (SVG), no como botones */
  const PROP_SVG = {
    candle: `<defs><linearGradient id="pfw" x1="0" x2="1"><stop offset="0" stop-color="#b89a62"/><stop offset=".35" stop-color="#fff3d6"/><stop offset="1" stop-color="#a8854e"/></linearGradient><radialGradient id="pff" cx=".5" cy=".75" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffd35a"/><stop offset="1" stop-color="#ff6a1a"/></radialGradient><linearGradient id="pfb" x1="0" x2="1"><stop offset="0" stop-color="#7a4a12"/><stop offset=".5" stop-color="#f2c46a"/><stop offset="1" stop-color="#6a3c0e"/></linearGradient></defs>
      <ellipse cx="24" cy="44" rx="15" ry="3" fill="#0008"/><path d="M10 40q14 7 28 0v2q-14 7-28 0z" fill="#5a3410"/><ellipse cx="24" cy="40" rx="14" ry="4" fill="url(#pfb)"/>
      <path d="M18 17h12v22q-6 2.5-12 0z" fill="url(#pfw)"/><ellipse cx="24" cy="17" rx="6" ry="1.8" fill="#fff6de"/><path d="M28.5 17q1.8 5 .2 9q-1.6-4-1.4-9z" fill="#fff3d6"/>
      <path d="M24 17v-3" stroke="#2a1a10" stroke-width="1.3"/><g class="fl"><path d="M24 2C30 8 29 13 24 14.5C19 13 18 8 24 2Z" fill="url(#pff)"/><path d="M24 7.5c2 3 2 5.2 0 6.3c-2-1.1-2-3.3 0-6.3z" fill="#fffbe8"/></g>`,
    hourglass: `<defs><linearGradient id="phw" x1="0" x2="0" y2="1"><stop offset="0" stop-color="#a06a3a"/><stop offset="1" stop-color="#5a3418"/></linearGradient></defs>
      <ellipse cx="24" cy="45" rx="15" ry="2.6" fill="#0008"/><rect x="12" y="9" width="2.6" height="31" fill="#6b3f1f"/><rect x="33.4" y="9" width="2.6" height="31" fill="#6b3f1f"/>
      <path d="M16 10h16c0 9-6 11-6 14s6 5 6 14H16c0-9 6-11 6-14s-6-5-6-14z" fill="#cfefff2a" stroke="#e8f6ffaa" stroke-width="1"/>
      <path d="M18.6 14.5h10.8c-1 4-4 6.2-5.4 8.4c-1.4-2.2-4.4-4.4-5.4-8.4z" fill="#f2c46a"/><rect x="23.6" y="23" width=".8" height="10" fill="#f2c46a" class="sand"/><path d="M17.5 38c2-5 4.8-6 6.5-6s4.5 1 6.5 6z" fill="#e0a94a"/>
      <path d="M18.5 12c0 5 2 7 3 8" stroke="#fff9" fill="none" stroke-width="1"/><rect x="9" y="5" width="30" height="5" rx="2" fill="url(#phw)"/><rect x="9" y="38" width="30" height="5" rx="2" fill="url(#phw)"/>`,
    mug: `<defs><linearGradient id="pmw" x1="0" x2="1"><stop offset="0" stop-color="#5a3418"/><stop offset=".4" stop-color="#b87a42"/><stop offset="1" stop-color="#4a2a12"/></linearGradient></defs>
      <ellipse cx="22" cy="44" rx="14" ry="2.8" fill="#0008"/><path d="M32 19h4q6 0 6 6v4q0 6-6 6h-4" fill="none" stroke="#5a3418" stroke-width="4"/><rect x="11" y="15" width="22" height="27" rx="3" fill="url(#pmw)"/>
      <rect x="10.5" y="19" width="23" height="2.6" fill="#9aa0a8"/><rect x="10.5" y="35" width="23" height="2.6" fill="#9aa0a8"/><path d="M14 22v12M18 22v12" stroke="#0003"/>
      <path d="M10 16q1-6 7-4q2-4 7-2q4-3 7 1q5 0 3.5 5q-1 2.5-3 1v4q-1 2-2.4 0v-3H11q-2.5 0-1-2z" fill="#fff8ec"/><circle cx="16" cy="11.5" r="1.2" fill="#fff"/>`,
    dice: `<defs><linearGradient id="pdi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf5"/><stop offset="1" stop-color="#d9ccb0"/></linearGradient></defs>
      <ellipse cx="24" cy="43" rx="17" ry="3" fill="#0008"/><g transform="translate(5 21) rotate(-12)"><rect x="1.5" y="2" width="19" height="19" rx="4" fill="#9a8a6a"/><rect width="19" height="19" rx="4" fill="url(#pdi)"/>
      <g fill="#8a1020"><circle cx="5" cy="5" r="2"/><circle cx="14" cy="5" r="2"/><circle cx="9.5" cy="9.5" r="2"/><circle cx="5" cy="14" r="2"/><circle cx="14" cy="14" r="2"/></g></g>
      <g transform="translate(24 13) rotate(16)"><rect x="1.5" y="2" width="18" height="18" rx="4" fill="#9a8a6a"/><rect width="18" height="18" rx="4" fill="url(#pdi)"/><g fill="#1a1a2a"><circle cx="4.5" cy="4.5" r="1.9"/><circle cx="9" cy="9" r="1.9"/><circle cx="13.5" cy="13.5" r="1.9"/></g></g>`,
    brazier: `<defs><linearGradient id="pbi" x1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a6a74"/><stop offset="1" stop-color="#1e1e24"/></linearGradient><radialGradient id="pbf" cx=".5" cy=".9" r=".8"><stop offset="0" stop-color="#fff6c0"/><stop offset=".4" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff3b1a"/></radialGradient></defs>
      <ellipse cx="24" cy="45" rx="15" ry="2.6" fill="#0008"/><path d="M15 32l-5 12M33 32l5 12M24 34v10" stroke="#24242a" stroke-width="2.6"/>
      <g class="fl"><path d="M24 4c6 7 7 12 5 17c3-2 4-5 4-7c3 5 2 10-1 12H16c-3-2-4-7-1-12c0 2 1 5 4 7c-2-5-1-10 5-17z" fill="url(#pbf)"/><path d="M24 14c2.5 3 3 6 1.5 10h-3c-1.5-4-1-7 1.5-10z" fill="#fff8d8"/></g>
      <path d="M8 24h32q-2 11-16 11T8 24z" fill="url(#pbi)"/><ellipse cx="24" cy="24" rx="16" ry="3" fill="#4a4a54"/><ellipse cx="24" cy="24" rx="13" ry="2" fill="#ff6a1a"/>`,
    gong: `<defs><radialGradient id="pgb" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".45" stop-color="#d09a3a"/><stop offset="1" stop-color="#6a4410"/></radialGradient></defs>
      <ellipse cx="24" cy="45" rx="18" ry="2.6" fill="#0008"/><path d="M7 45V8M41 45V8" stroke="#6b3f1f" stroke-width="3.2"/><rect x="4" y="5" width="40" height="4.5" rx="2" fill="#8a5428"/>
      <path d="M17 9l3 6M31 9l-3 6" stroke="#c9a55a" stroke-width="1.2"/><g class="gg"><circle cx="24" cy="27" r="12.5" fill="url(#pgb)"/><circle cx="24" cy="27" r="8.5" fill="none" stroke="#0003"/><circle cx="24" cy="27" r="3.2" fill="#ffe39a"/></g>`,
    lantern: `<defs><radialGradient id="plr" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#ffe7a0"/><stop offset=".45" stop-color="#ff5a3a"/><stop offset="1" stop-color="#8a1010"/></radialGradient></defs>
      <path d="M24 1v7" stroke="#222" stroke-width="1.2"/><rect x="17" y="8" width="14" height="3" rx="1" fill="#2a1a10"/><ellipse cx="24" cy="24" rx="13" ry="14" fill="url(#plr)" class="lg"/>
      <path d="M24 10v28M17.5 11q-6 13 0 26M30.5 11q6 13 0 26" stroke="#0003" fill="none"/><rect x="17" y="37" width="14" height="3" rx="1" fill="#2a1a10"/><path d="M24 40v7" stroke="#ffd24a" stroke-width="2.2"/>`,
    bell: `<defs><linearGradient id="pbe" x1="0" x2="1"><stop offset="0" stop-color="#7fc6ff"/><stop offset=".4" stop-color="#e8f8ff"/><stop offset="1" stop-color="#4a8acc"/></linearGradient></defs>
      <path d="M24 1v8" stroke="#c9a55a" stroke-width="1.2"/><g class="bw"><path d="M24 8c-8 0-11 8-11 16c0 6-3 8-4 10h30c-1-2-4-4-4-10c0-8-3-16-11-16z" fill="url(#pbe)" opacity=".92"/><ellipse cx="24" cy="34" rx="15" ry="2" fill="#bfe6ff"/>
      <circle cx="24" cy="37" r="2.5" fill="#c9a55a"/><path d="M24 39q-2 4 0 8" stroke="#ff8fbf" stroke-width="3" fill="none"/><path d="M18 14q-2 5-2 10" stroke="#fffb" fill="none"/></g>`,
    sphere: `<defs><radialGradient id="pso" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#f0fdff"/><stop offset=".4" stop-color="#4ad0ff"/><stop offset="1" stop-color="#0a2a6a"/></radialGradient><linearGradient id="psb" x1="0" x2="1"><stop offset="0" stop-color="#6a4410"/><stop offset=".5" stop-color="#e0b04a"/><stop offset="1" stop-color="#5a3a0c"/></linearGradient></defs>
      <ellipse cx="24" cy="45" rx="13" ry="2.6" fill="#0008"/><path d="M13 44h22l-3-7H16z" fill="url(#psb)"/><circle cx="24" cy="22" r="14" fill="url(#pso)" class="orb"/>
      <path d="M15 25q9-9 18 0M17 30q7 5 14 0" stroke="#bff8ffaa" fill="none"/><ellipse cx="19" cy="15.5" rx="5" ry="2.8" fill="#fffa" transform="rotate(-25 19 15.5)"/>`,
    rod: `<defs><linearGradient id="prm" x1="0" x2="1"><stop offset="0" stop-color="#5a6070"/><stop offset=".5" stop-color="#d8dee8"/><stop offset="1" stop-color="#4a505e"/></linearGradient><linearGradient id="prc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8fbff"/><stop offset="1" stop-color="#3a8aff"/></linearGradient></defs>
      <ellipse cx="24" cy="45" rx="8" ry="2" fill="#0008"/><rect x="22.4" y="15" width="3.2" height="29" rx="1.6" fill="url(#prm)"/><path d="M21.5 30h5M21.5 33h5M21.5 36h5" stroke="#3a2a1a" stroke-width="1.6"/>
      <path d="M24 2l6.5 8.5L24 17l-6.5-6.5z" fill="url(#prc)"/><g class="zap" stroke="#cff6ff" stroke-width="1.4" fill="none" stroke-linejoin="round"><path d="M31 6l5-1-2 4 5-1"/><path d="M17 7l-5-2 2 4-5-1"/></g>`,
    anvil: `<defs><linearGradient id="pai" x1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a8e9a"/><stop offset=".35" stop-color="#3a3c46"/><stop offset="1" stop-color="#1a1a20"/></linearGradient></defs>
      <ellipse cx="24" cy="44" rx="19" ry="2.8" fill="#0009"/><path d="M8 34h30l3 8H5z" fill="url(#pai)"/><path d="M15 24h16l3 10H12z" fill="#2c2d35"/>
      <path d="M4 13h30q8 0 11-5q0 8-9 11h-3v5H11q-6-3-7-11z" fill="url(#pai)"/><path d="M5 13.4h29q6 0 9-3.4" stroke="#d8dce6" stroke-width="1.2" fill="none"/>
      <rect x="30" y="7" width="3" height="6" rx="1" fill="#1a1a20"/><path d="M20 10l6 0" stroke="#ffb02e" stroke-width="1.6" class="hot"/>`,
    eye: `<defs><radialGradient id="pei" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#fff6b0"/><stop offset=".45" stop-color="#ffb02e"/><stop offset="1" stop-color="#b8300a"/></radialGradient><linearGradient id="pes" x1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a1a10"/><stop offset="1" stop-color="#1e0604"/></linearGradient><clipPath id="pec"><path d="M4 24q20-17 40 0q-20 17-40 0z"/></clipPath></defs>
      <path d="M1 24q23-24 46 0q-23 24-46 0z" fill="url(#pes)"/><path d="M6 15l4 3M12 11l3 4M36 11l-3 4M42 15l-4 3" stroke="#8a2a14" stroke-width="1.6"/>
      <g clip-path="url(#pec)"><path d="M4 24q20-17 40 0q-20 17-40 0z" fill="#2a0a06"/><circle cx="24" cy="24" r="11" fill="url(#pei)"/><ellipse cx="24" cy="24" rx="2.2" ry="9.5" fill="#120404" class="pup"/><circle cx="20" cy="19.5" r="2" fill="#fffd"/>
      <path class="lid" d="M2 24q22-20 44 0V0H2z" fill="url(#pes)"/></g><path d="M4 24q20-17 40 0M4 24q20 17 40 0" stroke="#ff6a1a77" stroke-width="1.2" fill="none"/>`,
  };
  /* cada tanto una figura "hace algo" (parpadea, mira, se mece): una clase por un momento en vez de animaciones eternas */
  let figLife = 0;
  function startFigLife() {
    if (figLife || RM) return;
    figLife = setInterval(() => {
      if (document.hidden || UI.screen !== "game") return;
      const figs = document.querySelectorAll("#view .mprop .mp-g"); if (!figs.length) return;
      const f = figs[(Math.random() * figs.length) | 0]; f.classList.remove("act"); void f.offsetWidth; f.classList.add("act");
      setTimeout(() => f.classList.remove("act"), 1400);
    }, 3200);
  }
  function propFig(id, cls = "mp-g") {
    startFigLife();
    const sp = document.createElement("span"); sp.className = cls; sp.setAttribute("data-noicon", "");
    if (PROP_SVG[id]) sp.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${PROP_SVG[id]}</svg>`; else sp.textContent = PROP_GLYPH[id] || "✨";
    return sp;
  }
  const PROP_GLYPH = { candle: "🕯️", hourglass: "⏳", mug: "🍺", dice: "🎲", brazier: "🔥", gong: "🔔", lantern: "🏮", bell: "🎐", sphere: "💎", rod: "⚡", anvil: "⚒️", eye: "👁️" };
  const PROP_FX = {    // [partícula, sonido, clase de la mesa que se enciende]
    candle: ["✨", "fire"], hourglass: ["⏳", "gem"], mug: ["🫧", "coin"], dice: ["🎲", "play"], brazier: ["🔥", "fire"], gong: ["〰️", "block"],
    lantern: ["🌸", "gem"], bell: ["🌸", "gem"], sphere: ["✦", "gem"], rod: ["⚡", "metal", "flash-blue"], anvil: ["✦", "metal", "sparks"], eye: ["🔥", "thud", "eye-open"],
  };
  /* Adornos con etapas, como en Hearthstone: cada toque los carga y al completar sueltan un efecto grande.
     Secreto: tocar izquierda, izquierda, derecha, izquierda trae a Ozzy. */
  const PROPST = { n: {}, seq: [] };
  const PROP_STEPS = { candle: 2, hourglass: 1, mug: 3, dice: 1, brazier: 3, gong: 3, lantern: 1, bell: 3, sphere: 4, rod: 3, anvil: 3, eye: 5 };
  const PROP_LINE = {
    mug: "¡Salud! 🍺", brazier: "¡Llama azul!", gong: "¡GONG!", bell: "Tormenta de pétalos", sphere: "¡Luz tormentosa liberada!", rod: "¡El rayo cae sobre el rival!",
    anvil: "¡Una espada recién forjada!", eye: "¡El dragón despierta!",
  };
  function zoneRect(which) { const z = document.querySelector(".game .zone." + which); return z ? z.getBoundingClientRect() : null; }
  function fxNode(cls, r, extra) {
    if (!r) return null;
    const n = h("div", { class: "mfx " + cls, "data-noicon": "", style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;` + (extra || "") });
    document.body.append(n); setTimeout(() => n.remove(), 1800); return n;
  }
  const BURST_PAL = { "✦": "oro", "✨": "academia", "🔥": "fuego", "⚡": "relampago", "〰️": "academia", "🫧": "hielo", "⏳": "academia" };
  function burst(glyph, n, x, y, spread) {
    if (RM) return;
    if (BURST_PAL[glyph] && window.VFX) {          // chispas de luz en vez de emojis
      const a = $("#app").getBoundingClientRect(), px = x - a.left, py = y - a.top, pk = BURST_PAL[glyph];
      VFX.flare(px, py, { pal: pk, r: 30 + spread * .2, life: .35 }); VFX.sparks(px, py, { pal: pk, n: n * 2, speed: 160 + spread * 2, angle: -Math.PI / 2, spread: Math.PI * 1.4, gravity: 420 });
      if (pk === "fuego") VFX.embers(px, py, { pal: "fuego", n, w: 30 });
      return;
    }
    for (let i = 0; i < n; i++) {
      const s = h("div", { class: "mspark", "data-noicon": "", style: `left:${x}px;top:${y}px;--dx:${(Math.random() - .5) * spread}px;--dy:${-20 - Math.random() * spread}px;--r:${(Math.random() - .5) * 300}deg` }, glyph);
      document.body.append(s); setTimeout(() => s.remove(), 1100);
    }
  }
  function gameFlash(game, k, ms = 1200) { if (!game) return; game.classList.remove("mfx-" + k); void game.offsetWidth; game.classList.add("mfx-" + k); setTimeout(() => game.classList.remove("mfx-" + k), ms); }
  function propBig(id, b, game) {
    const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, ez = zoneRect("enemy");
    haptic("strong");
    if (PROP_LINE[id]) tickerFlash(PROP_LINE[id]);
    if (id === "rod") { SFX.play("castle"); gameFlash(game, "flash"); gameFlash(game, "shake", 600); fxNode("mbolt", ez); }
    else if (id === "eye") { SFX.play("heavy"); SFX.play("fire"); gameFlash(game, "shake", 700); fxNode("mbreath", ez); }
    else if (id === "anvil") { SFX.play("unsheathe"); fxNode("msword", ez); burst("✦", 16, cx, cy, 200); }
    else if (id === "sphere") { SFX.play("gemdeep"); gameFlash(game, "flash-blue"); fxNode("mlight", ez); }
    else if (id === "gong") { SFX.play("block"); fxNode("mripple", zoneRect("me")); fxNode("mripple", ez); }
    else if (id === "bell") { SFX.play("gem"); if (!RM) for (let i = 0; i < 40; i++) { const p = h("i", { class: "mpetal", style: `left:${Math.random() * innerWidth}px;--d:${1.6 + Math.random() * 1.6}s;--dl:${Math.random() * .6}s` }); document.body.append(p); setTimeout(() => p.remove(), 4000); } }
    else if (id === "brazier") { SFX.play("fire"); gameFlash(game, "blue-fire", 1600); burst("🔥", 12, cx, cy, 160); }
    else if (id === "mug") { SFX.play("coin"); burst("🫧", 18, cx, cy, 150); }
  }
  function tickerFlash(t) { const el = document.querySelector("#ticker"); if (!el) return; const old = el.textContent; el.textContent = t; el.classList.add("mprop-say"); setTimeout(() => { if (el.isConnected) { el.textContent = G && G.ticker ? G.ticker : old; el.classList.remove("mprop-say"); } }, 1600); }
  function ozzySecret(game) {
    SFX.play("reveal", "legendario"); haptic("strong"); tickerFlash("🐾 ¡Miau! Ozzy vino a mirar tu partida");
    if (RM) return;
    const z = document.querySelector(".game .zone.me"); if (!z) return;
    const r = z.getBoundingClientRect();
    for (let i = 0; i < 9; i++) setTimeout(() => {
      const p = h("div", { class: "mpaw", "data-noicon": "", style: `left:${r.left + 20 + i * (r.width - 40) / 8}px;top:${r.top + r.height / 2 + (i % 2 ? -14 : 14)}px` }, "🐾");
      document.body.append(p); setTimeout(() => p.remove(), 2200);
    }, i * 160);
    const oz = h("img", { class: "mozzy", src: "art/logo.webp", alt: "" }); document.body.append(oz); setTimeout(() => oz.remove(), 3200);
  }
  function mesaProp(id, side) {
    const steps = PROP_STEPS[id] || 1;
    const b = h("button", { class: `mprop p-${id} ${side}`, "aria-label": "Adorno de la mesa", "data-noicon": "" }, propFig(id),
      steps > 1 ? h("i", { class: "mp-ch", style: `--p:${((PROPST.n[id] || 0) % steps) / steps}` }) : null);
    if (id === "candle" && PROPST.n.candle % 2 === 1) { b.classList.add("off"); requestAnimationFrame(() => { const g = b.closest(".game"); if (g) g.classList.add("mfx-dark"); }); }
    b.addEventListener("click", e => {
      e.stopPropagation();
      const game = b.closest(".game");
      const fx = PROP_FX[id] || ["✨", "click"];
      PROPST.seq = PROPST.seq.concat(side).slice(-4);
      if (PROPST.seq.join("") === "llrl") { PROPST.seq = []; ozzySecret(game); return; }
      const n = PROPST.n[id] = (PROPST.n[id] || 0) + 1;
      missionAdd("props");
      b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit");
      haptic("soft");
      const r = b.getBoundingClientRect();
      if (id === "candle") { const off = n % 2 === 1; b.classList.toggle("off", off); game && game.classList.toggle("mfx-dark", off); SFX.play(off ? "click" : "fire"); if (!off) burst("✨", 8, r.left + r.width / 2, r.top, 90); return; }
      if (id === "dice") { const v = 1 + Math.floor(Math.random() * 6); SFX.play("play"); setTimeout(() => { tickerFlash(v === 6 ? "🎲 ¡Seis! La suerte está contigo" : `🎲 Sacaste ${v}`); if (v === 6) burst("⭐", 14, r.left + r.width / 2, r.top, 160); }, 450); return; }
      const ch = b.querySelector(".mp-ch"); if (ch) ch.style.setProperty("--p", (n % steps) / steps);
      if (n % steps === 0) { b.classList.add("full"); setTimeout(() => b.classList.remove("full"), 900); return propBig(id, b, game); }
      SFX.play(fx[1]);
      if (fx[2] && game) gameFlash(game, fx[2]);
      burst(fx[0], 6 + 3 * (n % steps), r.left + r.width / 2, r.top + r.height / 2, 110);
    });
    return b;
  }
  function mesaFx(id) {      // capa animada de las mesas épicas y legendarias (sin interacción)
    const fx = h("div", { class: "mesa-fx", "aria-hidden": "true", "data-noicon": "" });
    const n = id === "sakura" ? 14 : id === "forja" ? 18 : id === "tormenta" ? 26 : 0;
    for (let i = 0; i < n; i++) fx.append(h("i", { style: `--x:${Math.random() * 100}%;--d:${(id === "tormenta" ? .5 : 4) + Math.random() * (id === "tormenta" ? .6 : 5)}s;--dl:-${Math.random() * 8}s;--s:${.6 + Math.random() * .9}` }));
    if (id === "tormenta") fx.append(h("b", { class: "bolt" }));
    if (id === "forja") fx.append(h("b", { class: "lava" }));
    return fx;
  }
  function mesaPreview(id) {
    const m = MESAS[id];
    return h("div", { class: `mesa-prev game mesa-${id}`, "data-noicon": "" }, mesaFx(id),
      h("div", { class: "zone enemy" }), h("div", { class: "mp-mid" }, h("span", { class: "mprop sm" }, propFig(m.props[0])), h("span", { class: "mprop sm" }, propFig(m.props[1]))),
      h("div", { class: "zone me" }));
  }
  function screenMesas() {
    ensureMesas();
    const wrap = h("div", null, h("h1", { class: "title" }, "🎨 Mesas"), h("p", { class: "sub" }, `Elige dónde se juegan tus partidas. Tienes ⭐ ${fmt(S.points)} SBT points. En la partida, toca los adornos de los costados.`));
    const grid = h("div", { class: "mesas" });
    for (const [id, m] of Object.entries(MESAS)) {
      const own = S.mesas.includes(id), on = S.mesa === id;
      const btn = own ? h("button", { class: "btn sm " + (on ? "ghost" : "gold"), disabled: on, onclick: () => { S.mesa = id; save(); SFX.play("gem"); toast(`Mesa: ${m.name}`); render(); } }, on ? "✓ Equipada" : "Equipar")
        : m.pass ? h("button", { class: "btn sm ghost", onclick: () => go("pass") }, "Ver pase")
        : h("button", { class: "btn sm gold", onclick: () => confirmBox("Comprar mesa", `${m.name} por ⭐${fmt(m.price)} SBT points.`, "Comprar", () => {
            if (S.points < m.price) return toast("Te faltan puntos");
            S.points -= m.price; S.mesas.push(id); S.mesa = id; save(); SFX.play("gem"); haptic("strong"); if (m.tier === "legendario") confetti(true); toast(`¡${m.name} es tuya!`); render();
          }) }, "⭐ " + fmt(m.price));
      grid.append(h("div", { class: `mesa-card t-${m.tier}${on ? " on" : ""}${own ? "" : " locked"}` }, mesaPreview(id),
        h("div", { class: "mc-info" }, h("b", null, m.name), h("small", { class: "mc-tier" }, C.RARITIES[m.tier].emoji + " " + C.RARITIES[m.tier].name + (own ? "" : " · " + mesaHow(id))), h("small", null, m.desc)), btn));
    }
    wrap.append(grid);
    return wrap;
  }

  /* ---------------------------------------------------------------- Pase de batalla */
  function rewardParts(r) {      // [{k, label, node}] miniaturas del premio
    const out = [];
    if (r.points) out.push({ k: "points", label: "⭐ " + fmt(r.points), node: h("div", { class: "pm pm-pts" }, icon("star")) });
    for (const [k, n] of Object.entries(r.packs || {})) out.push({ k: "pack", label: "×" + n, node: h("div", { class: "pm pm-pack pk-" + k, style: `background-image:url("${PACK_ART[k === "epico" ? "epic" : k === "legendario" ? "legend" : "normal"]}")` }, null) });
    if (r.gold) { const g = C.OBJECTS[r.gold]; out.push({ k: "gold", label: g.name.replace("Oro de Linaje: ", "Linaje ").replace("Oro ", ""), node: h("div", { class: "pm pm-gold t-" + g.tier, title: g.name }, g.emoji) }); }
    if (r.title) out.push({ k: "title", label: r.title, node: h("div", { class: "pm pm-title" }, icon("crown")) });
    if (r.mesa) out.push({ k: "mesa", label: "Mesa", node: h("div", { class: `pm pm-mesa mesa-${r.mesa}` }) });
    return out;
  }
  function rewardDetail(r) {      // líneas de texto para el tooltip
    const out = [];
    const PN = { normal: ["Sobre", "Sobres"], epico: ["Sobre Épico", "Sobres Épicos"], legendario: ["Sobre Legendario", "Sobres Legendarios"] };
    if (r.points) out.push({ t: `⭐ ${fmt(r.points)} SBT points` });
    for (const [k, n] of Object.entries(r.packs || {})) out.push({ t: `🎁 ${n} ${(PN[k] || ["Sobre", "Sobres"])[n > 1 ? 1 : 0]}` });
    if (r.gold) { const g = C.OBJECTS[r.gold]; out.push({ t: `🪙 ${g.name} (${C.RARITIES[g.tier].name})`, d: g.text }); }
    if (r.title) out.push({ t: `👑 Título «${r.title}»`, d: "Se muestra bajo tu nombre en Inicio." });
    if (r.mesa) out.push({ t: `🎨 Mesa «${MESAS[r.mesa].name}» (${C.RARITIES[MESAS[r.mesa].tier].name})`, d: MESAS[r.mesa].desc });
    return out;
  }
  function passTip(el, t, l, state) {
    document.querySelectorAll(".ptip").forEach(x => x.remove());
    const r = passRew(l, t);
    const tip = h("div", { class: "ptip " + t, role: "tooltip" },
      h("div", { class: "ptip-h" }, `Nivel ${l} · ${t === "premium" ? "Premium" : "Gratis"}`),
      rewardDetail(r).map(x => h("div", { class: "ptip-r" }, h("b", null, x.t), x.d ? h("small", null, x.d) : null)),
      h("div", { class: "ptip-s " + state.cls }, state.txt));
    document.body.append(tip);
    const a = el.getBoundingClientRect(), w = Math.min(260, innerWidth - 20);
    tip.style.width = w + "px";
    tip.style.left = Math.max(10, Math.min(innerWidth - w - 10, a.left + a.width / 2 - w / 2)) + "px";
    const th = tip.offsetHeight, above = a.top - th - 10 > 60;
    tip.style.top = (above ? a.top - th - 10 : a.bottom + 10) + "px";
    tip.classList.add(above ? "up" : "down");
    tip.style.setProperty("--ax", (a.left + a.width / 2 - parseFloat(tip.style.left)) + "px");
    const close = e => { if (e && el.contains(e.target)) return; tip.classList.add("out"); setTimeout(() => tip.remove(), 180); document.removeEventListener("pointerdown", close, true); clearTimeout(tip._t); };
    setTimeout(() => document.addEventListener("pointerdown", close, true), 0);
    tip._t = setTimeout(close, 4500);
    const tr = $("#pass-track"); if (tr) tr.addEventListener("scroll", () => close(), { once: true, passive: true });
  }
  function passClaimable(track, lvl) {
    const P = ensurePass();
    if (lvl > E.passLevel(P) || P.claimed[track].includes(lvl)) return false;
    return track === "free" || P.premium;
  }
  function applyReward(r) {
    if (r.points) S.points += r.points;
    for (const [k, n] of Object.entries(r.packs || {})) S.packs[k] = (S.packs[k] || 0) + n;
    if (r.gold) S.objects[r.gold] = (S.objects[r.gold] || 0) + 1;
    if (r.title) { if (!S.titles.includes(r.title)) S.titles.push(r.title); if (!S.title) S.title = r.title; }
    if (r.mesa) { ensureMesas(); if (!S.mesas.includes(r.mesa)) S.mesas.push(r.mesa); toast(`¡Nueva mesa: ${MESAS[r.mesa].name}! Equípala en Inicio › Mesas`); }
  }
  function flyToNav(fromEl, tab, glyph, delay = 0) {
    const to = document.querySelector(`#nav button[data-tab="${tab}"]`) || document.querySelector("#nav");
    if (RM || !fromEl || !to || !fromEl.animate) return;
    const src = fromEl.querySelector && fromEl.querySelector(".pm");
    const a = (src || fromEl).getBoundingClientRect(), b = to.getBoundingClientRect();
    const g = src ? src.cloneNode(true) : h("div", null, glyph);
    g.classList.add("pfly");
    g.style.left = a.left + "px"; g.style.top = a.top + "px"; g.style.width = a.width + "px"; g.style.height = a.height + "px"; g.style.margin = "0";
    document.body.append(g);
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + 10 - a.top - a.height / 2;
    g.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: "translate(0,-46px) scale(1.45) rotate(-8deg)", opacity: 1, offset: .3, easing: "cubic-bezier(.3,0,.7,1)" },
      { transform: `translate(${dx * .55}px,${Math.min(-60, dy * .25)}px) scale(1.1) rotate(10deg)`, opacity: 1, offset: .62 },
      { transform: `translate(${dx}px,${dy}px) scale(.3) rotate(0)`, opacity: .3 }],
      { duration: 900, delay, easing: "ease-in", fill: "backwards" }).finished.then(() => {
        g.remove(); to.animate && to.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
        const ic = to.querySelector(".ic"); if (ic) { ic.classList.remove("got"); void ic.offsetWidth; ic.classList.add("got"); }
      }).catch(() => g.remove());
  }
  function claimOne(track, lvl, el) {
    if (!passClaimable(track, lvl)) return false;
    const r = passRew(lvl, track);
    S.pass.claimed[track].push(lvl); applyReward(r); save();
    SFX.play(r.points && !r.packs && !r.gold && !r.title ? "gold" : "gem"); haptic("medium");
    if (el) { el.classList.remove("can"); el.classList.add("jump", "done"); }
    flyToNav(el, r.packs ? "packs" : r.gold ? "collection" : "home", r.points ? "⭐" : r.packs ? "🎁" : r.gold ? "🪙" : "👑");
    return r;
  }
  function screenPass() {
    const P = ensurePass(), info = E.seasonInfo(), lvl = E.passLevel(P);
    const left = Math.max(0, info.endsAt - Date.now()), days = Math.floor(left / 864e5), hrs = Math.floor(left % 864e5 / 36e5);
    const into = lvl >= E.PASS_LEVELS ? 100 : (P.xp % E.PASS_XP) / E.PASS_XP * 100;
    const wrap = h("div", { class: "pass" });
    wrap.append(
      h("div", { class: "pass-head" },
        h("div", { class: "pass-season" }, h("small", null, "Temporada"), h("h1", { class: "title" }, info.name)),
        h("div", { class: "pass-time" }, icon("clock"), ` ${days} d ${hrs} h`)),
      h("div", { class: "pass-lvlbox" },
        h("div", { class: "pass-lvl" }, h("small", null, "Nivel"), h("b", null, lvl), h("span", null, "/ " + E.PASS_LEVELS)),
        h("div", { class: "grow" }, h("div", { class: "xp-bar big" }, h("i", { style: `width:${into}%` })),
          h("div", { class: "xp-txt" }, lvl >= E.PASS_LEVELS ? "¡Nivel máximo!" : `${P.xp % E.PASS_XP} / ${E.PASS_XP} XP para el nivel ${lvl + 1}`))));
    const claimables = [];
    for (let l = 1; l <= E.PASS_LEVELS; l++) for (const t of ["free", "premium"]) if (passClaimable(t, l)) claimables.push([t, l]);
    wrap.append(h("div", { class: "row", style: "margin:10px 0;gap:8px" },
      P.premium ? h("div", { class: "pass-prem on grow" }, icon("crown"), " Premium activo")
        : h("button", { class: "btn gold grow", id: "btn-premium", onclick: () => confirmBox("Desbloquear Premium", `Se descuentan ⭐${fmt(E.PASS_PREMIUM_PRICE)} SBT points y desbloqueas el carril premium de esta temporada.`, "Desbloquear", () => {
          if (S.points < E.PASS_PREMIUM_PRICE) return toast("Te faltan puntos");
          S.points -= E.PASS_PREMIUM_PRICE; P.premium = true; save(); SFX.play("gem"); haptic("strong"); confetti(true); toast("¡Premium desbloqueado!"); render();
        }) }, `Desbloquear Premium · ⭐${fmt(E.PASS_PREMIUM_PRICE)}`),
      h("button", { class: "btn ghost", id: "btn-claim-all", disabled: !claimables.length, onclick: () => {
        const trk = $("#pass-track"); if (trk) UI.passScroll = trk.scrollLeft;
        claimables.forEach(([t, l], i) => setTimeout(() => { const el = document.querySelector(`.ptile[data-t="${t}"][data-l="${l}"]`); claimOne(t, l, el); if (i === claimables.length - 1) setTimeout(() => { const tr = $("#pass-track"); if (tr) UI.passScroll = tr.scrollLeft; render(); }, 1000); }, i * 140));
        toast(`Reclamaste ${claimables.length} premio${claimables.length > 1 ? "s" : ""}`);
      } }, `Reclamar todo${claimables.length ? " (" + claimables.length + ")" : ""}`)));
    if (S.titles.length) wrap.append(h("div", { class: "pass-titles" }, h("small", null, "Título que se muestra"),
      h("div", { class: "chips" }, h("button", { class: "chip" + (!S.title ? " on" : ""), onclick: () => { S.title = ""; save(); render(); } }, "Ninguno"),
        S.titles.map(t => h("button", { class: "chip" + (S.title === t ? " on" : ""), "data-title": t, onclick: () => { S.title = t; save(); render(); } }, t)))));
    // pista horizontal: gratis arriba, premium abajo
    const track = h("div", { class: "pass-track", id: "pass-track" });
    const tile = (t, l) => {
      const r = passRew(l, t), parts = rewardParts(r), claimed = P.claimed[t].includes(l), can = passClaimable(t, l), reached = l <= lvl;
      const el = h("div", { class: `ptile ${t}${claimed ? " done" : can ? " can" : reached ? "" : " wait"}${t === "premium" && !P.premium ? " lockd" : ""}`, "data-t": t, "data-l": l,
        onclick: () => {
          if (can && !el.classList.contains("done")) {
            const r2 = claimOne(t, l, el);
            if (r2) { passTip(el, t, l, { cls: "ok", txt: "¡Reclamado!" }); setTimeout(() => { const tr = $("#pass-track"); if (tr) UI.passScroll = tr.scrollLeft; if (UI.screen === "pass") render(); }, 1000); }
            return;
          }
          passTip(el, t, l, claimed || el.classList.contains("done") ? { cls: "ok", txt: "✓ Ya reclamado" } : t === "premium" && !P.premium ? { cls: "lock", txt: "🔒 Desbloquea el Premium para reclamarlo" }
            : { cls: "wait", txt: `Llega al nivel ${l} (te faltan ${fmt(Math.max(0, l * E.PASS_XP - P.xp))} XP)` });
        } },
        can ? h("div", { class: "pshine" }) : null,
        h("div", { class: "pparts" + (parts.length > 1 ? " multi" : "") }, parts.map(x => h("div", { class: "ppart" }, x.node, h("span", null, x.label)))));
      if (claimed) el.append(h("div", { class: "pcheck" }, ic("check")));
      if (t === "premium" && !P.premium) el.append(h("div", { class: "plock" }, icon("lock")));
      return el;
    };
    for (let l = 1; l <= E.PASS_LEVELS; l++) {
      track.append(h("div", { class: "pcol" + (l === lvl + 1 ? " next" : "") + (l <= lvl ? " reached" : "") + (l === Math.max(1, lvl) ? " cur" : ""), "data-l": l }, tile("free", l), h("div", { class: "plv" }, l), tile("premium", l)));
    }
    wrap.append(h("div", { class: "pass-lane-labels" }, h("span", null, "Gratis"), h("span", { class: "gold" }, "Premium")), track);
    const keep = UI.passScroll; UI.passScroll = null;
    requestAnimationFrame(() => requestAnimationFrame(() => {   // se desplaza sola hasta tu nivel actual
      const tr = $("#pass-track"); if (!tr) return;
      if (keep != null) { tr.style.scrollBehavior = "auto"; tr.scrollLeft = keep; tr.style.scrollBehavior = ""; return; }
      const col = tr.querySelector(`.pcol[data-l="${Math.max(1, lvl)}"]`); if (!col) return;
      const x = Math.max(0, col.offsetLeft - tr.offsetLeft - (tr.clientWidth - col.offsetWidth) / 2);
      tr.style.scrollBehavior = "auto"; tr.scrollLeft = 0; tr.style.scrollBehavior = "";
      setTimeout(() => { if (RM) tr.scrollLeft = x; else tr.scrollTo({ left: x, behavior: "smooth" }); }, 250);
    }));
    return wrap;
  }
  function seasonSign() {
    const info = E.seasonInfo();
    const ov = openOverlay(h("div", { class: "sheet center", style: "max-width:320px" }, h("div", { style: "font-size:46px" }, icon("pass")), h("h2", null, "Nueva temporada"), h("h1", { class: "title", style: "color:var(--gold)" }, info.name),
      h("p", { class: "sub" }, "El pase se reinició. Los premios que no reclamaste de la temporada anterior se perdieron."),
      h("button", { class: "btn gold block", onclick: () => ov.remove() }, "¡A jugar!")));
    ov.dataset.sticky = "1"; SFX.play("gem");
  }

  /* ---------------------------------------------------------------- Créditos y reglas */
  function rulesList() {
    return h("ul", { class: "rules" },
      h("li", null, "🏰 Tu mazo de 35 cartas es tu ", h("b", null, "castillo"), ". El daño bota cartas del castillo. Pierdes si tu castillo queda en 0 o si debes robar y no quedan cartas."),
      h("li", null, "✋ Empiezas con 6 cartas en mano (siempre con al menos 1 oro) y 1 oro ya puesto en tu reserva. Robas 1 al inicio de tu turno; quien parte no roba en su primer turno y quien juega segundo recibe la 🍀 Moneda de la suerte: +1 oro en su primer turno. Al terminar el turno puedes tener máximo 8 cartas."),
      h("li", null, "🪙 ", h("b", null, "Oro"), ": bajas 1 por turno a tu reserva. Cada oro de la reserva paga 1 de coste por turno."),
      h("li", null, "✨ ", h("b", null, "Aliados"), ": entran cansados 💤 y no atacan ese turno (salvo los de Furia). Máximo 6 en juego."),
      h("li", null, "⚔️ ", h("b", null, "Guerra"), ": eliges los atacantes una vez por turno. El rival asigna un bloqueador por atacante. Si hay bloqueo, gana el de mayor fuerza y el otro va al cementerio; si empatan, mueren los dos. Si no hay bloqueo, la fuerza del atacante es daño al castillo."),
      h("li", null, "🏰 ", h("b", null, "Clan"), ": con otro aliado de su grupo (mismo anime, región o mundo) +1; con 2 o más +2 y cuesta 1 menos; con 3 o más entra listo para atacar."),
      h("li", null, "🚩 ", h("b", null, "Estandarte"), ": si tu mazo tiene 6+ aliados de un arquetipo, 5+ de una región o mundo, o 10+ de una franquicia, eliges uno en la pantalla Mazo y su efecto dura toda la partida (como el formato racial de Mitos)."),
      h("li", null, "📖 Las habilidades se leen con tres verbos: ", h("b", null, "Al bajar"), ", ", h("b", null, "Siempre"), " y ", h("b", null, "Al ser destruido"), "."),
      h("li", null, "🃏 Talismanes (efecto y al cementerio), Armas (se equipan a un aliado) y Tótems (efecto permanente, máximo 3)."),
      h("li", null, `🛠️ Mazo: ${E.MAX_NON_GOLD} cartas como máximo que no sean oro (mínimo 8 aliados, sin aliados repetidos, hasta 3 copias de cada objeto). Los oros especiales no ocupan esos cupos (máx. 8). El resto hasta ${E.DECK_SIZE} se llena con oros básicos. Al cambiar cartas al empezar, las que devuelves no te pueden volver a salir en ese cambio.`),
      h("li", null, "🗡️ ", h("b", null, "Armas y topes"), ": cada aliado lleva una sola arma (si le pones otra, la anterior se va al cementerio). Las sinergias suman como máximo +3, y en total (armas y oros incluidos) un aliado gana como máximo +5 sobre su fuerza."),
      h("li", null, "🚩 ", h("b", null, "Cada saga juega distinto"), ": LoL sube de nivel al ganar choques, el anime se hace más fuerte cuando cae un compañero (Nakama), el Cosmere lanza hechizos más baratos (Investidura) y Harry Potter roba cartas al juntar casas (Copa de las Casas). Se activan eligiendo la saga como Estandarte."),
      h("li", null, "🪙 ", h("b", null, "Robo ordenado"), ": si ya tienes 2 oros en la mano (o 6 en tu reserva y 1 en la mano), el oro que ibas a robar se va al fondo del castillo y robas la carta siguiente. Si no tienes oro y tu reserva va atrasada, buscas uno entre las 3 primeras cartas del castillo."),
      h("li", null, "🔗 ", h("b", null, "Sinergias"), ": mira abajo la lista completa."));
  }
  function synergyList() {
    const wrap = h("div", { class: "syn-help", "data-noicon": "" });
    const item = (emoji, name, text) => h("div", { class: "syn-item" }, h("b", null, `${emoji} ${name}`), h("span", null, text));
    const sp = t => { const [n, ...r] = t.split(":"); return [n, r.join(":").trim()]; };
    wrap.append(h("h3", null, "1 · Lo básico (siempre activo)"));
    { const [n, t] = sp(C.SYNERGY_TEXT.hermandad); wrap.append(item("🏰", n, t)); }
    for (const [k, e] of [["formacion", "🔺"], ["lanza", "🗡️"], ["escolta", "🛡️"], ["aura", "👑"], ["llamado", "📯"], ["maestro", "⚔️"], ["protagonista", "🎌"], ["multiverso", "🌐"]]) if (C.SYNERGY_TEXT[k]) { const [n, t] = sp(C.SYNERGY_TEXT[k]); wrap.append(item(e, n, t)); }
    wrap.append(h("h3", null, "2 · Estandartes: elige uno al armar el mazo"));
    wrap.append(h("p", { class: "sub" }, "Arquetipos (6+ aliados del mismo tipo, mezclan anime, LoL y Cosmere):"));
    for (const A of Object.values(C.ARCHETYPES)) { const [n, t] = sp(A.text); wrap.append(item(A.emoji, `${A.name} · ${n}`, t)); }
    const adv = h("details", { class: "adv" }, h("summary", null, "Más estandartes: franquicias (10+) y regiones o mundos (5+)"));
    for (const [src, f] of Object.entries(C.FRANCHISE)) adv.append(item(C.SOURCES[src].emoji, f.name, f.text));
    const seen = new Set();
    for (const [race, d] of Object.entries(C.IDENTITIES)) if (!seen.has(d.name)) { seen.add(d.name); adv.append(item(d.emoji, d.name + " · " + race.split(":")[1], d.text)); }
    wrap.append(adv);
    wrap.append(h("h3", null, "3 · Habilidades propias del Cosmere"));
    const al = h("details", { class: "adv" }, h("summary", null, "Alomancia (metales) y Feruquimia"));
    for (const M of Object.values(C.METALS)) al.append(item(M.emoji, `${M.who} · ${M.name}`, M.text));
    { const [n, t] = sp(C.FERU_TEXT); al.append(item("🧠", n + " (Sazed, el Lord Legislador y Wax)", t)); }
    wrap.append(al);
    return wrap;
  }
  function screenCredits() {
    const L = C.LEGAL;
    const legal = (t, s) => h("div", { class: "legal" }, h("b", null, t), s);
    return h("div", null, h("h1", { class: "title" }, "📖 Cómo se juega"), rulesList(), h("h2", { class: "sec" }, "Sinergias"), synergyList(),
      h("h2", { class: "sec" }, "Créditos y legal"),
      legal("Sonidos", "Kenney (kenney.nl): Casino Audio e Impact Sounds, licencia CC0. HaelDB (OpenGameArt): Card Game sounds, licencia CC0. artisticdude (RPG Sound Pack) y rubberduck (80 CC0 RPG SFX), OpenGameArt, CC0."), legal("Música", "Scott Buckley (www.scottbuckley.com.au): 'Memories Of Stone', 'Crusader' y 'Song Of The Forge', licencia CC-BY 4.0."), legal("Fuentes", "Fuentes: Cinzel, Alegreya Sans e IM Fell English SC (Igino Marini), licencia SIL Open Font License."), legal("Marcos de los menús", "Kenney (kenney.nl): Fantasy UI Borders, licencia CC0. Fuego de las cartas legendarias: Kenney (kenney.nl), Particle Pack, licencia CC0. Texturas de las mesas (cuero, nogal, tablones, losas y adoquines): Poly Haven (polyhaven.com), licencia CC0. Voces de batalla: «RPG Male Vocal» de konakuma (konakuma.itch.io) y «TSUKAERU BATTLE female» de MITSUGETSU eight (mitsugetsu-eight.itch.io)."), legal("Sonidos 2", "Little Robot Sound Factory (www.littlerobotsoundfactory.com), Fantasy Sound Effects Library, CC-BY 3.0. Kenney: Interface Sounds (CC0). Won! por spuispuin, CC-BY 4.0. Mecha: themightyglider y AntumDeluge, CC0."), legal("Íconos", "Íconos: game-icons.net — Lorc, Delapouite, Skoll, sbed, Zeromancer, Faithtoken, Quoting, Caro Asercion · CC BY 3.0"), legal("Ilustraciones de talismanes, armas, tótems y oros especiales", "J. W. Bjerk (eleazzaar), www.jwbjerk.com/art. Painterly Spell Icons, licencia CC-BY 3.0, desde opengameart.org."), legal("Riot Games", L.riot), legal("Humo, polvo y fuego", "Simulaciones de humo y fuego de Unity Labs (Unity Technologies), liberadas como CC0. Tajos y destellos: Kenney Particle Pack (kenney.nl), CC0."), legal("Voces de LoL", "Frases de selección de campeón de League of Legends, propiedad de Riot Games, servidas desde CommunityDragon (raw.communitydragon.org). Uso de fans según la política Legal Jibber Jabber de Riot."), legal("Anime (AniList)", L.anime), legal("Cosmere", L.cosmere), legal("Harry Potter", L.hp), legal("Genshin Impact y Honkai: Star Rail", L.hoyo), legal("Proyecto de fans", L.fan),
      h("p", { class: "sub" }, "📲 Para instalar: en el menú del navegador elige «Agregar a la pantalla de inicio»."),
      h("h2", { class: "sec" }, "Tus datos"),
      h("p", { class: "sub" }, "Tu progreso se guarda solo en este teléfono."),
      h("button", { class: "btn red block", id: "btn-reset", onclick: () => confirmBox("¿Borrar todo tu progreso?", "Se pierden tus cartas, puntos, sobres, mazo y el piso de la Torre. Esto no se puede deshacer.", "Sí, borrar todo", resetAll, true) }, "🗑️ Borrar progreso"));
  }
  function resetAll() {
    try { localStorage.removeItem(KEY); } catch (e) { /* nada */ }
    S = DEF(); UI.screen = "welcome"; closeModal(true); render(); toast("Progreso borrado");
  }

  /* ---------------------------------------------------------------- Modo pruebas (oculto) */
  let logoTaps = 0, logoT = 0;
  function logoTap() {
    const now = Date.now();
    logoTaps = now - logoT < 2500 ? logoTaps + 1 : 1; logoT = now;
    if (logoTaps >= 7) { logoTaps = 0; openAdminGate(); }
  }
  async function sha256(txt) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  }
  function openAdminGate() {
    if (S.admin) return go("admin");
    if (ADMIN_HASH === "PENDIENTE") {
      const ov = openOverlay(h("div", { class: "sheet center", style: "max-width:320px" }, h("h3", null, "Menú no configurado"),
        h("p", { class: "sub" }, "Todavía no tiene contraseña."), h("button", { class: "btn ghost block", onclick: () => ov.remove() }, "Cerrar")));
      return;
    }
    const inp = h("input", { type: "text", id: "admin-pass", placeholder: "Contraseña", autocomplete: "off", autocapitalize: "off", style: "-webkit-text-security:disc" });
    const msg = h("div", { class: "err center", id: "admin-msg" });
    const ov = openOverlay(h("div", { class: "sheet", style: "max-width:340px" }, h("h3", null, "🛠️ Modo pruebas"), h("p", { class: "sub", style: "margin:6px 0 10px" }, "Escribe la contraseña."), inp, msg,
      h("div", { class: "row", style: "margin-top:10px" },
        h("button", { class: "btn ghost grow", onclick: () => ov.remove() }, "Cancelar"),
        h("button", { class: "btn gold grow", id: "admin-ok", onclick: async () => {
          try {
            if (!(window.crypto && crypto.subtle)) { msg.textContent = "Este navegador no permite verificar la contraseña."; return; }
            const hs = await sha256(inp.value);
            if (hs === String(ADMIN_HASH).toLowerCase()) { S.admin = true; save(); ov.remove(); toast("Modo pruebas activado"); go("admin"); }
            else { msg.textContent = "Contraseña incorrecta."; inp.value = ""; }
          } catch (e) { msg.textContent = "No se pudo verificar."; }
        } }, "Entrar"))));
    setTimeout(() => inp.focus(), 50);
  }
  function screenAdmin() {
    if (!S.admin) { UI.screen = "home"; return screenHome(); }
    const status = h("div", { class: "okmsg", id: "adm-status", style: "min-height:20px;margin:6px 0" });
    const pre = h("pre", { class: "adm-pre", id: "adm-pre" });
    const say = m => { status.textContent = m; refresh(); };
    const refresh = () => {
      const snapS = Object.assign({}, S, { allies: Object.fromEntries(Object.values(S.allies).map(a => [a.id, a.name])) });
      pre.textContent = JSON.stringify(snapS, null, 1);
    };
    const inp = (id, ph) => h("input", { type: "text", inputmode: "numeric", id, placeholder: ph, class: "adm-in" });
    const num = el => Math.max(0, Math.floor(Number(String(el.value).replace(/[.\s]/g, "")) || 0));
    const box = (t, ...k) => h("div", { class: "panel", style: "margin-bottom:10px" }, h("b", null, t), h("div", { style: "margin-top:8px" }, k));
    const pts = inp("adm-pts", "Cantidad de puntos");
    const packN = inp("adm-packn", "Cantidad"); packN.value = "1";
    const floorI = inp("adm-floor", "Piso");
    const q = h("input", { type: "text", id: "adm-q", placeholder: "Buscar carta por nombre (LoL / Cosmere)", class: "adm-in" });
    const res = h("div", { class: "grid g4", id: "adm-results", style: "margin-top:8px" });
    q.addEventListener("input", () => {
      const t = q.value.trim().toLowerCase(); res.replaceChildren();
      if (t.length < 2) return;
      Object.values(K.byId).filter(a => a.name.toLowerCase().includes(t)).slice(0, 16).forEach(a => {
        const el = cardEl(a, { compact: true });
        el.addEventListener("click", () => { S.allies[a.id] = a; save(); el.classList.add("dim"); say(`Agregada: ${a.name}`); });
        res.append(el);
      });
      if (!res.children.length) res.append(h("div", { class: "muted", style: "grid-column:1/-1" }, "Sin resultados."));
    });
    const tierSel = h("select", { id: "adm-tier", class: "adm-in" }, C.TIERS.map(t => h("option", { value: t }, `${C.RARITIES[t].emoji} ${C.RARITIES[t].name}`)));
    const kindSel = h("select", { id: "adm-kind", class: "adm-in" }, h("option", { value: "normal" }, "Sobre normal"), h("option", { value: "epico" }, "Sobre épico"), h("option", { value: "legendario" }, "Sobre legendario"));
    const b = (label, fn, cls = "ghost") => h("button", { class: `btn sm ${cls}`, style: "margin:3px", onclick: fn }, label);
    const wrap = h("div", null,
      h("h1", { class: "title" }, "🛠️ Modo pruebas"),
      h("div", { class: "panel", style: "border-color:var(--gold);margin-bottom:10px" }, h("p", { class: "sub", style: "margin:0" }, "⚠️ Esto es solo para testear el juego. Los cambios se guardan en este teléfono.")),
      box("SBT points", b("+500", () => { S.points += 500; save(); say("+500 puntos"); }), b("+5.000", () => { S.points += 5000; save(); say("+5.000 puntos"); }),
        h("div", { class: "row", style: "margin-top:6px" }, pts, b("Dar", () => { const n = num(pts); S.points += n; save(); say(`+${fmt(n)} puntos`); }, "gold"))),
      box("Sobres", h("div", { class: "row" }, kindSel, packN), b("Dar sobres", () => { const n = num(packN), k = kindSel.value; S.packs[k] += n; save(); say(`+${n} sobre(s) ${k}`); }, "gold")),
      box("Pase de batalla", b("+500 XP del pase", () => { ensurePass(); S.pass = E.passAddXp(S.pass, 500); save(); say(`+500 XP · nivel ${E.passLevel(S.pass)}`); }, "gold"),
        b("Reiniciar pase", () => { S.pass = null; S.titles = []; S.title = ""; ensurePass(); save(); say("Pase reiniciado"); })),
      box("Torre", h("div", { class: "row" }, floorI, b("Ir al piso", () => { const n = Math.max(1, num(floorI)); S.floor = n; save(); say(`Ahora estás en el piso ${n}`); }, "gold"))),
      box("Agregar cartas", q, res,
        h("div", { class: "row", style: "margin-top:10px" }, tierSel, b("20 aliados al azar", async () => {
          const ov = spinLoader("Buscando aliados…");
          ov.dataset.sticky = "1";
          const cards = await resolveAllies(Array(20).fill(tierSel.value)); let nuevos = 0;
          for (const c of cards) { if (!S.allies[c.id]) nuevos++; S.allies[c.id] = c; }
          save(); ov.remove(); say(`${nuevos} aliados nuevos (de 20)`);
        }, "gold"))),
      box("Objetos", b("Dar todos los objetos ×3", () => { for (const id of Object.keys(C.OBJECTS)) S.objects[id] = (S.objects[id] || 0) + 3; save(); say("Objetos +3 de cada uno"); }),
        b("Reiniciar práctica del día", () => { S.practice = { date: "", n: 0 }; save(); say("Contador de práctica reiniciado"); })),
      status,
      box("Progreso guardado (solo lectura)", pre),
      h("div", { class: "row" },
        h("button", { class: "btn red grow", id: "btn-reset-admin", onclick: () => confirmBox("¿Borrar todo tu progreso?", "Se pierden tus cartas, puntos, sobres, mazo y el piso de la Torre.", "Sí, borrar todo", resetAll, true) }, "🗑️ Borrar progreso")),
      h("button", { class: "btn ghost block", id: "btn-admin-out", style: "margin-top:10px", onclick: () => { S.admin = false; save(); toast("Sesión de pruebas cerrada"); go("home"); } }, "Cerrar sesión de pruebas"));
    refresh();
    return wrap;
  }

  /* ---------------------------------------------------------------- Mesa de juego */
  let G = null;
  const SPEED = { lenta: 1.5, normal: 1, rapida: 0.5 };
  const SPEED_ICON = { lenta: "🐢", normal: "▶️", rapida: "⚡" };
  const SPEED_NAME = { lenta: "Lenta", normal: "Normal", rapida: "Rápida" };
  const other = i => 1 - i;
  const mult = () => (SPEED[S.speed] || 1) * (G && G.own ? 0.4 : 1) * (G && G.online && !G.own ? (NET.queue.length >= 2 ? 0.3 : 0.55) : 1);
  const EM = /^((?:\p{Extended_Pictographic}|️|‍)+)\s*/u;

  function snap(g) {       // foto liviana del estado, para reproducir las jugadas paso a paso
    return { turn: g.turn, active: g.active, phase: g.phase, winner: g.winner, aiLevel: g.aiLevel,
      attack: g.attack ? { attackers: g.attack.attackers.slice() } : null,
      players: g.players.map(p => Object.assign({}, p, { castle: new Array(p.castle.length), cem: p.cem.slice(),
        hand: p.hand.slice(), reserve: p.reserve.slice(), totems: p.totems.slice(),
        allies: p.allies.map(a => Object.assign({}, a, { weapons: a.weapons.slice() })) })) };
  }

  /* ----- efectos visuales (solo transform y opacity) ----- */
  function fxLayer() { let l = $("#fx"); if (!l) { l = h("div", { id: "fx" }); $("#app").append(l); } return l; }
  const fxOn = () => !RM && G && !G.skip;
  function anim(el, kf, opt) {
    if (!el || !fxOn() || !el.animate) return Promise.resolve();
    const o = Object.assign({ duration: 400, easing: "ease-out", fill: "both" }, opt);
    o.duration *= mult();
    try {
      const a = el.animate(kf, o), lastK = kf[kf.length - 1] || {};
      // al terminar se suelta la animación (si no, cada carta animada queda "levantada" en la memoria gráfica toda la partida)
      return a.finished.then(() => {
        const t = String(lastK.transform || "none").replace(/\s+/g, "");
        const ident = /^(none|translate\(0(px)?,0(px)?\)|translate\(0(px)?,0(px)?\)scale\(1\)|scale\(1\)|translate\(0(px)?,0(px)?\)rotate\(0(deg)?\)|translate\(0(px)?,0(px)?\)rotate\(0(deg)?\)scale\(1\)|translateY\(0(px)?\)scale\(1\)|scale\(1\)rotate\(0(deg)?\))$/.test(t);
        if (!ident || (lastK.opacity != null && +lastK.opacity !== 1)) { try { a.commitStyles(); } catch (e) { } }
        else if (el.style.transform) el.style.transform = "";
        a.cancel();
      }).catch(() => { });
    } catch (e) { return Promise.resolve(); }
  }
  // rectángulos de todas las cartas que se ven (mesa y mano): el humo se dibuja por detrás de ellas
  function cardRects(near, rad = 190) {           // solo las 5 más cercanas al punto (el humo no llega más lejos)
    const a = $("#app").getBoundingClientRect(), out = [];
    for (const c of document.querySelectorAll("#view .card")) {
      if (out.length > 30) break;
      const r = c.getBoundingClientRect(); if (r.width < 20 || r.bottom < a.top || r.top > a.bottom) continue;
      if (near && Math.hypot(r.left - a.left + r.width / 2 - near.cx, r.top - a.top + r.height / 2 - near.cy) > rad) continue;
      out.push({ x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height });
    }
    if (near) { const d = q => Math.hypot(q.x + q.w / 2 - near.cx, q.y + q.h / 2 - near.cy); out.sort((x, y) => d(x) - d(y)); out.length = Math.min(out.length, 5); }
    return out;
  }
  function rel(el) {
    const a = $("#app").getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height, cx: r.left - a.left + r.width / 2, cy: r.top - a.top + r.height / 2 };
  }
  function spawn(cls, content, x, y, style) {
    const e = h("div", { class: "fxe " + cls, style: `left:${x}px;top:${y}px;${style || ""}` }, content);
    fxLayer().append(e); return e;
  }
  async function floatText(text, el, cls) {
    if (!el || !fxOn()) return;
    const r = rel(el), e = spawn("float " + (cls || ""), text, r.cx, r.cy);
    await anim(e, [{ transform: "translateY(0) scale(.6)", opacity: 0 }, { transform: "translateY(-14px) scale(1.3)", opacity: 1, offset: .25 },
      { transform: "translateY(-56px) scale(1)", opacity: 0 }], { duration: 1200 });
    e.remove();
  }
  async function shake(el) {
    await anim(el, [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }], { duration: 380 });
  }
  async function pulse(el) { await anim(el, [{ transform: "scale(1)" }, { transform: "scale(1.6)" }, { transform: "scale(1)" }], { duration: 450 }); }
  async function sparksAt(x, y, glyph = "✨") {
    if (!fxOn()) return;
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const e = spawn("spk", glyph, x, y), a = (Math.PI * 2 * i) / 7 + Math.random(), d = 34 + Math.random() * 30;
      parts.push(anim(e, [{ transform: "translate(0,0) scale(.5)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(1.1)`, opacity: 0 }], { duration: 600 }).then(() => e.remove()));
    }
    await Promise.all(parts);
  }
  async function glowAt(el, color = "#ffd24a") {
    if (!el || !fxOn()) return;
    const r = rel(el), e = spawn("glowfx", "", r.cx, r.cy, `width:${r.w + 12}px;height:${r.h + 12}px;--gc:${color}`);
    await anim(e, [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "scale(1.08)", offset: .4 }, { opacity: 0, transform: "scale(1.2)" }], { duration: 800 });
    e.remove();
  }
  async function callout(el, text) {      // cartel corto sobre una carta (Espíritu de protagonista, Corazón de Hielo...)
    if (!el || !fxOn()) return;
    const r = rel(el), e = spawn("callout", text, r.cx, Math.max(30, r.y - 6));
    await anim(e, [{ transform: "translate(-50%,0) scale(.5)", opacity: 0 }, { transform: "translate(-50%,-10px) scale(1.15)", opacity: 1, offset: .25 }, { transform: "translate(-50%,-16px) scale(1)", opacity: 1, offset: .75 }, { transform: "translate(-50%,-30px) scale(1)", opacity: 0 }], { duration: 1500 });
    e.remove();
  }
  /* santuario: la carta grande aparece al centro un momento y luego vuela a la franja "Últimos hechizos" */
  async function spellShow(card, pi) {
    if (!fxOn()) return;
    const a = $("#app").getBoundingClientRect(), big = cardEl(card, { big: true, hideCredit: true });
    const e = spawn("spellbig", big, a.width / 2, a.height * 0.4); e.style.width = "170px";
    { const v = VX(); if (v) { v.spell(a.width / 2, a.height * 0.4, card.type === "talisman" ? "estelar" : "academia"); camShake(4, 250); } }
    await anim(e, [{ transform: "scale(.3) rotate(-8deg)", opacity: 0 }, { transform: "scale(1.12) rotate(2deg)", opacity: 1, offset: .3 }, { transform: "scale(1) rotate(0)", opacity: 1, offset: .85 }, { transform: "scale(1.02)", opacity: 1 }], { duration: 1150 });
    const tgt = document.querySelector(`#sanct .sps.${pi === 0 ? "me" : "foe"} .mini:last-child`) || $("#sanct");
    if (tgt) {
      const r = rel(tgt), er = rel(e);
      await anim(e, [{ transform: "scale(1.02)", opacity: 1 }, { transform: `translate(${r.cx - er.cx}px, ${r.cy - er.cy}px) scale(.16)`, opacity: .3 }], { duration: 480, easing: "ease-in" });
    }
    e.remove();
  }
  async function bigFlash(emoji, caption) {
    if (!fxOn()) return;
    const a = $("#app").getBoundingClientRect();
    const e = spawn("flash", [h("div", { class: "fe" }, emoji), caption ? h("div", { class: "fc" }, caption) : null], a.width / 2, a.height * 0.42);
    { const v = VX(); if (v) v.puffs(a.width / 2, a.height * 0.42 + 30, { tex: "smoke", n: 8, w: 110, up: 1.2, size: 1.2, alpha: .5 }); }
    await anim(e, [{ transform: "scale(.3)", opacity: 0 }, { transform: "scale(1.25)", opacity: 1, offset: .35 }, { transform: "scale(1)", opacity: 1, offset: .75 }, { transform: "scale(1.1)", opacity: 0 }], { duration: 950 });
    e.remove();
  }
  async function banner(text, sub) {
    if (RM || !G || G.skip) return;
    if (/^(Tu turno|Turno del rival)$/.test(text)) SFX.play("turn");
    const a = $("#app").getBoundingClientRect();
    const e = spawn("banner", [h("div", { class: "bt" }, text), sub ? h("div", { class: "bs" }, sub) : null], a.width / 2, a.height * 0.3);
    { const v = VX(); if (v) { const pk = /rival|atacar/i.test(text) ? "sangre" : "academia"; v.flare(a.width / 2, a.height * 0.3, { pal: pk, r: 130, life: .5, a: .7 });
      v.sparks(a.width / 2, a.height * 0.3, { pal: pk, n: 14, speed: 420, angle: 0, spread: .35, gravity: 0, life: .7 }); v.sparks(a.width / 2, a.height * 0.3, { pal: pk, n: 14, speed: 420, angle: Math.PI, spread: .35, gravity: 0, life: .7 }); } }
    await anim(e, [{ transform: "scale(.5)", opacity: 0 }, { transform: "scale(1.05)", opacity: 1, offset: .22 }, { transform: "scale(1)", opacity: 1, offset: .8 }, { transform: "scale(1.15)", opacity: 0 }], { duration: 1000 });
    e.remove();
  }
  function bubble(el, text, cls) {
    if (!el || !fxOn()) return;
    const r = rel(el), e = spawn("bubble " + cls, text, r.cx, r.y - 6);
    anim(e, [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1, offset: .2 }, { transform: "scale(1)", opacity: 1, offset: .85 }, { transform: "scale(1)", opacity: 0 }], { duration: 1300 }).then(() => e.remove());
  }
  function confetti(win) {
    if (RM) return;
    const l = fxLayer(), A = $("#app").getBoundingClientRect(), cols = ["#ffd24a", "#ff5c6c", "#3ddc84", "#5b8cff", "#c28bff", "#ffffff"];
    for (let i = 0; i < (win ? 56 : 40); i++) {
      const e = h("i", { class: win ? "cfet" : "rain", style: `left:${Math.random() * 100}%;${win ? `background:${cols[i % cols.length]}` : ""}` });
      l.append(e);
      const dur = win ? 2400 + Math.random() * 1800 : 900 + Math.random() * 700;
      e.animate(win ? [{ transform: "translate(0,-30px) rotate(0)", opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 140}px,${A.height + 40}px) rotate(${Math.random() * 900}deg)`, opacity: .9 }]
        : [{ transform: "translateY(-40px)", opacity: .8 }, { transform: `translateY(${A.height + 40}px)`, opacity: .4 }],
      { duration: dur, delay: Math.random() * 900, easing: win ? "ease-in" : "linear", fill: "both" }).finished.then(() => e.remove()).catch(() => e.remove());
    }
  }

  /* ----- háptica: vibrate en Android; en iPhone (Safari 17.4+) el truco del interruptor <input switch> oculto.
   * Solo funciona dentro de un gesto del usuario; si Apple lo bloquea no pasa nada y no se muestra error. ----- */
  let hapLabel = null, hapLast = 0;
  function hapPulse() {
    try {
      if (!hapLabel) {
        hapLabel = document.createElement("label"); hapLabel.setAttribute("aria-hidden", "true");
        hapLabel.style.cssText = "position:fixed;left:-120px;top:-120px;width:44px;height:44px;opacity:.01;overflow:hidden;pointer-events:none";
        const i = document.createElement("input"); i.type = "checkbox"; i.setAttribute("switch", ""); i.tabIndex = -1; hapLabel.append(i); document.body.append(hapLabel);
      }
      hapLabel.click();
    } catch (e) { /* nada */ }
  }
  function haptic(kind) {
    try {
      if (S.vib === false || (G && G.skip)) return;
      const named = { soft: 8, light: 14, medium: 28, strong: [45, 45, 60, 45, 90] };
      const pat = typeof kind === "string" ? (named[kind] || 14) : kind;
      if (!pat) return;
      if (navigator.vibrate) { navigator.vibrate(pat); return; }
      const now = performance.now(); if (now - hapLast < 45) return; hapLast = now;
      const n = Array.isArray(pat) ? Math.min(3, Math.ceil(pat.length / 2)) : (pat >= 60 ? 2 : 1);
      hapPulse();
      for (let i = 1; i < n; i++) setTimeout(hapPulse, i * 70);
    } catch (e) { /* nada */ }
  }

  /* ----- sonidos: síntesis "física" (ruido filtrado + envolventes + reverb) o archivos en sounds/ ----- */
  /* sonidos reales (Kenney, CC0) en sounds/*.m4a; la síntesis queda de respaldo y para efectos mágicos */
  const SOUND_GROUPS = {
    pack_open: ["pack_open_1", "pack_open_2"], pack_takeout: ["pack_takeout_1", "pack_takeout_2"], card_fan: ["card_fan_1", "card_fan_2"],
    card_place: [1, 2, 3, 4].map(i => "card_place_" + i), card_slide: [1, 2, 3, 4].map(i => "card_slide_" + i), card_shove: [1, 2, 3, 4].map(i => "card_shove_" + i),
    chips: [1, 2, 3, 4].map(i => "chips_collide_" + i), chip_lay: [1, 2, 3].map(i => "chip_lay_" + i), shuffle: ["card_shuffle"],
    hit: [1, 2, 3, 4].map(i => "hit_" + i), crash: [1, 2, 3, 4].map(i => "crash_" + i), thud: [1, 2, 3, 4].map(i => "thud_" + i),
    clang: [1, 2, 3, 4].map(i => "clang_" + i), alert: ["alert_1"], turn: ["turn_1"],
    swing: [1, 2, 3].map(i => "swing_" + i), blade: [1, 2, 3].map(i => "blade_" + i), metal: [1, 2, 3].map(i => "metal_" + i), stones: [1, 2, 3, 4].map(i => "stones_" + i),
    crack: [1, 2, 3].map(i => "crack_" + i), coins: [1, 2, 3, 4].map(i => "coins_" + i), unsheathe: [1, 2, 3].map(i => "unsheathe_" + i), spell: [1, 2, 3].map(i => "spell_" + i),
    fire: ["fire_1"], fuse_start: ["fuse_start"], fuse_loop: ["fuse"], fuse_end: ["fuse_end"], drop: [1, 2, 3].map(i => "drop_" + i), heavy: [1, 2, 3].map(i => "heavy_" + i), castle: [1, 2, 3].map(i => "castle_" + i),
    win: ["win_1"], win2: ["win_2"], lose: ["lose_1"], legend: ["legend_1"], open: ["open_1"], gem: [1, 2, 3].map(i => "gem_" + i), ui: [1, 2, 3, 4].map(i => "ui_" + i) };
  const FILEMAP = { draw: "card_slide", gold: "coins", rip: "pack_open", takeout: "pack_takeout", shuffle: "shuffle", flip: "card_shove", fan: "card_fan",
    castle: ["castle", "stones"], play: ["drop", "card_place"], heavy: "heavy", win: ["win", "win2"], lose: "lose", open: "open", destroy: "crack", thud: "thud", block: "clang", hit: "hit", alert: "alert", turn: "turn",
    swing: "swing", blade: "blade", metal: "metal", unsheathe: "unsheathe", talisman: "spell", fire: "fire", fuse_start: "fuse_start", fuse_end: "fuse_end", gem: "gem", click: "ui", coin: "coins" };
  const FILEVOL = { click: .5, gold: .8, castle: .9, destroy: .85, swing: .7, blade: .85, metal: .85, stones: .9, spell: .8, gem: .85, unsheathe: .8, fire: .9, fuse_start: .8, fuse_end: .9, heavy: .8, win: 1, lose: .95, open: .6, castle: .95 };
  const SFX = (() => {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* Safari 17+ suena aunque esté en silencio */ }
    let ctx = null, master = null, verbIn = null, pink = null, final = null, voBus = null;
    function applyVol() {          // v57: S.vol = { all, sfx, voice, music } entre 0 y 1
      if (!ctx || !final) return;
      const v = volOf();
      final.gain.value = v.all; master.gain.value = .9 * v.sfx; voBus.gain.value = v.voice;
    }
    const files = {};
    let lastRevSnd = 0;
    const on = () => S.sound !== false;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const curves = {};
    function distCurve(k) {
      if (curves[k]) return curves[k];
      const c = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); }
      return (curves[k] = c);
    }
    function impulse(c, sec, decay) {
      const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
      return b;
    }
    function makePink(c, sec) {
      const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
        b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
      }
      return b;
    }
    let filesLoaded = false;
    function build() {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = 0.9;
      // v57: buses para el menú de sonido: efectos (master) y voces (voBus) van a "final" (volumen general)
      final = ctx.createGain(); voBus = ctx.createGain();
      master.connect(final); voBus.connect(final); final.connect(comp); comp.connect(ctx.destination);
      applyVol();
      verbIn = ctx.createGain(); const conv = ctx.createConvolver(); conv.buffer = impulse(ctx, 1.9, 2.8);
      const wet = ctx.createGain(); wet.gain.value = .55; verbIn.connect(conv); conv.connect(wet); wet.connect(master);
      pink = makePink(ctx, 3);
      return ctx;
    }
    function ensure() {
      if (ctx && ctx.state === "closed") ctx = null;      // iOS puede cerrarlo: se arma uno nuevo con sus nodos
      if (ctx) return ctx;
      try { build(); if (ctx && !filesLoaded) { filesLoaded = true; loadFiles(); } } catch (e) { ctx = null; }
      return ctx;
    }
    async function loadOne(n) {
      try { const c = ctx; const r = await fetch(`sounds/${n}.m4a`); if (!r.ok) return false; const ab = await r.arrayBuffer(); files[n] = await new Promise((ok, no) => c.decodeAudioData(ab, ok, no)); return true; } catch (e) { return false; }
    }
    function loadFiles() { Object.values(SOUND_GROUPS).flat().forEach(n => { if (!files[n]) loadOne(n); }); }
    function unlock(c) {      // buffer silencioso de 1 muestra: "desbloquea" el audio en iOS con el primer toque
      if (c._unlocked) return; c._unlocked = true;
      try { const bf = c.createBuffer(1, 1, 22050), src = c.createBufferSource(); src.buffer = bf; src.connect(c.destination); src.start(0); } catch (e) { /* nada */ }
    }
    function remake() { try { if (ctx && ctx.close) ctx.close().catch(() => { }); } catch (e) { /* nada */ } ctx = null; const c = ensure(); if (c) { unlock(c); c.resume && c.resume().catch(() => { }); } }
    function resume() {
      const c = ensure(); if (!c) return;
      unlock(c);
      if (c.state === "running") {
        /* iOS a veces deja el contexto "running" pero mudo (tras una interrupción o volver de segundo plano):
           si el reloj de audio no avanza mientras el tiempo real sí, se rehace el contexto */
        const now = performance.now();
        if (c._wt && now - c._wt > 600 && c.currentTime - c._ct < 0.05) { c._wt = 0; return remake(); }
        c._wt = now; c._ct = c.currentTime; return;
      }
      let p; try { p = c.resume(); } catch (e) { return remake(); }
      if (p && p.then) p.then(() => { if (ctx === c && c.state !== "running") setTimeout(() => { if (ctx === c && c.state !== "running") remake(); }, 350); }).catch(remake);
    }
    function out(node, wet) {
      node.connect(master);
      if (wet) { const g = ctx.createGain(); g.gain.value = wet; node.connect(g); g.connect(verbIn); }
    }
    const env = (g, T, a, d, v) => { g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + a); g.gain.exponentialRampToValueAtTime(0.0001, T + a + d); };
    /* ráfaga de ruido rosa filtrado */
    function nz(o) {
      const { t = 0, dur = .1, type = "bandpass", f = 2000, f2 = null, q = 1, v = .2, a = .003, pan = 0, wet = 0, drive = 0 } = o;
      const T = ctx.currentTime + t, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = pink; fl.type = type; fl.frequency.setValueAtTime(f, T); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, T + dur); fl.Q.value = q;
      env(g, T, Math.min(a, dur * .6), dur, v);
      s.connect(fl);
      if (drive) { const w = ctx.createWaveShaper(); w.curve = distCurve(drive); fl.connect(w); w.connect(g); } else fl.connect(g);
      let last = g;
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); last = p; }
      out(last, wet);
      s.start(T, Math.random() * (pink.duration - dur - .2), dur + .2); s.stop(T + dur + .15);
    }
    /* tono con envolvente (se usa para golpes graves y parciales de campana/metal) */
    function ton(o) {
      const { t = 0, f = 440, f2 = null, dur = .2, type = "sine", v = .2, a = .004, wet = 0, drive = 0 } = o;
      const T = ctx.currentTime + t, os = ctx.createOscillator(), g = ctx.createGain();
      os.type = type; os.frequency.setValueAtTime(f, T); if (f2) os.frequency.exponentialRampToValueAtTime(Math.max(1, f2), T + dur);
      env(g, T, a, dur, v);
      if (drive) { const w = ctx.createWaveShaper(); w.curve = distCurve(drive); os.connect(w); w.connect(g); } else os.connect(g);
      out(g, wet); os.start(T); os.stop(T + dur + a + .05);
    }
    const bell = (f, t = 0, v = .12, wet = .7) => [1, 2, 2.76, 5.4, 8.93].forEach((r, i) => ton({ t, f: f * r, dur: 1.5 / (1 + i * .9), v: v * [1, .5, .35, .2, .1][i], a: .002, wet }));
    const metal = (f, t = 0, v = .1) => [1, 2.32, 3.9, 5.7].forEach((r, i) => ton({ t, f: f * r, dur: .32 / Math.sqrt(1 + i), v: v / (1 + i * .5), a: .001, type: "sine" }));
    const drum = (t = 0, v = .45) => { ton({ t, f: 130, f2: 52, dur: .38, v, a: .003, drive: 3 }); nz({ t, dur: .14, type: "lowpass", f: 400, v: v * .6, a: .002 }); };
    const grains = (n, span, o) => { for (let i = 0; i < n; i++) nz(Object.assign({}, o, { t: Math.random() * span, f: rnd(o.f, o.f2 || o.f * 1.5), f2: null, dur: rnd(.02, .06), pan: rnd(-.6, .6) })); };
    const lib = {
      click: () => { nz({ dur: .03, f: 3000, q: 1.4, v: .06 }); nz({ dur: .012, type: "highpass", f: 6500, v: .025 }); },
      draw: () => nz({ dur: .17, f: 1100, f2: 3600, q: .8, v: .13, a: .05, pan: rnd(-.2, .2) }),
      play: () => { nz({ dur: .08, type: "lowpass", f: 520, v: .4, a: .002 }); ton({ f: 150, f2: 62, dur: .13, v: .3, a: .002 }); nz({ dur: .018, type: "highpass", f: 3200, v: .1 }); },
      gold: () => { [1750, 2350].forEach((f, k) => { [1, 2.76, 5.4, 8.93].forEach((r, i) => ton({ t: k * .075, f: f * r * rnd(.99, 1.01), dur: .3 / (1 + i * .7), v: .07 / (1 + i * .4), a: .001, wet: .25 })); nz({ t: k * .075, dur: .02, type: "highpass", f: 6000, v: .1 }); }); },
      talisman: () => { nz({ dur: .5, f: 700, f2: 3200, q: .7, v: .1, a: .2, wet: .3 }); bell(1568, .05, .09); bell(2093, .15, .07); grains(8, .5, { type: "highpass", f: 6000, f2: 9000, v: .05, q: .5 }); },
      alert: () => { drum(0, .45); drum(.3, .5); nz({ dur: .7, type: "lowpass", f: 120, f2: 260, v: .25, a: .4 }); },
      hit: () => { nz({ dur: .16, type: "lowpass", f: 1000, f2: 180, v: .55, drive: 5 }); ton({ f: 170, f2: 44, dur: .24, v: .5, drive: 4 }); nz({ dur: .05, type: "highpass", f: 2500, v: .14 }); },
      block: () => { metal(1100, 0, .11); nz({ dur: .05, type: "highpass", f: 3500, v: .22 }); ton({ f: 90, f2: 50, dur: .1, v: .2 }); },
      destroy: () => { nz({ dur: .6, type: "lowpass", f: 2600, f2: 140, v: .32, q: .7, a: .02 }); grains(7, .45, { type: "lowpass", f: 300, f2: 900, v: .12, q: 1 }); ton({ f: 95, f2: 38, dur: .4, v: .3, drive: 3 }); },
      castle: () => { ton({ f: 92, f2: 34, dur: .6, v: .65, drive: 5, a: .004 }); nz({ dur: .45, type: "lowpass", f: 320, f2: 70, v: .45, drive: 3 }); },
      heal: () => { bell(880, 0, .09, .8); bell(1320, .1, .07, .8); },
      rip: () => { for (let i = 0; i < 9; i++) nz({ t: i * .022 + rnd(0, .01), dur: rnd(.025, .06), f: rnd(2000, 6000), q: rnd(.8, 2), v: rnd(.12, .28), pan: rnd(-.5, .5) });
        nz({ dur: .4, type: "lowpass", f: 3200, f2: 250, v: .2, a: .01, wet: .2 }); },
      tearGrain: speed => { const s = Math.min(1, speed || .5); nz({ dur: rnd(.025, .07), f: rnd(2000, 6000), q: rnd(.8, 2.2), v: .1 + .22 * s * Math.random(), pan: rnd(-.4, .4) }); if (Math.random() < .35) nz({ dur: .02, type: "highpass", f: 7000, v: .06 }); },
      pop: () => { ton({ f: 220, f2: 70, dur: .12, v: .45, a: .002, drive: 2 }); nz({ dur: .07, type: "lowpass", f: 1800, f2: 300, v: .4, a: .001 }); nz({ dur: .04, type: "highpass", f: 4000, v: .2, a: .001 }); },
      whoosh: () => nz({ dur: .35, f: 500, f2: 2800, q: .6, v: .14, a: .12 }),
      thump: () => { ton({ f: 60, f2: 44, dur: .26, v: .55, a: .004, drive: 2 }); nz({ dur: .1, type: "lowpass", f: 200, v: .25 }); },
      rumble: d => nz({ dur: d || 1, type: "lowpass", f: 70, f2: 260, v: .4, a: (d || 1) * .85, q: .6 }),
      legendary: () => {
        ton({ f: 62, f2: 36, dur: 1.1, v: .7, drive: 4 }); nz({ dur: .5, type: "lowpass", f: 600, f2: 90, v: .5, drive: 3 });
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => bell(f, .08 + i * .09, .1, 1));
        grains(14, .9, { type: "highpass", f: 6000, f2: 10000, v: .07, q: .5, wet: .5 });
      },
      reveal: tier => {
        if (tier === "legendario") return lib.legendary();
        if (tier === "epico") { nz({ dur: .22, f: 1100, f2: 3000, q: .8, v: .1, a: .05 }); [659, 880, 1175].forEach((f, i) => bell(f, i * .08, .09)); grains(7, .5, { type: "highpass", f: 6000, f2: 9000, v: .05, q: .5, wet: .4 }); }
        else if (tier === "raro") { lib.draw(); bell(1319, .05, .08); }
        else lib.draw();
      },
      win: () => { [523, 659, 784, 1047].forEach((f, i) => bell(f, i * .14, .12, 1)); bell(1568, .6, .1, 1); grains(12, 1.2, { t: 0, type: "highpass", f: 6000, f2: 10000, v: .06, q: .5, wet: .5 }); drum(0, .3); },
      lose: () => { drum(0, .4); drum(.35, .35); nz({ dur: 1.1, type: "lowpass", f: 900, f2: 110, v: .22, a: .1, wet: .3 }); bell(311, .3, .06, 1); bell(262, .6, .06, 1); },
    };
    const pickFile = grp => { if (Array.isArray(grp)) { for (const g of grp) { const b = pickFile(g); if (b) return b; } return null; } const l = (SOUND_GROUPS[grp] || []).filter(n => files[n]); return l.length ? files[l[Math.floor(Math.random() * l.length)]] : null; };
    function playBuf(b, o = {}) {
      const s = ctx.createBufferSource(), g = ctx.createGain(), T = ctx.currentTime, v = (o.vol == null ? .9 : o.vol);
      s.buffer = b; s.playbackRate.value = o.rate || 1;
      const off = o.off || 0, dur = o.dur ? Math.min(o.dur, b.duration - off) : b.duration - off;
      if (o.dur) { g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + Math.min(.006, dur / 3)); g.gain.setValueAtTime(v, T + dur * .6); g.gain.linearRampToValueAtTime(0.0001, T + dur); }
      else g.gain.value = v;
      s.connect(g); g.connect(master); if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(verbIn); }
      s.start(T, off, dur);
    }
    /* grano de rasgado: un trocito del sonido real de abrir el sobre; más rápido el dedo = más fuerte y más agudo */
    function grain(speed) {
      const b = pickFile("pack_open"); if (!b) return false;
      const sp = Math.min(1, speed || .5), dur = rnd(.035, .09);
      playBuf(b, { off: rnd(.05, Math.max(.06, b.duration - dur - .05)), dur, rate: .85 + sp * .5 + rnd(-.05, .05), vol: .25 + .65 * sp });
      return true;
    }
    /* voces de los personajes (LoL: la frase de selección de campeón, en español latino, desde CommunityDragon) */
    const VO = new Map(); let voSrc = null, voOK = true, voEl = null;
    /* segundo camino (iPhone): un <audio> que se "desbloquea" con el primer toque y después sirve para todas las voces */
    function voPrime() {
      if (voEl) return;
      try {
        voEl = new Audio(); voEl.playsInline = true; voEl.preload = "auto";
        voEl.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
        const p = voEl.play(); if (p && p.then) p.then(() => voEl.pause()).catch(() => { });
      } catch (e) { voEl = null; }
    }
    ["pointerdown", "touchend"].forEach(ev => document.addEventListener(ev, voPrime, { once: true, passive: true }));
    function voLoad(url) {
      if (VO.has(url)) return VO.get(url);
      const c = ensure(); if (!c) return Promise.resolve(null);
      const p = fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(ab => ab ? new Promise(ok => c.decodeAudioData(ab, ok, () => ok(null))) : null).catch(() => null);
      VO.set(url, p); if (VO.size > 40) VO.delete(VO.keys().next().value);
      return p;
    }
    async function voice(urls, o = {}) {
      if (!on() || !voOK || S.voices === false) return;
      if (!ensure()) return;
      if (ctx.state !== "running") resume();
      let b = null;
      for (const u of urls) { b = await voLoad(u); if (b) break; }
      if (G && G.skip) return;
      if (!b) {          // el navegador no pudo decodificarla: se toca con <audio>
        if (!voEl) return;
        try { voEl.pause(); voEl.src = urls[0]; voEl.volume = o.vol == null ? 1 : o.vol; const p = voEl.play(); if (p && p.catch) p.catch(() => { if (urls[1]) { voEl.src = urls[1]; voEl.play().catch(() => { }); } }); } catch (e) { }
        return;
      }
      if (!ctx) return;
      try { if (voSrc) voSrc.stop(); } catch (e) { }
      const s2 = ctx.createBufferSource(), g = ctx.createGain(); s2.buffer = b; g.gain.value = o.vol == null ? 1 : o.vol;
      s2.connect(g); g.connect(voBus || master); s2.start(); voSrc = s2; s2.onended = () => { if (voSrc === s2) voSrc = null; };
      Music.duck && Music.duck(Math.min(4, b.duration + .3));
    }
    /* v57: gritos de batalla (packs de konakuma y MITSUGETSU eight): no cortan la frase de LoL y cada personaje tiene su tono */
    const BARKS = { m: { inv: 7, atk: 6, die: 5 }, f: { inv: 1, atk: 2, die: 0 } };
    let lastBark = 0;
    async function bark(g, kind, seed, o = {}) {
      if (!on() || S.voices === false) return;
      if (!o.url && (!g || !BARKS[g])) return;
      // v61: el pack femenino no trae quejidos de muerte: las mujeres usan los genéricos del pack masculino, más agudos
      const src = !o.url && g === "f" && kind === "die" && !BARKS.f.die ? "m" : g;
      const n = o.url ? 1 : BARKS[src][kind]; if (!n) return;
      const nw = performance.now(); if (nw - lastBark < 120) return; lastBark = nw;
      if (!ensure()) return; if (ctx.state !== "running") resume();
      const u = o.url || `sounds/vo/${src}_${kind}_${1 + Math.floor(Math.random() * n)}.m4a`;
      const b = await voLoad(u); if (!b || !ctx || (G && G.skip)) return;
      const h = ((seed >>> 0) % 1000) / 1000, rate = o.url ? 1 : src !== g ? 1.3 + h * .12 : g === "f" ? .94 + h * .18 : .86 + h * .24;   // tono fijo por personaje (la voz original va tal cual)
      try {
        const s2 = ctx.createBufferSource(), gn = ctx.createGain(); s2.buffer = b; s2.playbackRate.value = rate;
        gn.gain.value = o.vol == null ? .9 : o.vol; s2.connect(gn); gn.connect(voBus || master); s2.start();
      } catch (e) { }
    }
    return {
      bark, applyVol, finalNode: () => final,
      voice, voPrefetch: urls => { if (on() && S.voices !== false && ensure()) voLoad(urls[0]); },
      resume, remake, ensure, _ctx: () => ctx, _files: files,
      play(name, arg) {
        if (!on() || (G && G.skip)) return;
        try {
          if (!ensure()) return;
          if (ctx.state !== "running") resume();
          if ((name === "reveal" && arg !== "legendario") || name === "flip") { const nw = performance.now(); if (nw - lastRevSnd < 70) return; lastRevSnd = nw; }      // tope: 1 cada 70 ms
          if (name === "tearGrain") { grain(arg); return; }                 // sin archivo, silencio (nada de síntesis)
          if (name === "pop" || name === "thump" || name === "rumble") return;      // antes sintetizados: ahora solo archivos
          if (name === "rip") { const b = pickFile("pack_open"); if (b) playBuf(b, { vol: .95 }); return; }
          if (name === "reveal") {
            const b = arg === "legendario" ? pickFile(["legend", "gem"]) : arg === "comun" ? pickFile(["card_slide", "card_place"]) : pickFile("gem");
            if (b) playBuf(b, { vol: arg === "comun" ? .7 : .85 });
            return;
          }
          if (name === "flip") { const b = pickFile(["card_slide", "card_place"]); if (b) playBuf(b, { vol: .7 }); return; }
          if (name === "gemdeep") { const b = pickFile(["legend", "gem"]); if (b) playBuf(b, { vol: 1, rate: .9, wet: .4 }); return; }
          if (FILEMAP[name]) {
            const b = pickFile(FILEMAP[name]);
            if (b) { playBuf(b, { vol: FILEVOL[name] || .9, rate: name === "gold" || name === "click" ? rnd(.95, 1.08) : rnd(.97, 1.03) }); if (name === "block") { const hv = pickFile("heavy"); if (hv) playBuf(hv, { vol: .6 }); } return; }
          }
          if (lib[name]) lib[name](arg);
        } catch (e) { /* sin audio */ }
      },
      /* sonido en bucle (la mecha): devuelve un "stop"; sin archivo no suena nada (nunca síntesis) */
      loop(name) {
        const noop = () => { };
        try {
          if (!on() || !ensure()) return noop;
          const b = pickFile(name === "fuse" ? "fuse_loop" : name); if (!b) return noop;
          if (ctx.state !== "running") resume();
          const src = ctx.createBufferSource(), g = ctx.createGain(), T = ctx.currentTime;
          src.buffer = b; src.loop = true; g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(.55, T + .15);
          src.connect(g); g.connect(master); src.start(T);
          let stopped = false;
          return () => { if (stopped) return; stopped = true; try { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + .12); src.stop(t + .15); } catch (e) { /* nada */ } };
        } catch (e) { return noop; }
      },
      vibrate: haptic,
    };
  })();
  ["touchstart", "touchend", "keydown"].forEach(ev => document.addEventListener(ev, () => SFX.resume(), { capture: true, passive: true }));
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 1500) SFX.remake(); else SFX.resume();   // otra app (WhatsApp, reels) le quita el audio: al volver se rehace
    hiddenAt = 0;
  });
  window.addEventListener("pageshow", () => SFX.resume());
  window.addEventListener("focus", () => SFX.resume());
  document.addEventListener("pointerdown", e => {
    SFX.resume();
    const t = e.target.closest && e.target.closest("button");
    if (t && !t.closest(".hc")) SFX.play("click");
    const rb = e.target.closest && e.target.closest(".btn, .bigbtn, .plaque, .chip, #nav button");
    if (rb && !RM) {
      const r = rb.getBoundingClientRect(), d = Math.max(r.width, r.height) * 1.6;
      const rp = h("span", { class: "ripple", style: `left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px;width:${d}px;height:${d}px` });
      rb.append(rp); setTimeout(() => rp.remove(), 650);
    }
  }, true);
  /* ----- música de fondo (Scott Buckley, CC-BY 4.0): menús, partida y jefes, con fundidos ----- */
  const Music = (() => {
    const TRACKS = { menu: "music/menu.m4a", battle: "music/battle.m4a", boss: "music/boss.m4a" };
    const VOL = { menu: .32, battle: .38, boss: .42 };
    let cur = null, el = null, want = null;
    const on = () => S.music !== false && S.sound !== false;
    function fade(a, to, ms, done) {
      const from = a.volume, t0 = performance.now();
      clearInterval(a._f); a._f = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
        if (k >= 1) { clearInterval(a._f); done && done(); }
      }, 40);
    }
    function pick() {
      if (UI.screen === "game") return G && G.info && G.info.boss ? "boss" : "battle";
      return UI.screen === "welcome" ? null : "menu";
    }
    function sync() {
      want = on() && !document.hidden ? pick() : null;
      if (want === cur && (!el || !el.paused || !want)) return;
      if (el && want !== cur) { const old = el; fade(old, 0, 900, () => { old.pause(); old.src = ""; }); el = null; }
      cur = want;
      if (!want) return;
      if (el && el._ctx && el._ctx !== SFX._ctx()) { try { el.pause(); } catch (e) { } el = null; }     // el audio del iPhone se rearmó: la música va con el nuevo
      if (!el) { el = new Audio(TRACKS[want]); el.loop = true; el.preload = "auto"; el.volume = 0; el.playsInline = true; route(el); }
      const a = el, p = a.play(); if (p && p.catch) p.catch(() => { });
      fade(a, lvl(want), 1400);
    }
    /* v57: volumen de la música. En iPhone <audio>.volume no hace nada: la música pasa por Web Audio con su propia ganancia */
    function route(a) {
      try {
        const c = SFX.ensure && SFX.ensure(), fin = SFX.finalNode && SFX.finalNode();
        if (!c || !fin || !c.createMediaElementSource) return;
        const src = c.createMediaElementSource(a), g = c.createGain(); src.connect(g); g.connect(fin);
        a._g = g; a._ctx = c; applyGain(a); if (c.state !== "running" && SFX.resume) SFX.resume();
      } catch (e) { }
    }
    function applyGain(a) { if (a && a._g) a._g.gain.value = (VOL[cur] || .35) * volOf().music; }
    function lvl(k) { return el && el._g ? 1 : VOL[k] * volOf().music * volOf().all; }      // con ganancia propia el elemento va a 1 y manda la ganancia
    function setVol() { if (!el || !cur) return; if (el._g) { applyGain(el); el.volume = 1; } else el.volume = Math.max(0, Math.min(1, lvl(cur))); }
    function duck(sec) {        // baja la música mientras habla un personaje
      const a = el, k = cur; if (!a || !k) return;
      fade(a, lvl(k) * .35, 200, () => setTimeout(() => { if (el === a) fade(a, lvl(k), 700); }, sec * 1000));
    }
    return { sync, duck, setVol };
  })();
  ["pointerdown", "touchend", "keydown"].forEach(ev => document.addEventListener(ev, () => Music.sync(), { passive: true }));
  document.addEventListener("visibilitychange", () => Music.sync());
  /* v57: menú de sonido: volumen general, música, efectos y voces (0-100) */
  function soundMixer() {
    const v = volOf();
    const rows = [["all", "🔊 General"], ["music", "♪ Música"], ["sfx", "💥 Efectos"], ["voice", "🗣️ Voces"]];
    let tTest = 0;
    return h("div", { class: "mixer" }, h("div", { class: "mix-t" }, "Volumen"),
      rows.map(([k, t]) => {
        const out = h("b", { class: "mix-v" }, Math.round(v[k] * 100) + "%");
        const inp = h("input", { type: "range", min: 0, max: 100, step: 5, value: Math.round(v[k] * 100), "aria-label": t,
          oninput: e => { S.vol = Object.assign({}, S.vol || {}, { [k]: Number(e.target.value) / 100 }); out.textContent = e.target.value + "%"; SFX.applyVol(); Music.setVol();
            const nw = performance.now(); if (nw - tTest > 350) { tTest = nw; if (k === "sfx" || k === "all") SFX.play("click"); if (k === "voice") SFX.bark("m", "inv", 7, {}); } },
          onchange: () => save() });
        return h("label", { class: "mix-row" }, h("span", { class: "mix-n" }, t), inp, out);
      }),
      h("small", { class: "mix-hint" }, "Las voces de LoL son las originales del juego; las demás cartas gritan al bajar, atacar y caer."));
  }
  function toggleMusic() { S.music = S.music === false; save(); Music.sync(); render(); }
  function toggleSound() { S.sound = S.sound === false; save(); Music.sync(); if (S.sound) SFX.play("click"); if (UI.screen === "game" && G) renderGame(); else render(); }
  function cycleSpeed() { const ks = Object.keys(SPEED); S.speed = ks[(ks.indexOf(S.speed) + 1) % ks.length]; save(); toast("Velocidad: " + SPEED_NAME[S.speed]); if (UI.screen === "game" && G) renderGame(); else render(); }

  /* ----- partida ----- */
  function startGame(kind, floor) {
    PROPST.n = {}; PROPST.seq = [];
    const chk = deckCheck();
    if (!chk.ok) { toast("Tu mazo no está listo: " + chk.errors[0]); return go("deck"); }
    const td = E.towerDeck(floor, K.offlineAlly, kind === "practice" ? Math.floor(Math.random() * 1e9) : undefined);
    const info = td.info;
    ensureSlots();
    const g = E.newGame(chk.deck, td.deck, { names: [S.player || "Tú", info.boss ? "Jefe" : "Rival"], ai: [false, true], aiLevel: [1, info.aiLevel], banners: [S.deckSlots[S.slot].banner || null, null] });
    VO_SAID.clear(); try { window.VFX && VFX.preload(); } catch (e) { }
    G = { g, kind, floor, info, mode: "main", sel: new Set(), pending: null, blocks: {}, view: null, busy: false, ticker: "", rewarded: null, handScroll: 0,
      spells: { 0: [], 1: [] }, skip: false, skipFns: new Set(), logShown: null, rivalStart: null, plan: null, own: false, sheetShown: false };
    SFX.play("shuffle");
    Fuse.start();
    UI.screen = "game"; closeModal(true); render();
    $("#fx") && $("#fx").replaceChildren();
    renderGame();
    const go2 = () => {
      if (g.active === 1) { G.rivalStart = 0; banner("Turno del rival"); runBurst(() => E.aiTurn(g, 1)); }
      else { setTicker(); banner("Tu turno"); }
    };
    if (info.theme && info.boss) toast(`${info.zone.emoji} El jefe juega un mazo ${themeName(info.theme)}`);
    if (g.players[0].banner && !(S.seen || {}).banner) { S.seen = Object.assign(S.seen || {}, { banner: 1 }); save(); toast("🚩 ¡Nuevo! Tu mazo juega con Estandarte: tócalo junto a tu nombre para leerlo"); }
    mulliganPrompt(go2);
  }
  function bannerSheet(B, pi) {
    openOverlay(h("div", { class: "sheet", style: "max-width:360px", "data-noicon": "" },
      h("h3", null, `🚩 Estandarte ${pi === 0 ? "de tu mazo" : "del rival"}`), h("div", { class: "banner-big" }, B.emoji + " " + B.name + (B.sub ? " · " + B.sub : "")),
      h("p", null, B.text), h("p", { class: "sub" }, "Está activo toda la partida. Lo eliges en la pantalla Mazo entre los que tu mazo cumple."),
      h("button", { class: "btn gold block", onclick: e => e.currentTarget.closest(".overlay").remove() }, "Entendido")));
  }
  function themeName(k) { return k === "alomancia" ? "de Alomancia" : C.ARCHETYPES[k] ? C.ARCHETYPES[k].name : k; }
  function mulliganPrompt(next) {     // Mulligan: tocas las cartas que no quieres y solo esas se cambian (una vez)
    const g = G.g, sel = new Set();
    let rowEl, btn;
    const upd = () => { btn.disabled = !sel.size; btn.textContent = sel.size ? `🔄 Cambiar ${sel.size} carta${sel.size > 1 ? "s" : ""}` : "Toca las que quieras cambiar"; };
    const row = () => h("div", { class: "mull-hand" }, g.players[0].hand.map(x => {
      const el = h("div", { class: "mull-c", "data-iid": x.iid }, cardEl(x.card, { compact: true }), h("i", { class: "mull-x" }, "✖"));
      el.addEventListener("click", () => { if (g.players[0].mulled) return; sel.has(x.iid) ? sel.delete(x.iid) : sel.add(x.iid); el.classList.toggle("out", sel.has(x.iid)); SFX.play("click"); upd(); });
      return el;
    }));
    rowEl = row();
    const done = () => { ov.remove(); renderGame(); next(); };
    btn = h("button", { class: "btn ghost grow", id: "btn-mull", disabled: true, onclick: () => {
      const r = E.mulligan(g, 0, [...sel]); if (!r.ok) return toast(r.reason);
      SFX.play("shuffle"); sel.clear(); const nr = row(); rowEl.replaceWith(nr); rowEl = nr; btn.disabled = true; btn.textContent = "Cartas cambiadas ✓";
    } }, "Toca las que quieras cambiar");
    const ov = openOverlay(h("div", { class: "sheet center mull", "data-noicon": "" },
      h("h3", null, "Tu mano inicial"), h("p", { class: "sub" }, "Toca las cartas que no quieres: vuelven al castillo y robas otras. Cada oro que cambies se reemplaza por una carta que no es oro. Solo una vez."), rowEl,
      h("div", { class: "row", style: "gap:10px;margin-top:12px" }, btn, h("button", { class: "btn gold grow", id: "btn-keep", onclick: done }, "¡A jugar!"))));
    ov.dataset.sticky = "1";
  }

  const liveView = () => G.view || G.g;
  function setTicker(text) {
    const g = G.g;
    if (text) { G.ticker = text; return; }
    if (g.phase === "over") G.ticker = "Fin de la partida";
    else if (G.mode === "target") G.ticker = `🎯 Elige el objetivo para ${G.pending.card.name}`;
    else if (G.mode === "attack") G.ticker = `⚔️ Elige los atacantes (${G.sel.size} elegido${G.sel.size === 1 ? "" : "s"}) y confirma`;
    else if (G.mode === "block") G.ticker = "🛡️ ¡Te atacan! Elige cómo bloquear";
    else if (g.active === 0) {
      const p = g.players[0];
      G.ticker = !p.playedGold && p.hand.some(x => x.card.type === "oro") ? "Tu turno · baja un oro 🪙 y juega tus cartas" : "Tu turno · juega cartas, ataca o termina el turno";
    }
  }
  function tickerSet(t) { G.ticker = t; const el = $("#ticker"); if (el) { el.textContent = t; } }

  function wait(ms) {
    if (!G || G.skip) return Promise.resolve();
    return new Promise(res => {
      let t; const done = () => { clearTimeout(t); if (G) G.skipFns.delete(done); res(); };
      t = setTimeout(done, ms * mult()); G.skipFns.add(done);
    });
  }
  function skipAnim() { if (!G) return; G.skip = true; if (window.VFX) window.VFX.clear(); for (const f of [...G.skipFns]) f(); }
  /* tras una muerte: las cartas que quedan se deslizan a su nuevo lugar (FLIP: se mide antes y después y se anima
     solo con transform, que va en la tarjeta gráfica y se ve fluido a 60 o 120 Hz) */
  function showViewFlip(v, n) {
    const before = new Map();
    if (fxOn()) for (const el of document.querySelectorAll("#view .board .card[data-iid]")) { const r = el.getBoundingClientRect(); before.set(el.dataset.iid, r); }
    showView(v, n);
    if (!before.size) return;
    for (const el of document.querySelectorAll("#view .board .card[data-iid]")) {
      const r0 = before.get(el.dataset.iid); if (!r0) continue;
      const r = el.getBoundingClientRect(), dx = r0.left - r.left, dy = r0.top - r.top;
      if (Math.abs(dx) < 3) continue;          // v55: si solo cambió el alto de la mesa (texto del aviso), no se anima: se veía que iban y volvían
      anim(el, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: "translate(0,0)" }], { duration: 340, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  }
  function showView(v, n) {
    G.view = v; if (n != null) G.logShown = n;
    if (!G.skip) renderGame(true);
  }
  const boardEl = iid => document.querySelector(`#view .board .card[data-iid="${iid}"]`);
  const castleEl = pi => document.querySelector(`#view [data-castle="${pi}"]`);
  const cemEl = pi => document.querySelector(`#view [data-cem="${pi}"]`);
  function findAllyByName(view, name) {
    for (const pi of [0, 1]) { const a = view.players[pi].allies.find(x => x.card.name === name); if (a) return { pi, a }; }
    return null;
  }

  /* Plan de combate: qué atacante choca contra qué bloqueador (mismo orden que usa el motor). */
  function buildPlan(g, atkSide, blocks) {
    const di = other(atkSide), A = g.players[atkSide], D = g.players[di], used = new Set(), items = [];
    for (const id of g.attack.attackers) {
      const att = A.allies.find(a => a.inst.iid === id); if (!att) continue;
      const as = E.strength(g, atkSide, att, "atk"), bId = blocks[id];
      const blk = (!E.unblockable(att, g, atkSide) && bId != null && !used.has(bId)) ? D.allies.find(a => a.inst.iid === bId) : null;
      if (blk) used.add(bId);
      items.push({ att, blk, as, bs: blk ? E.strength(g, di, blk, "blk") : 0, atkSide });
    }
    return { atkSide, items };
  }

  /* color de los efectos según la carta: primero su arquetipo (dragón = fuego, hielo, relámpago...), si no su rol */
  function palOf(card) {
    if (!card) return "dano";
    const ar = C.archetypesOf ? C.archetypesOf(card) : [];
    return ar[0] || card.role || "dano";
  }
  const VX = () => (window.VFX && fxOn()) ? window.VFX : null;
  const camShake = (p, ms) => { const v = VX(); if (v) v.shake($("#view"), p, ms); };
  /* muerte: la carta tiembla, se pone blanca y se quiebra en trozos de su propia imagen que arden */
  async function destroyEl(el, pi, card, banish, fromHit) {
    if (!el) return;
    if (card) { const ld = lolDie(card); SFX.bark(cardGender(card), "die", seedOf(card), { vol: ld ? .9 : .8, url: ld }); }       // v57: quejido al caer · v61: LoL, su frase de muerte del juego; el resto, los genéricos
    SFX.play(banish ? "blade" : "destroy");
    if (!fromHit) await anim(el, [{ transform: "translate(0,0) rotate(0)" }, { transform: "translate(-3px,1px) rotate(-2deg)", offset: .3 }, { transform: "translate(3px,-1px) rotate(2deg)", offset: .65 }, { transform: "translate(0,0) rotate(0)" }], { duration: banish ? 120 : 220, easing: "linear" });
    const v = VX();
    let live = false;
    if (v) { try { live = !banish; v.death(el, { banish, live }); } catch (e) { console.warn(e); live = false; } camShake(banish ? 7 : 4, 240); if (!banish) SFX.play("fire"); }
    if (!live) el.style.visibility = "hidden";          // v55: al quemarse, la carta real se va consumiendo (antes se escondía y aparecía un dibujo sin marco)
    await wait(banish ? 420 : 760);
    el.style.visibility = "hidden";
  }

  /* Un choque: atacante contra bloqueador (o golpe directo al castillo). */
  async function clash(it, view, acc, post, deaths, logs, parsed, specials = []) {
    const GG = G, di = other(it.atkSide);
    const as = parsed ? parsed.as : it.as, bs = parsed ? parsed.bs : it.bs;
    const attName = it.att.card.name, blkName = it.blk ? it.blk.card.name : null;
    const early = {};
    tickerSet(it.blk ? `⚔️ ${attName} (${as}) contra 🛡️ ${blkName} (${bs})` : `⚔️ ${attName} (${as}) ataca directo al castillo`);
    showView(adjust(view, di, acc), logs.first);
    if (G.skip) return;
    const A = boardEl(it.att.inst.iid), B = it.blk ? boardEl(it.blk.inst.iid) : null;
    bubble(A, `⚔️ ${as}`, "atk"); if (B) bubble(B, `🛡️ ${bs}`, "blk");
    await wait(600); if (G !== GG || G.skip) return;
    for (const t of specials.filter(x => /Espíritu de protagonista|Corazón de Hielo/.test(x))) {     // cartel corto sobre la carta
      const el = t.includes(attName) ? A : B || A; if (el) callout(el, t.split(":")[0]);
    }
    if (specials.some(x => /Espíritu de protagonista|Corazón de Hielo/.test(x))) { SFX.play("talisman"); await wait(900); if (G !== GG || G.skip) return; }
    const T = B || castleEl(di);
    if (A && T) {
      const ar = rel(A), tr = rel(T), f = B ? .74 : .86, dx = (tr.cx - ar.cx) * f, dy = (tr.cy - ar.cy) * f;
      const dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, pk = palOf(it.att.card), v = VX(), m = mult();
      A.style.zIndex = 10;
      SFX.bark(cardGender(it.att.card), "atk", seedOf(it.att.card), { vol: .85, url: it.att.card.source === "gi" ? `sounds/gi/${it.att.card.id - 7000000}_atk.m4a` : lolAtk(it.att.card) });      // v57: grito al atacar (Genshin: su habilidad, en japonés · v61: LoL, su frase de ataque del juego)
      const zA = A.closest(".zone"); if (zA) { zA.style.zIndex = 6; setTimeout(() => { zA.style.zIndex = ""; }, 1600); }   // la embestida pasa por encima de la mesa rival
      /* v63: un solo movimiento continuo de ida y vuelta (el usuario: "se ve entrecortada o como con rebote").
         Antes eran 3 animaciones separadas que soltaban y volvían a tomar la carta entre cada una (saltos de cuadros)
         y la vuelta rebotaba (curva que se pasaba). Ahora: carga → embestida → golpe → vuelta suave, todo en una. */
      const rot = ux > 0 ? -6 : 6, back = `translate(${-ux * 16}px,${-uy * 16}px) scale(1.12) rotate(${rot}deg)`, hit = `translate(${dx}px,${dy}px) scale(1.18) rotate(0deg)`;
      const T1 = 260 * m, T2 = 210 * m, T3 = 90 * m, T4 = 440 * m, TT = T1 + T2 + T3 + T4;
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      A.style.willChange = "transform"; A.classList.add("charging");
      let run = null;
      if (fxOn() && A.animate) try {
        run = A.animate([
          { transform: "translate(0px,0px) scale(1) rotate(0deg)", easing: "cubic-bezier(.3,0,.4,1)" },
          { offset: T1 / TT, transform: back, easing: "cubic-bezier(.45,0,.7,.85)" },
          { offset: (T1 + T2) / TT, transform: hit, easing: "ease-out" },
          { offset: (T1 + T2 + T3) / TT, transform: `translate(${dx * .96}px,${dy * .96}px) scale(1.16) rotate(0deg)`, easing: "cubic-bezier(.25,.75,.35,1)" },
          { transform: "translate(0px,0px) scale(1) rotate(0deg)" }], { duration: TT });
      } catch (e) { run = null; }
      const cancel = () => { try { run && run.cancel(); } catch (e) { } };
      if (G.skipFns) G.skipFns.add(cancel);
      const done = () => { A.classList.remove("charging"); A.style.willChange = ""; if (G && G.skipFns) G.skipFns.delete(cancel); };
      await sleep(T1);
      if (G !== GG || G.skip) { cancel(); done(); return; }
      // embestida rápida con estela de luz
      SFX.play("swing");
      const stop = v ? v.trail(A, { pal: pk, from: { x: ar.cx - ux * 16, y: ar.cy - uy * 16 }, to: { x: ar.cx + dx, y: ar.cy + dy }, dur: T2, w: ar.w, h: ar.h }) : () => { };
      await sleep(T2);
      stop();
      if (G !== GG || G.skip) { cancel(); done(); return; }
      // impacto: tajo, chispas, onda, temblor
      const ix = B ? ar.cx + dx + ux * ar.w * .25 : tr.cx, iy = B ? ar.cy + dy + uy * ar.h * .3 : tr.cy;
      if (B) {
        SFX.play(it.blk.card.role === "tanque" || it.blk.card.abil.includes("guardian") ? "metal" : "blade"); SFX.play("heavy");
        if (v) { v.impact(ix, iy, { pal: pk, power: as, angle: Math.atan2(uy, ux) }); v.screenFlash("#fff", .18, 140); }
        camShake(Math.min(16, 5 + as * 1.3), 360);
        anim(B, [{ transform: "translate(0,0) rotate(0)" }, { transform: `translate(${ux * 14}px,${uy * 14}px) rotate(${ux > 0 ? 5 : -5}deg)`, offset: .2 },
          { transform: `translate(${ux * 6}px,${uy * 6}px) rotate(${ux > 0 ? -2 : 2}deg)`, offset: .55 }, { transform: "translate(0,0) rotate(0)" }], { duration: 460, easing: "ease-out" });
      } else {
        SFX.play("castle"); haptic(di === 0 ? 70 : 0);
        if (v) { v.castleHit(ix, iy, { power: as }); if (di === 0) v.vignette(); else v.screenFlash("#ffb070", .2, 180); }
        camShake(Math.min(20, 7 + as * 1.6), 480); T.classList.add("hit"); floatText(`−${as}`, T, "dmg");
      }
      await sleep(T3);          // golpe sostenido un instante
      // v56: el que muere empieza a quemarse en el mismo golpe
      if (B && deaths.includes(blkName)) early.b = destroyEl(B, di, it.blk.card, false, true);
      A.classList.remove("charging");
      // vuelve a su lugar suave, sin rebote
      if (run) await run.finished.catch(() => { }); else await sleep(T4);
      done();
    } else await wait(400);
    if (G !== GG || G.skip) return;
    if (!it.blk) { tickerSet(`💥 Golpe directo: −${as} al castillo`); showView(adjust(view, di, acc + as)); await wait(500); return; }
    const aDie = deaths.includes(attName), bDie = deaths.includes(blkName);
    tickerSet(aDie && bDie ? `🤝 Empate: caen ${attName} y ${blkName}` : bDie ? `💀 ${attName} (${as}) destruye a ${blkName} (${bs})`
      : aDie ? `💀 ${blkName} (${bs}) destruye a ${attName} (${as})` : "Nadie cae");
    if (bDie && !aDie && it.att.card.tier !== "legendario") sayLine(it.att.card, "leg", "k" + (it.att.inst && it.att.inst.iid), { vol: .95 });
    else if (aDie && !bDie && it.blk && it.blk.card.tier !== "legendario") sayLine(it.blk.card, "leg", "k" + (it.blk.inst && it.blk.inst.iid), { vol: .95 });
    await Promise.all([aDie ? destroyEl(A, it.atkSide, it.att.card) : null, bDie ? (early.b || destroyEl(B, di, it.blk.card)) : null]);
    if (G !== GG) return;
    if (aDie || bDie) showViewFlip(adjust(post || view, di, acc), logs.last); else showView(adjust(post || view, di, acc), logs.last);
    if (!G.skip) { if (aDie) pulse(cemEl(it.atkSide)); if (bDie) pulse(cemEl(di)); }
    await wait(500);
  }
  function adjust(v, di, n) {     // castillo con los golpes directos ya mostrados (el motor aplica el total al final)
    if (!n) return v;
    const players = v.players.slice(), p = Object.assign({}, players[di]);
    p.castle = new Array(Math.max(0, players[di].castle.length - n)); players[di] = p;
    return Object.assign({}, v, { players });
  }
  async function combat(frames, i, plan, startView) {
    const GG = G, di = other(plan.atkSide), ownWas = G.own;
    G.own = false;          // los combates se ven a velocidad normal aunque el ataque sea tuyo (es lo más vistoso del juego)
    try { return await combatRun(frames, i, plan, startView, GG, di); } finally { if (G === GG) G.own = ownWas; }
  }
  async function combatRun(frames, i, plan, startView, GG, di) {
    let cur = startView, acc = 0;
    for (const it of plan.items) {
      if (G !== GG) return i;
      let post = null, deaths = [], parsed = null, first = null, last = null; const specials = [];
      if (it.blk) {
        while (i < frames.length && !(frames[i].kind === "log" && frames[i].text.includes("bloquea a"))) { if (frames[i].kind === "log" && /Espíritu de protagonista/.test(frames[i].text)) specials.push(frames[i].text); i++; }
        if (i >= frames.length) break;
        const f = frames[i++]; first = last = f.logN; post = f.view;
        const m = f.text.match(/\((\d+)\) bloquea a .+ \((\d+)\)$/); if (m) parsed = { bs: +m[1], as: +m[2] };
        while (i < frames.length && frames[i].kind === "log" && (frames[i].text.startsWith("☠️") || /^(❄️|⚡|🕳️)/.test(frames[i].text))) {
          const d = frames[i++]; if (d.text.startsWith("☠️")) deaths.push(d.text.replace(/^☠️ /, "").replace(/ va al cementerio$/, "")); else specials.push(d.text);
          post = d.view; last = d.logN;
        }
      }
      await clash(it, cur, acc, post, deaths, { first, last }, parsed, specials);
      if (post) cur = post; else acc += it.as;
    }
    let dmgFrame = null, wall = null, lastView = cur, lastN = null;
    while (i < frames.length && frames[i].kind === "log") {
      const t = frames[i].text;
      if (/^🧱/.test(t) && !wall) wall = frames[i];
      else if (/^💥/.test(t) && !dmgFrame) dmgFrame = frames[i];
      else if (/^🛡️/.test(t) && t.includes("no recibe")) dmgFrame = frames[i];
      else break;
      lastView = frames[i].view; lastN = frames[i].logN; i++;
    }
    if (wall) { tickerSet(wall.text); }
    showView(lastView, lastN);
    if (dmgFrame && /^💥/.test(dmgFrame.text)) {
      const n = +(dmgFrame.text.match(/bota (\d+)/) || [0, 0])[1];
      if (fxOn()) {
        SFX.play("castle"); haptic(di === 0 ? 120 : 0);
        const c = castleEl(di); if (c) { c.classList.add("hit"); shake(c); if (!acc) { floatText(`−${n}`, c, "dmg"); const v = VX(), r = rel(c); if (v) { v.castleHit(r.cx, r.cy, { power: n }); if (di === 0) v.vignette(); } camShake(Math.min(20, 6 + n * 1.5), 480); } }
      }
      await wait(800);
    } else if (dmgFrame) { tickerSet("🛡️ Sin daño al castillo"); await wait(600); }
    return i;
  }

  /* Reproduce, con pausas, lo que hizo el motor en una llamada. */
  async function playFrames(frames, baseView) {
    const GG = G; let i = 0;
    if (G.plan && G.plan.begin) i = await combat(frames, 0, G.plan, baseView);
    while (i < frames.length) {
      if (G !== GG) return;
      const f = frames[i++], v = f.view, pv = G.view || baseView;
      if (f.kind === "final") { showView(v, f.logN); break; }
      if (f.kind === "draw") {
        showView(v, f.logN);
        if (fxOn()) { SFX.play("draw"); fxDraw(f.pi, pv, v); }
        await wait(480); continue;
      }
      const t = f.text; tickerSet(/^──/.test(t) ? `🔔 Turno ${v.turn} · ${f.who === 0 ? "Tú" : "Rival"}` : t);
      if (/^──/.test(t)) {
        showView(v, f.logN);
        await banner(f.who === 0 ? "Tu turno" : "Turno del rival", `Turno ${v.turn}`);
        await wait(250);
      } else if (/ equipa /.test(t)) {
        showView(v, f.logN);
        const m = t.match(/ equipa (.+?) a (.+)$/), tgt = m && findAllyByName(v, m[2]);
        if (tgt && fxOn()) { SFX.play("unsheathe"); glowAt(boardEl(tgt.a.inst.iid), "#7fd0ff"); }
        await wait(1300);
      } else if (/ levanta el tótem /.test(t)) {
        showView(v, f.logN); SFX.play("play"); await wait(1300);
      } else if (/^🪙 .+ baja .+ \(reserva \d+\)/.test(t)) {
        showView(v, f.logN);
        if (fxOn()) { SFX.play("gold"); fxGold(f.who, pv); }
        await wait(1300);
      } else if (/ usa /.test(t)) {
        showView(v, f.logN);
        const m = t.match(/^(\S+) .+ usa (.+)$/);
        const tc = m && Object.values(C.OBJECTS).find(o => o.name === m[2] && o.type === "talisman");
        if (tc) { G.banishNext = tc.effect === "destierro"; G.spells[f.who === 1 ? 1 : 0].push(tc); G.spells[f.who === 1 ? 1 : 0] = G.spells[f.who === 1 ? 1 : 0].slice(-3); G.spellNew = tc; G.spellNewPi = f.who === 1 ? 1 : 0; }
        if (fxOn()) { SFX.play(m && /Asedio/.test(m[2]) ? "fire" : "talisman"); if (tc) { await spellShow(tc, f.who === 1 ? 1 : 0); showView(v, f.logN); } else await bigFlash(m ? m[1] : "✨", m ? m[2] : ""); }
        await wait(700);
      } else if (/ invoca a /.test(t)) {
        showView(v, f.logN);
        if (fxOn()) { const sm = t.match(/ invoca a (.+?) \(/), sa = sm && findAllyByName(v, sm[1]); SFX.play(sa && sa.a.card.role === "dano" ? "unsheathe" : "play"); await fxSummon(f.who, pv, v); await wait(500); }
        else await wait(1300);
      } else if (/ ataca con /.test(t)) {
        const mine = f.who === 0, n = v.attack ? v.attack.attackers.length : 1;
        tickerSet(mine ? `⚔️ ¡Atacas con ${n} aliado${n > 1 ? "s" : ""}!` : "⚔️ ¡El rival va a atacar!");
        showView(v, f.logN);
        if (fxOn()) { SFX.play("alert"); if (!mine) banner("⚔️ ¡El rival va a atacar!"); }
        await wait(mine ? 900 : 1500);
        if (G.plan && !G.plan.begin && G.plan.items.length) i = await combat(frames, i, G.plan, v);
      } else if (/^☠️/.test(t)) {
        const name = t.replace(/^☠️ /, "").replace(/ va al cementerio$/, ""), hit = findAllyByName(pv, name);
        const banish = G.banishNext; G.banishNext = false;
        if (hit && fxOn()) await destroyEl(boardEl(hit.a.inst.iid), hit.pi, hit.a.card, banish);
        showViewFlip(v, f.logN);
        if (hit && fxOn()) pulse(cemEl(hit.pi));
        await wait(600);
      } else if (/^💥/.test(t)) {
        showView(v, f.logN);
        const n = +(t.match(/bota (\d+)/) || [0, 0])[1], pi = f.who;
        if (fxOn() && pi != null) {
          SFX.play("castle"); haptic(pi === 0 ? 120 : 0);
          const c = castleEl(pi); if (c) { c.classList.add("hit"); shake(c); floatText(`−${n}`, c, "dmg"); const v = VX(), r = rel(c); if (v) { v.castleHit(r.cx, r.cy, { power: n }); if (pi === 0) v.vignette(); } camShake(Math.min(20, 6 + n * 1.5), 480); }
        }
        await wait(1100);
      } else if (/^💚/.test(t)) {
        showView(v, f.logN);
        if (fxOn()) { SFX.play("heal"); const c = castleEl(f.who); floatText("💚", c, "heal"); const v = VX(); if (v && c) { const r = rel(c); v.heal(r.cx, r.cy); } }
        await wait(900);
      } else if (/^🕯️/.test(t)) {
        showView(v, f.logN); SFX.play("talisman"); await wait(900);
      } else if (/^🗑️/.test(t)) {
        showView(v, f.logN); await wait(700);
      } else if (SPECIAL_LOG.test(t)) {
        showView(v, f.logN);
        const m = t.match(EM);
        if (fxOn()) { SFX.play("talisman"); await bigFlash(m ? m[1] : "✨", (m ? t.slice(m[0].length) : t).split(":")[0]); }
        await wait(500);
      } else if (/^🏁/.test(t)) {
        showView(v, f.logN); await wait(800);
      } else { showView(v, f.logN); await wait(700); }
    }
  }
  function fxDraw(pi, pv, v) {
    const src = castleEl(pi); if (!src) return;
    const sr = rel(src);
    if (pi === 0) {
      const had = new Set(pv.players[0].hand.map(x => x.iid));
      for (const inst of v.players[0].hand) {
        if (had.has(inst.iid)) continue;
        const el = document.querySelector(`#view .hc[data-iid="${inst.iid}"]`); if (!el) continue;
        const r = rel(el), end = getComputedStyle(el).transform;
        anim(el, [{ transform: `translate(${sr.cx - r.cx}px,${sr.cy - r.cy}px) scale(.3) rotate(-25deg)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: end === "none" ? "none" : end, opacity: 1 }], { duration: 550 });
      }
    } else {
      const el = document.querySelector("#strip-foe .backs i:last-child"); if (!el) return;
      const r = rel(el);
      anim(el, [{ transform: `translate(${sr.cx - r.cx}px,0) scale(.4)`, opacity: 0 }, { transform: "translate(0,0) scale(1)", opacity: 1 }], { duration: 450 });
    }
  }
  function fxGold(pi, pv) {
    const strip = document.querySelector(pi === 0 ? "#strip-me .coins" : "#strip-foe .coins"); if (!strip) return;
    const coins = strip.querySelectorAll(".coin[data-gold]"), tgt = coins[coins.length - 1] || strip, tr = rel(tgt);
    const a = $("#app").getBoundingClientRect(), from = pi === 0 ? { x: a.width / 2, y: a.height - 80 } : { x: a.width * .6, y: 40 };
    const m = /url\("?([^")]+)"?\)/.exec(tgt.style && tgt.style.backgroundImage || ""), v = VX();
    if (!v || !v.coinFly) { pulse(tgt); return; }
    tgt.style.opacity = "0";           // la moneda de la reserva aparece cuando llega la que vuela
    v.coinFly(from, { x: tr.cx, y: tr.cy }, m ? m[1] : null, () => {
      tgt.style.opacity = ""; v.coin(tr.cx, tr.cy);
      anim(tgt, [{ transform: "scale(1.5)" }, { transform: "scale(.9)", offset: .6 }, { transform: "scale(1)" }], { duration: 280, easing: "ease-out" });
    });
  }
  /* voz del personaje que baja (por ahora solo LoL: Riot publica las frases; Cosmere y anime no tienen fuente libre) */
  const VO_BASE = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/";
  /* Cosmere: voces propias (grabadas por el usuario), tres frases por personaje: invocación, selección y legendaria */
  const COS_VO = { 5000001: "kelsier", 5000002: "kelsier", 5000003: "vin", 5000004: "vin", 5000005: "vin", 5000006: "sazed", 5000007: "sazed", 5000020: "wayne",
    5000023: "kaladin", 5000024: "kaladin", 5000025: "shallan", 5000026: "shallan", 5000027: "dalinar", 5000028: "dalinar", 5000029: "jasnah", 5000030: "jasnah",
    5000031: "adolin", 5000053: "hoid", 5000054: "hoid" };
  const cosVo = (card, kind) => card && COS_VO[card.id] ? [`voices/${COS_VO[card.id]}_${kind}.m4a`] : null;
  const VO_SAID = new Set();          // frases "una vez por partida" ya dichas (por carta)
  function sayLine(card, kind, key, o) {
    const u = cosVo(card, kind); if (!u) return false;
    if (key) { if (VO_SAID.has(key)) return false; VO_SAID.add(key); }
    SFX.voice(u, o); return true;
  }
  /* v60: voces de LoL en m4a dentro del repo (las baja la Action "Voces de LoL"); index.json dice qué campeón tiene qué:
     "i" = frase de selección (al bajar), "d" = frase de bloqueo (al caer) */
  var LOL_VO = null;
  fetch("sounds/lol/index.json").then(r => r.ok ? r.json() : null).then(j => { LOL_VO = j; }).catch(() => { });
  const lolChamp = card => Math.floor((card.id - 10000000) / 1000);
  // v61: index.json = {"<id>": {"i": 1, "a": n, "d": n}} (selección, ataque, muerte); el formato viejo era un texto "id"
  const lolHas = (champ, k) => { const v = LOL_VO && LOL_VO[champ]; return !!v && (typeof v === "string" ? k === "i" && v.includes("i") : !!v[k]); };
  function lolPick(card, k, kind, all) {
    if (!card || card.source !== "lol" || !(card.id > 10000000)) return null;
    const ch = lolChamp(card), v = LOL_VO && LOL_VO[ch], n = v && typeof v === "object" ? v[k] || 0 : 0;
    if (!n) return null;
    if (all) return Array.from({ length: n }, (_, i) => `sounds/lol/${ch}_${kind}_${i + 1}.m4a`);
    return `sounds/lol/${ch}_${kind}_${1 + Math.floor(Math.random() * n)}.m4a`;
  }
  const lolDie = (card, all) => lolPick(card, "d", "muerte", all), lolAtk = (card, all) => lolPick(card, "a", "atk", all);
  function voiceUrls(card) {
    if (cosVo(card, "inv")) return cosVo(card, card.tier === "legendario" ? "leg" : "inv");
    if (card && card.source === "gi") return [`sounds/gi/${card.id - 7000000}.m4a`];          // v58: voz japonesa original (estallido elemental)
    if (card && card.source === "hsr") return [`sounds/hsr/${card.id - 8000000}.m4a`];        // v58: voz japonesa original ("Primer encuentro")
    if (!card || card.source !== "lol" || !(card.id > 10000000)) return null;
    const champ = lolChamp(card);
    // v60: primero la copia en m4a del repo (suena en iPhone y sin internet); si no está, la de CommunityDragon
    const cdn = [`${VO_BASE}es_mx/v1/champion-choose-vo/${champ}.ogg`, `${VO_BASE}default/v1/champion-choose-vo/${champ}.ogg`];
    return lolHas(champ, "i") ? [`sounds/lol/${champ}.m4a`, ...cdn] : cdn;
  }
  /* Invocación (estilo Hearthstone): la energía se junta en el hueco, se abre un portal de luz, la carta sale disparada y
     aterriza con onda de choque y polvo. Las legendarias primero se presentan en grande en el centro y después caen a su lugar. */
  async function fxSummon(pi, pv, v) {
    const GG = G, ownWas = G.own; G.own = false;          // la invocación se ve a velocidad normal aunque sea tuya
    try { return await fxSummonRun(pi, pv, v); } finally { if (G === GG) G.own = ownWas; }
  }
  async function fxSummonRun(pi, pv, v) {
    const had = new Set(pv.players[pi].allies.map(a => a.inst.iid));
    for (const a of v.players[pi].allies) {
      if (had.has(a.inst.iid)) continue;
      const el = boardEl(a.inst.iid); if (!el) continue;
      const zn = el.closest(".zone"); if (zn) { zn.style.zIndex = 6; setTimeout(() => { zn.style.zIndex = ""; }, 1800); }   // que la carta vuele por encima de la otra mesa
      let r = rel(el); const legend = a.card.tier === "legendario", epic = a.card.tier === "epico", pk = palOf(a.card), vx = VX();
      { const vu = voiceUrls(a.card); if (vu) setTimeout(() => SFX.voice(vu, { vol: pi === 0 ? 1 : .85 }), (legend ? 120 : 300) * mult());
        else setTimeout(() => SFX.bark(cardGender(a.card), "inv", seedOf(a.card), { vol: pi === 0 ? .95 : .8 }), (legend ? 120 : 260) * mult()); }   // v57: las que no tienen frase propia gritan
      if (!vx) { anim(el, [{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 400 }); glowAt(el, "#ffd24a"); continue; }
      el.style.opacity = "0";
      const land = () => {          // el golpe contra la mesa: polvo real por detrás de la carta, astillas y temblor
        if (G && G.skip) return;
        SFX.play(legend ? "heavy" : "thud");
        const back = cardRects(r); back.push({ x: r.x, y: r.y, w: r.w, h: r.h });
        vx.dust(r.cx, r.y + r.h * .9, { w: r.w * 1.1, n: legend ? 14 : 8, size: legend ? 1.5 : 1.1, behind: back });
        // v55: además una nube detrás de toda la carta (no solo abajo)
        vx.burst(r.cx, r.cy, { size: r.h * (legend ? 2 : 1.6), alpha: .7, life: 1.2, behind: back, rot: Math.random() * 6.28 });
        vx.puffs(r.cx, r.cy, { tex: "dust", n: legend ? 7 : 5, w: r.w * 1.3, size: r.w / 70 * 1.2, alpha: .55, behind: back });
        if (legend) landFire(el);
        vx.debris(r.cx, r.y + r.h * .95, { n: legend ? 12 : 5 });
        if (legend) { vx.embers(r.cx, r.cy, { pal: "oro", n: 18, w: r.w, h: r.h * .6 }); vx.screenFlash("#fff1c8", .22, 220); }
        camShake(legend ? 13 : epic ? 6 : 3, legend ? 520 : 280);
        if (pi === 0 || legend) haptic(legend ? 90 : 25);
      };
      if (legend) {
        await legendShowcase(a.card, pk, () => { const e2 = boardEl(a.inst.iid) || el; r = rel(e2); return r; });          // vuela desde el centro y cae justo en su hueco (medido al final, por si la mesa se movió)
        el.style.opacity = "";
        if (G && G.skip) continue;
        land();
        await anim(el, [{ transform: "scale(1.06,.92)" }, { transform: "scale(.98,1.03)", offset: .5 }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
        continue;
      }
      if (G && G.skip) { el.style.opacity = ""; continue; }
      // la carta cae con peso: primero aparece su sombra, que se achica y oscurece mientras baja
      const sh = spawn("land-shadow", "", r.cx, r.y + r.h * .55, `width:${r.w * 1.5}px;height:${r.h * .9}px`);
      anim(sh, [{ transform: "scale(1.9)", opacity: 0 }, { transform: "scale(1)", opacity: .85, offset: .82 }, { transform: "scale(1.05)", opacity: 0 }], { duration: 560, easing: "ease-in" }).then(() => sh.remove());
      el.style.opacity = "";
      const D = 420;
      const pa = anim(el, [
        { transform: `translateY(-110px) scale(1.35) rotate(${pi === 0 ? -4 : 4}deg)`, opacity: 0 },
        { transform: `translateY(-95px) scale(1.3) rotate(${pi === 0 ? -3 : 3}deg)`, opacity: 1, offset: .15 },
        { transform: "translateY(4px) scale(.95) rotate(0deg)", offset: .72 },
        { transform: "translateY(-2px) scale(1.02)", offset: .86 },
        { transform: "translate(0,0) scale(1)", opacity: 1 }], { duration: D, easing: "cubic-bezier(.55,0,.85,.35)" });
      setTimeout(land, D * .72 * mult());
      await pa;
    }
  }
  /* v55: al caer la legendaria en su hueco, el fuego la sigue un momento detrás de la carta */
  function landFire(el) {
    if (RM || !el || !el.isConnected) return;
    const host = h("div", { class: "lgx-land", "aria-hidden": "true" }), f = legendFire({ hole: true, small: true });
    host.append(f.back, f.front); $("#app").append(host); f.start(host, el);
    setTimeout(() => f.burst(), 60); setTimeout(() => f.calm(), 1300); setTimeout(() => { f.stop(); host.remove(); }, 2300);
  }
  /* presentación de una legendaria: pantalla oscura, la carta grande girando con rayos dorados, y luego vuela a su hueco */
  async function legendShowcase(card, pk, getR) {
    if (G && G.skip) return;
    const app = $("#app"), a = app.getBoundingClientRect(), vx = VX();
    const dim = h("div", { class: "lgx-dim" }), big = cardEl(card, { hideCredit: true });
    const box = h("div", { class: "lgx-card" }, big), tag = h("div", { class: "lgx-tag" }, h("small", null, "★ LEGENDARIA ★"), h("b", null, card.name));
    const fire = legendFire();          // v53: el mismo fuego que al abrir una legendaria en un sobre
    const wrap = h("div", { class: "lgx lgx-fire", "data-noicon": "" }, dim, fire.back, box, fire.front, tag); app.append(wrap);
    fire.start(wrap, box);
    SFX.play("gemdeep");
    anim(dim, [{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    anim(tag, [{ opacity: 0, transform: "translateY(16px) scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.9,.3,1.2)" });
    await anim(box, [{ transform: "scale(.2) rotateY(180deg)", opacity: 0 }, { transform: "scale(1.08) rotateY(0deg)", opacity: 1, offset: .7 }, { transform: "scale(1)", opacity: 1 }], { duration: 640, easing: "cubic-bezier(.2,.9,.3,1)" });
    fire.burst();
    await wait(1000);
    if (G && G.skip) { fire.stop(); wrap.remove(); return; }
    fire.calm();
    const r = typeof getR === "function" ? getR() : getR, a2 = app.getBoundingClientRect();
    const br = box.getBoundingClientRect(), sc = r.w / br.width, dx = (r.cx + a2.left) - (br.left + br.width / 2), dy = (r.cy + a2.top) - (br.top + br.height / 2);
    anim(tag, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 }); anim(dim, [{ opacity: 1 }, { opacity: 0 }], { duration: 380 });
    // toma impulso (sube un poco y se agranda) y se clava recto en su hueco
    await anim(box, [{ transform: "scale(1)" }, { transform: "translateY(-14px) scale(1.1)" }], { duration: 150, easing: "ease-out" });
    await anim(box, [{ transform: "translateY(-14px) scale(1.1)" }, { transform: `translate(${dx}px,${dy}px) scale(${sc})` }], { duration: 230, easing: "cubic-bezier(.6,0,.9,.4)" });
    fire.stop(); wrap.remove();
  }

  async function runBurst(fn, opts = {}) {
    const GG = G, g = G.g, frames = [];
    G.own = !!opts.own; G.skip = false; G.plan = opts.plan || null;
    const oldSum = $("#summary"); if (oldSum) oldSum.remove();
    const baseView = snap(g), L0 = g.log.length, hooked = [];
    g.log.push = function (...a) { const r = Array.prototype.push.apply(this, a); frames.push({ kind: "log", text: a[0].text, who: a[0].who, view: snap(g), logN: g.log.length }); return r; };
    g.players.forEach((p, pi) => { p.hand.push = function (...a) { const r = Array.prototype.push.apply(this, a); frames.push({ kind: "draw", pi, view: snap(g), logN: g.log.length }); return r; }; hooked.push(p.hand); });
    let res;
    try { res = fn(); } finally { delete g.log.push; hooked.forEach(x => { delete x.push; }); }
    frames.push({ kind: "final", view: snap(g), logN: g.log.length });
    G.busy = true; G.mode = "ai"; G.view = baseView; G.logShown = L0; G.sheetShown = false;
    renderGame();
    try { await playFrames(frames, baseView); } catch (e) { console.error(e); }
    if (G !== GG) return;
    const own = G.own;
    G.view = null; G.busy = false; G.skip = false; G.own = false; G.plan = null; G.logShown = null; G.skipFns.clear();
    if (own && res && res.ok === false && res.reason) toast(res.reason);
    afterBurst(res);
  }
  function afterBurst(res) {
    const g = G.g;
    G.sel.clear(); G.pending = null;
    if (g.phase === "over") { G.mode = "over"; renderGame(); return showEnd(); }
    if (g.phase === "block" && g.active === 1) { G.mode = "block"; G.blocks = {}; }
    else G.mode = "main";
    setTicker(); onlineMode(); renderGame();
    if (G.rivalStart != null && g.active === 0 && g.phase === "main") {
      const s = summarizeRival(G.rivalStart); G.rivalStart = null;
      if (s) showSummary(s);
    }
  }

  /* ----- historial ----- */
  function fmtEntry(e) {
    if (/^──/.test(e.text)) return { icon: "🔔", text: `Turno ${e.turn} · ${e.who === 0 ? "Tú" : "Rival"}`, head: true };
    const m = e.text.match(EM);
    return { icon: m ? m[1] : "•", text: m ? e.text.slice(m[0].length) : e.text, head: false };
  }
  const SPECIAL_LOG = /(Clan: |Feruquimia: .* libera|Nacido de la Bruma|Bendaleo|Bronce|Cadmio|Maldición|Velocidad del rayo|Constelación|Espíritu de protagonista|Corazón de Hielo|Juramentos|Hambre del Vacío|Niebla Negra|Saqueo|Equilibrio|Aliento|Nakama|Estampida|Llamado)/;
  const logCls = e => (e.who === 0 ? "w0" : e.who === 1 ? "w1" : "wn") + (SPECIAL_LOG.test(e.text) ? " spl" : "");
  function histStrip() {
    const log = G.g.log, upto = G.logShown != null ? G.logShown : log.length;
    const last = log.slice(Math.max(0, upto - 3), upto);
    const shown = last.length < 3 ? Array(3 - last.length).fill(null).concat(last) : last;
    return h("div", { class: "hist", id: "hist" }, shown.map((e, i) => {
      if (!e) return h("div", { class: "hl empty" }, "·");
      const f = fmtEntry(e);
      return h("div", { class: `hl ${logCls(e)}${i === 2 ? " new" : ""}${f.head ? " head" : ""}` }, h("span", { class: "hi" }, f.icon), h("span", { class: "ht" }, f.text));
    }));
  }
  function openLog() {
    const g = G.g, upto = G.logShown != null ? G.logShown : g.log.length;
    const list = h("div", { class: "lf-list" });
    let grp = null;
    g.log.slice(0, upto).forEach(e => {
      const f = fmtEntry(e);
      if (f.head || !grp) {
        grp = h("div", { class: "lf-group" }, h("div", { class: "lf-head " + logCls(e) }, f.head ? f.text : "Inicio")); list.append(grp);
        if (f.head) return;
      }
      grp.append(h("div", { class: "lf-row " + logCls(e) }, h("span", { class: "hi" }, f.icon), h("span", { class: "lt" }, f.text)));
    });
    const ov = openOverlay(h("div", { class: "logfull" },
      h("div", { class: "row lf-top" }, h("h3", { class: "grow" }, "📜 Registro de la partida"),
        h("button", { class: "btn ghost sm", onclick: () => openOverlay(h("div", { class: "sheet" }, h("h3", null, "Cómo se juega"), rulesList()), "bottom") }, "❓ Reglas"),
        h("button", { class: "btn gold sm", id: "btn-close-log", onclick: () => ov.remove() }, "Cerrar")),
      h("div", { class: "lf-legend" }, h("span", { class: "w0" }, "● Tú"), h("span", { class: "w1" }, "● Rival")), list));
    ov.style.padding = "0"; ov.dataset.sticky = "1";
    setTimeout(() => { list.scrollTop = list.scrollHeight; }, 30);
  }
  function summarizeRival(start) {
    const log = G.g.log;
    let s = -1;
    for (let k = start; k < log.length; k++) if (/^──/.test(log[k].text) && log[k].who === 1) { s = k; break; }
    if (s < 0) return null;
    let e = log.length;
    for (let k = s + 1; k < log.length; k++) if (/^──/.test(log[k].text) && log[k].who === 0) { e = k; break; }
    const L = log.slice(s + 1, e);
    let gold = 0, atk = 0, dmg = 0; const specs = [], summ = [], uses = [], eq = [], blocks = [], dead = new Set();
    for (const x of L) {
      const t = x.text; let m;
      if (/^🪙 .+ baja .+ \(reserva \d+\)/.test(t)) gold++;
      else if ((m = t.match(/ invoca a (.+)$/))) summ.push(m[1]);
      else if ((m = t.match(/ equipa (.+?) a (.+)$/))) eq.push(`${m[1]} a ${m[2]}`);
      else if (/ usa /.test(t) && x.who === 1) uses.push(t.replace(/^.+ usa /, ""));
      else if ((m = t.match(/ ataca con (.+)$/)) && x.who === 1) atk = m[1].split(", ").length;
      else if ((m = t.match(/^🛡️ (.+) \(\d+\) bloquea a (.+) \(\d+\)$/))) blocks.push({ blk: m[1], att: m[2] });
      else if ((m = t.match(/^☠️ (.+) va al cementerio$/))) dead.add(m[1]);
      else if ((m = t.match(/^💥 .* bota (\d+)/)) && x.who === 0) dmg += +m[1];
      else if (SPECIAL_LOG.test(t)) specs.push(t);
    }
    // solo avisamos si pasó algo importante: daño al castillo, una carta destruida o una sinergia
    if (!dmg && !dead.size && !specs.length) return null;
    const acts = [];
    if (summ.length) acts.push(`invocó a ${summ.join(", ")}`);
    if (uses.length) acts.push(`usó ${uses.join(", ")}`);
    if (eq.length) acts.push(`equipó ${eq.join(", ")}`);
    if (atk) acts.push(`te atacó con ${atk} aliado${atk > 1 ? "s" : ""}`);
    const join = a => a.length > 1 ? a.slice(0, -1).join(", ") + " y " + a[a.length - 1] : a[0];
    let txt = acts.length ? "El rival " + join(acts) : "El rival no hizo nada este turno";
    if (atk) txt += dmg ? `: perdiste ${dmg} carta${dmg > 1 ? "s" : ""} del castillo.` : ": no perdiste cartas del castillo.";
    else if (dmg) txt += `. Perdiste ${dmg} carta${dmg > 1 ? "s" : ""} del castillo.`;
    else txt += ".";
    for (const b of blocks) {
      const a = dead.has(b.att), k = dead.has(b.blk);
      txt += ` Bloqueaste a ${b.att} con ${b.blk}` + (a && k ? ": cayeron los dos." : a ? " y lo destruiste." : k ? `: ${b.blk} cayó.` : ": nadie cayó.");
    }
    if (specs.length) txt += " ✨ Sinergias: " + [...new Set(specs.map(x => x.replace(EM, "").split(":")[0]))].join(", ") + ".";
    return txt;
  }

  /* ----- v52 · fuego de la carta legendaria (sprites de Kenney Particle Pack, CC0, teñidos en el momento) -----
     Dos lienzos: uno detrás de la carta (llamas, resplandor, humo) y otro delante (brasas y destellos), así la carta se ve entera. */
  const LF_SRC = { fire1: "art/fx/k_fire1.webp", fire2: "art/fx/k_fire2.webp", wisp: "art/fx/k_wisp1.webp", flame: "art/fx/k_flame.webp",
    glow: "art/fx/k_glow.webp", star: "art/fx/k_star.webp", twirl: "art/fx/k_twirl.webp", smoke: "art/fx/k_smoke.webp" };
  const LF_COL = { core: "#fff1b0", hot: "#ffc23a", fire: "#ff6a12", deep: "#c4280a", gold: "#ffd86a", smoke: "#2a1a14" };
  const LF = { img: {}, tint: {}, ready: null };
  function lfLoad() {
    if (LF.ready) return LF.ready;
    LF.ready = Promise.all(Object.entries(LF_SRC).map(([k, u]) => new Promise(res => { const im = new Image(); im.onload = () => { LF.img[k] = im; res(); }; im.onerror = () => res(); im.src = u; })));
    return LF.ready;
  }
  function lfTint(k, col) {               // sprite blanco → color (se guarda: se tiñe una sola vez)
    const key = k + col; if (LF.tint[key]) return LF.tint[key];
    const im = LF.img[k]; if (!im) return null;
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const x = c.getContext("2d"); x.drawImage(im, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return (LF.tint[key] = c);
  }
  function legendFire(opt = {}) {
    const back = h("canvas", { class: "lf-back", "aria-hidden": "true" }), front = h("canvas", { class: "lf-front", "aria-hidden": "true" });
    const bx = back.getContext("2d"), fx2 = front.getContext("2d");
    const P = [];                          // { k, x, y, vx, vy, s, gs, r, vr, t, life, layer, cols, add, a }
    let W = 0, H = 0, D = 1, raf = 0, last = 0, alive = false, mode = "build", heat = 0, cr = null, host = null, card = null, tAll = 0, hr = null;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const FIRE = ["core", "hot", "fire", "deep"];
    function size() {
      const r = host.getBoundingClientRect(); hr = r; D = Math.min(matchMedia("(pointer: coarse)").matches ? 1.5 : 2, devicePixelRatio || 1); W = r.width; H = r.height;   // en el teléfono, menos resolución = menos memoria de gráficos
      for (const c of [back, front]) { c.width = Math.round(W * D); c.height = Math.round(H * D); }
      const q = card.getBoundingClientRect(); cr = { x: q.left - r.left, y: q.top - r.top, w: q.width, h: q.height };
    }
    function add(p) { p.t = 0; P.push(p); if (P.length > 420) P.shift(); }
    function flameAt(x, y, big, up) {          // una lengua de fuego que sube y se apaga de amarilla a roja
      const q = Math.random();
      const SC = Math.max(.3, Math.min(1.3, cr.w / 190));        // el fuego se ajusta al tamaño de la carta
      if (q < .6) add({ k: "flame", x, y, vx: rnd(-10, 10), vy: -rnd(70, 160) * (up || 1) * SC, s: rnd(.45, .8) * big * SC, sy: rnd(1.2, 1.9), gs: rnd(-.2, .25),
        r: rnd(-.25, .25), vr: rnd(-.5, .5), life: rnd(.45, .9), layer: 0, cols: FIRE, add: 1, a: rnd(.7, 1) });
      else add({ k: q < .85 ? "wisp" : "fire2", x, y, vx: rnd(-14, 14), vy: -rnd(60, 150) * (up || 1) * SC, s: rnd(.22, .4) * big * SC, gs: rnd(.3, .8),
        r: rnd(-.5, .5), vr: rnd(-1.2, 1.2), life: rnd(.55, 1), layer: 0, cols: FIRE, add: 1, a: rnd(.4, .7) });
    }
    function ember(x, y, sp) {
      add({ k: "dot", x, y, vx: rnd(-40, 40) * (sp || 1), vy: -rnd(40, 140) * (sp || 1), s: rnd(1.2, 2.8), life: rnd(1.2, 2.6), layer: 1, wob: rnd(0, 6.28), col: Math.random() < .5 ? "#ffd27a" : "#ff8a2a", a: 1 });
    }
    function step(now) {
      const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; tAll += dt;
      if (!host.isConnected) { stop(); return; }
      { const q = card.getBoundingClientRect(); cr = { x: q.left - hr.left, y: q.top - hr.top, w: q.width, h: q.height }; }   // la carta se puede mover (al bajarla vuela a su hueco)
      if (mode === "build") heat = Math.min(1, heat + dt / 1.3);
      // fuentes continuas: llamas por el borde de abajo y los lados de la carta, brasas sueltas
      const rate = mode === "build" ? 40 + heat * 110 : mode === "idle" ? 70 : mode === "calm" ? 0 : 90;
      let n = rate * dt + Math.random();
      while (n-- > 1) {
        const side = Math.random();
        if (side < .55) flameAt(cr.x + rnd(.05, .95) * cr.w, cr.y + cr.h - rnd(0, 14), .7 + heat * .7);
        else { const left = Math.random() < .5; flameAt(cr.x + (left ? rnd(-6, 10) : cr.w - rnd(-6, 10)), cr.y + rnd(.25, 1) * cr.h, .55 + heat * .4, .8); }
      }
      if (mode !== "calm" && Math.random() < dt * (8 + heat * 16)) ember(cr.x + rnd(0, 1) * cr.w, cr.y + cr.h * rnd(.6, 1.05));
      if (mode !== "calm" && Math.random() < dt * 3) add({ k: "smoke", x: cr.x + rnd(.2, .8) * cr.w, y: cr.y + rnd(-10, 30), vx: rnd(-10, 10), vy: -rnd(20, 45), s: rnd(.5, .9), gs: .5,
        r: rnd(0, 6.28), vr: rnd(-.3, .3), life: rnd(2, 3.2), layer: 0, cols: ["smoke"], add: 0, a: .45 });
      draw(dt);
      if (alive) raf = requestAnimationFrame(step);
    }
    function draw(dt) {
      for (const [x, L] of [[bx, 0], [fx2, 1]]) { x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H); }
      // resplandor detrás de la carta, late suave
      const g = lfTint("glow", LF_COL.fire);
      if (g) { const pul = 1 + Math.sin(tAll * 5) * .04, sz = Math.max(cr.w, cr.h) * (opt.small ? 1.5 : 2.1) * (.6 + heat * .5) * pul;
        bx.globalCompositeOperation = "lighter"; bx.globalAlpha = .18 + heat * .2; bx.drawImage(g, cr.x + cr.w / 2 - sz / 2, cr.y + cr.h / 2 - sz / 2, sz, sz); }
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.t += dt; const u = p.t / p.life;
        if (u >= 1) { P.splice(i, 1); continue; }
        if (p.drag) { const k = Math.pow(p.drag, dt); p.vx *= k; p.vy *= k; }
        p.vy -= (p.lift || 0) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.r += p.vr * dt;
        const x = p.layer ? fx2 : bx;
        if (p.k === "dot") {                       // brasa con estela corta
          p.wob += dt * 6; p.x += Math.sin(p.wob) * 18 * dt;
          x.globalCompositeOperation = "lighter"; x.globalAlpha = p.a * (u < .1 ? u / .1 : 1 - u) ;
          x.strokeStyle = p.col; x.lineWidth = p.s; x.lineCap = "round";
          x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * .05, p.y - p.vy * .05); x.stroke();
          continue;
        }
        // color según la edad: amarillo → naranjo → rojo (cruza entre dos tintes)
        const cs = p.cols, f = u * (cs.length - 1), i0 = Math.min(cs.length - 1, Math.floor(f)), i1 = Math.min(cs.length - 1, i0 + 1), m = f - i0;
        const sz = 256 * p.s * (1 + p.gs * u), sh = sz * (p.sy || 1);
        const fade = (u < .15 ? u / .15 : 1) * (1 - u) * p.a;
        x.globalCompositeOperation = p.add ? "lighter" : "source-over";
        x.save(); x.translate(p.x, p.y); if (p.r) x.rotate(p.r);
        const t0 = lfTint(p.k, LF_COL[cs[i0]]), t1 = lfTint(p.k, LF_COL[cs[i1]]);
        if (t0) { x.globalAlpha = fade * (1 - m); x.drawImage(t0, -sz / 2, -sh * (p.sy ? .8 : .5), sz, sh); }
        if (t1 && m > .02) { x.globalAlpha = fade * m; x.drawImage(t1, -sz / 2, -sh * (p.sy ? .8 : .5), sz, sh); }
        x.restore();
      }
      bx.globalAlpha = 1; fx2.globalAlpha = 1;
      if (opt.hole && cr) { bx.globalCompositeOperation = "destination-out"; bx.fillStyle = "#000"; bx.fillRect(cr.x + 3, cr.y + 3, cr.w - 6, cr.h - 6); bx.globalCompositeOperation = "source-over"; }   // la carta real está debajo del lienzo: se le hace un hueco para que el fuego quede detrás
    }
    function start(sp, sc) {
      host = sp; card = sc;
      if (RM) return;
      lfLoad().then(() => { if (!host.isConnected) return; size(); alive = true; last = performance.now(); raf = requestAnimationFrame(step); });
    }
    function burst() {                           // la carta se da vuelta: estallido de fuego, anillos y destellos
      if (RM || !cr) return; mode = "burst"; heat = 1;
      const cx = cr.x + cr.w / 2, cy = cr.y + cr.h / 2, K = opt.small ? .4 : 1;     // small: al caer en la mesa, más contenido
      for (let i = 0; i < 70 * K; i++) {
        const ang = rnd(0, 6.28), v = rnd(220, 620) * K;
        add({ k: Math.random() < .5 ? "fire1" : "fire2", x: cx + Math.cos(ang) * cr.w * .2, y: cy + Math.sin(ang) * cr.h * .2, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 60,
          drag: .04, lift: 120, s: rnd(.35, .7) * Math.max(.3, Math.min(1.3, cr.w / 190)), gs: rnd(.6, 1.4), r: rnd(0, 6.28), vr: rnd(-3, 3), life: rnd(.7, 1.35), layer: 0, cols: FIRE, add: 1, a: rnd(.6, 1) });
      }
      if (!opt.small) for (let i = 0; i < 2; i++) add({ k: "twirl", x: cx, y: cy, vx: 0, vy: 0, s: .9 + i * .5, gs: 1.6, r: rnd(0, 6.28), vr: i ? -2.4 : 3, life: .9 + i * .3, layer: 0, cols: ["core", "hot", "fire"], add: 1, a: .9 });
      if (!opt.small) add({ k: "glow", x: cx, y: cy, vx: 0, vy: 0, s: 2.2, gs: .6, life: .55, layer: 0, cols: ["core", "hot", "fire"], add: 1, a: .9 });
      for (let i = 0; i < 46 * K; i++) { const ang = rnd(0, 6.28), v = rnd(160, 520) * K; add({ k: "dot", x: cx, y: cy, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, drag: .2, lift: 90, s: rnd(1.4, 3.2), life: rnd(.9, 2.2), layer: 1, wob: rnd(0, 6), col: Math.random() < .5 ? "#fff0b0" : "#ffae3a", a: 1 }); }
      const corners = [[cr.x, cr.y], [cr.x + cr.w, cr.y], [cr.x, cr.y + cr.h], [cr.x + cr.w, cr.y + cr.h]];
      corners.forEach(([x, y], i) => setTimeout(() => add({ k: "star", x, y, vx: 0, vy: 0, s: .55, gs: .4, r: 0, vr: 1.2, life: .8, layer: 1, cols: ["core", "gold"], add: 1, a: 1 }), 120 + i * 90));
      setTimeout(() => { if (mode === "burst") mode = "idle"; }, 1100);
    }
    function calm() { mode = "calm"; }
    function stop() { alive = false; cancelAnimationFrame(raf); P.length = 0; }
    return { back, front, start, burst, calm, stop };
  }
  function showSummary(txt) {
    const old = $("#summary"); if (old) old.remove();
    const el = h("div", { class: "summary", id: "summary", role: "button" },
      h("div", { class: "rs-t" }, "📋 Turno del rival"), h("div", { class: "rs-x" }, txt), h("div", { class: "rs-h" }, "Toca para cerrar"));
    const close = () => { clearTimeout(el._t); el.classList.add("out"); setTimeout(() => el.remove(), 250); };
    el.addEventListener("click", close);
    el._t = setTimeout(close, 9000);
    $("#app").append(el);
  }

  /* ----- dibujo de la mesa ----- */
  let _vw = 0; const VIEW_W = () => _vw || (_vw = ($("#view") || document.body).clientWidth || 390);
  window.addEventListener("resize", () => { _vw = 0; }, { passive: true });
  const RG = window.__rg = { n: 0, ms: 0, max: 0 };       // medición liviana del redibujo (se ve en la consola: __rg)
  function renderGame(animTicker) { const t0 = performance.now(); try { return renderGameIn(animTicker); } finally { const d = performance.now() - t0; RG.n++; RG.ms += d; if (d > RG.max) RG.max = d; } }
  function renderGameIn(animTicker) {
    const view = $("#view"), v = liveView(), g = G.g;
    harvestImgs(view);
    G.svNew = {}; G.links = []; G.pops = G.pops || {}; G.synNew = new Set(); G.synFlash = false;
    try { missionsWatchBoard(g); } catch (e) { }
    try { for (const x of g.players[0].hand) { const vu = voiceUrls(x.card); if (vu) SFX.voPrefetch(vu); } } catch (e) { }
    const mine = v.players[0];
    const live = !G.view;
    const myTurn = live && v.active === 0 && v.phase === "main" && !G.busy;
    const ready = live && G.mode !== "ai" ? E.readyAttackers(g, 0) : [];
    const targets = G.mode === "target" && G.pending ? G.pending.targets : [];
    const attackers = v.phase === "block" && v.attack ? v.attack.attackers : [];

    const allyNode = (pi, a) => {
      const iid = a.inst.iid;
      const atkV = E.strength(v, pi, a, "atk"), blkV = E.strength(v, pi, a, "blk");
      const key = pi + ":" + iid, prev = G.sv && G.sv[key], now = performance.now();
      const bdMap = m => { const o = {}; for (const b of E.breakdown(v, pi, a, m)) o[b.k] = b.v; return o; };
      const bd = { atk: bdMap("atk"), blk: bdMap("blk") };
      G.svNew[key] = { atk: atkV, blk: blkV, bd, race: a.card.race };
      const pops = {};
      for (const [k, val] of [["atk", atkV], ["blk", blkV]]) {      // número que cambia: "pop" con destello del color de la causa (dura ~0,7 s aunque se redibuje)
        if (prev && prev[k] !== val) {
          let cause = null;
          for (const kk of new Set([...Object.keys(bd[k]), ...Object.keys(prev.bd[k])])) if ((bd[k][kk] || 0) !== (prev.bd[k][kk] || 0)) { cause = kk; break; }
          G.pops[key + k] = { t0: now, dir: val > prev[k] ? "pop-up" : "pop-down", color: val > prev[k] ? POP_COLOR(cause, a.card.source) : null };
        }
        const pp = G.pops[key + k];
        if (pp && now - pp.t0 < 700) pops[k] = { dir: pp.dir, el: Math.round(now - pp.t0), color: pp.color };
      }
      if (prev && ((bd.atk.hermandad || 0) > (prev.bd.atk.hermandad || 0) || (bd.atk.aura || 0) > (prev.bd.atk.aura || 0))) G.links.push({ pi, race: a.card.race });
      const el = cardEl(a.card, { compact: true, dual: { atk: atkV, blk: blkV }, pops, hideCredit: true, extra: a.sick ? "sick" : "" });
      if (a.store) el.querySelector(".cf").append(h("div", { class: "feru-badge", title: "Fuerza guardada (Feruquimia)", "data-noicon": "" }, "🧠+" + a.store));
      const cf = el.firstChild;
      el.dataset.race = a.card.race;
      if (pi === 1 && live && G.mode === "block" && attackers.includes(iid)) {
        const bid = G.blocks[iid], blk = bid != null && v.players[0].allies.find(x => x.inst.iid === bid);
        if (blk) { const bs = E.strength(v, 0, blk, "blk"), res = bs > atkV ? ["win", "Gana"] : bs === atkV ? ["tie", "Empata"] : ["lose", "Pierde"]; cf.append(h("div", { class: "blkres " + res[0] }, `🛡️${bs} ${res[1]}`)); }
        else if (E.unblockable(a, v, pi)) cf.append(h("div", { class: "blkres unb" }, "👻"));
      }
      if (pi === 0 && G.mode === "attack" && G.sel.has(iid)) { el.classList.add("marked"); cf.append(h("div", { class: "mk" }, "⚔️")); }
      if (pi === 0 && G.mode === "block") el.classList.add("blkmode", Object.values(G.blocks).includes(iid) ? "picked" : "x");
      if (a.sick) cf.append(h("div", { class: "zz", title: "Cansado: no ataca este turno" }, "💤"));
      if (a.weapons.length) cf.append(h("div", { class: "wp", title: a.weapons.map(w => w.card.name).join(", ") }, a.weapons.map((w, i) => h("i", { class: "wpi", style: `${w.card.image ? `background-image:url("${w.card.image}");` : ""}--k:${i}` }, w.card.image ? null : w.card.emoji))));
      if (E.hasBrotherhood(v, pi, a)) cf.append(h("div", { class: "bro", title: "Clan" }, "🏰"));
      el.dataset.iid = iid;
      if (pi === 0 && G.mode === "attack" && ready.includes(iid)) el.classList.add(G.sel.has(iid) ? "sel" : "ready");
      if (pi === 0 && myTurn && G.mode === "main" && ready.includes(iid)) el.classList.add("ready");
      if (targets.includes(iid)) el.classList.add("tgt", pi === 1 ? "enemy" : "own");
      else if (G.mode === "target") el.classList.add("faded");
      if (G.mode === "attack" && pi === 0 && !ready.includes(iid)) el.classList.add("faded");
      if (attackers.includes(iid) && pi === v.active) el.classList.add("atk");
      el.addEventListener("click", () => { const vv = liveView(), cur = vv && vv.players[pi].allies.find(x => x.inst.iid === iid); onAllyTap(pi, cur || a); });
      return el;
    };
    const board = pi => {
      const p = v.players[pi];
      const d = h("div", { class: "board " + (pi === 0 ? "my-allies" : "foe-allies") });
      for (let i = 0; i < 6; i++) d.append(p.allies[i] ? allyNode(pi, p.allies[i]) : h("div", { class: "slot" }));
      return d;
    };
    /* zonas de cada lado: nombre y mano, oro (monedas apiladas), tótems con su ilustración, cementerio (última carta) y castillo (torre con el número) */
    const artMini = (card, cls, tip, fn) => h("button", { class: "mini " + cls, title: tip || card.name, onclick: fn || (() => openCard(card)),
      style: card.image ? `background-image:url("${card.image}")` : "" }, card.image ? null : card.emoji);
    const strip = pi => {
      const p = v.players[pi], gl = E.gold(v, pi) - (p.luck || 0), total = p.reserve.length + p.totems.filter(t => t.card.effect === "totem_oro").length;
      const coinEls = p.reserve.map((inst, i) => { const sp = inst.card.special;
        return h("span", { class: "coin" + (i < gl ? "" : " used") + (sp ? " sp t-" + inst.card.tier : ""), "data-gold": inst.card.id || "", style: `background-image:url("${inst.card.coin || "art/coinm_0.svg"}")`, title: sp ? inst.card.name : "Oro", role: "button", onclick: () => openCard(sp ? inst.card : C.ORO) }, null); });
      for (let i = p.reserve.length; i < total; i++) coinEls.push(h("span", { class: "coin" + (i < gl ? "" : " used"), role: "button", onclick: () => openCard(C.ORO), style: 'background-image:url("art/coinm_0.svg")' }));
      for (let i = total; i < gl; i++) coinEls.push(h("span", { class: "coin", "data-noicon": "" }, "✨"));          // oro extra (Multiverso)
      if (p.luck) coinEls.push(h("span", { class: "coin luck", title: "Moneda de la suerte: +1 oro en tu primer turno", "data-noicon": "" }, "🍀"));
      const coins = h("div", { class: "coins", title: "Oro disponible" }, coinEls);
      if (!total) coins.append(h("span", { class: "muted nogold" }, "sin oro"));
      const pct = Math.max(0, Math.min(100, p.castle.length / E.DECK_SIZE * 100));
      const backs = pi === 1 ? h("div", { class: "backs", title: "Mano del rival" }, Array.from({ length: Math.min(p.hand.length, 8) }, () => h("i"))) : null;
      const last = p.cem.length ? p.cem[p.cem.length - 1] : null;
      const grave = h("button", { class: "pile grave" + (last ? "" : " empty"), title: "Cementerio", "data-cem": pi, onclick: () => openGraveyard(pi) },
        last && last.card ? cardEl(last.card, { compact: true, hideCredit: true }) : icon("grave"), h("b", { class: "pn" }, p.cem.length));
      const castle = h("span", { class: "pile castle" + (p.castle.length <= 8 ? " low" : ""), title: "Castillo", "data-castle": pi },
        h("i", { class: "tw t1" }), h("i", { class: "tw t2" }), h("i", { class: "tw t3" }), h("b", { class: "castle-n" }, p.castle.length), h("span", { class: "bar" }, h("i", { style: `width:${pct}%` })));
      const tots = h("div", { class: "totems" }, p.totems.map(t => artMini(t.card, "totem", t.card.name + ": " + t.card.text)));
      return h("div", { class: "strip " + (pi === 0 ? "side-me" : "side-foe"), id: pi === 0 ? "strip-me" : "strip-foe" },
        h("div", { class: "who" }, h("span", { class: "nm" + (v.active === pi ? " active" : "") }, h("span", { class: "ico" }, pi === 0 ? "👤" : "👹"), " " + p.name),
          h("div", { class: "sub2" }, backs, pi === 1 ? h("span", { title: "Cartas en mano" }, p.hand.length) : null,
            p.banner ? (() => { const B = E.bannerInfo(p.banner); return h("button", { class: "banner-chip", title: "Estandarte", onclick: e => { e.stopPropagation(); bannerSheet(B, pi); } }, "🚩 " + B.emoji + " " + B.name); })() : null)),
        coins, tots, grave, castle);
    };
    /* santuario: los últimos hechizos de cada jugador (miniatura con su ilustración; tocar muestra el texto) */
    const sanct = () => {
      const sp = G.spells || { 0: [], 1: [] }, mk = (pi, n) => h("div", { class: "sps " + (pi === 0 ? "me" : "foe") }, sp[pi].slice(-3).map((c, i, arr) => artMini(c, "spell" + (G.spellNew && G.spellNew === c && pi === G.spellNewPi && i === arr.length - 1 ? " fresh" : ""), c.name + ": " + c.text, () => toast(`${c.emoji} ${c.name}: ${c.text}`))));
      return h("div", { class: "sanct" + (sp[0].length || sp[1].length ? " has" : ""), id: "sanct" }, mk(1), h("span", { class: "sl" }, "✦ Últimos hechizos ✦"), mk(0));
    };
    /* insignias de sinergia (E.activeSynergies): activas con brillo; las que faltan 1 para activarse, en gris "2/3" */
    const SYN_EMOJI = { formacion: "⚖️", escolta: "🛡️", lanza: "🗡️", multiverso: "🌐" };
    const synTip = k => k.startsWith("fr:") ? C.FRANCHISE[k.slice(3)].text : k.startsWith("id:") ? C.IDENTITIES[k.slice(3)].text : (C.SYNERGY_TEXT[k] || "");
    const synRow = pi => {
      const p = v.players[pi], row = h("div", { class: "syn-row", "data-pi": pi });
      for (const it of E.activeSynergies(v, pi)) {
        const show = it.on || (it.need >= 3 && it.n === it.need - 1);
        if (!show) continue;
        const emoji = it.emoji || (it.k.startsWith("fr:") ? C.SOURCES[it.k.slice(3)].emoji : SYN_EMOJI[it.k] || "✨");
        const k = pi + ":" + it.k; if (it.on) G.synNew.add(k);
        const fresh = it.on && G.synPrev && !G.synPrev.has(k);
        if (fresh) G.synFlash = true;
        row.append(h("span", { class: "syn s-" + it.k.replace(/[^a-z]/gi, "") + (it.on ? " on" : " off") + (fresh ? " flash" : ""), "data-syn": it.k, title: synTip(it.k), onclick: () => toast(`${it.name}: ${synTip(it.k)}`) },
          emoji, " ", it.on ? it.name : `${it.n}/${it.need}`));
      }
      for (const inst of p.reserve) if (inst.card.special && !/guerrero|sabio|sanador/.test(inst.card.effect)) {
        const k = pi + ":g" + inst.card.id; G.synNew.add(k);
        row.append(h("span", { class: "syn on s-linaje", title: inst.card.name + ": " + inst.card.text, onclick: () => toast(inst.card.name + ": " + inst.card.text) }, inst.card.emoji));
      }
      return row;
    };
    const hand = h("div", { class: "hand", id: "hand" });
    const n = mine.hand.length;
    const hw = window.innerHeight < 760 ? 72 : 92, avail = Math.min(VIEW_W(), 480) - 36;
    const gap = n * hw <= avail ? 6 : -Math.min(30, (n * hw - avail) / Math.max(1, n - 1));
    mine.hand.forEach((inst, i) => {
      const chk = live && g.phase === "main" && g.active === 0 ? E.canPlay(g, 0, inst.iid) : { ok: false };
      const mid = (n - 1) / 2, rot = (i - mid) * 3, dy = Math.abs(i - mid) * 2;
      const bk = (v.players[0].banner || ""), ic = inst.card;
      const combo = ic.type === "aliado" && ((E.costOf(v, 0, ic) < ic.cost) || (bk.startsWith("arch:") && C.archetypesOf(ic).includes(bk.slice(5))) || (bk.startsWith("id:") && ic.race === bk.slice(3)) || (bk.startsWith("fr:") && ic.source === bk.slice(3)));
      const hc = h("div", { "data-hiid": inst.iid, class: `hc ${chk.ok ? "can" : "cant"}${combo ? " combo" : ""}`, style: `transform:rotate(${rot}deg) translateY(${dy}px);margin-right:${gap}px`, "data-iid": inst.iid },
        cardEl(inst.card, { compact: true, hideCredit: true, broPlus: inst.card.type === "aliado" ? E.wouldGetBonus(v, 0, inst.card) : 0, costNow: inst.card.type === "oro" ? null : E.costOf(v, 0, inst.card) }));
      hc.addEventListener("click", () => onHandTap(inst));
      hand.append(hc);
    });

    const turnTxt = g.phase === "over" ? "Fin" : v.active === 0 ? "Tu turno" : "Turno del rival";
    const top = h("div", { class: "g-top" },
      h("button", { class: "btn ghost sm", id: "btn-exit", onclick: exitGame, "aria-label": "Salir" }, "✕"),
      h("div", { class: "turn " + (v.active === 0 ? "me" : "rival"), id: "turn-lbl" }, h("b", null, `Turno ${v.turn}`), h("span", null, turnTxt)),
      h("button", { class: "btn ghost sm", id: "btn-speed", onclick: cycleSpeed, "aria-label": "Velocidad: " + SPEED_NAME[S.speed] }, SPEED_ICON[S.speed] || "▶️"),
      h("button", { class: "btn ghost sm", id: "btn-sound", onclick: toggleSound, "aria-label": "Sonido" }, S.sound === false ? "🔇" : "🔊"),
      h("button", { class: "btn ghost sm", id: "btn-log", onclick: openLog, "aria-label": "Registro" }, "📜"),
      fsOk() ? h("button", { class: "btn ghost sm", id: "btn-fs", onclick: toggleFs, "aria-label": "Pantalla completa", "data-noicon": "" }, document.fullscreenElement ? "🗗" : "⛶") : null,
      G.online ? h("button", { class: "btn ghost sm", id: "btn-emo", onclick: emoteSheet, "aria-label": "Mensaje rápido" }, "💬") : null,
      S.admin ? h("button", { class: "btn ghost sm", id: "btn-admin", onclick: openGameAdmin, "aria-label": "Modo pruebas" }, "🛠️") : null);
    const ticker = h("div", { class: "ticker" + (G.mode === "target" || G.mode === "attack" || G.mode === "block" ? " warn" : "") + (animTicker ? " anim" : ""), id: "ticker" }, G.ticker);

    const actions = h("div", { class: "actions" });
    if (G.busy) {
      actions.append(G.own ? h("div", { class: "muted center grow", style: "min-height:50px" }, "") : h("button", { class: "btn ghost", id: "btn-skip", onclick: skipAnim }, "⏩ Saltar", h("span", { class: "kbd-hint" }, "S")));
    } else if (G.mode === "attack") {
      actions.append(
        h("button", { class: "btn ghost", id: "btn-cancel-attack", onclick: () => { G.mode = "main"; G.sel.clear(); setTicker(); renderGame(); } }, "Cancelar", h("span", { class: "kbd-hint" }, "Esc")),
        h("button", { class: "btn ghost", id: "btn-all", onclick: () => { E.readyAttackers(G.g, 0).forEach(i => G.sel.add(i)); setTicker(); renderGame(); } }, "Todos", h("span", { class: "kbd-hint" }, "T")),
        h("button", { class: "btn red", id: "btn-confirm-attack", disabled: !G.sel.size, onclick: confirmAttack }, `⚔️ Atacar (${G.sel.size})`, h("span", { class: "kbd-hint" }, "A")));
    } else if (G.mode === "target") {
      actions.append(h("button", { class: "btn ghost", id: "btn-cancel-target", onclick: () => { G.mode = "main"; G.pending = null; setTicker(); renderGame(); } }, "Cancelar jugada", h("span", { class: "kbd-hint" }, "Esc")));
    } else {
      const canAtk = myTurn && ready.length > 0 && G.mode === "main";
      actions.append(
        h("button", { class: "btn red", id: "btn-attack", disabled: !canAtk || G.mode === "block", onclick: startAttackMode }, "⚔️ Atacar", h("span", { class: "kbd-hint" }, "A")),
        h("button", { class: "btn gold", id: "btn-end", disabled: !myTurn || G.mode !== "main", onclick: endMyTurn }, "Terminar turno", h("span", { class: "kbd-hint" }, "Espacio")));
    }

    ensureMesas();
    const mesa = MESAS[S.mesa] || MESAS.clasico;
    const game = h("div", { class: "game mesa-" + S.mesa + " " + (v.active === 0 ? "turn-me" : "turn-foe") + " m-" + G.mode }, mesaFx(S.mesa), top, histStrip(),
      h("div", { class: "zone enemy" }, strip(1), synRow(1), board(1)),
      h("div", { class: "tickrow" }, mesaProp(mesa.props[0], "l"), ticker, mesaProp(mesa.props[1], "r")), sanct(),
      h("div", { class: "zone me" }, synRow(0), board(0), strip(0)),
      hand, actions);
    if (G.mode === "block" && live) { const bs = blockSheet(); if (G.sheetShown) bs.style.animation = "none"; G.sheetShown = true; game.append(bs); }
    else G.sheetShown = false;
    const old = view.firstElementChild;
    if (old && old.classList.contains("game") && !view.__noPatch) { patchNode(old, game, 5, true); view.__patched = true; }
    else { view.replaceChildren(game); view.__patched = true; }
    IMG_POOL.clear();
    { const hd = view.querySelector(".hand");          // la mano guarda su desplazamiento sola (sin medirla en cada dibujo)
      if (hd && !hd.__sc) { hd.__sc = 1; hd.scrollLeft = G.handScroll || 0; hd.addEventListener("scroll", () => { G.handScroll = hd.scrollLeft; }, { passive: true }); } }
    G.sv = G.svNew; G.synPrev = G.synNew;
    if (G.synFlash) { SFX.play("heal"); haptic("soft"); }
    if (G.links.length && !RM) drawBroLinks(G.links.splice(0));
  }
  /* Redibujo sin tirones: en vez de cambiar todo el tablero, se deja intacto lo que se ve igual (isEqualNode es nativo y rápido)
     y solo se reemplaza lo que cambió. Así el celular no recalcula estilos ni posiciones de 250 elementos en cada jugada. */
  /* solo se entra en contenedores "mudos" (sin acciones propias); todo lo demás (cartas, botones) se deja tal cual si es idéntico o se reemplaza entero,
     así nunca queda un botón viejo apuntando a otra carta */
  const PATCH_IN = /^(zone|board|hand|tickrow|strip|syn-row|coins|sanct|who|sub2|totems|sps)$/;
  function patchNode(o, n, depth, isRoot) {
    if (isRoot) { if (o.className !== n.className) o.className = n.className; return patchKids(o, n, depth); }
    if (o.isEqualNode(n)) return;
    const kind = (n.className && typeof n.className === "string") ? n.className.split(" ")[0] : "";
    if (depth > 0 && o.tagName === n.tagName && o.className === n.className && PATCH_IN.test(kind) && o.children.length === n.children.length && o.childNodes.length === n.childNodes.length) {
      for (const at of [...o.attributes]) if (!n.hasAttribute(at.name)) o.removeAttribute(at.name);
      for (const at of n.attributes) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
      const oc = [...o.childNodes], nc = [...n.childNodes];
      for (let i = 0; i < oc.length; i++) {
        if (oc[i].nodeType === 1 && nc[i].nodeType === 1) patchNode(oc[i], nc[i], depth - 1, false);
        else if (oc[i].nodeType === 3 && nc[i].nodeType === 3) { if (oc[i].data !== nc[i].data) oc[i].data = nc[i].data; }
        else if (!oc[i].isEqualNode(nc[i])) oc[i].replaceWith(nc[i]);
      }
      return;
    }
    o.replaceWith(n);
  }
  function patchKids(o, n, depth) {          // la raíz: puede cambiar la cantidad de hijos (aparece la hoja de bloqueo)
    const on = [...o.children], nn = [...n.children];
    for (let i = 0; i < nn.length; i++) {
      const oc = on[i], nc = nn[i];
      if (!oc) { o.append(nc); continue; }
      if (oc.tagName === nc.tagName && oc.className.split(" ")[0] === nc.className.split(" ")[0]) patchNode(oc, nc, depth - 1, false);
      else oc.replaceWith(nc);
    }
    for (let i = nn.length; i < on.length; i++) on[i].remove();
  }
  /* Hermandad que se activa: un instante, un hilo de luz entre las cartas del mismo grupo */
  function drawBroLinks(list) {
    const fxl = $("#fx"); if (!fxl) return;
    const base = fxl.getBoundingClientRect(), seen = new Set();
    for (const { pi, race } of list) {
      const els = [...document.querySelectorAll(`.${pi === 0 ? "my-allies" : "foe-allies"} .card[data-race="${CSS.escape(race)}"]`)];
      if (els.length < 2 || seen.has(pi + race)) continue; seen.add(pi + race);
      const pts = els.map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2 - base.left, r.top + r.height / 2 - base.top]; });
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[j], len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
        const ln = h("div", { class: "bro-link", style: `left:${x1}px;top:${y1}px;width:${len}px;transform:rotate(${ang}deg)` });
        fxl.append(ln);
        ln.animate([{ opacity: 0, transform: `rotate(${ang}deg) scaleX(.1)` }, { opacity: 1, transform: `rotate(${ang}deg) scaleX(1)`, offset: .35 }, { opacity: 0, transform: `rotate(${ang}deg) scaleX(1)` }], { duration: 950, easing: "ease-out" }).finished.then(() => ln.remove()).catch(() => ln.remove());
      }
      els.forEach(e => e.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.6) drop-shadow(0 0 6px #ffd24a)", offset: .3 }, { filter: "brightness(1)" }], { duration: 900 }));
    }
  }

  /* cementerio: lista completa con miniaturas, separada en Aliados, Talismanes, Oros (y otros) */
  function openGraveyard(pi) {
    const p = liveView().players[pi];
    const groups = [["Aliados", c => c.type === "aliado"], ["Talismanes", c => c.type === "talisman"], ["Oros", c => c.type === "oro"], ["Armas y tótems", c => c.type === "arma" || c.type === "totem"]];
    const body = h("div", null);
    for (const [title, fn] of groups) {
      const list = p.cem.filter(x => x && x.card && fn(x.card));
      if (!list.length) continue;
      body.append(h("h3", { class: "gv-h" }, `${title} (${list.length})`), h("div", { class: "grid g4" }, list.slice().reverse().map(x => { const el = cardEl(x.card, { compact: true, hideCredit: true }); el.addEventListener("click", () => openCard(x.card)); return el; })));
    }
    if (!p.cem.length) body.append(h("p", { class: "muted center", style: "margin:20px 0" }, "El cementerio está vacío."));
    const ov = openOverlay(h("div", { class: "sheet", id: "grave-sheet" }, h("h2", null, `${ic("grave")} Cementerio de ${p.name} (${p.cem.length})`), body,
      h("button", { class: "btn ghost block", style: "margin-top:10px", onclick: () => ov.remove() }, "Cerrar")), "bottom");
  }

  /* ----- interacción en la mesa ----- */
  function onHandTap(inst) {
    const g = G.g;
    if (G.busy) return toast("Espera: se está resolviendo la jugada");
    if (G.mode === "block") return;
    const chk = E.canPlay(g, 0, inst.iid), c = inst.card;
    openCard(c, { actions: [{ label: c.type === "oro" ? "Bajar oro" : "Jugar", cls: "gold", disabled: !chk.ok, reason: chk.reason, onClick: () => {
      if (chk.target) { G.mode = "target"; G.pending = { iid: inst.iid, targets: chk.targets, card: c }; setTicker(); renderGame(); }
      else doPlay(inst.iid, null);
    } }] });
  }
  function doPlay(iid, target) {
    G.mode = "main"; G.pending = null; G.sel.clear();
    haptic("light");
    if (G.online) return onlineSendAct({ k: "play", iid, target });
    runBurst(() => E.play(G.g, 0, iid, target), { own: true });
  }
  function allyDetail(pi, a) {
    const v = liveView(), card = a.card, p = v.players[pi];
    const live = [`Fuerza ahora: ${E.strength(v, pi, a, "base")} · atacando ${E.strength(v, pi, a, "atk")} · bloqueando ${E.strength(v, pi, a, "blk")}`];
    if (a.sick) live.push("💤 Cansado: no puede atacar este turno.");
    const eff = [], seen = new Set(), base = E.breakdown(v, pi, a, "base");
    const line = (b, pre) => `${pre}${b.label}: ${b.v > 0 ? "+" : ""}${b.v}`;
    for (const b of base) { eff.push(line(b, "")); seen.add(b.k); }
    for (const b of E.breakdown(v, pi, a, "atk")) if (!seen.has(b.k)) eff.push(line(b, "⚔️ al atacar · "));
    for (const b of E.breakdown(v, pi, a, "blk")) if (!seen.has(b.k)) eff.push(line(b, "🛡️ al bloquear · "));
    for (const w of a.weapons) {
      const [atk, blk, unb] = C.WEAPON[w.card.id] || [0, 0, false], bits = [];
      if (atk) bits.push(`+${atk} al atacar`); if (blk) bits.push(`+${blk} al bloquear`); if (unb) bits.push("imbloqueable");
      eff.push(`${w.card.emoji} ${w.card.name}: ${bits.join(", ")}`);
    }
    if (E.unblockable(a, v, pi)) eff.push("👻 Imbloqueable: no se puede bloquear");
    live.push(eff.length ? "✨ Efectos actuales:" : "✨ Sin efectos extra por ahora.");
    live.push(...eff.map(x => "• " + x));
    const fr = C.FRANCHISE && C.FRANCHISE[card.source];
    if (fr) live.push(`${(C.SOURCES[card.source] || {}).emoji} ${fr.name}: ${E.franchiseCount(p, card.source)}/${E.FRANCHISE_MIN} aliados${E.franchiseOn(p, card.source) ? " · ACTIVA" : ""}`);
    openCard(card, { str: E.strength(v, pi, a, "base"), live });
  }
  function onAllyTap(pi, a) {
    if (G.busy) return allyDetail(pi, a);
    const iid = a.inst.iid;
    if (G.mode === "target" && G.pending && G.pending.targets.includes(iid)) return doPlay(G.pending.iid, iid);
    if (G.mode === "attack" && pi === 0) {
      if (!E.readyAttackers(G.g, 0).includes(iid)) return allyDetail(pi, a);
      if (G.sel.has(iid)) G.sel.delete(iid); else { G.sel.add(iid); sayLine(a.card, "sel", "s" + G.g.turn + ":" + iid); }
      setTicker(); return renderGame();
    }
    allyDetail(pi, a);
  }
  /* ----- arrastrar y soltar (estilo Hearthstone): jugar, apuntar, atacar y bloquear. Pointer events: dedo y mouse; tocar sigue abriendo el detalle ----- */
  const DND = { st: null, endAt: 0, dragged: false };
  const dndOK = () => UI.screen === "game" && G && G.g && !G.busy && !G.view && G.g.phase !== "over";
  let dndSvg = null, dndPred = null;
  const SVGNS = "http://www.w3.org/2000/svg";
  function dndArrow(cls) {
    if (!dndSvg) {
      dndSvg = document.createElementNS(SVGNS, "svg"); dndSvg.setAttribute("class", "dnd-svg");
      ["ab", "ai", "ah"].forEach(c => { const p = document.createElementNS(SVGNS, "path"); p.setAttribute("class", c); dndSvg.append(p); });
    }
    dndSvg.setAttribute("class", "dnd-svg " + cls); document.body.append(dndSvg); return dndSvg;
  }
  /* flecha curva con punta: curva cuadrática (siempre combada hacia arriba) y triángulo al final */
  function drawArrow(sx, sy, ex, ey) {
    const [ab, ai, ah] = dndSvg.children;
    const dx = ex - sx, dy = ey - sy, dist = Math.hypot(dx, dy) || 1;
    let nx = -dy / dist, ny = dx / dist; if (ny > 0) { nx = -nx; ny = -ny; }
    const off = Math.min(90, dist * .28), cx = (sx + ex) / 2 + nx * off, cy = (sy + ey) / 2 + ny * off;
    let tx = ex - cx, ty = ey - cy; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const bx = ex - tx * 22, by = ey - ty * 22, d = `M${sx.toFixed(1)},${sy.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
    ab.setAttribute("d", d); ai.setAttribute("d", d);
    ah.setAttribute("d", `M${ex.toFixed(1)},${ey.toFixed(1)} L${(bx - ty * 15).toFixed(1)},${(by + tx * 15).toFixed(1)} L${(bx + ty * 15).toFixed(1)},${(by - tx * 15).toFixed(1)} Z`);
  }
  function dndDown(e) {
    if (DND.st || !dndOK() || (e.pointerType === "mouse" && e.button > 0)) return;
    const g = G.g, T = e.target; if (!T || !T.closest) return;
    let st = null;
    const hc = T.closest(".hand .hc");
    if (hc) {
      if (g.active !== 0 || g.phase !== "main" || G.mode === "block") return;
      const inst = g.players[0].hand.find(x => String(x.iid) === hc.dataset.iid); if (!inst) return;
      st = { kind: "hand", inst, src: hc };
    } else {
      const al = T.closest(".my-allies .card[data-iid]"); if (!al) return;
      const a = g.players[0].allies.find(x => String(x.inst.iid) === al.dataset.iid); if (!a) return;
      if (G.mode === "block" && g.phase === "block") st = { kind: "block", a, iid: a.inst.iid, src: al };
      else if ((G.mode === "main" || G.mode === "attack") && g.active === 0 && g.phase === "main") st = { kind: "attack", a, iid: a.inst.iid, src: al };
      else return;
    }
    Object.assign(st, { pid: e.pointerId, x0: e.clientX, y0: e.clientY, px: e.clientX, py: e.clientY, lpx: e.clientX, vel: 0, started: false, touch: e.pointerType === "touch" });
    DND.st = st; DND.dragged = false;
    document.addEventListener("pointermove", dndMove, true);
    document.addEventListener("pointerup", dndUp, true);
    document.addEventListener("pointercancel", dndUp, true);
  }
  function dndMove(e) {
    const st = DND.st; if (!st || e.pointerId !== st.pid) return;
    st.px = e.clientX; st.py = e.clientY;
    if (!st.started) {
      const dx = e.clientX - st.x0, dy = e.clientY - st.y0;
      if (Math.hypot(dx, dy) < 8) return;
      if (st.kind === "hand" && st.touch && !(dy < 0 && -dy > Math.abs(dx) * .6)) return dndStop();     // gesto horizontal: es para desplazar la mano
      dndStart(st); if (!st.started) return;
    }
    if (e.cancelable) e.preventDefault();
    dndHover(st);
  }
  function dndStart(st) {
    const g = G.g, q = id => document.querySelector(`#view .card[data-iid="${id}"]`);
    const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    if (st.kind === "hand") {
      st.chk = E.canPlay(g, 0, st.inst.iid);
      if (G.mode === "target") { G.mode = "main"; G.pending = null; }
      const r = st.src.getBoundingClientRect(), card = st.src.firstChild.cloneNode(true);
      st.gw = r.width; st.gh = r.height;
      st.ghost = h("div", { class: "dnd-ghost" + (st.chk.ok ? "" : " cant"), style: `width:${r.width}px;height:${r.height}px` }, card);
      document.body.append(st.ghost);
      st.src.classList.add("dnd-src");
      if (st.chk.target) {       // carta con objetivo: se queda arriba de la mano y sale la flecha
        const handTop = $("#hand").getBoundingClientRect().top;
        st.anchor = [r.left + r.width / 2, Math.min(r.top, handTop) - 34];
        st.sx = st.anchor[0]; st.sy = st.anchor[1];
        dndArrow(st.chk.target === "enemy" ? "atk" : "own");
        st.chk.targets.forEach(id => { const el = q(id); if (el) el.classList.add("dnd-tgt"); });
      }
    } else if (st.kind === "attack") {
      if (!E.readyAttackers(g, 0).includes(st.iid)) {
        shake(st.src); haptic("medium"); toast(st.a.sick ? "Está cansado: no puede atacar este turno" : "Ese aliado no puede atacar"); return dndStop();
      }
      [st.sx, st.sy] = center(st.src); dndArrow("atk"); st.src.classList.add("dnd-src");
    } else {
      [st.sx, st.sy] = center(st.src); dndArrow("blk"); st.src.classList.add("dnd-src");
      g.attack.attackers.forEach(id => { const el = q(id), att = g.players[1].allies.find(a => a.inst.iid === id); if (el && att && !E.unblockable(att, g, 1)) el.classList.add("dnd-tgt"); });
    }
    st.started = true; DND.dragged = true; haptic("light"); SFX.play("draw");
    st.zMe = $("#view .zone.me"); st.zFoe = $("#view .zone.enemy"); st.hand = $("#hand");
    st.raf = requestAnimationFrame(dndFrame);
  }
  function dndHover(st) {
    const g = G.g, el = document.elementFromPoint(st.px, st.py), c = el && el.closest && el.closest(".card[data-iid]");
    let tgt = null;
    if (c && c.classList.contains("dnd-tgt")) tgt = c;
    if (tgt !== st.hover) {
      if (st.hover) st.hover.classList.remove("dnd-hover");
      if (tgt) { tgt.classList.add("dnd-hover"); haptic("soft"); }
      st.hover = tgt;
      if (dndPred) { dndPred.remove(); dndPred = null; }
      if (tgt && st.kind === "block") {      // previsión en vivo: gana, pierde o empata
        const att = g.players[1].allies.find(a => String(a.inst.iid) === tgt.dataset.iid);
        if (att) {
          const as = E.strength(g, 1, att, "atk"), bs = E.strength(g, 0, st.a, "blk"), r = bs > as ? ["win", "Gana"] : bs === as ? ["tie", "Empatan"] : ["lose", "Pierde"], b = tgt.getBoundingClientRect();
          dndPred = h("div", { class: "dnd-pred " + r[0], style: `left:${b.left + b.width / 2}px;top:${b.top - 6}px` }, `🛡️${bs} vs ⚔️${as} · ${r[1]}`);
          document.body.append(dndPred);
        }
      }
    }
    const inRect = (z, y) => z && y >= z.getBoundingClientRect().top && y <= z.getBoundingClientRect().bottom;
    const handTop = st.hand ? st.hand.getBoundingClientRect().top : 1e9;
    st.zMe && st.zMe.classList.toggle("dnd-zone", (st.kind === "hand" && !st.chk.target && st.py < handTop - 6 && st.py > (st.zFoe ? st.zFoe.getBoundingClientRect().bottom : 0)) || (st.kind === "attack" && G.sel.has(st.iid) && inRect(st.zMe, st.py)));
    st.zFoe && st.zFoe.classList.toggle("dnd-zone", st.kind === "attack" && st.py <= st.zFoe.getBoundingClientRect().bottom + 8);
  }
  function dndFrame() {
    const st = DND.st; if (!st || !st.started) return;
    if (st.ghost) {
      const dv = st.px - st.lpx; st.lpx = st.px; st.vel += (dv - st.vel) * .25;
      st.ghost.style.transform = st.anchor ? `translate3d(${st.anchor[0] - st.gw / 2}px,${st.anchor[1] - st.gh / 2}px,0) scale(1.18)`
        : `translate3d(${st.px - st.gw / 2}px,${st.py - st.gh * .55}px,0) rotate(${Math.max(-16, Math.min(16, st.vel * 1.4)).toFixed(1)}deg) scale(1.15)`;
    }
    if (dndSvg && dndSvg.isConnected) {
      let ex = st.px, ey = st.py;
      if (st.hover) { const r = st.hover.getBoundingClientRect(); ex = r.left + r.width / 2; ey = r.top + r.height / 2; }
      drawArrow(st.sx, st.sy, ex, ey);
    }
    st.raf = requestAnimationFrame(dndFrame);
  }
  function dndStop() {
    const st = DND.st; if (!st) return;
    document.removeEventListener("pointermove", dndMove, true); document.removeEventListener("pointerup", dndUp, true); document.removeEventListener("pointercancel", dndUp, true);
    cancelAnimationFrame(st.raf); DND.st = null;
    document.querySelectorAll(".dnd-tgt,.dnd-hover,.dnd-zone,.dnd-src").forEach(el => el.classList.remove("dnd-tgt", "dnd-hover", "dnd-zone", "dnd-src"));
    if (dndSvg) dndSvg.remove(); if (dndPred) { dndPred.remove(); dndPred = null; }
  }
  function dndUp(e) {
    const st = DND.st; if (!st || e.pointerId !== st.pid) return;
    const ok = e.type === "pointerup"; dndStop();
    if (st.started) { DND.endAt = performance.now(); dndDrop(st, ok); }
  }
  function dndReturn(st) {      // la carta vuelve a su lugar en la mano
    const gh = st.ghost; if (!gh) return;
    if (RM || !gh.animate) return gh.remove();
    const r = st.src.isConnected ? st.src.getBoundingClientRect() : null, cur = gh.style.transform;
    gh.animate([{ transform: cur, opacity: 1 }, { transform: r ? `translate3d(${r.left}px,${r.top}px,0) scale(1)` : cur, opacity: r ? .7 : 0 }], { duration: 230, easing: "ease-out", fill: "forwards" }).finished.then(() => gh.remove()).catch(() => gh.remove());
  }
  function dndNo(st, reason) {      // "no": vibración, temblor y el motivo
    haptic("medium"); if (reason) toast(reason);
    const gh = st.ghost; if (!gh || RM || !gh.animate) return dndReturn(st);
    const t = gh.style.transform;
    gh.animate([{ transform: t }, { transform: t + " translateX(-12px)" }, { transform: t + " translateX(12px)" }, { transform: t + " translateX(-7px)" }, { transform: t }], { duration: 320 }).finished.then(() => dndReturn(st)).catch(() => dndReturn(st));
  }
  function dndDrop(st, ok) {
    const g = G.g;
    if (!ok || !dndOK()) return dndReturn(st);
    if (st.kind === "hand") {
      const iid = st.inst.iid;
      if (st.chk.target) {
        const tgt = st.hover, tid = tgt && st.chk.targets.find(t => String(t) === tgt.dataset.iid);
        if (tid != null && st.chk.ok) { if (st.ghost) st.ghost.remove(); return doPlay(iid, tid); }
        return dndReturn(st);
      }
      if (!(st.py < $("#hand").getBoundingClientRect().top - 6)) return dndReturn(st);
      if (!st.chk.ok) return dndNo(st, st.chk.reason);
      if (st.ghost && st.ghost.animate && !RM) st.ghost.animate([{ transform: st.ghost.style.transform, opacity: 1 }, { transform: st.ghost.style.transform + " scale(1.2)", opacity: 1, offset: .4 }, { transform: st.ghost.style.transform + " scale(.85)", opacity: 0 }], { duration: 200 }).finished.then(() => st.ghost.remove()).catch(() => st.ghost.remove());
      else if (st.ghost) st.ghost.remove();
      return doPlay(iid, null);
    }
    if (st.kind === "attack") {
      const foe = $("#view .zone.enemy"), me = $("#view .zone.me");
      if (foe && st.py <= foe.getBoundingClientRect().bottom + 8) {
        if (!G.sel.has(st.iid)) { G.mode = "attack"; G.sel.add(st.iid); haptic("medium"); SFX.play("alert"); { const me = G.g.players[0].allies.find(x => x.inst.iid === st.iid); if (me) sayLine(me.card, "sel", "s" + G.g.turn + ":" + st.iid); } setTicker(); renderGame(); }
      } else if (me && G.sel.has(st.iid) && st.py >= me.getBoundingClientRect().top) {
        G.sel.delete(st.iid); haptic("light"); setTicker(); renderGame();
      }
      return;
    }
    const tgt = st.hover, aid = tgt && g.attack.attackers.find(id => String(id) === tgt.dataset.iid);
    if (aid == null) return;
    G.blocks[aid] = st.iid;
    for (const k of Object.keys(G.blocks)) if (String(k) !== String(aid) && G.blocks[k] === st.iid) delete G.blocks[k];
    haptic("medium"); SFX.play("block"); renderGame();
  }
  document.addEventListener("pointerdown", dndDown, true);
  document.addEventListener("click", e => { if (DND.dragged && performance.now() - DND.endAt < 400) { e.stopPropagation(); e.preventDefault(); DND.dragged = false; } }, true);
  document.addEventListener("dragstart", e => { if (UI.screen === "game") e.preventDefault(); });

  function startAttackMode() {
    const ready = E.readyAttackers(G.g, 0);
    if (!ready.length) return toast("No tienes aliados listos para atacar");
    G.mode = "attack"; G.sel.clear(); setTicker(); renderGame();
  }
  function confirmAttack() {
    const ids = [...G.sel], g = G.g;
    if (!ids.length) return;
    haptic("medium");
    if (G.online) { G.mode = "main"; return onlineSendAct({ k: "attack", iids: ids }); }
    runBurst(() => {
      const r = E.attack(g, 0, ids);
      if (r.ok && g.phase === "block") { const bl = E.aiBlocks(g, 1); G.plan = buildPlan(g, 0, bl); E.block(g, 1, bl); }
      return r;
    });
  }
  /* ----- mecha de turno (estilo la cuerda de Hearthstone): 75 s por turno, se ve en los últimos 20 s ----- */
  const TURN_MS = 75000, FUSE_MS = 20000;
  const Fuse = (() => {
    let raf = 0, last = 0, left = TURN_MS, key = "", cv = null, cx = null, parts = [], stopLoop = null, started = false, ended = false;
    const counting = () => !!(G && S.timer !== false && G.g.active === 0 && G.g.phase !== "over" && !G.busy && !G.view && !document.hidden && !modalRoot().firstChild);
    function ensureCv() {
      if (cv) return;
      cv = h("canvas", { id: "fuse", "aria-hidden": "true" }); document.body.append(cv); cx = cv.getContext("2d");
    }
    function hide() { if (cv) cv.style.opacity = 0; if (stopLoop) { stopLoop(); stopLoop = null; } }
    function stopAll() { hide(); started = false; parts = []; cancelAnimationFrame(raf); raf = 0; if (cv) { cv.remove(); cv = null; cx = null; } }
    function draw(rect, t) {
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(rect.width - 24), H = 56;
      const w = Math.round(W * dpr), hh = Math.round(H * dpr);
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      cv.style.width = W + "px"; cv.style.height = H + "px"; cv.style.left = (rect.left + 12) + "px"; cv.style.top = (rect.top + rect.height / 2 - H / 2) + "px";
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
      const x0 = 8, x1 = W - 8, frac = Math.max(0, Math.min(1, left / FUSE_MS)), tip = x0 + (x1 - x0) * frac, y = H / 2;
      // cuerda: base oscura, trenzado claro, brasa cerca de la punta
      cx.lineCap = "round";
      cx.strokeStyle = "#1a0f06"; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(tip, y); cx.stroke();
      const gr = cx.createLinearGradient(x0, 0, tip, 0); gr.addColorStop(0, "#8a6a3a"); gr.addColorStop(Math.max(0, 1 - 26 / Math.max(30, tip - x0)), "#c9a566"); gr.addColorStop(1, "#ff9a2e");
      cx.strokeStyle = gr; cx.lineWidth = 4.6; cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(tip, y); cx.stroke();
      cx.strokeStyle = "#2b1a0a99"; cx.lineWidth = 4.6; cx.setLineDash([2.2, 5]); cx.lineDashOffset = 0; cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(tip, y); cx.stroke(); cx.setLineDash([]);
      // chispa
      const fl = 1 + Math.sin(t / 45) * .18 + Math.random() * .18, R = 15 * fl;
      const g1 = cx.createRadialGradient(tip, y, 0, tip, y, R * 1.8); g1.addColorStop(0, "#fffbe0ff"); g1.addColorStop(.25, "#ffd24aee"); g1.addColorStop(.6, "#ff7a1a66"); g1.addColorStop(1, "#ff3b0000");
      cx.fillStyle = g1; cx.beginPath(); cx.arc(tip, y, R * 1.8, 0, 7); cx.fill();
      cx.save(); cx.translate(tip, y); cx.rotate(t / 260); cx.strokeStyle = "#fff6c8"; cx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) { cx.rotate(Math.PI / 3); cx.beginPath(); cx.moveTo(3, 0); cx.lineTo(R * (i % 2 ? .85 : 1.25), 0); cx.stroke(); }
      cx.restore();
      cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(tip, y, 3.4, 0, 7); cx.fill();
      // partículas
      if (frac > 0 && !RM) for (let i = 0; i < 2; i++) parts.push({ x: tip, y, vx: (Math.random() - .3) * 70 + 10, vy: -Math.random() * 70 - 10, l: 1, d: .7 + Math.random() * .8, r: 1 + Math.random() * 1.6 });
      for (const p of parts) {
        p.l -= p.d * dtS; p.x += p.vx * dtS; p.y += p.vy * dtS; p.vy += 140 * dtS;
        cx.globalAlpha = Math.max(0, p.l); cx.fillStyle = p.l > .55 ? "#ffe28a" : "#ff8a2a"; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill();
      }
      cx.globalAlpha = 1; parts = parts.filter(p => p.l > 0 && p.y < H + 6).slice(-60);
    }
    let dtS = .016;
    function expire() {
      ended = true; if (stopLoop) { stopLoop(); stopLoop = null; }
      SFX.play("fuse_end"); haptic("medium");
      dndStop(); G.mode = "main"; G.sel.clear(); G.pending = null;
      toast("Se acabó el tiempo");
      endMyTurn();
    }
    function frame(now) {
      raf = 0;
      if (!(UI.screen === "game" && G)) return stopAll();
      raf = requestAnimationFrame(frame);
      const dt = Math.min(250, now - (last || now)); last = now; dtS = dt / 1000;
      const g = G.g;
      const nap = () => { cancelAnimationFrame(raf); raf = 0; setTimeout(() => { if (!raf && UI.screen === "game") raf = requestAnimationFrame(frame); }, 200); };   // sin mecha a la vista: revisa 5 veces por segundo, no 120
      if (g.active !== 0 || g.phase === "over") { key = ""; ended = false; left = TURN_MS; started = false; nap(); return hide(); }
      const k = G.g.turn + ":" + G.g.active;
      if (k !== key) { key = k; left = TURN_MS; started = false; ended = false; hide(); }
      if (S.timer === false || ended) { nap(); return hide(); }
      if (counting()) {
        left -= dt;
        if (left <= 0) { left = 0; return expire(); }
      } else if (stopLoop) { stopLoop(); stopLoop = null; }
      if (left > FUSE_MS) { nap(); return hide(); }
      const sc = document.querySelector(".sanct"); if (!sc) return hide();
      ensureCv();
      if (!started) { started = true; SFX.play("fuse_start"); haptic("soft"); }
      if (counting() && !stopLoop) stopLoop = SFX.loop("fuse");
      cv.style.opacity = 1; cv.classList.toggle("urgent", left < 6000);
      draw(sc.getBoundingClientRect(), now);
    }
    return { start() { last = 0; if (!raf) raf = requestAnimationFrame(frame); }, stop: stopAll, left: () => left, force(ms) { left = ms; } };
  })();
  function endMyTurn() {
    const g = G.g;
    if (G.online) { if (g.active !== 0 || g.phase !== "main") return; return onlineSendAct({ k: "end" }); }
    G.rivalStart = g.log.length;
    runBurst(() => { E.endTurn(g, 0); return E.aiTurn(g, 1); });
  }
  function confirmBlocks() {
    haptic("medium");
    const g = G.g, blocks = Object.assign({}, G.blocks);
    const plan = Object.assign({ begin: true }, buildPlan(g, 1, blocks));
    if (G.online) { G.online.plan = plan; G.mode = "ai"; return onlineSendAct({ k: "block", blocks }); }
    runBurst(() => { E.block(g, 0, blocks); return E.aiFinish(g, 1); }, { plan });
  }
  function exitGame() {
    if (G.g.phase === "over") { leaveGame(); return; }
    if (G.online) return confirmBox("¿Rendirte?", `Pierdes contra ${G.g.players[1].name}. La partida termina para los dos.`, "Rendirme", () => { netSend({ t: "act", a: { k: "give" } }); }, true);
    confirmBox("¿Abandonar la partida?", "Contará como derrota. No pierdes nada: puedes reintentar.", "Abandonar", leaveGame, true);
  }
  function leaveGame() {
    const k = G && G.kind; if (k === "online") netForget();
    G = null; UI.screen = k === "practice" ? "practice" : k === "online" ? "online" : "tower"; closeModal(true);
    const s = $("#summary"); if (s) s.remove(); const f = $("#fx"); if (f) f.replaceChildren();
    render();
  }

  /* ----- modo bloqueo ----- */
  function blockPreview() {
    const g = G.g, A = g.players[1], D = g.players[0];
    const atks = g.attack.attackers.map(id => A.allies.find(a => a.inst.iid === id)).filter(Boolean);
    const wall = 2 * D.totems.filter(t => t.card.effect === "totem_muralla").length;
    let dmg = 0;
    for (const att of atks) if (E.unblockable(att, g, 1) || G.blocks[att.inst.iid] == null) dmg += E.strength(g, 1, att, "atk");
    const real = Math.max(0, dmg - wall);
    return h("div", { class: "preview" + (real >= D.castle.length ? " danger" : ""), id: "block-preview" },
      real ? `💥 Recibirás ${real} de daño${wall ? ` (Muralla frena ${Math.min(wall, dmg)})` : ""} · castillo ${D.castle.length} → ${Math.max(0, D.castle.length - real)}` : "✅ No recibirás daño");
  }
  function blockSheet() {
    if (!G.sheetFull) {      // barra compacta: la mesa queda visible para arrastrar bloqueadores
      return h("div", { class: "sheet block compact", id: "block-sheet", style: "position:absolute;left:0;right:0;bottom:0;border-radius:22px 22px 0 0;z-index:20;padding:10px 12px calc(10px + var(--safe-b))" },
        h("div", { class: "muted center", style: "font-size:13px;font-weight:800" }, "🛡️ Arrastra tus aliados sobre los atacantes para bloquear"),
        blockPreview(),
        h("div", { class: "row" }, h("button", { class: "btn ghost", id: "btn-sheet-full", onclick: () => { G.sheetFull = true; renderGame(); } }, "📋 Lista", h("span", { class: "kbd-hint" }, "L")),
          h("button", { class: "btn gold grow", id: "btn-confirm-blocks", onclick: confirmBlocks }, "Confirmar bloqueos", h("span", { class: "kbd-hint" }, "Enter"))));
    }
    const g = G.g, A = g.players[1], D = g.players[0];
    const atks = g.attack.attackers.map(id => A.allies.find(a => a.inst.iid === id)).filter(Boolean);
    const sheet = h("div", { class: "sheet block", id: "block-sheet", style: "position:absolute;left:0;right:0;bottom:0;max-height:64%;border-radius:22px 22px 0 0;z-index:20;padding:12px 12px calc(12px + var(--safe-b))" });
    sheet.append(h("div", { class: "row" }, h("h3", { class: "grow" }, "🛡️ Elige cómo bloquear"), h("button", { class: "btn ghost sm", id: "btn-sheet-min", onclick: () => { G.sheetFull = false; renderGame(); } }, "▾ Ver mesa")));
    const wall = 2 * D.totems.filter(t => t.card.effect === "totem_muralla").length;
    let dmg = 0;
    const usedBy = {};
    for (const [a, b] of Object.entries(G.blocks)) usedBy[b] = a;
    for (const att of atks) {
      const aid = att.inst.iid, as = E.strength(g, 1, att, "atk"), unb = E.unblockable(att, g, 1);
      const row = h("div", { class: "brow", "data-atk": aid });
      row.append(h("div", { class: "atkc" }, cardEl(att.card, { compact: true, str: as, hideCredit: true, extra: "atk" }), `⚔️ ${as}`));
      const opts = h("div", { class: "opts" });
      if (unb) opts.append(h("div", { class: "muted", style: "font-size:13px;align-self:center" }, "👻 Imbloqueable: no se puede bloquear."));
      else {
        const none = h("button", { class: "opt none" + (G.blocks[aid] == null ? " pick" : ""), "data-none": aid, onclick: () => { delete G.blocks[aid]; renderGame(); } }, "No bloquear");
        opts.append(none);
        for (const b of D.allies) {
          const bid = b.inst.iid, bs = E.strength(g, 0, b, "blk");
          const taken = usedBy[bid] != null && String(usedBy[bid]) !== String(aid);
          const res = bs > as ? ["win", "Gana"] : bs === as ? ["tie", "Empate"] : ["lose", "Pierde"];
          opts.append(h("button", { class: "opt" + (G.blocks[aid] === bid ? " pick" : "") + (taken ? " used" : ""), "data-blk": bid, "data-for": aid,
            onclick: () => { G.blocks[aid] = bid; for (const k of Object.keys(G.blocks)) if (k !== String(aid) && G.blocks[k] === bid) delete G.blocks[k]; renderGame(); } },
            cardEl(b.card, { compact: true, str: bs, hideCredit: true }), h("span", { class: "res " + res[0] }, `🛡️${bs} ${res[1]}`)));
        }
      }
      row.append(opts); sheet.append(row);
      if (unb || G.blocks[aid] == null) dmg += as;
    }
    const real = Math.max(0, dmg - wall), left = D.castle.length - real;
    sheet.append(h("div", { class: "preview" + (real >= D.castle.length ? " danger" : "") },
      real ? `💥 Recibirás ${real} de daño${wall ? ` (Muralla frena ${Math.min(wall, dmg)})` : ""} · castillo ${D.castle.length} → ${Math.max(0, left)}` : "✅ No recibirás daño"));
    sheet.append(h("button", { class: "btn gold block", id: "btn-confirm-blocks", onclick: confirmBlocks }, "Confirmar bloqueos"));
    return sheet;
  }

  /* ----- fin de la partida y premios ----- */
  function grantReward() {
    if (G.rewarded) return G.rewarded;
    if (G.kind === "online") {       // v48: marcador contra ese amigo
      try { const O = G.online, f = O && O.rivalFid && friends()[O.rivalFid]; if (f && !O.counted) { O.counted = true; if (G.g.winner === 0) f.w = (f.w || 0) + 1; else f.l = (f.l || 0) + 1; f.t = Date.now(); save(); } } catch (e) { }
    }
    if (G.kind === "online") return (G.rewarded = { won: G.g.winner === 0, list: [`⚔️ ${G.g.winner === 0 ? "Le ganaste" : "Perdiste contra"} ${G.g.players[1].name}`], xp: null });
    const won = G.g.winner === 0, list = [];
    const xpEv = [];      // eventos de XP del pase
    if (G.kind === "tower") { xpEv.push([won ? "tower_win" : "tower_loss", G.floor]); if (won && G.info.boss) xpEv.push(["boss_win"]); }
    else xpEv.push([won ? "practice_win" : "practice_loss"]);
    if (won && S.dailyWin !== today()) { S.dailyWin = today(); xpEv.push(["daily_first_win"]); }
    ensurePass(); const xpFirst = awardXp(xpEv[0][0], xpEv[0][1]), xpAll = { ...xpFirst, items: [[xpEv[0][0], xpFirst.n]] };
    for (const [ev, arg] of xpEv.slice(1)) { const r = awardXp(ev, arg); xpAll.n += r.n; xpAll.after = r.after; xpAll.xp1 = r.xp1; xpAll.items.push([ev, r.n]); }
    if (won) {
      if (G.kind === "tower") {
        const r = G.info.reward;
        S.points += r.points; list.push(`⭐ +${r.points} SBT points`);
        if (r.pack) { S.packs[r.pack]++; list.push(r.pack === "epico" ? "🎁 +1 sobre épico" : "🎁 +1 sobre"); }
        if (G.floor === S.floor) { S.floor++; list.push(`🗼 ¡Subes al piso ${S.floor}!`); }
      } else {
        if (S.practice.date !== today()) S.practice = { date: today(), n: 0 };
        if (S.practice.n < PRACTICE_MAX) { S.practice.n++; S.points += PRACTICE_REWARD; list.push(`⭐ +${PRACTICE_REWARD} SBT points (práctica ${S.practice.n}/${PRACTICE_MAX} de hoy)`); }
        else list.push("Hoy ya cobraste los 10 premios de práctica.");
      }
      save();
    }
    if (won) { missionAdd("win"); missionAdd("wins3"); if (G.kind === "tower") missionAdd("tower"); }
    { const g = G.g; missionAdd("kill5", g.players[1].cem.filter(x => x.card.type === "aliado").length);
      missionAdd("talis3", g.players[0].cem.filter(x => x.card.type === "talisman").length); }
    G.rewarded = { won, list, xp: xpAll };
    return G.rewarded;
  }
  const XP_NAMES = { tower_win: "Victoria en la Torre", tower_loss: "Participación", practice_win: "Victoria en práctica", practice_loss: "Participación", boss_win: "Jefe derrotado", daily_first_win: "Primera victoria del día", pack_open: "Sobre abierto" };
  /* "+N XP" flotando y barra que se llena; al subir de nivel: "¡Nivel X!" con confeti */
  function xpBlock(x) {
    if (!x || !x.n) return null;
    const per = E.PASS_XP, pct = v => (E.passLevel({ xp: v }) >= E.PASS_LEVELS ? 100 : (v % per) / per * 100);
    const fill = h("i", { style: `width:${pct(x.xp0)}%` }), lv = h("span", { class: "xp-lv" }, `Nivel ${x.before}`);
    const box = h("div", { class: "xpbox", id: "xp-box" },
      h("div", { class: "xp-gain" }, `+${x.n} XP`),
      h("div", { class: "xp-items" }, x.items.filter(i => i[1]).map(i => h("span", null, `${XP_NAMES[i[0]] || i[0]} +${i[1]}`))),
      h("div", { class: "xp-bar" }, fill), h("div", { class: "xp-row" }, lv, h("span", { class: "muted" }, "Pase de batalla")));
    const lvlUp = x.after > x.before;
    setTimeout(() => {
      fill.style.transition = "width .9s cubic-bezier(.3,.9,.3,1)";
      if (!lvlUp) { fill.style.width = pct(x.xp1) + "%"; return; }
      fill.style.width = "100%";
      setTimeout(() => {
        fill.style.transition = "none"; fill.style.width = "0%"; void fill.offsetWidth; fill.style.transition = "width .7s ease-out"; fill.style.width = pct(x.xp1) + "%";
        lv.textContent = `¡Nivel ${x.after}!`; lv.classList.add("up"); box.classList.add("lvup"); SFX.play("gem"); haptic("strong"); confetti(true);
      }, 950);
    }, 500);
    return box;
  }
  function showEnd() {
    const g = G.g, rw = grantReward(), won = rw.won;
    const sm = $("#summary"); if (sm) sm.remove();
    const again = () => { const k = G.kind, f = G.floor; ov.remove(); if (k === "online") { leaveGame(); return; } startGame(k, k === "tower" ? S.floor : f); };
    const card = h("div", { class: "endcard" + (won ? "" : " lose"), id: "end-card" },
      h("div", { class: "big" }, won ? "🏆" : "💀"), h("h1", null, won ? "¡Victoria!" : "Derrota"),
      h("p", { class: "sub", style: "margin:0" }, g.endReason ? g.endReason.charAt(0).toUpperCase() + g.endReason.slice(1) + "." : ""),
      rw.list.length ? h("ul", null, rw.list.map(t => h("li", null, t))) : (won ? null : h("p", { class: "sub", style: "margin:12px 0" }, "No pasa nada. Ajusta tu mazo y vuelve a intentarlo.")),
      xpBlock(rw.xp),
      G.kind === "online" ? h("button", { class: "btn gold", id: "btn-rematch", onclick: e => {      // v47: revancha en la misma sala
        if (!netSend({ t: "rematch" })) return toast("📶 Sin conexión con la sala");
        e.currentTarget.disabled = true; e.currentTarget.textContent = G.online.remRival ? "🔁 ¡Empezando!" : "⏳ Esperando a tu rival…"; } }, G.online && G.online.remRival ? "🔁 Aceptar revancha" : "🔁 Revancha") : null,
      h("button", { class: G.kind === "online" ? "btn ghost" : "btn gold", id: "btn-again", onclick: again }, G.kind === "online" ? "⚔️ Otra sala" : won && G.kind === "tower" ? "⚔️ Siguiente piso" : won ? "Jugar otra vez" : "Reintentar"),
      h("button", { class: "btn ghost", id: "btn-leave", onclick: () => { ov.remove(); leaveGame(); } }, G.kind === "tower" ? "Volver a la Torre" : "Volver"),
      h("button", { class: "btn ghost sm", onclick: () => { ov.style.display = "none"; toast("Toca ✕ para salir"); } }, "Ver la mesa"));
    const ov = openOverlay(card); ov.dataset.sticky = "1";
    SFX.play(won ? "win" : "lose"); confetti(won); if (won) haptic("strong");
    return ov;
  }

  /* =========================================================================================
   * 1 vs 1 ONLINE · salas privadas con código (servidor: Cloudflare, carpeta servidor/)
   * Los dos teléfonos y el servidor aplican las mismas jugadas en el mismo orden (E.applyAct).
   * El servidor decide el orden y revisa cada jugada; el invitado ve la partida dada vuelta.
   * ========================================================================================= */
  const ONLINE_URL = "wss://mitos-sbt.sbtdevbot.workers.dev";
  const SALA_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const salaLink = code => location.origin + location.pathname.replace(/index\.html$/, "") + "?sala=" + code;
  const NET = { ws: null, code: null, create: false, tries: 0, want: false, queue: [], running: false, lobby: null, err: "" };
  function netToken() {
    if (!S.netToken) { const b = new Uint8Array(16); crypto.getRandomValues(b); S.netToken = [...b].map(x => x.toString(16).padStart(2, "0")).join(""); save(); }
    return S.netToken;
  }
  function newSalaCode() { const b = new Uint8Array(5); crypto.getRandomValues(b); return [...b].map(x => SALA_ABC[x % SALA_ABC.length]).join(""); }
  function netSend(m) { if (NET.ws && NET.ws.readyState === 1) { NET.ws.send(JSON.stringify(m)); return true; } return false; }
  function netOpen(code, create) {
    netClose();
    NET.code = code; NET.create = create; NET.want = true; NET.tries = 0; NET.err = "";
    try { localStorage.setItem("mitos_sala", JSON.stringify({ code, t: Date.now() })); } catch (e) { }
    netConnect();
  }
  function netConnect() {
    if (!NET.want) return;
    let ws;
    try { ws = new WebSocket(ONLINE_URL + "/sala/" + NET.code); } catch (e) { NET.err = "No se pudo conectar."; return refreshLobby(); }
    NET.ws = ws;
    ws.onopen = () => {
      NET.tries = 0;
      const chk = deckCheck(); ensureSlots();
      netSend({ t: "hello", create: NET.create, token: netToken(), fid: myFid(), name: S.player || "Jugador",
        deck: chk.ok ? deckCards() : [], banner: (S.deckSlots[S.slot] || {}).banner || null });
      clearInterval(NET.ping); NET.ping = setInterval(() => netSend({ t: "ping" }), 25000);
    };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } netOnMsg(m); };
    ws.onclose = () => {
      clearInterval(NET.ping);
      if (NET.ws !== ws || !NET.want) return;
      NET.ws = null;
      if (++NET.tries > 25) { NET.want = false; NET.err = "Se perdió la conexión con la sala."; if (G && G.online) toast(NET.err); return refreshLobby(); }
      if (G && G.online) tickerSet("📶 Reconectando…");
      setTimeout(netConnect, Math.min(8000, 600 * NET.tries));
    };
  }
  function netClose() {
    NET.want = false; clearInterval(NET.ping);
    if (NET.ws) { const w = NET.ws; NET.ws = null; try { w.close(1000, "chao"); } catch (e) { } }
    NET.queue = [];
  }
  function netForget() { netClose(); NET.lobby = null; try { localStorage.removeItem("mitos_sala"); } catch (e) { } }
  function netOnMsg(m) {
    if (m.t === "pong") return;
    if (m.t === "err") {
      if (m.code === "taken" && NET.create) return netOpen(newSalaCode(), true);   // código ocupado: otro
      NET.want = false; NET.err = m.msg || "Error en la sala."; netClose();
      if (G && G.online) { toast(NET.err); return; }
      return refreshLobby();
    }
    if (m.t === "no") { if (G && G.online) { G.online.pend = []; toast(m.reason || "Jugada no válida"); netSend({ t: "sync" }); } return; }
    if (m.t === "gone") { if (G && G.online && m.p !== G.online.you) toast(`📶 ${G.g.players[1].name} se desconectó. Si no vuelve, pierde sus turnos.`); return; }
    if (m.t === "back") { if (G && G.online && m.p !== G.online.you) toast(`✅ ${G.g.players[1].name} volvió`); return; }
    if (m.t === "emo") return emoteShow(m.p, m.e);       // v48: mensajes rápidos
    if (m.t === "rem") {           // v47: alguien pidió revancha
      if (G && G.online && m.p !== G.online.you) { G.online.remRival = true; toast(`🔁 ${G.g.players[1].name} quiere la revancha`); const b = $("#btn-rematch"); if (b && !b.disabled) b.textContent = "🔁 Aceptar revancha"; }
      return;
    }
    NET.queue.push(m); netRun();
  }
  async function netRun() {             // las jugadas se muestran de a una, en orden
    if (NET.running) return; NET.running = true;
    try {
      while (NET.queue.length) {
        const m = NET.queue.shift();
        if (m.t === "sync") netSync(m);
        else if (m.t === "act") await netAct(m);
      }
    } catch (e) { console.error(e); netSend({ t: "sync" }); }
    NET.running = false;
  }
  function onlineGame(st, you) {
    return E.newGame(st.decks[0], st.decks[1], { seed: st.seed, first: st.first, names: st.names, banners: st.banners, ai: [false, false], swap: you === 1 });
  }
  function netSync(m) {
    if (!m.start) {
      NET.lobby = { code: NET.code, you: m.you, names: m.names, deadline: m.deadline };
      if (NET.inviteTo) { sendInvite(NET.inviteTo, NET.code, "sala"); NET.lobby.invited = (friends()[NET.inviteTo] || {}).name || "tu amigo"; NET.inviteTo = null; }
      return refreshLobby();
    }
    if (m.fids) try { friendSeen(m.fids[1 - m.you], m.names[1 - m.you]); } catch (e) { }
    if (G && G.online && G.online.code === NET.code && G.online.seed === m.start.seed && G.online.n === m.n && E.stateHash(G.g) === m.h) return;   // ya iba igual
    const g = onlineGame(m.start, m.you);
    for (const x of m.acts) E.applyAct(g, x.p, x.a);
    const fresh = !(G && G.online && G.online.code === NET.code && G.online.seed === m.start.seed);   // otra semilla = revancha
    if (fresh) startOnlineGame(g, m); else { G.g = g; G.online.n = m.n; G.online.pend = []; G.view = null; G.busy = false; G.mode = "main"; setTicker(); onlineMode(); renderGame(); }
  }
  async function netAct(m) {
    if (!G || !G.online) return;
    const O = G.online;
    if (m.n <= O.n) return;
    if (m.n !== O.n + 1) { netSend({ t: "sync" }); return; }
    const g = G.g, mine = m.p === O.you;
    O.deadline = m.deadline; O.skew = m.now - Date.now();
    if (mine && O.pend.length) {          // mi jugada que ya se vio: solo reviso que quedamos iguales al servidor
      const p = O.pend.shift(); O.n = m.n;
      if (p.k !== m.a.k || p.h !== m.h) { O.pend = []; netSend({ t: "sync" }); }
      return;
    }
    if (m.a.k === "mull") {               // el cambio de mano se ve en su propia ventana, sin animación
      const r = E.applyAct(g, m.p, m.a); O.n = m.n;
      if (!r.ok || E.stateHash(g) !== m.h) return netSend({ t: "sync" });
      if (O.mullUpd) O.mullUpd();
      return;
    }
    const startRival = !mine && g.active === 1 && G.rivalStart == null;
    if (startRival) G.rivalStart = g.log.length;
    G.netWait = false;
    let plan = null;           // el choque se anima con el plan de bloqueos, igual que contra la IA
    if (m.a.k === "block" && g.phase === "block") {
      const atkSide = g.active;
      try { plan = Object.assign(atkSide === 1 ? { begin: true } : {}, buildPlan(g, atkSide, m.a.blocks || {})); } catch (e) { plan = null; }
      O.plan = null;
    }
    await runBurst(() => E.applyAct(g, m.p, m.a), plan ? { own: mine, plan } : { own: mine });
    O.n = m.n;
    if (E.stateHash(g) !== m.h) { console.warn("partida distinta al servidor: pido la lista completa"); netSend({ t: "sync" }); }
    if (m.auto && mine && m.a.k === "end") toast("⏳ Se te acabó el tiempo del turno");
    if (m.auto && mine && m.a.k === "block") toast("⏳ Se acabó el tiempo: no bloqueaste");
  }
  /* modo de la mesa cuando no te toca a ti */
  function onlineMode() {
    if (!G || !G.online) return;
    const g = G.g, rival = g.players[1].name;
    if (g.phase === "over") return;
    if (g.phase === "block" && g.active === 0) { G.mode = "ai"; tickerSet(`⏳ Esperando que ${rival} bloquee…`); }
    else if (g.phase === "main" && g.active === 1) { G.mode = "ai"; tickerSet(`⏳ Turno de ${rival}…`); }
  }
  function onlineSendAct(a) {
    if (!G || !G.online) return;
    const O = G.online, g = G.g;
    if (!NET.ws || NET.ws.readyState !== 1) return toast("📶 Sin conexión con la sala. Reconectando…");
    const plan = a.k === "block" ? O.plan : null; O.plan = null;
    // la jugada se aplica y se anima al tiro en tu teléfono; el servidor la confirma después (si no, se rearma la partida)
    runBurst(() => {
      const r = E.applyAct(g, O.you, a);
      if (r.ok) { O.pend.push({ k: a.k, h: E.stateHash(g) }); netSend({ t: "act", a }); }
      return r;
    }, plan ? { own: true, plan } : { own: true });
  }
  function startOnlineGame(g, m) {
    PROPST.n = {}; PROPST.seq = [];
    VO_SAID.clear(); try { window.VFX && VFX.preload(); } catch (e) { }
    const info = { boss: false, zone: { emoji: "⚔️", name: "Sala " + NET.code }, theme: null, aiLevel: 0, reward: null };
    G = { g, kind: "online", floor: 0, info, mode: "main", sel: new Set(), pending: null, blocks: {}, view: null, busy: false, ticker: "", rewarded: null, handScroll: 0,
      spells: { 0: [], 1: [] }, skip: false, skipFns: new Set(), logShown: null, rivalStart: null, plan: null, own: false, sheetShown: false,
      online: { code: NET.code, seed: m.start && m.start.seed, you: m.you, n: m.n, rivalFid: m.fids ? m.fids[1 - m.you] : null, deadline: m.deadline, skew: (m.now || Date.now()) - Date.now(), pend: [] } };
    NET.lobby = null;
    SFX.play("shuffle"); Fuse.start();
    UI.screen = "game"; closeModal(true); render();
    $("#fx") && $("#fx").replaceChildren();
    renderGame();
    const go2 = () => {
      if (!G || !G.online) return;
      if (g.phase === "over") { G.mode = "over"; renderGame(); return showEnd(); }
      if (g.active === 0 && g.phase === "main") { setTicker(); banner("Tu turno"); }
      else { banner("Turno de " + g.players[1].name); onlineMode(); }
      if (g.phase === "block" && g.active === 1) { G.mode = "block"; G.blocks = {}; setTicker(); }
      renderGame();
    };
    if (g.players.every(p => p.mulled)) return go2();
    onlineMulligan(go2);
  }
  function onlineMulligan(next) {
    const g = G.g, sel = new Set(), O = G.online;
    let rowEl, btn, keep, note;
    const me = () => g.players[0], rival = g.players[1];
    const upd = () => {
      const done = me().mulled;
      btn.disabled = done || !sel.size; keep.disabled = done;
      btn.textContent = done ? "Mano lista ✓" : sel.size ? `🔄 Cambiar ${sel.size} carta${sel.size > 1 ? "s" : ""}` : "Toca las que quieras cambiar";
      keep.textContent = done ? `Esperando a ${rival.name}…` : "¡A jugar!";
      note.textContent = rival.mulled ? `✅ ${rival.name} ya eligió su mano` : `⏳ ${rival.name} está eligiendo su mano`;
    };
    const row = () => h("div", { class: "mull-hand" }, me().hand.map(x => {
      const el = h("div", { class: "mull-c", "data-iid": x.iid }, cardEl(x.card, { compact: true }), h("i", { class: "mull-x" }, "✖"));
      el.addEventListener("click", () => { if (me().mulled) return; sel.has(x.iid) ? sel.delete(x.iid) : sel.add(x.iid); el.classList.toggle("out", sel.has(x.iid)); SFX.play("click"); upd(); });
      return el;
    }));
    rowEl = row();
    btn = h("button", { class: "btn ghost grow", id: "btn-mull", onclick: () => { if (sel.size && netSend({ t: "act", a: { k: "mull", iids: [...sel] } })) { btn.disabled = true; keep.disabled = true; } } }, "");
    keep = h("button", { class: "btn gold grow", id: "btn-keep", onclick: () => { if (netSend({ t: "act", a: { k: "mull", iids: [] } })) { btn.disabled = true; keep.disabled = true; } } }, "");
    note = h("p", { class: "sub", style: "margin:8px 0 0" }, "");
    const ov = openOverlay(h("div", { class: "sheet center mull", "data-noicon": "" },
      h("h3", null, "Tu mano inicial"), h("p", { class: "sub" }, `Contra ${rival.name}. Toca las cartas que no quieres y cámbialas, o juega con esta mano. Cada oro que cambies sale como otra carta.`), rowEl,
      h("div", { class: "row", style: "gap:10px;margin-top:12px" }, btn, keep), note));
    ov.dataset.sticky = "1";
    upd();
    O.mullUpd = () => {
      if (!G || G.online !== O) return;
      if (me().mulled) { sel.clear(); const nr = row(); rowEl.replaceWith(nr); rowEl = nr; SFX.play("shuffle"); }
      upd();
      if (g.players.every(p => p.mulled)) { O.mullUpd = null; ov.remove(); renderGame(); next(); }
    };
  }
  function refreshLobby() { if (UI.screen === "online") render(); }

  /* pantalla de la sala */
  function screenOnline() {
    const chk = deckCheck(), wrap = h("div", null, h("h1", { class: "title" }, "👥 Amigos y duelos"));
    if (ONLINE_URL.includes("REEMPLAZAR")) { wrap.append(h("div", { class: "panel" }, "El servidor de salas todavía no está listo.")); return wrap; }
    const L = NET.lobby;
    if (L && NET.want) {           // sala creada, esperando al amigo
      const link = salaLink(L.code);
      const share = async () => {
        const txt = `¡Te reto en Mitos SBT! Entra a mi sala con el código ${L.code}`;
        try { if (navigator.share) { await navigator.share({ title: "Mitos SBT · Duelo", text: txt, url: link }); return; } } catch (e) { return; }
        location.href = "https://wa.me/?text=" + encodeURIComponent(txt + " " + link);
      };
      const copy = async () => { try { await navigator.clipboard.writeText(link); toast("Link copiado"); } catch (e) { toast("Código: " + L.code); } };
      wrap.append(h("div", { class: "panel center sala-box" },
        h("p", { style: "margin:0" }, "Pásale este código a tu amigo"),
        h("div", { class: "sala-code", id: "sala-code", style: "font-size:46px;letter-spacing:10px" }, L.code),
        h("div", { class: "row", style: "gap:10px;justify-content:center;margin-top:10px" },
          h("button", { class: "btn gold grow", id: "btn-share", onclick: share }, "📤 Compartir"),
          h("button", { class: "btn ghost", onclick: copy }, "🔗 Copiar link")),
        h("p", { class: "muted", style: "margin:14px 0 0" }, h("span", { class: "sala-dots" }, "⏳"), L.invited ? ` Invitación enviada a ${L.invited}. Esperando…` : " Esperando a que entre tu amigo…"),
        h("p", { class: "muted", style: "font-size:12px" }, "La sala se cierra sola si nadie entra en 15 minutos.")),
        h("button", { class: "btn ghost block", style: "margin-top:12px", onclick: () => { netForget(); render(); } }, "Cancelar sala"));
      return wrap;
    }
    wrap.append(invitesPanel() || "", friendsPanel());
    const tInp = h("input", { class: "cf-q", placeholder: "CÓDIGO", maxlength: "5", autocapitalize: "characters", autocomplete: "off", style: "text-align:center;letter-spacing:4px;text-transform:uppercase" });
    tInp.addEventListener("input", () => { tInp.value = tInp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5); });
    const tradeBox = h("div", { class: "panel", style: "margin-top:14px" }, h("h3", { style: "margin:0 0 4px" }, "🔄 Intercambiar cartas"),
      h("p", { class: "sub", style: "margin:0 0 8px" }, "Abre un intercambio, cada uno pone lo que ofrece y se cierra cuando los dos aceptan. Si te llega una repetida, se convierte en puntos."),
      h("div", { class: "row", style: "gap:8px" }, h("button", { class: "btn gold grow", id: "btn-trade-new", onclick: () => tradeOpen(newSalaCode(), true) }, "Abrir intercambio"),
        tInp, h("button", { class: "btn ghost sm", onclick: () => { const c = tInp.value; if (!/^[A-HJ-NP-Z2-9]{5}$/.test(c)) return toast("El código tiene 5 letras y números"); tradeOpen(c, false); } }, "Entrar")));
    if (!chk.ok) {
      wrap.append(h("div", { class: "panel", style: "margin-top:14px" }, h("p", null, "⚠️ Para los duelos tu mazo tiene que estar listo: " + chk.errors[0]),
        h("button", { class: "btn gold block", onclick: () => go("deck") }, "Arreglar mazo")), tradeBox);
      return wrap;
    }
    if (NET.err) wrap.append(h("div", { class: "err", style: "margin-bottom:10px" }, "⚠️ " + NET.err));
    wrap.append(h("h3", { style: "margin:16px 2px 4px" }, "⚔️ Duelo"), h("p", { class: "sub" }, "Crea una sala, pásale el código a un amigo (o rétalo desde la lista) y jueguen con sus mazos. No da premios: es para medirse."));
    const inp = h("input", { class: "cf-q sala-inp", id: "sala-inp", placeholder: "CÓDIGO", maxlength: "5", autocapitalize: "characters", autocomplete: "off", value: UI.salaJoin || "",
      style: "text-align:center;font-size:26px;letter-spacing:6px;text-transform:uppercase;width:100%" });
    inp.addEventListener("input", () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5); });
    const join = () => {
      const c = inp.value.toUpperCase();
      if (!/^[A-HJ-NP-Z2-9]{5}$/.test(c)) return toast("El código tiene 5 letras y números");
      UI.salaJoin = ""; NET.lobby = null; netOpen(c, false); toast("Entrando a la sala " + c + "…");
    };
    wrap.append(
      h("button", { class: "btn gold block", id: "btn-sala-new", style: "min-height:58px;font-size:18px", onclick: () => { NET.lobby = null; netOpen(newSalaCode(), true); toast("Creando sala…"); } }, "➕ Crear sala"),
      h("div", { class: "panel center", style: "margin-top:14px" }, h("p", { style: "margin:0 0 8px" }, "¿Te pasaron un código?"), inp,
        h("button", { class: "btn ghost block", id: "btn-sala-join", style: "margin-top:10px", onclick: join }, "Entrar a la sala")));
    let saved = null; try { saved = JSON.parse(localStorage.getItem("mitos_sala") || "null"); } catch (e) { }
    if (saved && Date.now() - saved.t < 2 * 3600e3 && !NET.want)
      wrap.append(h("button", { class: "btn ghost block", style: "margin-top:12px", onclick: () => netOpen(saved.code, false) }, `↩️ Volver a la sala ${saved.code}`));
    wrap.append(tradeBox);
    return wrap;
  }


  /* =========================================================================================
   * v48 · AMIGOS: código de amigo, amigos recientes, invitaciones (buzón), emotes e intercambio
   * Sin cuentas: cada teléfono tiene un código de amigo público (S.fid, 8 letras) y su clave secreta (S.netToken).
   * El buzón (servidor /buzon/<código>) guarda invitaciones 20 min; solo el dueño (con su clave) puede leerlas.
   * ========================================================================================= */
  const API_URL = ONLINE_URL.replace(/^wss:/, "https:");
  const EMOTES = ["👋 ¡Hola!", "👍 ¡Bien jugado!", "😅 Ups", "🙏 ¡Gracias!", "😮 ¡Uff, buena!", "🤔 Mmm…", "😈 ¡Te tengo!", "🐱 Miau"];
  const fidFmt = f => f ? f.slice(0, 4) + "-" + f.slice(4) : "";
  function myFid() {
    if (!S.fid || !/^[A-HJ-NP-Z2-9]{8}$/.test(S.fid)) { const b = new Uint8Array(8); crypto.getRandomValues(b); S.fid = [...b].map(x => SALA_ABC[x % SALA_ABC.length]).join(""); save(); }
    return S.fid;
  }
  function friends() { if (!S.friends || typeof S.friends !== "object") S.friends = {}; return S.friends; }
  function friendSeen(fid, name, extra) {
    if (!fid || !/^[A-HJ-NP-Z2-9]{8}$/.test(fid) || fid === S.fid) return;
    const F = friends(), f = F[fid] || (F[fid] = { fid, name: name || "Amigo", w: 0, l: 0, tr: 0, t: 0 });
    if (name) f.name = String(name).slice(0, 20);
    f.t = Date.now(); Object.assign(f, extra || {});
    const list = Object.values(F).sort((a, b) => b.t - a.t);       // máx. 30 amigos guardados
    for (const x of list.slice(30)) delete F[x.fid];
    save();
  }
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };

  /* ---- buzón ---- */
  const INV = { list: [], seen: new Set(), timer: 0, busy: false };
  async function inboxPoll() {
    if (INV.busy || document.hidden || !S.welcomed || ONLINE_URL.includes("REEMPLAZAR")) return;
    INV.busy = true;
    try {
      const r = await fetch(API_URL + "/buzon/" + myFid(), { headers: { "x-k": netToken() }, cache: "no-store" });
      if (r.status === 403) { S.fid = null; myFid(); toast("Tu código de amigo cambió (era de otro teléfono). Compártelo de nuevo."); return; }
      if (!r.ok) return;
      const j = await r.json();
      const dismissed = new Set(S.invGone || []);
      INV.list = (j.inv || []).filter(x => !dismissed.has(x.kind + x.code));
      let fresh = 0;
      for (const x of INV.list) { if (!INV.seen.has(x.kind + x.code)) { INV.seen.add(x.kind + x.code); fresh++; friendSeen(x.fid, x.de); } }
      if (fresh && UI.screen !== "game") {
        const x = INV.list[INV.list.length - 1];
        SFX.play("gem"); haptic("medium");
        toast(x.kind === "trato" ? `🔄 ${x.de} quiere intercambiar cartas` : `⚔️ ${x.de} te reta a un duelo`);
        if (UI.screen === "home" || UI.screen === "online") render();
      }
    } catch (e) { /* sin internet: se reintenta */ }
    finally { INV.busy = false; }
  }
  function inboxStart() {
    clearInterval(INV.timer);
    INV.timer = setInterval(() => { if (UI.screen !== "game") inboxPoll(); }, 20000);
    setTimeout(inboxPoll, 2500);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && UI.screen !== "game") inboxPoll(); });
  }
  async function sendInvite(fid, code, kind) {
    try {
      const r = await fetch(API_URL + "/buzon/" + fid, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ de: S.player || "Jugador", fid: myFid(), code, kind }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) return toast(j.msg || "No se pudo enviar la invitación");
      const f = friends()[fid]; toast(`📨 Invitación enviada a ${f ? f.name : "tu amigo"}`);
    } catch (e) { toast("📶 Sin conexión: no se pudo invitar"); }
  }
  function invDismiss(x) { S.invGone = (S.invGone || []).concat(x.kind + x.code).slice(-40); INV.list = INV.list.filter(y => y !== x); save(); render(); }
  function invAccept(x) {
    invDismiss(x);
    if (x.kind === "trato") return tradeOpen(x.code, false);
    if (!deckCheck().ok) { UI.screen = "online"; render(); return toast("Arregla tu mazo antes de entrar al duelo"); }
    NET.lobby = null; netOpen(x.code, false); UI.screen = "online"; render(); toast("Entrando a la sala " + x.code + "…");
  }
  function invitesPanel(compact) {
    if (!INV.list.length) return null;
    return h("div", { class: "panel inv-panel" + (compact ? " compact" : ""), "data-noicon": "" },
      INV.list.slice(-3).reverse().map(x => h("div", { class: "row inv-row" },
        h("span", { class: "grow" }, x.kind === "trato" ? "🔄 " : "⚔️ ", h("b", null, x.de), x.kind === "trato" ? " quiere intercambiar" : " te reta a un duelo", h("small", { class: "muted", style: "display:block" }, ago(x.t))),
        h("button", { class: "btn gold sm", onclick: () => invAccept(x) }, "Entrar"),
        h("button", { class: "btn ghost sm", "aria-label": "Descartar", onclick: () => invDismiss(x) }, "✕"))));
  }

  /* ---- emotes en el duelo ---- */
  function emoteSheet() {
    if (!G || !G.online) return;
    const O = G.online, ov = openOverlay(null, "bottom");
    ov.replaceChildren(h("div", { class: "sheet", "data-noicon": "" }, h("h3", null, "💬 Mensaje rápido"),
      h("div", { class: "emo-grid" }, EMOTES.map((t, i) => h("button", { class: "chip emo-b", onclick: () => {
        ov.remove();
        if (Date.now() - (O.emoT || 0) < 3000) return toast("Espera un poquito");
        if (netSend({ t: "emo", e: i })) O.emoT = Date.now(); else toast("📶 Sin conexión con la sala");
      } }, t))),
      h("button", { class: "btn ghost block", style: "margin-top:10px", onclick: () => { O.mute = !O.mute; ov.remove(); toast(O.mute ? `🔇 Silenciaste los mensajes de ${G.g.players[1].name}` : "🔔 Mensajes activados"); } },
        O.mute ? "🔔 Volver a ver sus mensajes" : `🔇 Silenciar a ${G.g.players[1].name}`)));
  }
  function emoteShow(pi, i) {
    if (!G || !G.online || !EMOTES[i]) return;
    const mine = pi === G.online.you;
    if (!mine && G.online.mute) return;
    const anchor = document.querySelector(`.game .zone.${mine ? "me" : "enemy"} .who`) || document.querySelector(".game .zone." + (mine ? "me" : "enemy"));
    if (!anchor) return;
    const r = anchor.getBoundingClientRect(), app = $("#app").getBoundingClientRect();
    const old = document.querySelector(".emo-bub." + (mine ? "me" : "riv")); if (old) old.remove();
    const b = h("div", { class: "emo-bub " + (mine ? "me" : "riv"), "data-noicon": "", style: `left:${Math.max(8, r.left - app.left + 6)}px;top:${(mine ? r.top - app.top - 46 : r.bottom - app.top + 6)}px` }, EMOTES[i]);
    $("#app").append(b);
    if (!mine) SFX.play("click");
    setTimeout(() => { b.classList.add("out"); setTimeout(() => b.remove(), 400); }, 2600);
  }

  /* ---- intercambio de cartas ---- */
  const TR = { ws: null, code: null, create: false, want: false, tries: 0, st: null, offer: [], err: "", ping: 0, inviteTo: null };
  function tradeLink(code) { return location.origin + location.pathname.replace(/index\.html$/, "") + "?trato=" + code; }
  function tradeOpen(code, create, inviteTo) {
    tradeClose();
    Object.assign(TR, { code, create, want: true, tries: 0, st: null, offer: [], err: "", inviteTo: inviteTo || null });
    UI.screen = "trade"; render();
    tradeConnect();
  }
  function tradeConnect() {
    if (!TR.want) return;
    let ws; try { ws = new WebSocket(ONLINE_URL + "/trato/" + TR.code); } catch (e) { TR.err = "No se pudo conectar."; return render(); }
    TR.ws = ws;
    ws.onopen = () => {
      TR.tries = 0;
      ws.send(JSON.stringify({ t: "thello", create: TR.create, code: TR.code, token: netToken(), fid: myFid(), name: S.player || "Jugador" }));
      clearInterval(TR.ping); TR.ping = setInterval(() => { try { ws.send('{"t":"ping"}'); } catch (e) { } }, 25000);
    };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } tradeMsg(m); };
    ws.onclose = () => {
      clearInterval(TR.ping);
      if (TR.ws !== ws || !TR.want) return;
      TR.ws = null;
      if (++TR.tries > 20) { TR.want = false; TR.err = "Se perdió la conexión."; return UI.screen === "trade" && render(); }
      setTimeout(tradeConnect, Math.min(8000, 600 * TR.tries));
    };
  }
  function tradeClose() { TR.want = false; clearInterval(TR.ping); if (TR.ws) { const w = TR.ws; TR.ws = null; try { w.close(1000, "chao"); } catch (e) { } } }
  function tradeSend(m) { if (TR.ws && TR.ws.readyState === 1) { TR.ws.send(JSON.stringify(m)); return true; } toast("📶 Reconectando…"); return false; }
  function tradeMsg(m) {
    if (m.t === "pong") return;
    if (m.t === "err") {
      if (m.code === "taken" && TR.create) return tradeOpen(newSalaCode(), true, TR.inviteTo);
      TR.err = m.msg || "Error en el intercambio."; if (m.code) { TR.want = false; tradeClose(); }
      toast(TR.err); return UI.screen === "trade" && render();
    }
    if (m.t !== "trato") return;
    const first = !TR.st;
    TR.st = m; TR.offer = (m.offers && m.offers[m.you]) || [];
    const other = 1 - m.you;
    if (m.names[other]) friendSeen(m.fids[other], m.names[other]);
    if (first && TR.inviteTo) { sendInvite(TR.inviteTo, TR.code, "trato"); TR.inviteTo = null; }
    if (m.done) tradeApply(m);
    if (UI.screen === "trade") render();
  }
  const offerKey = o => o.map(x => x.a ? "a" + x.a.id : "o" + x.o + "x" + x.n);
  /* aplica un intercambio cerrado una sola vez (S.trades guarda los que ya se aplicaron) */
  function tradeApply(m) {
    S.trades = S.trades || [];
    if (S.trades.includes(m.done.id)) return;
    const you = m.you, give = m.done.offers[you] || [], get = m.done.offers[1 - you] || [];
    const gotList = [];
    let pts = 0;
    for (const x of give) {
      if (x.a) { delete S.allies[x.a.id]; S.deck = S.deck.filter(k => k !== aKey(x.a.id)); for (const sl of S.deckSlots || []) sl.deck = (sl.deck || []).filter(k => k !== aKey(x.a.id)); }
      else {
        const left = Math.max(0, (S.objects[x.o] || 0) - x.n); if (left) S.objects[x.o] = left; else delete S.objects[x.o];
        const trim = d => { let n = 0; return (d || []).filter(k => k !== oKey(x.o) || ++n <= left); };
        S.deck = trim(S.deck); for (const sl of S.deckSlots || []) sl.deck = trim(sl.deck);
      }
    }
    for (const x of get) {
      if (x.a) {
        const c = K.byId[x.a.id] ? Object.assign({}, K.byId[x.a.id]) : x.a;
        if (S.allies[c.id]) { const p = DUP_POINTS[c.tier] || 10; pts += p; gotList.push({ card: c, dup: p }); }
        else { S.allies[c.id] = c; gotList.push({ card: c }); }
      } else if (C.OBJECTS[x.o]) { S.objects[x.o] = (S.objects[x.o] || 0) + x.n; for (let k = 0; k < x.n; k++) gotList.push({ card: C.OBJECTS[x.o] }); }
    }
    S.points += pts;
    S.trades = S.trades.concat(m.done.id).slice(-60);
    const f = friends()[m.fids[1 - you]]; if (f) f.tr = (f.tr || 0) + 1;
    try { ensureSlots(); } catch (e) { }
    save();
    SFX.play("gem"); haptic("strong"); confetti(true);
    TR.result = { got: gotList, gave: give.length, pts };
    toast(`🔄 ¡Intercambio listo! Recibiste ${gotList.length} carta${gotList.length === 1 ? "" : "s"}` + (pts ? ` (repetidas → ⭐ ${pts})` : ""));
  }
  function offerHas(x) { return TR.offer.find(y => (x.a ? y.a && y.a.id === x.a.id : y.o === x.o)); }
  function offerCount() { return TR.offer.reduce((n, x) => n + (x.n || 1), 0); }
  function offerSet(list) { TR.offer = list; tradeSend({ t: "offer", cards: list }); render(); }
  function tradePicker() {
    const ov = openOverlay(null, "bottom"), f = { q: "", tab: "a", n: 36 };
    const draw = () => {
      const q = f.q.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      const grid = h("div", { class: "grid g4 trade-pick" });
      if (f.tab === "a") {
        const all = Object.values(S.allies).filter(c => c && (!q || String(c.name).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(q)))
          .sort((a, b) => (C.RARITIES[b.tier].order - C.RARITIES[a.tier].order) || String(a.name).localeCompare(b.name));
        for (const c of all.slice(0, f.n)) {
          const on = !!offerHas({ a: c }), el = cardEl(c, { compact: true });
          if (on) el.classList.add("picked");
          el.addEventListener("click", () => {
            if (on) offerSet(TR.offer.filter(y => !(y.a && y.a.id === c.id)));
            else { if (offerCount() >= 12) return toast("Máximo 12 cartas por intercambio"); offerSet(TR.offer.concat({ a: c })); }
            draw();
          });
          grid.append(el);
        }
        if (all.length > f.n) grid.append(h("button", { class: "btn ghost", style: "grid-column:1/-1", onclick: () => { f.n += 36; draw(); } }, `Ver más (${all.length - f.n})`));
      } else {
        for (const [id, n] of Object.entries(S.objects).filter(([id, n]) => n > 0 && C.OBJECTS[id])) {
          const o = C.OBJECTS[id]; if (q && !o.name.toLowerCase().includes(q)) continue;
          const cur = offerHas({ o: Number(id) }), el = h("div", { class: "trade-obj" }, cardEl(o, { compact: true }), h("b", { class: "trade-n" }, `${cur ? cur.n : 0} / ${n}`));
          el.addEventListener("click", () => {
            const k = cur ? cur.n : 0;
            if (k >= Math.min(3, n)) offerSet(TR.offer.filter(y => y.o !== Number(id)));
            else { if (offerCount() >= 12) return toast("Máximo 12 cartas por intercambio"); offerSet(cur ? TR.offer.map(y => y === cur ? { o: y.o, n: k + 1 } : y) : TR.offer.concat({ o: Number(id), n: 1 })); }
            draw();
          });
          grid.append(el);
        }
      }
      const inp = h("input", { class: "cf-q", placeholder: "Buscar…", value: f.q });
      inp.addEventListener("input", () => { f.q = inp.value; f.n = 36; const pos = inp.selectionStart; draw(); const ni = ov.querySelector(".cf-q"); ni.focus(); ni.setSelectionRange(pos, pos); });
      ov.replaceChildren(h("div", { class: "sheet", "data-noicon": "" }, h("h3", null, "¿Qué ofreces?"),
        h("div", { class: "chips", style: "margin-bottom:8px" },
          h("button", { class: "chip grow" + (f.tab === "a" ? " on" : ""), onclick: () => { f.tab = "a"; f.n = 36; draw(); } }, "Aliados"),
          h("button", { class: "chip grow" + (f.tab === "o" ? " on" : ""), onclick: () => { f.tab = "o"; draw(); } }, "Objetos")),
        inp, h("p", { class: "muted", style: "font-size:12px;margin:6px 0" }, f.tab === "a" ? "Toca para agregar o quitar." : "Toca para sumar una copia (máx. 3); al pasarte vuelve a 0."),
        grid, h("button", { class: "btn gold block", style: "margin-top:10px", onclick: () => ov.remove() }, "Listo")));
    };
    draw();
  }
  function offerGrid(list, mine) {
    if (!list.length) return h("p", { class: "muted center", style: "margin:14px 0" }, mine ? "Todavía no ofreces nada." : "Nada por ahora.");
    return h("div", { class: "grid g3 trade-grid" }, list.map(x => {
      const card = x.a ? (K.byId[x.a.id] || x.a) : C.OBJECTS[x.o];
      if (!card) return null;
      const el = h("div", { class: "trade-it" }, cardEl(card, { compact: true }), x.n > 1 ? h("b", { class: "trade-n" }, "×" + x.n) : null,
        x.a && !mine && S.allies[x.a.id] ? h("small", { class: "trade-dup" }, "Ya la tienes") : null);
      el.addEventListener("click", () => openCard(card));
      return el;
    }));
  }
  function screenTrade() {
    const wrap = h("div", { "data-noicon": "" }, h("h1", { class: "title" }, "🔄 Intercambio"));
    const st = TR.st, back = () => { tradeClose(); TR.st = null; TR.result = null; go("online"); };
    if (!TR.want && !st) {
      wrap.append(h("div", { class: "panel" }, TR.err ? h("div", { class: "err" }, "⚠️ " + TR.err) : "Sin intercambio abierto."),
        h("button", { class: "btn ghost block", style: "margin-top:12px", onclick: back }, "Volver"));
      return wrap;
    }
    if (!st) { wrap.append(h("div", { class: "panel center" }, h("span", { class: "sala-dots" }, "⏳"), " Conectando…")); return wrap; }
    const you = st.you, other = 1 - you, rival = st.names[other];
    if (st.done) {
      const R = TR.result;
      wrap.append(h("div", { class: "panel center" }, h("h2", { style: "margin:4px 0" }, "✅ ¡Trato hecho!"),
        h("p", { class: "sub" }, rival ? `Intercambiaste con ${rival}.` : ""),
        R ? h("p", null, `Entregaste ${R.gave} y recibiste ${R.got.length} carta${R.got.length === 1 ? "" : "s"}.` + (R.pts ? ` Las repetidas se convirtieron en ⭐ ${R.pts}.` : "")) : null,
        R && R.got.length ? h("div", { class: "grid g3" }, R.got.map(x => { const el = cardEl(x.card, { compact: true }); el.addEventListener("click", () => openCard(x.card)); return el; })) : null),
        h("button", { class: "btn gold block", style: "margin-top:12px", onclick: back }, "Listo"));
      return wrap;
    }
    if (!rival) {
      const share = async () => {
        const txt = `¿Intercambiamos cartas en Mitos SBT? Entra con el código ${TR.code}`;
        try { if (navigator.share) { await navigator.share({ title: "Mitos SBT · Intercambio", text: txt, url: tradeLink(TR.code) }); return; } } catch (e) { return; }
        location.href = "https://wa.me/?text=" + encodeURIComponent(txt + " " + tradeLink(TR.code));
      };
      wrap.append(h("div", { class: "panel center sala-box" }, h("p", { style: "margin:0" }, "Código del intercambio"),
        h("div", { class: "sala-code" }, TR.code),
        h("button", { class: "btn gold", onclick: share }, "📤 Compartir"),
        h("p", { class: "muted", style: "margin:12px 0 0" }, h("span", { class: "sala-dots" }, "⏳"), " Esperando a tu amigo… Mientras, elige qué ofreces.")));
    }
    const okMine = st.ok[you], okRival = st.ok[other];
    const theirs = st.offers[other] || [], mine = st.offers[you] || TR.offer;
    const hash = JSON.stringify([st.offers[0] || [], st.offers[1] || []].map(offerKey));
    wrap.append(
      h("div", { class: "panel trade-side" }, h("div", { class: "row" }, h("h3", { class: "grow", style: "margin:0" }, "Tú das"), okMine ? h("span", { class: "trade-ok" }, "✔ Aceptado") : null),
        offerGrid(mine, true),
        h("button", { class: "btn ghost block", style: "margin-top:8px", onclick: tradePicker }, "＋ Elegir cartas")),
      h("div", { class: "trade-arrows" }, "⇅"),
      h("div", { class: "panel trade-side" }, h("div", { class: "row" }, h("h3", { class: "grow", style: "margin:0" }, rival ? `${rival} da` : "Tu amigo da"), okRival ? h("span", { class: "trade-ok" }, "✔ Aceptó") : null),
        offerGrid(theirs, false)),
      h("p", { class: "muted", style: "font-size:12px;margin:10px 2px" }, "Si alguien cambia su oferta, hay que volver a aceptar. Las cartas que entregas salen también de tus mazos."),
      okMine ? h("button", { class: "btn ghost block", onclick: () => tradeSend({ t: "tno" }) }, okRival ? "Esperando…" : "↩️ Cambiar de idea")
        : h("button", { class: "btn gold block", id: "btn-trade-ok", disabled: !rival || (!mine.length && !theirs.length), onclick: () => tradeSend({ t: "tok", h: hash }) },
          okRival ? "✅ Aceptar y cerrar el trato" : "✅ Acepto este trato"),
      h("button", { class: "btn ghost block sm", style: "margin-top:10px", onclick: () => confirmBox("¿Salir del intercambio?", "No se intercambia nada.", "Salir", back) }, "Salir"));
    return wrap;
  }

  /* ---- panel de amigos (dentro de la pantalla de duelos) ---- */
  function friendsPanel() {
    const list = Object.values(friends()).sort((a, b) => b.t - a.t);
    const mine = myFid();
    const copy = async () => { try { await navigator.clipboard.writeText(fidFmt(mine)); toast("Código copiado"); } catch (e) { toast("Tu código: " + fidFmt(mine)); } };
    const addInp = h("input", { class: "cf-q", placeholder: "Código de amigo (XXXX-XXXX)", maxlength: "9", autocapitalize: "characters", autocomplete: "off", style: "text-transform:uppercase" });
    addInp.addEventListener("input", () => { addInp.value = addInp.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 9); });
    const add = () => {
      const f = addInp.value.replace(/-/g, "");
      if (!/^[A-HJ-NP-Z2-9]{8}$/.test(f)) return toast("El código de amigo tiene 8 letras y números");
      if (f === mine) return toast("Ese es tu propio código 🙂");
      friendSeen(f, friends()[f] ? friends()[f].name : "Amigo " + f.slice(0, 4)); toast("Amigo agregado. Su nombre aparece cuando jueguen o intercambien."); render();
    };
    const chk = deckCheck();
    const challenge = f => {
      if (!chk.ok) return toast("Arregla tu mazo antes de retar");
      NET.lobby = null; NET.inviteTo = f.fid; netOpen(newSalaCode(), true); toast(`Creando sala para ${f.name}…`); render();
    };
    return h("div", { class: "panel friends", "data-noicon": "" },
      h("div", { class: "row" }, h("h3", { class: "grow", style: "margin:0" }, "👥 Amigos"),
        h("button", { class: "chip", onclick: copy, title: "Copiar tu código de amigo" }, "Tu código: ", h("b", { style: "letter-spacing:1px" }, fidFmt(mine)))),
      list.length ? h("div", { class: "fr-list" }, list.slice(0, 12).map(f => h("div", { class: "fr-row" },
        h("div", { class: "grow" }, h("b", null, f.name), h("small", { class: "muted", style: "display:block" },
          `${f.w || 0}–${f.l || 0} en duelos` + (f.tr ? ` · ${f.tr} intercambio${f.tr > 1 ? "s" : ""}` : "") + (f.t ? " · " + ago(f.t) : ""))),
        h("button", { class: "btn gold sm", onclick: () => challenge(f), "aria-label": "Retar a " + f.name }, "⚔️"),
        h("button", { class: "btn ghost sm", onclick: () => tradeOpen(newSalaCode(), true, f.fid), "aria-label": "Intercambiar con " + f.name }, "🔄"),
        h("button", { class: "btn ghost sm", "aria-label": "Quitar", onclick: () => confirmBox("¿Quitar a " + f.name + "?", "Puedes volver a agregarlo con su código.", "Quitar", () => { delete friends()[f.fid]; save(); render(); }, true) }, "✕"))))
        : h("p", { class: "muted", style: "font-size:13px" }, "Cuando juegues o intercambies con alguien, aparece aquí para retarlo con un toque. También puedes agregarlo con su código."),
      h("div", { class: "row", style: "gap:8px;margin-top:8px" }, addInp, h("button", { class: "btn ghost sm", onclick: add }, "Agregar")));
  }

  /* v52 · pantalla completa (PC y Android; en iPhone Safari no existe, entonces no se muestra el botón) */
  function fsOk() { return !!(document.fullscreenEnabled && document.documentElement.requestFullscreen); }
  function toggleFs() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    } catch (e) {}
  }
  document.addEventListener("fullscreenchange", () => { const b = document.getElementById("btn-fs"); if (b) b.textContent = document.fullscreenElement ? "🗗" : "⛶"; });
  /* =========================================================================================
   * v51 · PC: vista grande de la carta al pasar el mouse (en partida) y atajos de teclado
   * ========================================================================================= */
  const WIDE = window.matchMedia("(min-width: 1000px) and (min-height: 620px) and (hover: hover) and (pointer: fine)");
  const HP = { el: null, t: 0, cur: null };
  function hoverPrevHide() { clearTimeout(HP.t); HP.cur = null; if (HP.el) HP.el.classList.remove("on"); }
  function hoverPrevShow(card) {
    const app = $("#app"), hist = document.querySelector(".game > .hist");
    if (!app || !hist) return;
    if (!HP.el) { HP.el = h("div", { id: "hoverprev", "aria-hidden": "true" }); }
    if (HP.el.parentNode !== app) app.append(HP.el);
    const big = card.cloneNode(true);
    big.classList.remove("sel", "picked", "atk", "drag", "ghost", "sick");
    big.style.cssText = "";
    big.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
    const nm = (card.querySelector(".name") || {}).textContent || "";
    HP.el.replaceChildren(big, h("div", { class: "hp-txt" }, "Clic para ver todos los detalles"));
    const a = app.getBoundingClientRect(), r = hist.getBoundingClientRect();
    const acts = document.querySelector(".game > .actions"), btn = acts && acts.querySelector(".btn");
    const floor = btn ? btn.getBoundingClientRect().top : innerHeight;          // hasta donde empiezan los botones
    const w = Math.max(120, Math.min(260, r.width, (floor - r.bottom - 52) / 1.4));
    HP.el.style.width = w + "px";
    HP.el.style.left = (r.left - a.left + (r.width - w) / 2) + "px";
    HP.el.style.top = (r.bottom - a.top + 14) + "px";
    HP.el.setAttribute("aria-label", nm);
    requestAnimationFrame(() => HP.el.classList.add("on"));
  }
  document.addEventListener("mouseover", e => {
    if (!WIDE.matches || UI.screen !== "game") return;
    const card = e.target.closest && e.target.closest(".game .card");
    if (!card || card.closest("#hoverprev")) return;
    if (card === HP.cur) return;
    HP.cur = card; clearTimeout(HP.t);
    HP.t = setTimeout(() => { if (HP.cur === card && document.contains(card)) hoverPrevShow(card); }, 220);
  });
  document.addEventListener("mouseout", e => {
    if (!HP.cur) return;
    const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".game .card");
    if (to !== HP.cur) hoverPrevHide();
  });
  document.addEventListener("keydown", e => {
    if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) { if (fsOk()) { toggleFs(); e.preventDefault(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const modal = $("#modal"), ov = modal && modal.lastElementChild;
    const clickIf = el => { if (el && !el.disabled && el.offsetParent !== null) { el.click(); return true; } return false; };
    if (e.key === "Escape") {
      if (ov) { const b = [...ov.querySelectorAll("button")].find(x => /^(✕|Cerrar|Listo|Volver|Cancelar)/.test(x.textContent.trim()) || x.getAttribute("aria-label") === "Cerrar"); if (clickIf(b)) e.preventDefault(); return; }
      if (UI.screen !== "game") return;
    }
    if (UI.screen === "game") {
      if (ov) {
        if (e.key === "Enter") { const b = [...ov.querySelectorAll("button.btn.gold")].pop(); if (clickIf(b)) e.preventDefault(); }
        return;
      }
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, ok = el => { if (clickIf(el)) e.preventDefault(); };
      const mine = () => [...document.querySelectorAll(".zone.me .board .card")];
      if (G && G.mode === "attack") {                       // elegir atacantes
        if (/^[1-9]$/.test(k)) ok(mine()[Number(k) - 1]);
        else if (k === "t") ok($("#btn-all"));
        else if (k === "a" || k === "Enter" || k === " ") ok($("#btn-confirm-attack"));
        else if (k === "Escape" || k === "Backspace" || k === "c") ok($("#btn-cancel-attack"));
        return;
      }
      if (G && G.mode === "target") {                       // elegir objetivo de un hechizo
        if (k === "Escape" || k === "Backspace" || k === "c") ok($("#btn-cancel-target"));
        return;
      }
      if (G && G.mode === "block") {                        // bloquear
        if (k === "Enter" || k === " ") ok($("#btn-confirm-blocks"));
        else if (k === "l") ok($("#btn-sheet-full") || $("#btn-sheet-min"));
        return;
      }
      if (k === " " || k === "Enter") ok($("#btn-end"));
      else if (k === "a") ok($("#btn-attack"));
      else if (k === "s") ok($("#btn-skip"));
      else if (k === "l") ok($("#btn-log"));
      else if (k === "m") ok($("#btn-sound"));
      else if (k === "v") ok($("#btn-speed"));
      else if (/^[1-9]$/.test(k)) ok(document.querySelectorAll(".hand .hc")[Number(k) - 1]);   // jugar la carta N de la mano
      return;
    }
    if (!ov && /^[1-6]$/.test(e.key)) { const b = document.querySelectorAll("#nav button")[Number(e.key) - 1]; if (clickIf(b)) e.preventDefault(); }
  });

  /* ----- modo pruebas dentro de la partida ----- */
  function openGameAdmin() {
    if (!S.admin || !G || G.online) return;
    const g = G.g, ov = openOverlay(null, "bottom");
    const btn = (label, fn) => h("button", { class: "btn ghost block", style: "margin:6px 0", onclick: () => { fn(); } }, label);
    const guard = fn => () => { if (G.busy) return toast("Espera a que termine la animación"); ov.remove(); fn(); };
    ov.replaceChildren(h("div", { class: "sheet" }, h("h3", null, "🛠️ Modo pruebas"), h("p", { class: "sub" }, "Solo para probar. Nada de esto cuenta como juego normal."),
      btn("🏆 Ganar ahora", guard(() => { g.winner = 0; g.phase = "over"; g.endReason = "modo pruebas"; G.mode = "over"; renderGame(); showEnd(); })),
      btn("👀 Ver la mano del rival", () => { ov.remove(); openOverlay(h("div", { class: "sheet" }, h("h3", null, "Mano del rival"),
        h("div", { class: "grid g4" }, g.players[1].hand.map(x => { const el = cardEl(x.card, { compact: true }); el.addEventListener("click", () => openCard(x.card)); return el; })),
        h("button", { class: "btn ghost block", style: "margin-top:10px", onclick: e => e.target.closest(".overlay").remove() }, "Cerrar")), "bottom"); }),
      btn("🪙 +3 oro este turno", guard(() => { g.players[0].goldUsed -= 3; setTicker("🛠️ +3 oro este turno"); renderGame(); })),
      btn("🃏 Robar 1 carta", guard(() => { const p = g.players[0]; if (p.castle.length > 1) p.hand.push(p.castle.shift()); setTicker("🛠️ Robaste 1 carta"); renderGame(); })),
      btn("Cerrar", () => ov.remove())));
  }

  /* ---------------------------------------------------------------- arranque */
  const SCREENS = { welcome: screenWelcome, home: screenHome, tower: screenTower, packs: screenPacks, collection: screenCollection,
    deck: screenDeck, pass: screenPass, practice: screenPractice, credits: screenCredits, admin: screenAdmin, mesas: screenMesas, online: screenOnline, trade: screenTrade };
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); UI.installEv = e; if (UI.screen === "home") render(); });
  new MutationObserver(muts => { for (const m of muts) { m.addedNodes.forEach(iconify); if (m.type === "characterData") iconify(m.target); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  document.body.append(h("div", { id: "ic-fx" })); iconify(document.body);
  window.__mitos = { get S() { return S; }, get G() { return G; }, E, K, C, SFX, Fuse, emoteShow, emoteSheet, openPack, legendShowcase, renderGame: () => renderGame() };   // ayuda para pruebas
  /* polvo mágico de fondo: canvas liviano, 30 fps como máximo, en pausa si la pestaña no se ve */
  (function dust() {
    const app = $("#app"), cv = h("canvas", { id: "dust", "aria-hidden": "true" });
    app.prepend(cv);
    if (RM) { cv.style.display = "none"; return; }
    const c2 = cv.getContext("2d"); let W = 1, H = 1;
    const P = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: .7 + Math.random() * 1.8, s: .012 + Math.random() * .03, a: Math.random() * 6.28, c: Math.random() < .55 ? "255,210,74" : "170,140,255" }));
    const size = () => { const r = app.getBoundingClientRect(); W = cv.width = Math.max(1, Math.round(r.width / 2)); H = cv.height = Math.max(1, Math.round(r.height / 2)); };
    size(); window.addEventListener("resize", size);
    let last = 0;
    const tick = t => {
      if (document.hidden || UI.screen === "game") { setTimeout(() => requestAnimationFrame(tick), 600); return; }      // dormido durante la partida
      requestAnimationFrame(tick);
      if (t - last < 33) return;
      const dt = Math.min(.1, (t - last) / 1000); last = t;
      c2.clearRect(0, 0, W, H);
      for (const p of P) {
        p.y -= p.s * dt * 8; p.x += Math.sin(t / 2200 + p.a) * dt * .01; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
        const al = .25 + .35 * (.5 + .5 * Math.sin(t / 700 + p.a));
        c2.fillStyle = `rgba(${p.c},${al.toFixed(3)})`; c2.beginPath(); c2.arc(p.x * W, p.y * H, p.r, 0, 6.283); c2.fill();
      }
    };
    requestAnimationFrame(tick);
  })();
  if (!S.welcomed) UI.screen = "welcome";
  if (S.welcomed && !S.deck.length && Object.keys(S.allies).length) autoBuild();
  try {      // link de invitación: ?sala=CODIGO abre la sala con el código puesto
    const q = new URLSearchParams(location.search).get("sala");
    if (q && /^[A-Za-z0-9]{5}$/.test(q)) { UI.salaJoin = q.toUpperCase(); if (S.welcomed) UI.screen = "online"; history.replaceState(null, "", location.pathname); }
    const qt = new URLSearchParams(location.search).get("trato");      // v48: link de intercambio
    if (qt && /^[A-Za-z0-9]{5}$/.test(qt)) { history.replaceState(null, "", location.pathname); if (S.welcomed) setTimeout(() => tradeOpen(qt.toUpperCase(), false), 300); }
  } catch (e) { }
  if (S.welcomed && !S.gift48) {      // v48: los mazos pasan a 26 jugables / 14 oros; se completan solos una vez
    S.gift48 = true;
    try {
      ensureSlots(); let added = 0; const active = S.slot;
      S.deckSlots.forEach((sl, i) => {
        S.slot = i; S.deck = (sl.deck || []).slice(); const n0 = deckCards().filter(c => c.type !== "oro").length;
        setDeckFromCards(completeDeckCards(deckCards())); sl.deck = S.deck.slice();
        if (i === active) added = deckCards().filter(c => c.type !== "oro").length - n0;
      });
      S.slot = active; S.deck = S.deckSlots[active].deck.slice(); save();
      setTimeout(() => toast(added ? `🪙 Ahora los mazos llevan menos oros: sumamos ${added} carta${added > 1 ? "s" : ""} a tu mazo` : "🪙 Ahora los mazos llevan menos oros (26 cartas y 14 oros)"), 2200);
    } catch (e) { save(); }
  }
  if (S.welcomed && !S.gift38) {      // v38: el sobre de bienvenida ahora trae 3 objetos más; se los damos a quienes ya jugaban
    S.objects[112] = (S.objects[112] || 0) + 2; S.objects[102] = (S.objects[102] || 0) + 1; S.gift38 = true; save();
    const room = deckRoom();
    setTimeout(() => toast(room.need ? `🎁 Regalo: 2 Escudos de Bronce y 1 Sanación. Tu mazo tiene ${room.need} oros de más: entra a Mazo › Completar` : "🎁 Regalo: 2 Escudos de Bronce y 1 Sanación"), 1800);
  }
  render();
  bootFinish();
  inboxStart();      // v48: invitaciones de amigos
  setTimeout(devartRefresh, 1500);      // v43: imágenes de Harry Potter desde DeviantArt
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    // v63: registrar aunque "load" ya haya pasado y buscar versión nueva al abrir y al volver a la app (en el teléfono la app vuelve del fondo sin recargar)
    const swReg = () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => {
      const upd = () => { try { r.update(); } catch (e) { } };
      document.addEventListener("visibilitychange", () => { if (!document.hidden) upd(); });
      setInterval(upd, 30 * 60 * 1000);
    }).catch(() => { /* sin SW: igual funciona */ });
    if (document.readyState === "complete") swReg(); else window.addEventListener("load", swReg);
    let swReloaded = false; const swHad = !!navigator.serviceWorker.controller;   // la primera instalación no recarga
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (swReloaded || !swHad) return;
      if (UI.screen === "game") { toast("✨ Hay una versión nueva: se usa al terminar la partida o al reabrir"); return; }
      swReloaded = true; location.reload();
    });
  }
})();

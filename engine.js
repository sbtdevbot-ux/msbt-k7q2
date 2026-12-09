/* Mitos SBT · motor de reglas (estilo Mitos y Leyendas, simplificado). Sin interfaz: se puede
 * probar con node. La interfaz solo llama a estas funciones y dibuja el estado.
 *
 * Reglas:
 *  - Mazo = Castillo (30 cartas). El daño bota cartas del castillo al cementerio.
 *    Pierdes si tu castillo queda en 0 por daño o si debes robar y no quedan cartas.
 *  - Mano inicial 6 (siempre con al menos 1 oro). Robas 1 al inicio de tu turno
 *    (quien parte no roba en su primer turno). Al final del turno, máximo 8 en mano.
 *  - Oro: bajas 1 por turno a tu reserva. Cada oro de la reserva paga 1 de coste por turno.
 *  - Aliados: entran "cansados" (no atacan ese turno, salvo Furia). Máximo 6 en juego.
 *  - Guerra: eliges atacantes una vez por turno. El rival asigna un bloqueador por atacante.
 *    Bloqueado: gana el de mayor fuerza (el otro va al cementerio); empate, mueren los dos.
 *    No bloqueado: su fuerza es daño al castillo rival.
 *  - Hermandad: +1 si tienes otro aliado del mismo anime / región / mundo.
 */
(function (root) {
  const C = root.SBT_CARDS || (typeof require !== "undefined" ? require("./cards.js") : null);

  const DECK_SIZE = 40, MAX_NON_GOLD = 26, MIN_ALLIES = 8, MAX_OBJ_COPIES = 3, MAX_SPECIAL_GOLD = 8;
  const OPEN_GOLD = 1, SECOND_BONUS = 0, SECOND_DRAW = 0, LUCKY_COIN = 1, LUCK_LAST = 2, SECOND_HAND = 0;      // quien juega segundo: Moneda de la suerte, +1 oro solo en su primer turno (LUCK_LAST)
  const START_HAND = 6, MAX_HAND = 8, MAX_ALLIES = 6, MAX_TOTEMS = 3, MAX_ATTACKERS = 6;

  // ---------------- utilidades ----------------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  const other = i => 1 - i;

  // ---------------- armado de mazo ----------------
  /* cards: lista de cartas (aliados y objetos, sin oro). Devuelve {ok, errors[], gold, deck[]} */
  function validateDeck(cards) {
    const errors = [];
    const allies = cards.filter(c => c.type === "aliado");
    const seen = new Set(), copies = {};
    for (const c of cards) {
      if (c.type === "aliado") { if (seen.has(c.id)) errors.push(`${c.name} está repetido.`); seen.add(c.id); }
      else if (c.id !== 0) { copies[c.id] = (copies[c.id] || 0) + 1; }
    }
    for (const [id, n] of Object.entries(copies)) {
      if (n > MAX_OBJ_COPIES) errors.push(`Máximo ${MAX_OBJ_COPIES} copias de ${C.OBJECTS[id].name}.`);
    }
    if (allies.length < MIN_ALLIES) errors.push(`Necesitas al menos ${MIN_ALLIES} aliados (tienes ${allies.length}).`);
    const nonGold = cards.filter(c => c.type !== "oro").length, special = cards.filter(c => c.type === "oro" && c.id !== 0).length;
    if (nonGold > MAX_NON_GOLD) errors.push(`Máximo ${MAX_NON_GOLD} cartas que no sean oro (tienes ${nonGold}).`);
    if (special > MAX_SPECIAL_GOLD) errors.push(`Máximo ${MAX_SPECIAL_GOLD} oros especiales (tienes ${special}).`);
    if (cards.length > DECK_SIZE) errors.push(`El mazo no puede pasar de ${DECK_SIZE} cartas.`);
    const gold = Math.max(0, DECK_SIZE - cards.length);
    const deck = cards.concat(Array.from({ length: gold }, () => C.ORO));
    return { ok: errors.length === 0, errors, gold, deck };
  }

  /* Arma un mazo automático con lo que hay en la colección: los mejores aliados y objetos. */
  function autoDeck(allies, objects, theme) { return fillWithAllies(autoDeckBase(allies, objects, theme), allies); }
  /* Si no hay objetos suficientes para llegar a MAX_NON_GOLD, completa con los aliados que queden (los más baratos y fuertes primero),
     para que el mazo no se rellene con oros de más. */
  function fillWithAllies(cards, allies) {
    const nonGold = () => cards.filter(c => c.type !== "oro").length;
    if (nonGold() >= MAX_NON_GOLD) return cards;
    const inDeck = new Set(cards.filter(c => c.type === "aliado").map(c => c.id));
    const rest = allies.filter(a => !inDeck.has(a.id)).sort((a, b) => (a.cost - b.cost) || (b.str - a.str));
    const add = [];
    for (const a of rest) { if (nonGold() + add.length >= MAX_NON_GOLD) break; add.push(a); inDeck.add(a.id); }
    return add.concat(cards);
  }
  function autoDeckBase(allies, objects /* {id: cantidad} */, theme /* llave de temática, opcional */) {
    if (theme) {          // con temática: primero todos los de la temática (por curva y fuerza), después los mejores del resto
      const inT = allies.filter(a => themesOf(a).includes(theme));
      if (inT.length) {
        // v48: de la temática, solo las que hacen falta para el Estandarte (+2 de colchón), las más fuertes; el resto, lo mejor de la colección
        const kind = theme.split(":")[0], need = (BANNER_MIN[kind] || 6) + 2;
        const base = autoDeckBase(inT, {}, null).filter(c => c.type === "aliado").sort((a, b) => (b.str - a.str) || (a.cost - b.cost)).slice(0, need);
        const rest = autoDeckBase(allies.filter(a => !base.includes(a)), objects, null);
        const restA = rest.filter(c => c.type === "aliado"), restO = rest.filter(c => c.type !== "aliado");
        const pick = base.concat(restA).slice(0, Math.max(14, base.length));
        const nonGoldObjs = restO.filter(c => c.type !== "oro").slice(0, Math.max(0, MAX_NON_GOLD - pick.length));
        let golds = restO.filter(c => c.type === "oro");
        const src = theme.startsWith("fr:") ? theme.slice(3) : (inT[0] && inT[0].source);
        const linaje = Object.values(C.OBJECTS).find(o => o.effect === "oro_" + src);
        if (linaje && objects[linaje.id]) golds = Array(Math.min(objects[linaje.id], MAX_OBJ_COPIES)).fill(linaje).concat(golds.filter(g => g !== linaje));
        return pick.concat(nonGoldObjs, golds.slice(0, MAX_SPECIAL_GOLD));
      }
    }
    const sorted = allies.slice().sort((a, b) => (b.str - a.str) || (b.value - a.value));
    // Curva de costes (para no quedar con un mazo caro): 5 de coste 1-2, 4 de coste 3, 3 de coste 4 y 2 de coste 5+;
    // dentro de cada tramo, los más fuertes. Si falta en un tramo, se completa con los mejores que queden.
    const SLOTS = [[1, 2, 5], [3, 3, 4], [4, 4, 3], [5, 99, 2]];
    const pickA = [], used = new Set();
    for (const [lo, hi, n] of SLOTS) for (const a of sorted.filter(a => a.cost >= lo && a.cost <= hi).slice(0, n)) { pickA.push(a); used.add(a); }
    for (const a of sorted.slice().sort((a, b) => (a.cost - b.cost) || (b.str - a.str))) { if (pickA.length >= 14) break; if (!used.has(a)) { pickA.push(a); used.add(a); } }
    const objs = [];
    const golds = [];
    for (const id of Object.keys(objects).map(Number).filter(id => C.OBJECTS[id] && C.OBJECTS[id].type === "oro")) {
      for (let k = 0; k < Math.min(objects[id], MAX_OBJ_COPIES) && golds.length < MAX_SPECIAL_GOLD; k++) golds.push(C.OBJECTS[id]);
    }
    const order = Object.keys(objects).map(Number).filter(id => C.OBJECTS[id] && C.OBJECTS[id].type !== "oro")
      .sort((a, b) => C.RARITIES[C.OBJECTS[b].tier].order - C.RARITIES[C.OBJECTS[a].tier].order);
    for (const id of order) {
      for (let k = 0; k < Math.min(objects[id], MAX_OBJ_COPIES) && pickA.length + objs.length < MAX_NON_GOLD; k++) {
        objs.push(C.OBJECTS[id]);
      }
    }
    return pickA.concat(objs, golds);
  }

  // ---------------- partida ----------------
  function newPlayer(name, deck, isAI, rng, iidStart) {
    let iid = iidStart;
    const castle = shuffle(deck.map(card => ({ iid: iid++, card })), rng);
    return { p: { name, isAI, castle, hand: [], cem: [], reserve: [], goldUsed: 0, playedGold: false,
                  allies: [], totems: [], attacked: false, firstTurnDone: false }, next: iid };
  }

  function drawStartingHand(g, p) {
    for (let tries = 0; tries < 6; tries++) {
      p.hand = p.castle.splice(0, START_HAND);
      if (p.hand.some(x => x.card.type === "oro")) return;
      p.castle = shuffle(p.castle.concat(p.hand), g.rng); p.hand = [];
    }
    p.hand = p.castle.splice(0, START_HAND);
  }

  /* opts: {names:[a,b], ai:[bool,bool], seed, first (0|1), aiLevel:[n,n]} */
  function newGame(deckA, deckB, opts = {}) {
    const seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 2 ** 31);
    const rng = mulberry32(seed);
    const names = opts.names || ["Tú", "Rival"], ai = opts.ai || [false, true];
    const a = newPlayer(names[0], deckA, ai[0], rng, 1);
    const b = newPlayer(names[1], deckB, ai[1], rng, a.next);
    const g = { seed, rng, players: [a.p, b.p], active: 0, turn: 0, phase: "main", attack: null,
                winner: null, endReason: "", log: [], aiLevel: opts.aiLevel || [1, 1] };
    [deckA, deckB].forEach((d, i) => {
      const optsB = bannerOptions(d), want = opts.banners && opts.banners[i];
      g.players[i].banner = want && optsB.some(o => o.key === want) ? want : (optsB[0] ? optsB[0].key : null);
    });
    for (const p of g.players) drawStartingHand(g, p);
    g.active = opts.first != null ? opts.first : (rng() < 0.5 ? 0 : 1);
    if (LUCKY_COIN) { const p2 = g.players[1 - g.active]; p2.luck = LUCKY_COIN; log(g, `🍀 Moneda de la suerte: ${p2.name} tiene +${LUCKY_COIN} oro en su primer turno`, 1 - g.active); }
    if (SECOND_HAND) { const p2 = g.players[1 - g.active]; for (let k = 0; k < SECOND_HAND && p2.castle.length; k++) p2.hand.push(p2.castle.shift()); }   // quien juega segundo parte con más cartas
    // Oro inicial (como en Mitos y Leyendas): cada uno parte con oro ya en su reserva, sacado del castillo.
    // Quien juega segundo recibe uno más para compensar que el otro parte.
    for (let i = 0; i < 2; i++) {
      const p = g.players[i], n = OPEN_GOLD + (i === g.active ? 0 : SECOND_BONUS);
      for (let k = 0; k < n; k++) {
        const j = p.castle.findIndex(x => x.card.type === "oro" && !x.card.special);
        const jj = j >= 0 ? j : p.castle.findIndex(x => x.card.type === "oro");
        if (jj >= 0) p.reserve.push(p.castle.splice(jj, 1)[0]);
      }
    }
    startTurn(g, true);
    // 1 vs 1 online: la partida se arma siempre en el mismo orden (anfitrión = 0) y el invitado la da vuelta
    // para verse abajo. Desde aquí el azar solo se usa en el cambio de mano, que va en el orden del servidor.
    if (opts.swap) {
      g.players.reverse(); g.active = 1 - g.active; g.swap = true;
      for (const e of g.log) if (e.who != null) e.who = 1 - e.who;
    }
    return g;
  }

  /* Mulligan: una vez al empezar, antes de jugar nada, devuelves tu mano al castillo, barajas y robas otra. */
  /* Mulligan (como Hearthstone): una vez al empezar, eliges qué cartas devolver (iids); vuelven al castillo,
     se baraja y robas la misma cantidad. Sin lista, cambias la mano entera. Siempre te queda al menos 1 oro si hay. */
  function mulligan(g, pi, iids) {
    const p = g.players[pi];
    if (p.mulled || g.turn > 2 || p.allies.length || p.goldUsed || p.playedGold) return { ok: false, reason: "Solo al empezar la partida." };
    const picked = !!(iids && iids.length);
    const out = picked ? p.hand.filter(x => iids.includes(x.iid)) : p.hand.slice();
    if (!out.length) return { ok: false, reason: "Elige al menos una carta." };
    p.hand = p.hand.filter(x => !out.includes(x));
    // como en Hearthstone: primero robas las nuevas y DESPUÉS vuelven las que cambiaste (no te pueden salir de nuevo).
    // Cada oro que devuelves se cambia por una carta que NO es oro (si quedan); lo demás, al azar.
    shuffle(p.castle, g.rng);
    const fresh = [];
    for (const x of out) {
      let j = 0;
      if (picked && x.card.type === "oro") { j = p.castle.findIndex(y => y.card.type !== "oro"); if (j < 0) j = 0; }
      if (p.castle.length) fresh.push(p.castle.splice(j, 1)[0]);
    }
    p.hand.push(...fresh);
    p.castle.push(...out); shuffle(p.castle, g.rng);
    // cambiar la mano entera (sin elegir): igual que la mano inicial, con al menos 1 oro
    if (!picked && !p.hand.some(x => x.card.type === "oro")) { const j = p.castle.findIndex(x => x.card.type === "oro"); if (j >= 0) { p.castle.push(p.hand.pop()); p.hand.push(p.castle.splice(j, 1)[0]); } }
    p.mulled = true; log(g, `🔄 ${p.name} cambia ${out.length} carta${out.length > 1 ? "s" : ""}`, pi);
    return { ok: true, n: out.length };
  }
  function log(g, text, who = null) { g.log.push({ turn: g.turn, who, text }); }

  function lose(g, pi, reason) {
    if (g.winner != null) return;
    g.winner = other(pi); g.phase = "over"; g.endReason = reason;
    log(g, `🏁 ${g.players[g.winner].name} gana: ${reason}`);
  }

  /* v48 · Robo ordenado: si ya tienes RULES.handGold oros en la mano (o RULES.lateGold+ en la reserva y al menos 1 en la mano),
     el oro que ibas a robar se va al fondo del castillo y robas la siguiente carta (una vez por robo; el castillo no cambia de tamaño). */
  const RULES = { handGold: 2, lateGold: 6, needGold: 3 };   // needGold: sin oro en la mano y con la reserva atrasada, busca un oro entre las 3 primeras
  function goldNeed(p) {
    return RULES.needGold && p.nTurns && p.nTurns <= 8 && !p.hand.some(x => x.card.type === "oro") && p.reserve.length < p.nTurns;
  }
  function goldSkip(p) {
    const hg = p.hand.filter(x => x.card.type === "oro").length;
    return (RULES.handGold && hg >= RULES.handGold) || (RULES.lateGold && hg >= 1 && p.reserve.length >= RULES.lateGold);
  }
  function draw(g, pi, n = 1) {
    const p = g.players[pi];
    for (let i = 0; i < n; i++) {
      if (!p.castle.length) { lose(g, pi, `${p.name} no tiene cartas para robar`); return; }
      if (p.castle[0].card.type !== "oro" && goldNeed(p)) {
        const k = p.castle.slice(0, RULES.needGold).findIndex(x => x.card.type === "oro");
        if (k > 0) { p.castle.unshift(p.castle.splice(k, 1)[0]); g.goldPulls = (g.goldPulls || 0) + 1; }
      } else if (p.castle.length > 1 && p.castle[0].card.type === "oro" && goldSkip(p)) {
        const k = p.castle.findIndex(x => x.card.type !== "oro");
        if (k > 0) { p.castle.push(p.castle.shift()); g.goldSkips = (g.goldSkips || 0) + 1; }
      }
      p.hand.push(p.castle.shift());
    }
  }

  function damage(g, pi, n) {
    const p = g.players[pi];
    const k = Math.min(n, p.castle.length);
    p.cem.push(...p.castle.splice(0, k));
    if (n > 0) log(g, `💥 ${p.name} bota ${n} carta${n === 1 ? "" : "s"} del castillo (quedan ${p.castle.length})`, pi);
    if (p.castle.length === 0 && n > 0) lose(g, pi, `el castillo de ${p.name} cayó`);
  }

  function hasTotem(p, effect) { return p.totems.filter(t => t.card.effect === effect).length; }
  function hasGold(p, effect) { return p.reserve.filter(x => x.card.effect === effect).length; }
  const FRANCHISE_MIN = 3;
  function franchiseCount(p, src) { return p.allies.filter(a => a.card.source === src).length; }
  function franchiseOn(p, src) { return !!src && p.banner === "fr:" + src; }
  function formationOn(p) {
    const r = new Set(p.allies.map(a => a.card.role));
    return r.has("dano") && r.has("tanque") && r.has("soporte");
  }
  const IDENT_MIN = 2;
  function groupCount(p, race) { return p.allies.filter(a => a.card.race === race).length; }
  function identityOn(p, race) { return !!(C.IDENTITIES && C.IDENTITIES[race]) && p.banner === "id:" + race; }
  function hextechOn(p) { return p.banner === "id:lol:Zaun" || p.banner === "id:lol:Piltover"; }
  /* Estandarte (como el formato racial de Mitos y el poder de héroe de Hearthstone): al armar el mazo eliges UNO entre
     los que cumple tu mazo (6+ aliados de un arquetipo, 5+ de una región o mundo, 10+ de una franquicia) y su efecto
     está activo toda la partida. Si no eliges, se usa el que más cartas tenga. */
  const BANNER_MIN = { arch: 6, id: 5, fr: 10 };
  function bannerOptions(cards) {
    const al = cards.filter(c => c && c.type === "aliado"), out = [], cnt = {};
    const inc = k => { cnt[k] = (cnt[k] || 0) + 1; };
    for (const c of al) { for (const k of (C.archetypesOf ? C.archetypesOf(c) : [])) inc("arch:" + k); if (C.IDENTITIES && C.IDENTITIES[c.race]) inc("id:" + c.race); inc("fr:" + c.source); }
    for (const [k, n] of Object.entries(cnt)) { const t = k.split(":")[0]; if (n >= BANNER_MIN[t]) out.push({ key: k, n, need: BANNER_MIN[t] }); }
    return out.sort((a, b) => b.n / b.need - a.n / a.need);
  }
  /* Temáticas (para armar mazos): las mismas llaves de los Estandartes. */
  function themesOf(card) {
    if (!card || card.type !== "aliado") return [];
    const out = (C.archetypesOf ? C.archetypesOf(card) : []).map(k => "arch:" + k);
    if (C.IDENTITIES && C.IDENTITIES[card.race]) out.push("id:" + card.race);
    out.push("fr:" + card.source);
    return out;
  }
  function themeList() {
    const out = [];
    for (const k of Object.keys(C.ARCHETYPES || {})) out.push("arch:" + k);
    for (const k of Object.keys(C.IDENTITIES || {})) out.push("id:" + k);
    for (const k of Object.keys(C.FRANCHISE || {})) out.push("fr:" + k);
    return out.filter(k => bannerInfo(k)).map(k => ({ key: k, need: BANNER_MIN[k.split(":")[0]], ...bannerInfo(k) }));
  }
  function bannerInfo(key) {
    if (!key) return null;
    const [t, ...r] = key.split(":"), k = r.join(":");
    if (t === "arch" && C.ARCHETYPES[k]) return { key, emoji: C.ARCHETYPES[k].emoji, name: C.ARCHETYPES[k].name, text: C.ARCHETYPES[k].text };
    if (t === "id" && C.IDENTITIES[k]) return { key, emoji: C.IDENTITIES[k].emoji, name: C.IDENTITIES[k].name, text: C.IDENTITIES[k].text, sub: k.split(":")[1] };
    if (t === "fr" && C.FRANCHISE[k]) return { key, emoji: C.SOURCES[k].emoji, name: C.FRANCHISE[k].name, text: C.FRANCHISE[k].text };
    return null;
  }
  function hasRoles(p, ...roles) { const r = new Set(p.allies.map(a => a.card.role)); return roles.every(x => r.has(x)); }
  function multiverseOn(p) { const s = new Set(p.allies.map(a => a.card.source)); return s.has("anime") && s.has("lol") && s.has("cosmere"); }
  /* Sinergias activas de un jugador, para mostrarlas en la mesa: [{k, name, on, n, need}] */
  function activeSynergies(g, pi) {
    const p = g.players[pi], out = [];
    const B = bannerInfo(p.banner); if (B) out.push({ k: "banner", name: "Estandarte: " + B.name, emoji: B.emoji, on: true });
    const races = [];
    for (const r of races) out.push({ k: "id:" + r, name: C.IDENTITIES[r].name, emoji: C.IDENTITIES[r].emoji, on: identityOn(p, r) || (C.IDENTITIES[r].name === "Hextech" && hextechOn(p)), n: groupCount(p, r), need: IDENT_MIN });
    out.push({ k: "formacion", name: "Formación", on: formationOn(p), n: new Set(p.allies.map(a => a.card.role)).size, need: 3 });
    if (hasRoles(p, "tanque", "soporte")) out.push({ k: "escolta", name: "Escolta", on: true });
    if (hasRoles(p, "dano", "tanque")) out.push({ k: "lanza", name: "Punta de lanza", on: true });
    const archs = [];
    for (const k of archs) out.push({ k: "arch:" + k, name: C.ARCHETYPES[k].name, emoji: C.ARCHETYPES[k].emoji, on: k === "academia" ? archCount(p, k) >= 2 : archOn(p, k), n: archCount(p, k), need: ARCH_MIN });
    out.push({ k: "multiverso", name: "Multiverso", on: multiverseOn(p), n: new Set(p.allies.map(a => a.card.source)).size, need: 3 });
    return out;
  }
  /* Convocatoria (estilo dragones de Mitos y Leyendas): las cartas grandes se abaratan con su clan.
     Un aliado épico o legendario cuesta 1 menos por cada aliado de su misma raza, región o mundo en juego (máx. -2, mínimo 1). */
  const SUMMON_MAX = 2, ARCH_MIN = 2;
  const archOf = c => (C.archetypesOf ? C.archetypesOf(c) : []);
  const isArch = (c, k) => archOf(c).includes(k);
  function archCount(p, k) { return p.allies.filter(a => isArch(a.card, k)).length; }
  function archOn(p, k) { return p.banner === "arch:" + k; }
  const metal = c => (C.metalOf ? C.metalOf(c) : null);
  const FERU_MAX = 2;   // v48: antes 3 (Feruquimia salía muy fuerte en el informe de balance)
  const feru = c => !!(C.FERUCHEMY && C.FERUCHEMY[c.id]);
  const sameClan = (a, b) => a.race === b.race || archOf(a).some(k => archOf(b).includes(k));
  /* Clan (escalera): con 1 aliado más de su grupo en juego, +1 de fuerza; con 2+, +2 y cuesta 1 menos al bajar;
     con 3+, además entra listo para atacar. "Grupo" = mismo anime, región o mundo. */
  const clanMates = (p, card, self) => p.allies.filter(a => a !== self && a.card.race === card.race).length;
  function summonDiscount(p, card) {
    if (card.type !== "aliado") return 0;
    return clanMates(p, card) >= 2 ? 1 : 0;
  }
  /* Coste real de una carta (Investidura del Cosmere abarata los talismanes). */
  function costOf(g, pi, card) {
    const p = g.players[pi];
    const hpMagic = card.hp && p.allies.some(a => a.card.source === "hp") ? 1 : 0;   // Magia de Hogwarts
    if (card.type === "talisman") return Math.max(0, card.cost - (franchiseOn(p, "cosmere") ? 1 : 0) - hpMagic);
    if (card.type === "arma") return Math.max(0, card.cost - (hextechOn(p) ? 1 : 0) - (archOn(p, "mecha") ? 1 : 0));
    if (card.type === "aliado") return Math.max(card.cost ? 1 : 0, (card.cost || 0) - summonDiscount(p, card));
    return card.cost || 0;
  }

  function goldBase(p) { return p.reserve.length + hasTotem(p, "totem_oro") + (multiverseOn(p) ? 1 : 0); }
  function gold(g, pi) {
    const p = g.players[pi];
    return goldBase(p) + (p.luck || 0) - p.goldUsed;
  }
  // la Moneda de la suerte se gasta sola cuando pagas más de lo que tienes en la reserva (una vez por partida)
  function spendLuck(g, pi) {
    const p = g.players[pi];
    if (p.luck && p.goldUsed > goldBase(p)) { p.luck = 0; p.goldUsed -= 1; log(g, `🍀 ${p.name} gasta la Moneda de la suerte`, pi); }
  }

  function startTurn(g, first = false) {
    g.turn++;
    const pi = g.active, p = g.players[pi];
    if (p.luck && g.turn > LUCK_LAST) { p.luck = 0; log(g, `🍀 Se acabó la Moneda de la suerte de ${p.name}`, pi); }
    p.nTurns = (p.nTurns || 0) + 1;
    p.goldUsed = 0; p.playedGold = false; p.attacked = false; p.talisTurn = 0; p.starTurn = false; p.warriorPending = 0; p.copaTurn = false; p.rxTurn = false; p.brkTurn = false;
    for (const a of p.allies) { a.sick = false; a.temp = 0; }
    g.phase = "main"; g.attack = null;
    log(g, `── Turno ${g.turn}: ${p.name} ──`, pi);
    if (!first) draw(g, pi, 1 + hasTotem(p, "totem_saber") + (g.turn === 2 ? SECOND_DRAW : 0));   // quien juega segundo roba 1 extra en su primer turno
    else if (hasTotem(p, "totem_saber")) draw(g, pi, 1);
  }

  // ---------------- fuerza ----------------
  function weaponBonus(ally, mode) {
    let s = 0, unb = false;
    for (const w of ally.weapons) {
      const [atk, blk, u] = C.WEAPON[w.card.id] || [0, 0, false];
      const hp = w.card.hp && ally.card.source === "hp" ? 1 : 0;      // Magia de Hogwarts: arma de HP en aliado de HP
      s += (mode === "blk" ? blk : mode === "atk" ? atk : Math.max(atk, 0)) + hp;
      unb = unb || u;
    }
    return { s, unb };
  }

  const SYN_CAP = 3, TOTAL_CAP = 5;
  /* mode: "atk" (atacando), "blk" (bloqueando) o "base" (lo que se muestra en la mesa) */
  function strength(g, pi, ally, mode = "base") {
    const p = g.players[pi], c = ally.card;
    return c.str + breakdown(g, pi, ally, mode).reduce((t, b) => t + b.v, 0);
  }
  /* Desglose de bonus de un aliado: [{k, label, v}] (sin efectos secundarios; la mesa lo llama seguido). */
  function breakdown(g, pi, ally, mode = "base") {
    const p = g.players[pi], c = ally.card, out = [];
    const add = (k, label, v) => { if (v) out.push({ k, label, v }); };
    add("temp", "Impulso", ally.temp || 0);
    add("perm", "Nakama", ally.perm || 0);
    add("arma", "Armas", weaponBonus(ally, mode).s);
    const bros = p.allies.filter(o => o !== ally && o.card.race === c.race).length;
    if (bros) add("hermandad", "Clan", Math.min(2, bros) + (hasGold(p, "oro_clan") ? 1 : 0));
    add("aura", "Aura legendaria", Math.min(1, p.allies.filter(o => o !== ally && o.card.tier === "legendario" && o.card.race === c.race).length));
    if (formationOn(p)) add("formacion", "Formación", 1);
    if (c.source && hasGold(p, "oro_" + c.source)) add("linaje", "Oro de Linaje", 1);
    add("oath", "Juramentos", ally.oath || 0);
    add("lvl", "Nivel", ally.lvl || 0);
    add("rx", "Reacción elemental", mode === "atk" ? (ally.rx || 0) : 0);     // v59: solo al atacar
    add("feast", "Hambre del Vacío", ally.feast || 0);
    const idOn = identityOn(p, c.race);
    if (idOn && c.race === "lol:Shurima") add("ident", "Ascensión", Math.min(2, Math.floor(p.cem.length / 5)));
    if (idOn && c.race === "lol:Ciudad de Bandle" && c.cost <= 2) add("ident", "Travesura", 1);
    if (idOn && c.race === "lol:Ixtal" && p.talisTurn) add("ident", "Elementalismo", 1);
    if (idOn && c.race === "hp:Slytherin" && g.players[1 - pi] && p.castle.length < g.players[1 - pi].castle.length) add("ident", "Ambición", 1);
    if (idOn && c.race === "hp:Ravenclaw" && p.hand.length >= 4) add("ident", "Ingenio", 1);
    if (c.role === "dano" && ally.weapons && ally.weapons.length) add("maestro", "Maestro de armas", 1);
    if (isArch(c, "mecha") && archOn(p, "mecha") && ally.weapons && ally.weapons.length) add("arch", "Sobrecarga", 1);
    const m = metal(c);
    if (mode !== "base" && ally.store) add("feru", "Feruquimia", ally.store);
    if (m === "peltre") add("metal", "Peltre", 1);
    if (m === "nacido") add("metal", "Alomantes aliados", Math.min(1, p.allies.filter(o => o !== ally && metal(o.card)).length));   // v48: antes hasta +2
    if (isArch(c, "academia") && archOn(p, "academia")) add("arch", "Compañeros de clase", Math.min(2, p.allies.filter(o => o !== ally && isArch(o.card, "academia")).length));
    if (mode === "atk") {
      add("totem", "Estandarte de Guerra", hasTotem(p, "totem_guerra"));
      if (idOn && c.race === "lol:Noxus") add("ident", "Fuerza Noxiana", 1);
      if (c.source === "hsr" && franchiseOn(p, "hsr") && c.cost <= 2) add("fr", "Ruptura", 1);     // v59 · Estandarte Star Rail: solo coste 2 o menos
      if (idOn && c.race === "hp:Gryffindor") add("ident", "Valentía", 1);
      if (idOn && c.race === "cos:Scadrial") add("ident", "Alomancia", Math.min(2, p.talisTurn || 0));
      if (c.role === "dano" && hasRoles(p, "dano", "tanque")) add("lanza", "Punta de lanza", 1);
      if (isArch(c, "dragon") && archOn(p, "dragon")) add("arch", "Aliento de dragón", 1);
      if (m === "acero" || m === "nacido") add("metal", m === "nacido" ? "Nacido de la Bruma" : "Acero", 1);
      const foe = g.players[1 - pi];
      if (foe && foe.allies && foe.allies.some(o => metal(o.card) === "laton") && foe.allies.filter(o => metal(o.card)).length >= 2) add("metal", "Aplacado (Latón)", -1);
    }
    if (mode === "blk") {
      if (c.abil.includes("guardian")) add("guardian", "Guardián", 2);
      if (hasGold(p, "oro_muralla")) add("muralla", "Oro Muralla", 1);
      if (idOn && c.race === "lol:Demacia") add("ident", "Valor de Demacia", 1);
      if (idOn && c.race === "hp:Hufflepuff") add("ident", "Lealtad", 1);
      if (c.role === "tanque" && hasRoles(p, "tanque", "soporte")) add("escolta", "Escolta", 1);
      if (isArch(c, "hielo") && archOn(p, "hielo")) add("arch", "Escarcha", 1);
      if (m === "estano" || m === "nacido") add("metal", m === "nacido" ? "Nacido de la Bruma" : "Estaño", 1);
    }
    // tope: las sinergias suman como máximo +3 por aliado (armas, impulsos, Nakama y Feruquimia van aparte); así no se descontrola al final
    const SYN_FREE = { temp: 1, perm: 1, arma: 1, feru: 1, linaje: 1 };   // v48: el Oro de Linaje siempre se nota (no lo come el tope)
    const syn = out.filter(b => !SYN_FREE[b.k] && b.v > 0).reduce((t, b) => t + b.v, 0);
    if (syn > SYN_CAP) out.push({ k: "tope", label: `Tope de sinergias (máx. +${SYN_CAP})`, v: SYN_CAP - syn });
    // v49: tope total: sobre su fuerza base, un aliado gana como máximo +TOTAL_CAP (armas y oros incluidos);
    // no cuentan los efectos de un solo turno (Impulso) ni la Feruquimia guardada
    const tot = out.filter(b => b.k !== "temp" && b.k !== "feru").reduce((t, b) => t + b.v, 0);
    if (tot > TOTAL_CAP) out.push({ k: "tope", label: `Tope total (máx. +${TOTAL_CAP})`, v: TOTAL_CAP - tot });
    return out;
  }
  function unblockable(ally, g = null, pi = null) {
    if (ally.card.abil.includes("imbloqueable") || weaponBonus(ally, "atk").unb) return true;
    return !!g && ally.card.race === "lol:Targon" && identityOn(g.players[pi], "lol:Targon");
  }
  function hasBrotherhood(g, pi, ally) {
    return g.players[pi].allies.some(o => o !== ally && o.card.race === ally.card.race);
  }
  /* Para la mano: bonus que recibiría este aliado al entrar (Hermandad, aura, linaje, formación). */
  function wouldGetBonus(g, pi, card) {
    const p = g.players[pi];
    const fake = { card, temp: 0, weapons: [] };
    p.allies.push(fake);
    const b = breakdown(g, pi, fake, "base");
    p.allies.pop();
    return b.reduce((t, x) => t + x.v, 0);
  }

  // ---------------- jugar cartas ----------------
  function findHand(p, iid) { return p.hand.findIndex(x => x.iid === iid); }

  /* ¿Se puede jugar? Devuelve {ok, reason, target: null|"own"|"enemy", targets:[iid]} */
  function canPlay(g, pi, iid) {
    const p = g.players[pi], q = g.players[other(pi)];
    if (g.phase !== "main" || g.active !== pi) return { ok: false, reason: "No es tu turno." };
    const i = findHand(p, iid);
    if (i < 0) return { ok: false, reason: "Esa carta no está en tu mano." };
    const c = p.hand[i].card;
    if (c.type === "oro") return p.playedGold ? { ok: false, reason: "Ya bajaste un oro este turno." } : { ok: true, target: null };
    const cost = costOf(g, pi, c);
    if (cost > gold(g, pi)) return { ok: false, reason: `Te falta oro (cuesta ${cost}, tienes ${gold(g, pi)}).` };
    if (c.type === "aliado") return p.allies.length >= MAX_ALLIES ? { ok: false, reason: `Máximo ${MAX_ALLIES} aliados en juego.` } : { ok: true, target: null };
    if (c.type === "totem") return p.totems.length >= MAX_TOTEMS ? { ok: false, reason: `Máximo ${MAX_TOTEMS} tótems.` } : { ok: true, target: null };
    if (c.type === "arma" || c.effect === "impulso") {
      if (!p.allies.length) return { ok: false, reason: "Necesitas un aliado en juego." };
      return { ok: true, target: "own", targets: p.allies.map(a => a.inst.iid) };
    }
    if (c.effect === "rayo") {
      const t = q.allies.filter(a => strength(g, other(pi), a) <= 3);
      return t.length ? { ok: true, target: "enemy", targets: t.map(a => a.inst.iid) } : { ok: false, reason: "No hay aliados rivales de fuerza 3 o menos." };
    }
    if (c.effect === "destierro") {
      return q.allies.length ? { ok: true, target: "enemy", targets: q.allies.map(a => a.inst.iid) } : { ok: false, reason: "El rival no tiene aliados." };
    }
    if (c.effect === "resurreccion" && !p.cem.some(x => x.card.type === "aliado")) return { ok: false, reason: "No hay aliados en tu cementerio." };
    return { ok: true, target: null };
  }

  function destroyAlly(g, pi, ally) {
    const p = g.players[pi];
    const k = p.allies.indexOf(ally);
    if (k < 0) return;
    const nakama = ally.card.source === "anime" && franchiseOn(p, "anime");
    const niebla = ally.card.race === "lol:Islas de la Sombra" && identityOn(p, ally.card.race);
    const maldicion = isArch(ally.card, "sombra") && archOn(p, "sombra");
    p.allies.splice(k, 1);
    p.cem.push(ally.inst, ...ally.weapons);
    log(g, `☠️ ${ally.card.name} va al cementerio`, pi);
    if (maldicion && g.phase !== "over") { log(g, `🌑 Maldición: ${ally.card.name} arrastra al rival (bota 1 carta)`, pi); damage(g, other(pi), 1); }
    if (niebla && g.phase !== "over") { log(g, `👻 Niebla Negra: ${p.name} roba 1 carta`, pi); draw(g, pi, 1); }
    if (nakama) {
      const rest = p.allies.filter(a => a.card.source === "anime");
      for (const a of rest) a.perm = (a.perm || 0) + 1;
      if (rest.length) log(g, `🎌 Nakama: tus aliados de anime ganan +1 permanente`, pi);
    }
  }

  function returnFromCem(p, n, exclude = null) {
    const back = [];
    for (let i = p.cem.length - 1; i >= 0 && back.length < n; i--) {
      if (p.cem[i] !== exclude) back.push(...p.cem.splice(i, 1));
    }
    p.castle.push(...back);
    return back.length;
  }

  function play(g, pi, iid, targetIid = null) {
    const chk = canPlay(g, pi, iid);
    if (!chk.ok) return chk;
    if (chk.target && !chk.targets.includes(targetIid)) return { ok: false, reason: "Elige un objetivo válido." };
    const p = g.players[pi], q = g.players[other(pi)];
    const inst = p.hand.splice(findHand(p, iid), 1)[0], c = inst.card;
    if (c.type === "oro") {
      p.reserve.push(inst); p.playedGold = true;
      log(g, `🪙 ${p.name} baja ${c.id ? c.name : "un oro"} (reserva ${p.reserve.length})`, pi);
      if (c.effect === "oro_guerrero" && p.allies.length) {
        const best = p.allies.slice().sort((x, y) => strength(g, pi, y, "atk") - strength(g, pi, x, "atk"))[0];
        best.temp += 2; log(g, `⚔️ ${best.card.name} gana +2 este turno`, pi);
      } else if (c.effect === "oro_guerrero") {            // sin aliados: el +2 espera al próximo que bajes este turno
        p.warriorPending = (p.warriorPending || 0) + 2; log(g, `⚔️ El próximo aliado que bajes este turno gana +2`, pi);
      } else if (c.effect === "oro_sabio") { p.goldUsed += 1; spendLuck(g, pi); draw(g, pi, 1); }
      else if (c.effect === "oro_sanador") { if (returnFromCem(p, 1)) log(g, `💧 ${p.name} devuelve 1 carta al castillo`, pi); }
      return { ok: true };
    }
    p.goldUsed += costOf(g, pi, c); spendLuck(g, pi);
    const findAlly = (pl, id) => pl.allies.find(a => a.inst.iid === id);
    if (c.type === "aliado") {
      const ally = { inst, card: c, sick: !c.abil.includes("furia"), weapons: [], temp: 0 };
      // v49 · Copa de las Casas (Estandarte Harry Potter): al bajar un alumno de una casa, si ya tienes en juego uno de OTRA casa, robas 1 (una vez por turno)
      const HOUSES = /^hp:(Gryffindor|Slytherin|Ravenclaw|Hufflepuff)$/;
      const copa = HOUSES.test(c.race) && franchiseOn(p, "hp") && !p.copaTurn && p.allies.some(o => HOUSES.test(o.card.race) && o.card.race !== c.race);
      // v58 · Reacción elemental (Estandarte Genshin): si ya hay en juego un aliado de Genshin de otro elemento, el que entra gana +1 permanente (una vez por turno)
      const rx = c.source === "gi" && franchiseOn(p, "gi") && !p.rxTurn && !p.rxDone && p.allies.some(o => o.card.source === "gi" && o.card.elem && c.elem && o.card.elem !== c.elem);
      p.allies.push(ally);
      if (rx) { p.rxTurn = true; p.rxDone = true; ally.rx = 1; log(g, `🌀 Reacción elemental: ${c.name} gana +1 al atacar`, pi); }     // v59: una vez por partida
      if (copa) { p.copaTurn = true; log(g, `🏆 Copa de las Casas: ${p.name} roba 1 carta`, pi); draw(g, pi, 1); }
      if (p.warriorPending) { ally.temp += p.warriorPending; log(g, `⚔️ ${c.name} recibe el +${p.warriorPending} del Oro Guerrero`, pi); p.warriorPending = 0; }
      log(g, `✨ ${p.name} invoca a ${c.name} (${c.str})`, pi);
      const mt = metal(c);
      if ((mt === "bendaleo" || mt === "nacido") && ally.sick) { ally.sick = false; log(g, `${mt === "nacido" ? "🌫️ Nacido de la Bruma" : "⏩ Bendaleo"}: ${c.name} entra listo para atacar`, pi); }
      if (mt === "bronce") { log(g, `🔔 Bronce: ${c.name} percibe la Alomancia y ${p.name} roba 1 carta`, pi); draw(g, pi, 1); }
      if (mt === "cadmio") { log(g, `⏳ Cadmio: ${c.name} envejece al rival (bota 1 carta)`, pi); damage(g, other(pi), 1); }
      if (isArch(c, "relampago") && archOn(p, "relampago") && ally.sick) { ally.sick = false; log(g, `⚡ Velocidad del rayo: ${c.name} entra listo para atacar`, pi); }
      if (isArch(c, "estelar") && archOn(p, "estelar") && !p.starTurn) { p.starTurn = true; log(g, `✨ Constelación: ${p.name} roba 1 carta`, pi); draw(g, pi, 1); }
      if (clanMates(p, c, ally) >= 3 && ally.sick) { ally.sick = false; log(g, `🏰 Clan: ${c.name} entra listo para atacar`, pi); }
      // Llamado: un legendario busca en tu castillo un aliado de su misma raza, región o mundo y lo trae a tu mano
      if (c.tier === "legendario") {
        const k = p.castle.findIndex(x => x.card.type === "aliado" && sameClan(x.card, c));
        if (k >= 0) { const x = p.castle.splice(k, 1)[0]; p.hand.push(x); log(g, `📯 Llamado: ${c.name} trae a ${x.card.name} a la mano`, pi); }
      }
      if ((c.race === "lol:Jonia" || c.race === "cos:Nalthis") && identityOn(p, c.race)) {
        if (returnFromCem(p, 1)) log(g, `${C.IDENTITIES[c.race].emoji} ${C.IDENTITIES[c.race].name}: vuelve 1 carta al castillo`, pi);
      }
      if (c.abil.includes("sanador")) {
        const n = returnFromCem(p, 2);
        if (n) log(g, `💚 ${c.name} devuelve ${n} carta${n === 1 ? "" : "s"} al castillo`, pi);
      }
      if (c.abil.includes("leyenda")) draw(g, pi, 1);
    } else if (c.type === "arma") {
      const a = findAlly(p, targetIid);
      // v49: una sola arma por aliado (si ya tenía una, la anterior se va al cementerio)
      if (a.weapons.length) { const old = a.weapons.splice(0); p.cem.push(...old); log(g, `🗡️ ${a.card.name} suelta ${old.map(w => w.card.name).join(", ")}`, pi); }
      a.weapons.push(inst);
      log(g, `${c.emoji} ${p.name} equipa ${c.name} a ${a.card.name}`, pi);
    } else if (c.type === "totem") {
      p.totems.push(inst);
      log(g, `${c.emoji} ${p.name} levanta el tótem ${c.name}`, pi);
    } else {
      log(g, `${c.emoji} ${p.name} usa ${c.name}`, pi);
      p.talisTurn = (p.talisTurn || 0) + 1;
      if (c.effect === "impulso") { const a = findAlly(p, targetIid); a.temp += 2; }
      else if (c.effect === "sanacion") { returnFromCem(p, 3); }
      else if (c.effect === "refuerzos") { p.cem.push(inst); draw(g, pi, 2); return { ok: true }; }
      else if (c.effect === "rayo" || c.effect === "destierro") destroyAlly(g, other(pi), findAlly(q, targetIid));
      else if (c.effect === "asedio") { p.cem.push(inst); damage(g, other(pi), 3); return { ok: true }; }
      else if (c.effect === "resurreccion") {
        for (let i = p.cem.length - 1; i >= 0; i--) {
          if (p.cem[i].card.type === "aliado") { const x = p.cem.splice(i, 1)[0]; p.hand.push(x); log(g, `🕯️ ${x.card.name} vuelve a la mano`, pi); break; }
        }
      } else if (c.effect === "tormenta") {
        for (const side of (g.swap ? [1, 0] : [0, 1])) for (const a of g.players[side].allies.slice()) if (strength(g, side, a) <= 2) destroyAlly(g, side, a);
      }
      p.cem.push(inst);
    }
    return { ok: true };
  }

  // ---------------- guerra ----------------
  function readyAttackers(g, pi) {
    const p = g.players[pi];
    if (g.phase !== "main" || g.active !== pi || p.attacked) return [];
    return p.allies.filter(a => !a.sick).map(a => a.inst.iid);
  }

  function attack(g, pi, iids) {
    const ready = readyAttackers(g, pi);
    iids = [...new Set(iids)].filter(x => ready.includes(x)).slice(0, MAX_ATTACKERS);
    if (!iids.length) return { ok: false, reason: "Elige al menos un aliado listo para atacar." };
    const p = g.players[pi];
    p.attacked = true;
    for (const a of p.allies) if (iids.includes(a.inst.iid)) a.atkTurn = g.turn;
    g.attack = { attackers: iids };
    g.phase = "block";
    log(g, `⚔️ ${p.name} ataca con ${iids.map(id => p.allies.find(a => a.inst.iid === id).card.name).join(", ")}`, pi);
    return { ok: true };
  }

  /* blocks: {iidAtacante: iidBloqueador}. Lo llama el defensor. */
  function block(g, di, blocks = {}) {
    if (g.phase !== "block" || g.active === di) return { ok: false, reason: "No hay ataque que bloquear." };
    const ai = g.active, A = g.players[ai], D = g.players[di];
    const used = new Set();
    let dmg = 0, plunder = false;
    const results = [];
    for (const atkId of g.attack.attackers) {
      const att = A.allies.find(a => a.inst.iid === atkId);
      if (!att) continue;
      let as = strength(g, ai, att, "atk");
      if (att.store) { log(g, `🧠 Feruquimia: ${att.card.name} libera +${att.store}`, ai); att.store = 0; }
      const bId = blocks[atkId];
      const blk = (!unblockable(att, g, ai) && bId != null && !used.has(bId)) ? D.allies.find(a => a.inst.iid === bId) : null;
      if (!blk) {
        dmg += as; if (att.card.race === "lol:Aguas Estancadas" && identityOn(A, att.card.race)) plunder = true; results.push({ att: att.card.name, blk: null, as });
        // v48: un arma que da Imbloqueable se gasta al usarse (antes duraba toda la partida y era lo más fuerte del juego)
        if (!att.card.abil.includes("imbloqueable") && !(att.card.race === "lol:Targon" && identityOn(A, "lol:Targon"))) {
          const k = att.weapons.findIndex(w => (C.WEAPON[w.card.id] || [])[2]);
          if (k >= 0) { const w = att.weapons.splice(k, 1)[0]; A.cem.push(w); log(g, `🧥 ${w.card.name} se gasta tras el ataque de ${att.card.name}`, ai); }
        }
        continue;
      }
      used.add(bId);
      let bs = strength(g, di, blk, "blk");
      if (blk.store) { log(g, `🧠 Feruquimia: ${blk.card.name} libera +${blk.store}`, di); blk.store = 0; }
      // Espíritu de protagonista: anime contra alguien más fuerte, +1 en este choque
      if (att.card.source === "anime" && bs > as) { as += 1; log(g, `🎌 Espíritu de protagonista: ${att.card.name} +1`, ai); }
      else if (blk.card.source === "anime" && as > bs) { bs += 1; log(g, `🎌 Espíritu de protagonista: ${blk.card.name} +1`, di); }
      log(g, `🛡️ ${blk.card.name} (${bs}) bloquea a ${att.card.name} (${as})`, di);
      results.push({ att: att.card.name, blk: blk.card.name, as, bs });
      const tie = as === bs;
      const ice = (x, pl) => tie && x.card.race === "lol:Freljord" && identityOn(pl, x.card.race);
      const blkDies = as >= bs && !ice(blk, D), attDies = bs >= as && !ice(att, A);
      if (tie && (!blkDies || !attDies)) log(g, `❄️ Corazón de Hielo: ${!blkDies ? blk.card.name : att.card.name} resiste el empate`);
      const grow = (x, pl, pIdx, survived, killed) => {
        if (survived && x.card.race === "cos:Roshar" && identityOn(pl, x.card.race) && (x.oath || 0) < 2) { x.oath = (x.oath || 0) + 1; log(g, `⚡ Juramentos: ${x.card.name} +1 permanente`, pIdx); }
        if (survived && killed && x.card.race === "lol:El Vacío" && identityOn(pl, x.card.race) && (x.feast || 0) < 2) { x.feast = (x.feast || 0) + 1; log(g, `🕳️ Hambre del Vacío: ${x.card.name} +1 permanente`, pIdx); }
      };
      grow(att, A, ai, !attDies, blkDies); grow(blk, D, di, !blkDies, attDies);
      // v49 · Subir de nivel (Estandarte LoL): el aliado de LoL que sobrevive a un choque y destruye al otro gana +1 permanente (máx. +2)
      const lvl = (x, pl, pIdx, survived, killed) => { if (survived && killed && x.card.source === "lol" && franchiseOn(pl, "lol") && (x.lvl || 0) < 2) { x.lvl = (x.lvl || 0) + 1; log(g, `⬆️ ${x.card.name} sube a nivel ${x.lvl + 1}`, pIdx); } };
      lvl(att, A, ai, !attDies, blkDies); lvl(blk, D, di, !blkDies, attDies);
      if (blkDies) destroyAlly(g, di, blk);
      if (attDies) destroyAlly(g, ai, att);
    }
    const wall = 2 * hasTotem(D, "totem_muralla");
    if (wall && dmg) { log(g, `🧱 La Muralla frena ${Math.min(wall, dmg)} de daño`, di); dmg = Math.max(0, dmg - wall); }
    if (dmg) damage(g, di, dmg); else log(g, `🛡️ ${D.name} no recibe daño`, di);
    if (dmg && plunder && g.phase !== "over") { log(g, `🏴‍☠️ Saqueo: ${A.name} roba 1 carta`, ai); draw(g, ai, 1); }
    g.attack = null;
    if (g.phase !== "over") g.phase = "main";
    return { ok: true, damage: dmg, results };
  }

  function endTurn(g, pi) {
    if (g.phase !== "main" || g.active !== pi) return { ok: false, reason: "No puedes terminar el turno ahora." };
    const p = g.players[pi];
    while (p.hand.length > MAX_HAND) {     // descarte automático: primero oro sobrante, luego lo más barato
      const golds = p.hand.filter(x => x.card.type === "oro");
      let k;
      if (golds.length > 2) k = p.hand.indexOf(golds[0]);
      else { k = 0; p.hand.forEach((x, i) => { if (x.card.cost < p.hand[k].card.cost) k = i; }); }
      const x = p.hand.splice(k, 1)[0]; p.cem.push(x);
      log(g, `🗑️ ${p.name} descarta ${x.card.name} (máximo ${MAX_HAND} en mano)`, pi);
    }
    for (const a of p.allies) if (feru(a.card) && a.atkTurn !== g.turn && (a.store || 0) < FERU_MAX) {   // guarda fuerza si no atacó
      a.store = (a.store || 0) + 1; log(g, `🧠 Feruquimia: ${a.card.name} guarda fuerza (${a.store})`, pi);
    }
    g.active = other(pi);
    startTurn(g);
    return { ok: true };
  }

  // ---------------- 1 vs 1 online ----------------
  /* Aplica una acción que llegó del servidor. cpi = jugador en el orden del servidor (0 anfitrión, 1 invitado).
     a.k: "mull" {iids} · "play" {iid, target} · "attack" {iids} · "block" {blocks} · "end" · "give" (se rinde) */
  function applyAct(g, cpi, a) {
    const pi = g.swap ? 1 - cpi : cpi, p = g.players[pi];
    if (!a || !p || g.phase === "over") return { ok: false, reason: "La partida terminó." };
    switch (a.k) {
      case "mull":
        if (p.mulled) return { ok: false, reason: "Ya cambiaste tu mano." };
        if (Array.isArray(a.iids) && a.iids.length) return mulligan(g, pi, a.iids.map(Number));
        p.mulled = true; return { ok: true };
      case "play": return play(g, pi, Number(a.iid), a.target == null ? null : Number(a.target));
      case "attack": if (g.active !== pi || g.phase !== "main") return { ok: false, reason: "No es tu turno." };
        return attack(g, pi, (a.iids || []).map(Number));
      case "block": { const b = {}; for (const [k, v] of Object.entries(a.blocks || {})) b[Number(k)] = Number(v); return block(g, pi, b); }
      case "end": return endTurn(g, pi);
      case "give": lose(g, pi, a.why === "idle" ? `${p.name} abandonó la partida (3 turnos sin jugar)` : `${p.name} se rinde`); return { ok: true };
    }
    return { ok: false, reason: "Acción desconocida." };
  }
  /* Huella del estado (en el orden del servidor) para revisar que los dos teléfonos van iguales. */
  function stateHash(g) {
    const ps = g.swap ? [g.players[1], g.players[0]] : g.players, ids = l => l.map(x => x.iid).join(".");
    const act = g.swap ? 1 - g.active : g.active;
    let t = [g.turn, act, g.phase, g.winner == null ? "" : (g.swap ? 1 - g.winner : g.winner)].join("|");
    for (const p of ps) t += "#" + [ids(p.castle), ids(p.hand), ids(p.cem), ids(p.reserve), p.allies.map(a => a.inst.iid + (a.sick ? "s" : "") + ":" + ids(a.weapons || [])).join(","), ids(p.totems.map(x => x.inst || x)), p.goldUsed].join("/");
    let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  // ---------------- IA del rival ----------------
  function aiScore(g, pi, inst) {
    const p = g.players[pi], q = g.players[other(pi)], c = inst.card, e = c.effect;
    const chk = canPlay(g, pi, inst.iid);
    if (!chk.ok) return null;
    const best = (ids, pl, side) => ids.map(id => pl.allies.find(a => a.inst.iid === id))
      .sort((x, y) => strength(g, side, y) - strength(g, side, x))[0];
    if (c.type === "aliado") return { s: 10 + c.str * 2 + c.cost + wouldGetBonus(g, pi, c) * 3, t: null };
    if (c.type === "totem") return hasTotem(p, e) ? { s: 3, t: null } : { s: 9, t: null };
    if (c.type === "arma") { const a = best(chk.targets, p, pi); return { s: 6, t: a.inst.iid }; }
    if (e === "destierro") { const a = best(chk.targets, q, other(pi)); const s = strength(g, other(pi), a); return s >= 4 ? { s: 8 + s, t: a.inst.iid } : null; }
    if (e === "rayo") { const a = best(chk.targets, q, other(pi)); const s = strength(g, other(pi), a); return s >= 2 ? { s: 6 + s, t: a.inst.iid } : null; }
    if (e === "tormenta") {
      const lost = side => g.players[side].allies.filter(a => strength(g, side, a) <= 2).length;
      return lost(other(pi)) - lost(pi) >= 2 ? { s: 12, t: null } : null;
    }
    if (e === "asedio") return { s: q.castle.length <= 3 ? 100 : 4, t: null };
    if (e === "refuerzos") return p.hand.length <= 4 ? { s: 5, t: null } : null;
    if (e === "sanacion") return p.cem.length >= 4 && p.castle.length < 15 ? { s: 4, t: null } : null;
    if (e === "resurreccion") return { s: 5, t: null };
    if (e === "impulso") return null;      // se usa justo antes de atacar
    return null;
  }

  function aiMain(g, pi) {
    const p = g.players[pi];
    const golds = p.hand.filter(x => x.card.type === "oro");
    const goldCard = golds.find(x => x.card.effect === "oro_" + (p.allies[0] && p.allies[0].card.source)) ||
      golds.find(x => x.card.id && x.card.effect !== "oro_sabio") || golds.find(x => !x.card.id) || golds[0];
    if (goldCard && !p.playedGold) play(g, pi, goldCard.iid);
    for (let guard = 0; guard < 30 && g.phase === "main"; guard++) {
      let best = null;
      for (const inst of p.hand) {
        if (inst.card.type === "oro") continue;
        const sc = aiScore(g, pi, inst);
        if (sc && (!best || sc.s > best.s || (sc.s === best.s && inst.card.cost > best.inst.card.cost))) best = { ...sc, inst };
      }
      if (!best) break;
      play(g, pi, best.inst.iid, best.t);
    }
  }

  function aiChooseAttackers(g, pi) {
    const p = g.players[pi], di = other(pi), q = g.players[di];
    const ready = readyAttackers(g, pi).map(id => p.allies.find(a => a.inst.iid === id));
    if (!ready.length) return [];
    const blockers = q.allies.map(b => strength(g, di, b, "blk")).sort((x, y) => y - x);
    const total = ready.reduce((s, a) => s + strength(g, pi, a, "atk"), 0);
    const wall = 2 * hasTotem(q, "totem_muralla");
    // si el ataque total sin bloqueos es letal aunque bloqueen, ataca con todo
    const unb = ready.filter(a => unblockable(a, g, pi)).reduce((s, a) => s + strength(g, pi, a, "atk"), 0);
    if (unb - wall >= q.castle.length || (!blockers.length && total - wall >= q.castle.length)) return ready.map(a => a.inst.iid);
    const aggressive = (g.aiLevel[pi] || 1) >= 2;
    return ready.filter(a => {
      const s = strength(g, pi, a, "atk");
      if (unblockable(a, g, pi) || !blockers.length) return true;
      if (s > blockers[0]) return true;
      return aggressive && s >= blockers[0] && p.allies.length > q.allies.length;
    }).map(a => a.inst.iid);
  }

  function aiBlocks(g, di) {
    const ai = g.active, A = g.players[ai], D = g.players[di];
    const atks = g.attack.attackers.map(id => A.allies.find(a => a.inst.iid === id)).filter(Boolean)
      .sort((x, y) => strength(g, ai, y, "atk") - strength(g, ai, x, "atk"));
    const free = D.allies.slice();
    const blocks = {};
    const take = b => free.splice(free.indexOf(b), 1);
    for (const a of atks) {
      if (unblockable(a, g, ai)) continue;
      const as = strength(g, ai, a, "atk");
      const win = free.filter(b => strength(g, di, b, "blk") > as).sort((x, y) => strength(g, di, x, "blk") - strength(g, di, y, "blk"))[0];
      if (win) { blocks[a.inst.iid] = win.inst.iid; take(win); continue; }
      const trade = free.find(b => strength(g, di, b, "blk") === as && b.card.cost <= a.card.cost);
      if (trade) { blocks[a.inst.iid] = trade.inst.iid; take(trade); }
    }
    // ¿el daño que queda es letal? entonces bloquea como sea a los más fuertes
    const left = () => atks.filter(a => blocks[a.inst.iid] == null).reduce((s, a) => s + strength(g, ai, a, "atk"), 0)
      - 2 * hasTotem(D, "totem_muralla");
    for (const a of atks) {
      if (left() < D.castle.length) break;
      if (blocks[a.inst.iid] != null || unblockable(a, g, ai) || !free.length) continue;
      const chump = free.sort((x, y) => x.card.cost - y.card.cost)[0];
      blocks[a.inst.iid] = chump.inst.iid; take(chump);
    }
    return blocks;
  }

  /* Turno completo de la IA. Si ataca y el defensor es humano, deja la partida en "block"
   * y devuelve "await_block": la interfaz pide los bloqueos y después llama aiFinish(). */
  function aiTurn(g, pi) {
    if (g.phase !== "main" || g.active !== pi) return "noop";
    aiMain(g, pi);
    if (g.phase === "over") return "over";
    const p = g.players[pi];
    const atk = aiChooseAttackers(g, pi);
    if (atk.length) {
      const imp = p.hand.find(x => x.card.effect === "impulso" && canPlay(g, pi, x.iid).ok);
      if (imp) play(g, pi, imp.iid, atk[0]);
      attack(g, pi, atk);
      if (!g.players[other(pi)].isAI) return "await_block";
      block(g, other(pi), aiBlocks(g, other(pi)));
      if (g.phase === "over") return "over";
    }
    return aiFinish(g, pi);
  }
  function aiFinish(g, pi) {
    if (g.phase === "over") return "over";
    if (g.phase === "main" && g.active === pi) { aiMain(g, pi); if (g.phase === "main") endTurn(g, pi); }
    return g.phase === "over" ? "over" : "done";
  }

  // ---------------- Torre ----------------
  const TOWER_ZONES = [
    { name: "Bosque de los Novatos", emoji: "🌲", theme: "academia" }, { name: "Ruinas Olvidadas", emoji: "🏚️", theme: "mecha" },
    { name: "Desierto de Cristal", emoji: "🏜️", theme: "hielo" }, { name: "Mar de la Bruma", emoji: "🌫️", theme: "alomancia" },
    { name: "Ciudad Tormenta", emoji: "⛈️", theme: "relampago" }, { name: "Cumbres del Dragón", emoji: "🐉", theme: "dragon" },
    { name: "Reino de las Sombras", emoji: "🌑", theme: "sombra" }, { name: "Trono Celestial", emoji: "👑", theme: "estelar" },
  ];
  const BOSS_EVERY = 5, PACK_EVERY = 3;

  function towerInfo(floor) {
    const zone = TOWER_ZONES[Math.min(Math.floor((floor - 1) / BOSS_EVERY), TOWER_ZONES.length - 1)];
    const boss = floor % BOSS_EVERY === 0;
    return { floor, zone, boss, theme: zone.theme, aiLevel: floor >= 8 ? 2 : 1,
             reward: { points: 20 + 5 * floor, xp: 10 + 2 * floor,
                       pack: boss ? "epico" : floor % PACK_EVERY === 0 ? "normal" : null } };
  }

  /* Mazo del rival en el piso `floor`. allyFn(tier, rng) devuelve un aliado (Catalog.offlineAlly). */
  function towerDeck(floor, allyFn, seed = floor * 7919) {
    const rng = mulberry32(seed), info = towerInfo(floor);
    const lvl = Math.min(floor, 40);
    const w = {   // probabilidad de cada rareza: sube con el piso
      comun: Math.max(5, 70 - lvl * 3), raro: 25 + lvl, epico: 5 + lvl * 1.5, legendario: Math.max(0, lvl - 4) * 0.8,
    };
    const tierRoll = () => { let r = rng() * (w.comun + w.raro + w.epico + w.legendario);
      for (const t of C.TIERS) { if ((r -= w[t]) < 0) return t; } return "comun"; };
    const nAllies = Math.min(16, 10 + Math.floor(floor / 3));
    const allies = [], seen = new Set();
    // Mazos temáticos: cada zona tiene un arquetipo; los jefes lo llevan casi entero y los pisos normales un poco
    const fits = a => a && (info.theme === "alomancia" ? (C.metalOf && C.metalOf(a)) || a.race === "cos:Scadrial" : archOf(a).includes(info.theme));
    const themed = info.boss ? 0.75 : 0.3;
    const pickAlly = tier => {
      if (info.theme && rng() < themed) for (let t = 0; t < 40; t++) { const a = allyFn(t < 25 ? tier : C.TIERS[Math.floor(rng() * 4)], rng); if (fits(a) && !seen.has(a.id)) return a; }
      return allyFn(tier, rng);
    };
    if (info.boss) { const b = pickAlly(floor >= 10 ? "legendario" : "epico"); seen.add(b.id); allies.push(b); }
    while (allies.length < nAllies) {
      const a = pickAlly(tierRoll());
      if (a && !seen.has(a.id)) { seen.add(a.id); allies.push(a); }
    }
    const objIds = Object.keys(C.OBJECTS).map(Number);
    const nObj = Math.min(MAX_NON_GOLD - allies.length, Math.floor(floor / 2));
    const objs = [], count = {};
    for (let i = 0; i < nObj * 3 && objs.length < nObj; i++) {
      const o = C.OBJECTS[objIds[Math.floor(rng() * objIds.length)]];
      if ((C.RARITIES[o.tier].order >= 2 && floor < 6) || (count[o.id] || 0) >= 2) continue;
      count[o.id] = (count[o.id] || 0) + 1; objs.push(o);
    }
    const name = info.boss ? `${info.zone.emoji} Jefe: ${allies[0].name}` : `${info.zone.emoji} ${info.zone.name} · Piso ${floor}`;
    return { name, deck: validateDeck(allies.concat(objs)).deck, info };
  }

  // ---------------- Sobres ----------------
  const PACKS = {
    normal: { name: "Sobre", allies: 3, objects: 2, weights: { comun: 62, raro: 27, epico: 9, legendario: 2 },
              guarantee: null, price: 300 },
    epico:  { name: "Sobre Épico", allies: 4, objects: 1, weights: { comun: 40, raro: 35, epico: 20, legendario: 5 },
              guarantee: "epico", price: 900 },
    legendario: { name: "Sobre Legendario", allies: 4, objects: 2, weights: { epico: 70, legendario: 30 },
              guarantee: "legendario", price: 2500, objWeights: { epico: 100 } },
  };
  /* Devuelve los espacios del sobre: [{kind:"ally", tier} | {kind:"obj", id}].
   * La interfaz resuelve cada aliado con Catalog.randomAlly(tier). */
  function packSlots(kind, rng = Math.random) {
    const P = PACKS[kind];
    const roll = ws => { let r = rng() * Object.values(ws).reduce((a, b) => a + b, 0);
      for (const t of C.TIERS) { if ((r -= ws[t] || 0) < 0) return t; } return "comun"; };
    const slots = [];
    for (let i = 0; i < P.allies; i++) slots.push({ kind: "ally", tier: roll(P.weights) });
    const gOrder = P.guarantee ? C.RARITIES[P.guarantee].order : 0;
    if (P.guarantee && !slots.some(s => C.RARITIES[s.tier].order >= gOrder)) slots[slots.length - 1].tier = P.guarantee;
    const objIds = Object.keys(C.OBJECTS).map(Number);
    for (let i = 0; i < P.objects; i++) {
      const tier = roll(P.objWeights || (kind === "epico" ? { raro: 50, epico: 50 } : { comun: 65, raro: 28, epico: 7 }));
      const opts = objIds.filter(id => C.OBJECTS[id].tier === tier);
      slots.push({ kind: "obj", id: opts[Math.floor(rng() * opts.length)] });
    }
    return slots;
  }

  // ---------------- Pase de batalla ----------------
  /* Temporada mensual de 40 niveles. XP por jugar; cada nivel pide PASS_XP.
   * Dos carriles: gratis y premium (el premium se desbloquea con SBT points). */
  const PASS_LEVELS = 40, PASS_XP = 100, PASS_PREMIUM_PRICE = 4000;
  const PASS_XP_GAIN = {
    tower_win: f => 40 + 2 * f, tower_loss: () => 10, practice_win: () => 20, practice_loss: () => 5,
    pack_open: () => 5, daily_first_win: () => 60, boss_win: () => 50,
  };
  function seasonId(date = new Date()) { return date.getFullYear() * 100 + date.getMonth() + 1; }   // 202612
  const SEASON_THEMES = ["Ecos de Runaterra", "Tormenta de Roshar", "Bruma de Scadrial", "Espíritu Nakama",
    "Fuego Noxiano", "Hielo del Freljord", "Luz de Targon", "Sombras de las Islas", "Arena de Shurima",
    "Engranajes de Piltover", "Hambre del Vacío", "Alientos de Nalthis"];
  function seasonInfo(date = new Date()) {
    const id = seasonId(date), end = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    return { id, name: SEASON_THEMES[(id % 100) - 1], endsAt: end.getTime() };
  }
  /* Premio del nivel lvl (1..40) en cada carril: {points?, packs?: {normal|epico|legendario: n}, gold?: id, title?} */
  function passReward(lvl, track) {
    if (track === "free") {
      if (lvl === PASS_LEVELS) return { packs: { legendario: 1 }, title: "Leyenda de la Temporada" };
      if (lvl % 10 === 0) return { packs: { epico: 1 } };
      if (lvl % 5 === 0) return { packs: { normal: 2 } };
      if (lvl % 2 === 0) return { packs: { normal: 1 } };
      return { points: 100 + 10 * lvl };
    }
    if (lvl === PASS_LEVELS) return { packs: { legendario: 2 }, title: "Campeón Premium" };
    if (lvl % 10 === 0) return { packs: { legendario: 1 } };
    if (lvl % 5 === 0) return { packs: { epico: 2 } };
    if (lvl % 3 === 0) return { gold: [131, 132, 133, 134, 135, 136, 137, 138][(lvl / 3) % 8 | 0] };
    if (lvl % 2 === 0) return { packs: { epico: 1 } };
    return { points: 250 + 15 * lvl };
  }
  /* Suma XP a un estado de pase {season, xp, claimed:{free:[], premium:[]}, premium}. Reinicia si cambió la temporada. */
  function passAddXp(pass, amount, date = new Date()) {
    const sid = seasonId(date);
    if (!pass || pass.season !== sid) pass = { season: sid, xp: 0, claimed: { free: [], premium: [] }, premium: false };
    pass.xp = Math.min(PASS_LEVELS * PASS_XP, pass.xp + Math.max(0, amount | 0));
    return pass;
  }
  function passLevel(pass) { return Math.min(PASS_LEVELS, Math.floor(((pass && pass.xp) || 0) / PASS_XP)); }

  // Objetos de regalo al empezar (para que el primer mazo tenga algo más que aliados)
  const STARTER_OBJECTS = { 101: 2, 102: 2, 103: 2, 104: 1, 111: 2, 112: 2, 113: 1 };   // 12 objetos: con los 12 aliados llenan las 24 jugables
  const STARTER_ALLIES = { comun: 10, raro: 3, epico: 1 };   // v48: 14 aliados + 12 objetos = 26 jugables   // sobre de bienvenida

  const api = {
    DECK_SIZE, MAX_NON_GOLD, RULES, MIN_ALLIES, MAX_OBJ_COPIES, START_HAND, MAX_HAND, MAX_ALLIES, MAX_TOTEMS,
    mulberry32, shuffle, validateDeck, autoDeck, newGame, gold, strength, unblockable, hasBrotherhood,
    breakdown, wouldGetBonus, costOf, summonDiscount, SUMMON_MAX, archCount, archOn, ARCH_MIN, _destroyAlly: destroyAlly, mulligan, bannerOptions, bannerInfo, BANNER_MIN, themesOf, themeList, clanMates, towerInfoTheme: f => towerInfo(f).theme, franchiseOn, franchiseCount, formationOn, hasGold, MAX_SPECIAL_GOLD, FRANCHISE_MIN,
    identityOn, hextechOn, multiverseOn, activeSynergies, IDENT_MIN,
    canPlay, play, readyAttackers, attack, block, endTurn, aiTurn, aiFinish, aiBlocks, applyAct, stateHash,
    towerInfo, towerDeck, TOWER_ZONES, BOSS_EVERY, PACK_EVERY, PACKS, packSlots, STARTER_OBJECTS, STARTER_ALLIES,
    PASS_LEVELS, PASS_XP, PASS_PREMIUM_PRICE, PASS_XP_GAIN, seasonId, seasonInfo, passReward, passAddXp, passLevel,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SBT_ENGINE = api;
})(typeof window !== "undefined" ? window : globalThis);

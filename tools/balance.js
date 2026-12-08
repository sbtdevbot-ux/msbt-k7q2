"use strict";
/* Mitos SBT · informe de balance por carta.
 * Uso: node tools/balance.js [partidas_por_carta=400] [salida=balance.json]
 *
 * Cómo mide (prueba pareada, para que la fuerza del mazo no ensucie el resultado):
 *  1. Arma una colección realista (sobre de bienvenida + 25 sobres normales + 3 épicos) y un mazo con "Armar automático"
 *     (la mitad de las veces con una temática de la carta que se mide, para que tenga sus compañeros).
 *  2. Mazo A = ese mazo con la carta X. Mazo B = el mismo mazo con un "gemelo" de X: mismo coste, fuerza, rol y rareza,
 *     pero sin grupo, arquetipo, metal ni nada especial (para objetos, el gemelo es una Daga; para oros especiales, un oro básico).
 *  3. A y B juegan contra el mismo rival, con la misma semilla y partiendo primero y segundo.
 *  Ventaja = % de victorias de A − % de victorias de B. Mide lo que aporta la carta por sobre una carta "pelada" de su mismo costo.
 *  Además hace un barrido general (mazos al azar entre sí) para ver franquicias, Estandartes y rarezas.
 */
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const E = require(path.join(ROOT, "engine.js"));
const C = require(path.join(ROOT, "cards.js"));
const K = require(path.join(ROOT, "catalog.js"));

const PER_CARD = Number(process.argv[2]) || 400;
const OUT = process.argv[3] || path.join(ROOT, "balance.json");
const SWEEP = Number(process.argv[4]) || 20000;

// ---------- anime sin internet: personajes sintéticos (40 series, sin palabras clave) ----------
const animeByTier = { comun: [], raro: [], epico: [], legendario: [] };
{
  const r = E.mulberry32(777);
  const range = { comun: [20, 44], raro: [45, 91], epico: [92, 299], legendario: [300, 999] };
  let id = 8000001;
  for (const t of C.TIERS) for (let i = 0; i < 60; i++) {
    const [lo, hi] = range[t], s = 1 + Math.floor(r() * 40);
    animeByTier[t].push(C.makeAlly({ id: id++, name: "Personaje " + id, source: "anime", race: "anime:Serie" + s, raceLabel: "Serie " + s,
      tier: t, value: Math.floor(lo + r() * (hi - lo)), role: null, image: "", credit: "", extra: "Serie " + s }));
  }
}
const pick = (l, rng) => l[Math.floor(rng() * l.length)];
function randomAlly(tier, rng) {
  let r = rng() * 100, src = "lol";
  for (const [k, w] of Object.entries(K.SOURCE_WEIGHTS)) { if ((r -= w) < 0) { src = k; break; } }
  if (src === "anime") return pick(animeByTier[tier], rng);
  return pick(K.byTier[src][tier] || K.byTier.lol[tier], rng);
}

// ---------- colección y mazo ----------
function collection(rng, normal = 25, epic = 3) {
  const allies = new Map(), objects = Object.assign({}, E.STARTER_OBJECTS);
  for (const [t, n] of Object.entries(E.STARTER_ALLIES)) for (let i = 0; i < n; i++) { const a = randomAlly(t, rng); allies.set(a.id, a); }
  const kinds = Array(normal).fill("normal").concat(Array(epic).fill("epico"));
  for (const k of kinds) for (const s of E.packSlots(k, rng)) {
    if (s.kind === "ally") { const a = randomAlly(s.tier, rng); allies.set(a.id, a); }
    else objects[s.id] = (objects[s.id] || 0) + 1;
  }
  return { allies: [...allies.values()], objects };
}
function buildDeck(col, theme) {
  const d = E.autoDeck(col.allies, col.objects, theme || undefined);
  return E.validateDeck(d).deck;
}

// ---------- gemelos ----------
let twinId = 990000000;
function twinOf(card) {
  if (card.type === "aliado") {
    const t = Object.assign({}, card, { id: ++twinId, name: "Gemelo", source: "anime", race: "anime:__gemelo" + twinId,
      raceLabel: "—", extra: "", image: "", abil: card.abil.slice() });
    return t;
  }
  if (card.type === "oro") return C.ORO;
  return C.OBJECTS[111];   // Daga
}
function withCard(deck, x, rng) {
  const d = deck.filter(c => c.id !== x.id);
  if (x.type === "aliado") {
    const same = d.map((c, i) => [c, i]).filter(([c]) => c.type === "aliado");
    if (!same.length) return null;
    same.sort((a, b) => (Math.abs(C.RARITIES[a[0].tier].order - C.RARITIES[x.tier].order) - Math.abs(C.RARITIES[b[0].tier].order - C.RARITIES[x.tier].order))
      || (Math.abs(a[0].cost - x.cost) - Math.abs(b[0].cost - x.cost)) || (rng() - 0.5));
    d[same[0][1]] = x;
  } else if (x.type === "oro") {
    const i = d.findIndex(c => c.type === "oro" && !c.special);
    if (i < 0) return null;
    d[i] = x;
  } else {
    const objs = d.map((c, i) => [c, i]).filter(([c]) => c.type !== "aliado" && c.type !== "oro");
    if (!objs.length) return null;
    const same = objs.filter(([c]) => c.type === x.type);
    d[(same.length ? pick(same, rng) : pick(objs, rng))[1]] = x;
  }
  while (d.length < deck.length) d.push(C.ORO);
  return d.length === deck.length ? d : null;
}

function play(dA, dB, seed, first) {
  const g = E.newGame(dA, dB, { ai: [true, true], seed, first });
  let s = 0;
  while (g.phase !== "over" && s++ < 400) E.aiTurn(g, g.active);
  return g.phase === "over" ? (g.winner === 0 ? 1 : 0) : 0.5;
}

// ---------- prueba pareada de una carta ----------
function testCard(x, n, baseSeed) {
  const rng = E.mulberry32(baseSeed);
  const themes = (x.type === "aliado" ? E.themesOf(x) : []).concat(x.source ? ["fr:" + x.source] : []);
  const twin = twinOf(x);
  let a = 0, b = 0, games = 0, diffSq = 0, pairs = 0;
  for (let m = 0; m < n; m++) {
    const col = collection(rng), opp = collection(rng);
    // la carta medida está en la colección; la mitad de las veces el mazo se arma con su temática
    if (x.type === "aliado") col.allies.push(x); else col.objects[x.id] = Math.max(col.objects[x.id] || 0, 1);
    const theme = themes.length && rng() < 0.5 ? pick(themes, rng) : null;
    const base = buildDeck(col, theme);
    const dA = withCard(base, x, rng), dB = dA && dA.map(c => c === x ? twin : c);
    if (!dA || E.validateDeck(dA).errors.length) continue;
    const dO = buildDeck(opp, rng() < 0.4 ? pick(E.themeList(), rng).key : null);
    const seed = Math.floor(rng() * 2 ** 31);
    let pa = 0, pb = 0;
    for (const first of [0, 1]) { pa += play(dA, dO, seed + first, first); pb += play(dB, dO, seed + first, first); }
    a += pa; b += pb; games += 2; pairs++;
    diffSq += ((pa - pb) / 2) ** 2;
  }
  const wa = a / games, wb = b / games, delta = wa - wb;
  const meanD = delta, varD = diffSq / pairs - meanD ** 2;
  const se = Math.sqrt(Math.max(varD, 1e-9) / pairs);
  return { id: x.id, name: x.name, type: x.type, source: x.source || null, tier: x.tier, cost: x.cost, str: x.str || null,
    metal: (C.metalOf && C.metalOf(x)) || null, arch: x.type === "aliado" ? C.archetypesOf(x) : [],
    wr: +(100 * wa).toFixed(1), wrTwin: +(100 * wb).toFixed(1), delta: +(100 * delta).toFixed(1), ci95: +(196 * se).toFixed(1), games };
}

// ---------- barrido general ----------
function sweep(n) {
  const rng = E.mulberry32(4242);
  const by = { banner: {}, source: {}, first: { n: 0, w: 0 } };
  const add = (o, k, w) => { const e = o[k] || (o[k] = { n: 0, w: 0 }); e.n++; e.w += w; };
  for (let i = 0; i < n; i++) {
    const ca = collection(rng), cb = collection(rng);
    const ta = rng() < 0.5 ? pick(E.themeList(), rng).key : null, tb = rng() < 0.5 ? pick(E.themeList(), rng).key : null;
    const dA = buildDeck(ca, ta), dB = buildDeck(cb, tb);
    const first = i % 2, g = E.newGame(dA, dB, { ai: [true, true], seed: i * 31 + 7, first });
    let s = 0; while (g.phase !== "over" && s++ < 400) E.aiTurn(g, g.active);
    if (g.phase !== "over") continue;
    by.first.n++; if (g.winner === first) by.first.w++;
    for (const pi of [0, 1]) {
      const won = g.winner === pi ? 1 : 0, deck = pi ? dB : dA;
      add(by.banner, g.players[pi].banner || "(ninguno)", won);
      const cnt = {}; for (const c of deck) if (c.type === "aliado") cnt[c.source] = (cnt[c.source] || 0) + 1;
      const main = Object.entries(cnt).sort((x, y) => y[1] - x[1])[0];
      if (main && main[1] >= 7) add(by.source, main[0] + " (7+ aliados)", won);
    }
  }
  const fin = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { n: v.n, wr: +(100 * v.w / v.n).toFixed(1) }]));
  return { games: n, firstWins: +(100 * by.first.w / by.first.n).toFixed(1), banner: fin(by.banner), source: fin(by.source) };
}

// ---------- qué cartas medir ----------
function targets() {
  const all = Object.values(K.byId);
  const hp = all.filter(a => a.source === "hp"), cos = all.filter(a => a.source === "cosmere");
  const r = E.mulberry32(99);
  const lol = [];
  for (const t of C.TIERS) { const l = all.filter(a => a.source === "lol" && a.tier === t); for (let i = 0; i < 20; i++) lol.push(pick(l, r)); }
  const anime = C.TIERS.map(t => animeByTier[t][0]);
  const objs = Object.values(C.OBJECTS).filter(o => o.id !== 111);
  return [...new Map([...hp, ...cos, ...lol, ...anime, ...objs].map(c => [c.id, c])).values()];
}

if (require.main === module) {
  const t0 = Date.now();
  const list = targets();
  const res = [];
  list.forEach((x, i) => {
    res.push(testCard(x, PER_CARD, 1000 + x.id % 100000));
    if ((i + 1) % 20 === 0) console.error(`${i + 1}/${list.length} cartas · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  });
  const sw = sweep(SWEEP);
  fs.writeFileSync(OUT, JSON.stringify({ date: new Date().toISOString(), perCard: PER_CARD, cards: res, sweep: sw }, null, 1));
  console.error(`Listo en ${((Date.now() - t0) / 1000).toFixed(0)} s → ${OUT}`);
}
module.exports = { testCard, sweep, collection, buildDeck, twinOf };

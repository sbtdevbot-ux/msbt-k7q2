"use strict";
/* Mitos SBT · cuántos oros salen en la mano (v48). Uso: node tools/oros.js [partidas=3000]
 * Arma colecciones y mazos reales ("Armar automático") y juega IA contra IA. Mide, en los turnos 1-14 de cada jugador
 * (con la mano recién robada): mano con más oros que cartas jugables, oros robados que sobran (reserva ya grande),
 * turnos tempranos sin oro, y cuánto gana el que parte. Variantes por variables: MNG=26 (cartas jugables), HG=2 LG=6 (robo ordenado). */
const path = require("path");
const ROOT = path.join(__dirname, "..");
const E = require(path.join(ROOT, "engine.js"));
const B = require(path.join(ROOT, "tools", "balance.js"));
const N = Number(process.argv[2]) || 3000;
if (process.env.HG != null) E.RULES.handGold = Number(process.env.HG);
if (process.env.LG != null) E.RULES.lateGold = Number(process.env.LG);
if (process.env.NG != null) E.RULES.needGold = Number(process.env.NG);
const MNG = Number(process.env.MNG) || E.MAX_NON_GOLD;
const C = require(path.join(ROOT, "cards.js"));

function deckWith(col, theme, rng) {
  let d = E.autoDeck(col.allies, col.objects, theme || undefined);
  // si se prueba otra cantidad de jugables, completa (o recorta) con aliados como lo haría "Completar"
  let ng = d.filter(c => c.type !== "oro");
  if (MNG > E.MAX_NON_GOLD) { const have = new Set(d.map(c => c.id)); for (const a of col.allies.slice().sort((a, b) => a.cost - b.cost)) { if (ng.length >= MNG) break; if (!have.has(a.id)) { d.push(a); ng.push(a); have.add(a.id); } } }
  if (MNG < E.MAX_NON_GOLD) { const drop = ng.slice(MNG); d = d.filter(c => !drop.includes(c)); }
  const gold = Math.max(0, E.DECK_SIZE - d.length);
  return d.concat(Array.from({ length: gold }, () => C.ORO));
}
const rng = E.mulberry32(777);
const st = { turns: 0, flood: 0, hg: 0, hn: 0, draws: 0, deadDraw: 0, early: 0, screw: 0, starter: 0, games: 0, len: 0, skips: 0 };
for (let i = 0; i < N; i++) {
  const ca = B.collection(rng), cb = B.collection(rng);
  const dA = deckWith(ca, rng() < .4 ? E.themeList()[Math.floor(rng() * E.themeList().length)].key : null, rng);
  const dB = deckWith(cb, rng() < .4 ? E.themeList()[Math.floor(rng() * E.themeList().length)].key : null, rng);
  const g = E.newGame(dA, dB, { ai: [true, true], seed: 1000 + i });
  const starter = g.active, seen = [0, 0];
  let s = 0;
  while (g.phase !== "over" && s++ < 400) {
    const pi = g.active, p = g.players[pi];
    if (seen[pi] < 14) {
      seen[pi]++;
      const hg = p.hand.filter(x => x.card.type === "oro").length, hn = p.hand.length - hg;
      st.turns++; st.hg += hg; st.hn += hn; if (hg > hn) st.flood++;
      if (seen[pi] <= 6) { st.early++; if (!hg && p.reserve.length < seen[pi]) st.screw++; }
    }
    const before = p.hand.length, castle0 = p.castle.slice(0, 1);
    E.aiTurn(g, pi);
  }
  // oros robados que sobran: se cuentan desde el registro de la mano al final de cada turno es caro; aproximamos con los oros que quedan en la mano al final
  for (const p of g.players) { const hg = p.hand.filter(x => x.card.type === "oro").length; st.deadDraw += hg; st.draws += p.hand.length; }
  st.games++; st.len += g.turn; st.skips += g.goldSkips || 0;
  if (g.winner === starter) st.starter++;
}
const pc = (a, b) => (100 * a / b).toFixed(1) + "%";
console.log(JSON.stringify({ variante: { jugables: MNG, oros: E.DECK_SIZE - MNG, roboOrdenado: E.RULES }, partidas: N,
  manoMasOrosQueJugables: pc(st.flood, st.turns), orosPromedioEnMano: (st.hg / st.turns).toFixed(2), jugablesPromedioEnMano: (st.hn / st.turns).toFixed(2),
  sinOroTemprano: pc(st.screw, st.early), orosEnManoAlFinal: pc(st.deadDraw, st.draws), oroSaltadoPorPartida: (st.skips / st.games).toFixed(1),
  ganaElQueParte: pc(st.starter, st.games), turnos: (st.len / st.games).toFixed(1) }));

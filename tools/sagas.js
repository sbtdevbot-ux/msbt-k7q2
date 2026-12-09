"use strict";
/* Mitos SBT · cada saga con su Estandarte contra mazos al azar (v49). Uso: node tools/sagas.js [partidas_por_saga=1500]
 * Para cada franquicia arma una colección con muchas cartas de esa saga (coleccionista dedicado), un mazo con la
 * temática "fr:<saga>" y juega contra mazos al azar de colecciones normales. También mide picos de ataque (≥9 en turnos ≤7). */
const path = require("path");
const ROOT = path.join(__dirname, "..");
const E = require(path.join(ROOT, "engine.js"));
const K = require(path.join(ROOT, "catalog.js"));
const B = require(path.join(ROOT, "tools", "balance.js"));
const N = Number(process.argv[2]) || 1500;
const res = {};
for (const fr of (process.env.SAGAS ? process.env.SAGAS.split(",") : ["anime", "lol", "cosmere", "hp", "gi", "hsr", "mezcla"])) {
  const rng = E.mulberry32(4000 + fr.length);
  let w = 0, n = 0, banner = 0, spike = 0, seen = 0;
  for (let i = 0; i < N; i++) {
    const col = B.collection(rng), opp = B.collection(rng);
    {   // todos (también "mezcla") reciben 30 aliados extra, para comparar colecciones del mismo tamaño
      const pool = fr === "anime" ? null : Object.values(K.byId).filter(a => fr === "mezcla" || a.source === fr);
      // rarezas como salen de los sobres (no al azar de la lista, que tiene más legendarios en Cosmere y HP)
      let k = 0;
      while (k < 30) for (const sl of E.packSlots("normal", rng)) {
        if (sl.kind !== "ally" || k >= 30) continue;
        const l = fr === "anime" ? null : (fr === "mezcla" ? pool : pool.filter(a => a.tier === sl.tier));
        const a = l ? (l.length ? l[Math.floor(rng() * l.length)] : null) : B.collection(rng).allies.find(x => x.source === "anime" && x.tier === sl.tier);
        if (a) { col.allies.push(a); k++; }
      }
    }
    const dA = B.buildDeck(col, fr === "mezcla" ? null : "fr:" + fr), dB = B.buildDeck(opp, rng() < .5 ? E.themeList()[Math.floor(rng() * E.themeList().length)].key : null);
    const first = i % 2, g = E.newGame(dA, dB, { ai: [true, true], seed: 900 + i, first });
    if (g.players[0].banner === "fr:" + fr) banner++;
    (res._b = res._b || {})[fr + " " + g.players[0].banner] = ((res._b || {})[fr + " " + g.players[0].banner] || 0) + 1;
    let s = 0;
    while (g.phase !== "over" && s++ < 400) {
      const pi = g.active, p = g.players[pi];
      if (pi === 0 && (p.nTurns || 0) <= 7) for (const a of p.allies) { seen++; if (E.strength(g, 0, a, "atk") >= 9) spike++; }
      E.aiTurn(g, pi);
    }
    if (g.phase === "over") { n++; if (g.winner === 0) w++; }
  }
  res[fr] = { gana: (100 * w / n).toFixed(1) + "%", conEstandarte: (100 * banner / N).toFixed(0) + "%", picos9: (100 * spike / Math.max(1, seen)).toFixed(2) + "%" };
}
console.log(JSON.stringify(res, null, 1));

"use strict";
/* Pruebas automáticas del motor de Mitos SBT (app/engine.js, cards.js, catalog.js).
 * Solo usa assert de Node. Uso: node /home/claude/tests/engine.test.js
 * No modifica nada fuera de /home/claude/tests. */
const assert = require("assert");
const E = require("../engine.js");
const C = require("../cards.js");
const K = require("../catalog.js");

const results = [];
const info = [];
function test(name, fn) {
  try { fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, err: String((e && e.message) || e).split("\n").slice(0, 4).join(" | ") }); }
}

// ---------------- ayudas ----------------
let uid = 500000;
const mkInst = card => ({ iid: ++uid, card });
function mkCard(o = {}) {
  const n = ++uid;
  return Object.assign({ id: n, type: "aliado", name: "Carta " + n, source: "anime", race: "raza" + n, raceLabel: "raza" + n,
    tier: "comun", value: 0, role: "dano", cost: 1, str: 1, abil: [], image: "", credit: "", extra: "" }, o);
}
// Aliado en juego con la misma forma que crea play(): {inst, card, sick, weapons, temp}
function ally(g, pi, o = {}) {
  const { sick = false, weapons = [], ...cardOver } = o;
  const card = mkCard(cardOver);
  const a = { inst: mkInst(card), card, sick, weapons: weapons.map(w => mkInst(w)), temp: 0 };
  g.players[pi].allies.push(a);
  return a;
}
function freshGame() {
  const g = E.newGame(E.towerDeck(5, K.offlineAlly, 42).deck, E.towerDeck(5, K.offlineAlly, 43).deck,
    { ai: [false, false], seed: 99, first: 0 });
  for (const p of g.players) { p.allies = []; p.totems = []; p.hand = []; p.reserve = []; p.cem = []; }
  return g;
}
const golds = n => Array.from({ length: n }, () => mkInst(C.ORO));
// Atacante 0 contra bloqueador 1 (o sin bloqueo si blk es null)
function combat(g, atk, blk) {
  const a = E.attack(g, 0, [atk.inst.iid]);
  assert.ok(a.ok, "attack falló: " + a.reason);
  return E.block(g, 1, blk ? { [atk.inst.iid]: blk.inst.iid } : {});
}
function countCards(g) {
  let n = 0;
  for (const p of g.players) {
    n += p.castle.length + p.hand.length + p.cem.length + p.reserve.length + p.allies.length + p.totems.length;
    for (const a of p.allies) n += a.weapons.length;
  }
  return n;
}
const median = xs => { const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (x, n) => (100 * x / n).toFixed(1) + "%";

// ---------------- simulación IA vs IA (1000 partidas, pisos 1..25) ----------------
const SIM_GAMES = 1000, TURN_LIMIT = 200;
function runSim() {
  const t0 = Date.now();
  const out = { games: [], bad: [], crashes: [], starterWins: 0, aWins: 0, byFloor: {} };
  for (let i = 0; i < SIM_GAMES; i++) {
    const floor = (i % 25) + 1;
    const rec = { i, floor, seedA: 2 * i + 1, seedB: 2 * i + 2, seed: 7919 * i + 11, turns: 0, over: false, winner: null, starter: null };
    let g, flagged = false;
    const flag = (kind, turn, what) => { if (!flagged) { flagged = true; out.bad.push({ ...rec, kind, turn, what }); } };
    try {
      const dA = E.towerDeck(floor, K.offlineAlly, rec.seedA).deck;
      const dB = E.towerDeck(floor, K.offlineAlly, rec.seedB).deck;
      g = E.newGame(dA, dB, { ai: [true, true], seed: rec.seed });
    } catch (e) { out.crashes.push({ ...rec, what: "al armar la partida: " + e.message }); continue; }
    rec.starter = g.active;
    try {
      if (countCards(g) !== 2 * E.DECK_SIZE) flag("cartas", 0, `hay ${countCards(g)} cartas al empezar`);
      for (const p of g.players) {
        if (p.hand.length !== 6 || !p.hand.some(x => x.card.type === "oro"))
          flag("mano", 0, `mano inicial de ${p.hand.length} cartas, con oro: ${p.hand.some(x => x.card.type === "oro")}`);
      }
      let steps = 0;
      while (g.phase !== "over" && steps++ < 2 * TURN_LIMIT && !flagged) {
        const pi = g.active, before = g.players.map(p => p.reserve.length);
        const r = E.aiTurn(g, pi);
        const turn = g.turn;
        if (r === "noop") { flag("parada", turn, "aiTurn devolvió noop (nadie puede jugar el turno)"); break; }
        if (countCards(g) !== 2 * E.DECK_SIZE) { flag("cartas", turn, `hay ${countCards(g)} cartas tras el turno del jugador ${pi}`); break; }
        for (let q = 0; q < 2; q++) if (E.gold(g, q) < 0) flag("oro", turn, `oro negativo del jugador ${q}: ${E.gold(g, q)}`);
        const grow = g.players[pi].reserve.length - before[pi];
        if (grow > 1) flag("oro", turn, `el jugador ${pi} bajó ${grow} oros en un turno`);
        if (r === "done" && g.players[pi].hand.length > 8) flag("mano", turn, `tras endTurn la mano tiene ${g.players[pi].hand.length} cartas`);
      }
    } catch (e) { out.crashes.push({ ...rec, turns: g.turn, what: "excepción en el turno " + g.turn + ": " + e.message }); continue; }
    rec.turns = g.turn; rec.over = g.phase === "over"; rec.winner = g.winner;
    if (!rec.over && !flagged) flag("termina", g.turn, `sin terminar tras ${g.turn} turnos`);
    if (rec.over && g.turn >= TURN_LIMIT) flag("termina", g.turn, `terminó en ${g.turn} turnos (el límite es menos de ${TURN_LIMIT})`);
    out.games.push(rec);
    if (rec.winner === rec.starter) out.starterWins++;
    if (rec.winner === 0) out.aWins++;
    const f = out.byFloor[floor] || (out.byFloor[floor] = { n: 0, aWins: 0 });
    f.n++; if (rec.winner === 0) f.aWins++;
  }
  out.ms = Date.now() - t0;
  return out;
}
const SIM = runSim();
const fmt = b => `semilla=${b.seed} (mazos ${b.seedA}/${b.seedB}), piso ${b.floor}, turno ${b.turn}: ${b.what}`;
function simFail(kind) {
  const xs = SIM.bad.filter(b => b.kind === kind).concat(SIM.crashes.map(c => ({ ...c, kind: "choque", turn: c.turns || 0 })));
  return xs.length ? `${xs.length} caso(s). Primero: ${fmt(xs[0])}` : null;
}

// ================= 1. Conservación =================
test("1. Conservación: 2 mazos completos tras cada turno (1000 partidas IA vs IA)", () => {
  const msg = simFail("cartas");
  assert.ok(!msg, msg);
  assert.strictEqual(SIM.games.length, SIM_GAMES, "no se jugaron las 1000 partidas");
});

// ================= 2. Siempre termina =================
test("2. Siempre termina: phase 'over' en menos de 200 turnos (1000 partidas)", () => {
  const turns = SIM.games.map(g => g.turns);
  info.push(`Turnos por partida: mediana ${median(turns)}, máximo ${Math.max(...turns)} ` +
            `(terminadas ${SIM.games.filter(g => g.over).length}/${SIM.games.length})`);
  const msg = simFail("termina") || simFail("parada");
  assert.ok(!msg, msg);
});

// ================= 3. Oro =================
test("3a. Oro: nunca negativo; se baja como máximo 1 por turno (1000 partidas)", () => {
  const msg = simFail("oro");
  assert.ok(!msg, msg);
});
test("3b. canPlay rechaza cartas más caras que el oro disponible", () => {
  const g = freshGame();
  const c = mkInst(mkCard({ cost: 3, str: 2 }));
  g.players[0].hand = [c];
  assert.strictEqual(E.canPlay(g, 0, c.iid).ok, false, "con 0 oro no debería poder");
  g.players[0].reserve = golds(2);
  const r2 = E.canPlay(g, 0, c.iid);
  assert.strictEqual(r2.ok, false, "con 2 oro no debería poder una carta de 3");
  assert.match(r2.reason, /Te falta oro/);
  g.players[0].reserve.push(mkInst(C.ORO));
  assert.strictEqual(E.canPlay(g, 0, c.iid).ok, true, "con 3 oro sí debería poder");
});
test("3c. Solo se baja 1 oro por turno", () => {
  const g = freshGame();
  const o1 = mkInst(C.ORO), o2 = mkInst(C.ORO);
  g.players[0].hand = [o1, o2];
  assert.strictEqual(E.play(g, 0, o1.iid).ok, true);
  const r = E.play(g, 0, o2.iid);
  assert.strictEqual(r.ok, false, "el segundo oro del mismo turno debería rechazarse");
  assert.strictEqual(g.players[0].reserve.length, 1);
});

// ================= 4. Mano =================
test("4a. Mano inicial: 6 cartas y al menos 1 oro; tras endTurn, 8 o menos (1000 partidas)", () => {
  const msg = simFail("mano");
  assert.ok(!msg, msg);
});
test("4b. endTurn descarta hasta 8 cartas en mano", () => {
  const g = freshGame();
  g.players[0].hand = Array.from({ length: 10 }, () => mkInst(mkCard({ cost: 1 })));
  const r = E.endTurn(g, 0);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(g.players[0].hand.length, 8);
  assert.strictEqual(g.players[0].cem.length, 2);
});

// ================= 5. Combate =================
test("5a. Combate: gana el más fuerte (4 contra 2) y el débil va al cementerio", () => {
  let g = freshGame();
  let A = ally(g, 0, { str: 4 }), B = ally(g, 1, { str: 2 });
  const r = combat(g, A, B);
  assert.strictEqual(g.players[1].allies.length, 0, "el bloqueador de 2 debería morir");
  assert.strictEqual(g.players[0].allies.length, 1, "el atacante de 4 debería vivir");
  assert.ok(g.players[1].cem.includes(B.inst), "B debería estar en el cementerio");
  assert.strictEqual(r.damage, 0);
  g = freshGame();
  A = ally(g, 0, { str: 2 }); B = ally(g, 1, { str: 4 });
  combat(g, A, B);
  assert.strictEqual(g.players[0].allies.length, 0, "el atacante de 2 debería morir");
  assert.strictEqual(g.players[1].allies.length, 1, "el bloqueador de 4 debería vivir");
});
test("5b. Combate: empate (3 contra 3) mueren los dos", () => {
  const g = freshGame();
  const A = ally(g, 0, { str: 3 }), B = ally(g, 1, { str: 3 });
  combat(g, A, B);
  assert.strictEqual(g.players[0].allies.length, 0);
  assert.strictEqual(g.players[1].allies.length, 0);
  assert.ok(g.players[0].cem.includes(A.inst) && g.players[1].cem.includes(B.inst));
});
test("5c. Daño no bloqueado: bota cartas del castillo rival", () => {
  const g = freshGame();
  const A = ally(g, 0, { str: 3 });
  const castle0 = g.players[1].castle.length, top = g.players[1].castle.slice(0, 3).map(x => x.iid);
  const r = combat(g, A, null);
  assert.strictEqual(r.damage, 3);
  assert.strictEqual(g.players[1].castle.length, castle0 - 3);
  assert.deepStrictEqual(g.players[1].cem.slice(-3).map(x => x.iid), top, "deberían ser las 3 cartas de arriba");
});
test("5d. Aliado imbloqueable ignora el bloqueo", () => {
  const g = freshGame();
  const A = ally(g, 0, { str: 2, abil: ["imbloqueable"] }), B = ally(g, 1, { str: 5 });
  const r = combat(g, A, B);
  assert.strictEqual(r.damage, 2, "debería hacer 2 de daño sin importar el bloqueo");
  assert.strictEqual(g.players[1].allies.length, 1, "el bloqueador no debería actuar");
});
test("5e. Arma Lanza Celeste vuelve imbloqueable al aliado equipado", () => {
  const g = freshGame();
  const A = ally(g, 0, { str: 1, role: "tanque", weapons: [C.OBJECTS[114]] }), B = ally(g, 1, { str: 5 });  // tanque: sin Maestro de armas
  const r = combat(g, A, B);
  assert.strictEqual(r.damage, 2, "1 de fuerza + 1 de la Lanza, sin bloqueo");
});
test("5f. Guardián suma +2 al bloquear", () => {
  let g = freshGame();
  let A = ally(g, 0, { str: 5 }), B = ally(g, 1, { str: 3, abil: ["guardian"] });
  assert.strictEqual(E.strength(g, 1, B, "blk"), 5, "3 + 2 de Guardián");
  combat(g, A, B);
  assert.strictEqual(g.players[0].allies.length + g.players[1].allies.length, 0, "5 contra 5 debería ser empate");
  g = freshGame();
  A = ally(g, 0, { str: 5 }); B = ally(g, 1, { str: 3 });
  combat(g, A, B);
  assert.strictEqual(g.players[1].allies.length, 0, "sin Guardián, el de 3 muere");
  assert.strictEqual(g.players[0].allies.length, 1, "el de 5 vive");
});
test("5g. Hermandad suma +1 con otro aliado de la misma raza", () => {
  let g = freshGame();
  const A = ally(g, 0, { str: 2, race: "anime:X" });
  ally(g, 0, { str: 2, race: "anime:X" });
  assert.strictEqual(E.strength(g, 0, A, "atk"), 3, "2 + 1 de Hermandad");
  const B = ally(g, 1, { str: 3 });
  combat(g, A, B);
  assert.strictEqual(g.players[0].allies.length, 1, "el compañero queda; A empata 3-3 y muere");
  assert.strictEqual(g.players[1].allies.length, 0);
  g = freshGame();
  const A2 = ally(g, 0, { str: 2, race: "anime:X" });
  assert.strictEqual(E.strength(g, 0, A2, "atk"), 2, "sin compañero no hay bonus");
});
test("5h. Muralla quita 2 de daño", () => {
  const g = freshGame();
  g.players[1].totems.push(mkInst(C.OBJECTS[122]));
  const A = ally(g, 0, { str: 5 });
  const castle0 = g.players[1].castle.length;
  const r = combat(g, A, null);
  assert.strictEqual(r.damage, 3);
  assert.strictEqual(g.players[1].castle.length, castle0 - 3);
});
test("5i. Aliado cansado no ataca; con Furia sí puede atacar al entrar", () => {
  let g = freshGame();
  const A = ally(g, 0, { str: 3, sick: true });
  const r = E.attack(g, 0, [A.inst.iid]);
  assert.strictEqual(r.ok, false, "un aliado cansado no debería atacar");
  assert.strictEqual(g.phase, "main");
  g = freshGame();
  g.players[0].reserve = golds(2);
  const plain = mkInst(mkCard({ cost: 1, str: 2, abil: [] })), fury = mkInst(mkCard({ cost: 1, str: 2, abil: ["furia"] }));
  g.players[0].hand = [plain, fury];
  assert.strictEqual(E.play(g, 0, plain.iid).ok, true);
  assert.strictEqual(E.play(g, 0, fury.iid).ok, true);
  const pA = g.players[0].allies.find(a => a.card === plain.card), fA = g.players[0].allies.find(a => a.card === fury.card);
  assert.strictEqual(pA.sick, true, "sin Furia entra cansado");
  assert.strictEqual(fA.sick, false, "con Furia entra listo");
  assert.strictEqual(E.attack(g, 0, [pA.inst.iid]).ok, false, "el cansado no ataca");
  assert.strictEqual(E.attack(g, 0, [fA.inst.iid]).ok, true, "el de Furia sí ataca");
});

// ================= 6. Talismanes =================
test("6a. Rayo solo sirve contra aliados rivales de fuerza 3 o menos", () => {
  const g = freshGame();
  g.players[0].reserve = golds(2);
  const weak = ally(g, 1, { str: 3 }), strong = ally(g, 1, { str: 4 });
  const rayo = mkInst(C.OBJECTS[104]);
  g.players[0].hand = [rayo];
  const chk = E.canPlay(g, 0, rayo.iid);
  assert.deepStrictEqual(chk.targets, [weak.inst.iid], "solo debería apuntar al de 3");
  assert.strictEqual(E.play(g, 0, rayo.iid, strong.inst.iid).ok, false, "no puede apuntar al de 4");
  assert.strictEqual(E.play(g, 0, rayo.iid, weak.inst.iid).ok, true);
  assert.deepStrictEqual(g.players[1].allies.map(a => a.inst.iid), [strong.inst.iid]);
  const g2 = freshGame();
  g2.players[0].reserve = golds(2);
  ally(g2, 1, { str: 4 });
  const r2 = mkInst(C.OBJECTS[104]); g2.players[0].hand = [r2];
  assert.strictEqual(E.canPlay(g2, 0, r2.iid).ok, false, "sin rivales de 3 o menos no se puede jugar");
});
test("6b. Destierro destruye un aliado rival", () => {
  const g = freshGame();
  g.players[0].reserve = golds(4);
  const X = ally(g, 1, { str: 6 });
  const d = mkInst(C.OBJECTS[107]); g.players[0].hand = [d];
  assert.strictEqual(E.play(g, 0, d.iid, X.inst.iid).ok, true);
  assert.strictEqual(g.players[1].allies.length, 0);
  assert.ok(g.players[1].cem.includes(X.inst), "el aliado debería estar en el cementerio");
});
test("6c. Asedio: el rival bota 3 cartas de su castillo", () => {
  const g = freshGame();
  g.players[0].reserve = golds(2);
  const c0 = g.players[1].castle.length;
  const a = mkInst(C.OBJECTS[105]); g.players[0].hand = [a];
  assert.strictEqual(E.play(g, 0, a.iid).ok, true);
  assert.strictEqual(g.players[1].castle.length, c0 - 3);
});
test("6d. Refuerzos: roba 2 cartas", () => {
  const g = freshGame();
  g.players[0].reserve = golds(2);
  const r = mkInst(C.OBJECTS[103]); g.players[0].hand = [r];
  const c0 = g.players[0].castle.length;
  assert.strictEqual(E.play(g, 0, r.iid).ok, true);
  assert.strictEqual(g.players[0].hand.length, 2, "la mano era 1 (el talismán); ahora 2 robadas");
  assert.strictEqual(g.players[0].castle.length, c0 - 2);
});
test("6e. Tormenta destruye aliados de fuerza 2 o menos de ambos lados", () => {
  const g = freshGame();
  g.players[0].reserve = golds(4);
  const A = ally(g, 0, { str: 2 }), B = ally(g, 0, { str: 5 });
  const Cc = ally(g, 1, { str: 1 }), D = ally(g, 1, { str: 3 });
  const t = mkInst(C.OBJECTS[108]); g.players[0].hand = [t];
  assert.strictEqual(E.play(g, 0, t.iid).ok, true);
  assert.deepStrictEqual(g.players[0].allies.map(a => a.inst.iid), [B.inst.iid]);
  assert.deepStrictEqual(g.players[1].allies.map(a => a.inst.iid), [D.inst.iid]);
  assert.ok(g.players[0].cem.includes(A.inst) && g.players[1].cem.includes(Cc.inst));
});

// ================= 7. validateDeck =================
const aliadosN = n => Array.from({ length: n }, () => mkCard({ type: "aliado" }));
const objs = ids => ids.map(id => C.OBJECTS[id]);
test("7a. validateDeck rechaza menos de 8 aliados", () => {
  const r = E.validateDeck(aliadosN(7));
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.some(e => /al menos 8/.test(e)), r.errors.join(" / "));
});
test("7b. validateDeck rechaza más de E.MAX_NON_GOLD cartas que no son oro", () => {
  const cards = aliadosN(8).concat(objs([101, 101, 101, 102, 102, 102, 103, 103, 103, 104, 104, 104, 105, 105, 105]));
  const r = E.validateDeck(cards);
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.some(e => new RegExp(`Máximo ${E.MAX_NON_GOLD}`).test(e)), r.errors.join(" / "));
});
test("7c. validateDeck rechaza aliados repetidos", () => {
  const cards = aliadosN(7).concat([mkCard({ id: 7777 }), mkCard({ id: 7777 })]);
  const r = E.validateDeck(cards);
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.some(e => /repetido/.test(e)), r.errors.join(" / "));
});
test("7d. validateDeck rechaza más de 3 copias de un objeto", () => {
  const r = E.validateDeck(aliadosN(8).concat(objs([101, 101, 101, 101])));
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.some(e => /Máximo 3 copias/.test(e)), r.errors.join(" / "));
});
test("7e. validateDeck rellena con oro hasta completar el mazo", () => {
  const r = E.validateDeck(aliadosN(8).concat(objs([101, 101, 101, 102, 102, 102, 103, 103, 104, 104])));
  assert.strictEqual(r.ok, true, r.errors.join(" / "));
  assert.strictEqual(r.deck.length, E.DECK_SIZE);
  assert.strictEqual(r.gold, E.DECK_SIZE - 18);
  assert.strictEqual(r.deck.filter(c => c.type === "oro").length, E.DECK_SIZE - 18);
});

// ================= 8. Balance =================
test("8a. El jugador que parte gana aproximadamente la mitad (1000 partidas)", () => {
  const p = SIM.starterWins / SIM.games.length;
  info.push(`Balance, jugador que parte: gana ${pct(SIM.starterWins, SIM.games.length)} (${SIM.starterWins}/${SIM.games.length})`);
  assert.ok(p >= 0.45 && p <= 0.55, `el que parte gana ${pct(SIM.starterWins, SIM.games.length)}; se esperaba 45-55%`);
});
test("8b. Mazos del mismo piso: ningún lado mejor que 60/40 (1000 partidas)", () => {
  const n = SIM.games.length, p = SIM.aWins / n;
  const floors = Object.keys(SIM.byFloor).map(Number).sort((a, b) => a - b);
  const dev = floors.map(f => [f, SIM.byFloor[f].aWins / SIM.byFloor[f].n]);
  const worst = dev.reduce((w, x) => Math.abs(x[1] - 0.5) > Math.abs(w[1] - 0.5) ? x : w);
  info.push(`Balance, mazo A contra B del mismo piso: A gana ${pct(SIM.aWins, n)} en total; ` +
            `piso más desviado ${worst[0]} con ${(100 * worst[1]).toFixed(0)}% (solo ${SIM.byFloor[worst[0]].n} partidas por piso)`);
  assert.ok(p >= 0.40 && p <= 0.60, `el mazo A gana ${pct(SIM.aWins, n)} en total`);
});
test("8c. Mazo del piso 20 gana a uno del piso 1 la mayoría de las veces (200 partidas, lados alternados)", () => {
  const N = 200;
  let hi = 0, unfinished = 0;
  for (let k = 0; k < N; k++) {
    const seat = k % 2;                       // el mazo alto juega como jugador 0 o 1 alternando
    const hiDeck = E.towerDeck(20, K.offlineAlly, 2000 + k).deck;
    const loDeck = E.towerDeck(1, K.offlineAlly, 3000 + k).deck;
    const g = E.newGame(seat === 0 ? hiDeck : loDeck, seat === 0 ? loDeck : hiDeck,
      { ai: [true, true], seed: 5000 + k, first: 0 });
    let steps = 0;
    while (g.phase !== "over" && steps++ < 2 * TURN_LIMIT) { if (E.aiTurn(g, g.active) === "noop") break; }
    if (g.phase !== "over") { unfinished++; continue; }
    if (g.winner === seat) hi++;
  }
  info.push(`Balance, piso 20 contra piso 1: el piso 20 gana ${pct(hi, N)} (${hi}/${N}; sin terminar: ${unfinished})`);
  assert.ok(hi > N / 2, `el piso 20 gana ${pct(hi, N)}; se esperaba más del 50%`);
});

// ================= 9. Sobres =================
test("9a. packSlots normal: 3 aliados y 2 objetos", () => {
  for (let s = 1; s <= 300; s++) {
    const sl = E.packSlots("normal", E.mulberry32(s));
    const a = sl.filter(x => x.kind === "ally").length, o = sl.filter(x => x.kind === "obj").length;
    assert.ok(a === 3 && o === 2, `semilla ${s}: ${a} aliados y ${o} objetos`);
  }
});
test("9b. packSlots épico: 4 aliados, 1 objeto, y al menos un aliado épico o legendario", () => {
  for (let s = 1; s <= 300; s++) {
    const sl = E.packSlots("epico", E.mulberry32(s));
    const allies = sl.filter(x => x.kind === "ally"), o = sl.filter(x => x.kind === "obj").length;
    assert.ok(allies.length === 4 && o === 1, `semilla ${s}: ${allies.length} aliados y ${o} objetos`);
    assert.ok(allies.some(x => C.RARITIES[x.tier].order >= 2), `semilla ${s}: ningún aliado épico o legendario`);
  }
});

// ---------------- salida ----------------
let pass = 0, fail = 0;
for (const r of results) {
  if (r.ok) { pass++; console.log("PASA   " + r.name); }
  else { fail++; console.log("FALLA  " + r.name + "\n       " + r.err); }
}
console.log("\n--- métricas ---");
for (const line of info) console.log(line);
console.log(`(simulación: ${SIM.ms} ms)`);
console.log(`\nPruebas: ${pass} pasaron, ${fail} fallaron.`);
process.exitCode = fail ? 1 : 0;

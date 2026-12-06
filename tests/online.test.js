"use strict";
/* 1 vs 1 online: el servidor y los dos teléfonos (el invitado con la vista dada vuelta) aplican las mismas acciones
   y tienen que quedar exactamente iguales. Uso: node tests/online.test.js */
const assert = require("assert");
const E = require("../engine.js"), K = require("../catalog.js");
let ok = 0, bad = 0;
function t(name, fn) { try { fn(); ok++; console.log("PASA  ", name); } catch (e) { bad++; console.log("FALLA ", name, "→", e.message); } }
const deckOf = (f, s) => E.towerDeck(f, K.offlineAlly, s).deck;
function randomAction(g, rng) {      // jugada válida al azar, mirando la partida del servidor (sin vuelta)
  const pi = g.active, p = g.players[pi];
  if (g.phase === "block") return { cpi: 1 - pi, a: { k: "block", blocks: E.aiBlocks(g, 1 - pi) } };
  const playable = p.hand.map(x => [x, E.canPlay(g, pi, x.iid)]).filter(([, c]) => c.ok);
  const r = rng();
  if (playable.length && r < 0.6) {
    const [x, c] = playable[Math.floor(rng() * playable.length)];
    return { cpi: pi, a: { k: "play", iid: x.iid, target: c.target ? c.targets[Math.floor(rng() * c.targets.length)] : null } };
  }
  const ready = E.readyAttackers(g, pi);
  if (ready.length && !p.attacked && r < 0.85) return { cpi: pi, a: { k: "attack", iids: ready.filter(() => rng() < 0.7).concat(ready[0]) } };
  return { cpi: pi, a: { k: "end" } };
}
t("Servidor, anfitrión e invitado quedan iguales en 300 partidas al azar", () => {
  for (let n = 0; n < 300; n++) {
    const rng = E.mulberry32(n + 1), d0 = deckOf(1 + n % 40, n), d1 = deckOf(1 + (n * 7) % 40, n + 999);
    const o = { seed: 1000 + n, first: n % 2, ai: [false, false], names: ["A", "B"] };
    const srv = E.newGame(d0, d1, o), host = E.newGame(d0, d1, o), guest = E.newGame(d0, d1, Object.assign({ swap: true }, o));
    assert.strictEqual(E.stateHash(host), E.stateHash(srv)); assert.strictEqual(E.stateHash(guest), E.stateHash(srv));
    // cambio de mano: el invitado cambia 2 cartas, el anfitrión se queda con la suya
    const acts = [{ cpi: 1, a: { k: "mull", iids: srv.players[1].hand.slice(0, 2).map(x => x.iid) } }, { cpi: 0, a: { k: "mull", iids: [] } }];
    let steps = 0;
    while (srv.phase !== "over" && steps++ < 600) {
      const x = acts.length ? acts.shift() : randomAction(srv, rng);
      const r = E.applyAct(srv, x.cpi, x.a);
      if (!r.ok) { if (x.a.k === "end") throw new Error("no se pudo terminar el turno: " + r.reason); continue; }
      const wire = JSON.parse(JSON.stringify(x));      // lo que viaja por internet
      assert.ok(E.applyAct(host, wire.cpi, wire.a).ok, "el anfitrión rechazó " + wire.a.k);
      assert.ok(E.applyAct(guest, wire.cpi, wire.a).ok, "el invitado rechazó " + wire.a.k);
      const h = E.stateHash(srv);
      assert.strictEqual(E.stateHash(host), h, `anfitrión distinto en partida ${n}, paso ${steps} (${x.a.k})`);
      assert.strictEqual(E.stateHash(guest), h, `invitado distinto en partida ${n}, paso ${steps} (${x.a.k})`);
    }
    // el invitado se ve a sí mismo como jugador 0
    assert.strictEqual(guest.players[0].name, "B");
    if (srv.winner != null) assert.strictEqual(guest.winner, 1 - srv.winner);
  }
});
t("Nadie puede jugar en el turno del otro ni bloquear su propio ataque", () => {
  const d = deckOf(5, 1), g = E.newGame(d, d, { seed: 5, first: 0, ai: [false, false] });
  E.applyAct(g, 0, { k: "mull", iids: [] }); E.applyAct(g, 1, { k: "mull", iids: [] });
  assert.ok(!E.applyAct(g, 1, { k: "end" }).ok);
  assert.ok(!E.applyAct(g, 1, { k: "attack", iids: [] }).ok);
  assert.ok(!E.applyAct(g, 0, { k: "mull", iids: [] }).ok, "dos cambios de mano");
});
t("Rendirse termina la partida para los dos", () => {
  const d = deckOf(5, 1), o = { seed: 6, first: 1, ai: [false, false] };
  const a = E.newGame(d, d, o), b = E.newGame(d, d, Object.assign({ swap: true }, o));
  E.applyAct(a, 1, { k: "give" }); E.applyAct(b, 1, { k: "give" });
  assert.strictEqual(a.winner, 0); assert.strictEqual(b.winner, 1); assert.strictEqual(E.stateHash(a), E.stateHash(b));
});
console.log(`\nOnline: ${ok} pasaron, ${bad} fallaron.`);
process.exitCode = bad ? 1 : 0;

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

  const DECK_SIZE = 30, MAX_NON_GOLD = 20, MIN_ALLIES = 8, MAX_OBJ_COPIES = 3;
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
      else if (c.type !== "oro") { copies[c.id] = (copies[c.id] || 0) + 1; }
    }
    for (const [id, n] of Object.entries(copies)) {
      if (n > MAX_OBJ_COPIES) errors.push(`Máximo ${MAX_OBJ_COPIES} copias de ${C.OBJECTS[id].name}.`);
    }
    if (allies.length < MIN_ALLIES) errors.push(`Necesitas al menos ${MIN_ALLIES} aliados (tienes ${allies.length}).`);
    if (cards.length > MAX_NON_GOLD) errors.push(`Máximo ${MAX_NON_GOLD} cartas que no sean oro (tienes ${cards.length}).`);
    const gold = Math.max(0, DECK_SIZE - cards.length);
    const deck = cards.concat(Array.from({ length: gold }, () => C.ORO));
    return { ok: errors.length === 0, errors, gold, deck };
  }

  /* Arma un mazo automático con lo que hay en la colección: los mejores aliados y objetos. */
  function autoDeck(allies, objects /* {id: cantidad} */) {
    const sorted = allies.slice().sort((a, b) => (b.str - a.str) || (b.value - a.value));
    // curva: no más de 5 aliados de coste 5
    const pickA = [];
    let big = 0;
    for (const a of sorted) {
      if (pickA.length >= 14) break;
      if (a.cost >= 5) { if (big >= 3) continue; big++; }
      pickA.push(a);
    }
    const objs = [];
    const order = Object.keys(objects).map(Number).filter(id => C.OBJECTS[id])
      .sort((a, b) => C.RARITIES[C.OBJECTS[b].tier].order - C.RARITIES[C.OBJECTS[a].tier].order);
    for (const id of order) {
      for (let k = 0; k < Math.min(objects[id], MAX_OBJ_COPIES) && pickA.length + objs.length < MAX_NON_GOLD; k++) {
        objs.push(C.OBJECTS[id]);
      }
    }
    return pickA.concat(objs);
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
    for (const p of g.players) drawStartingHand(g, p);
    g.active = opts.first != null ? opts.first : (rng() < 0.5 ? 0 : 1);
    startTurn(g, true);
    return g;
  }

  function log(g, text, who = null) { g.log.push({ turn: g.turn, who, text }); }

  function lose(g, pi, reason) {
    if (g.winner != null) return;
    g.winner = other(pi); g.phase = "over"; g.endReason = reason;
    log(g, `🏁 ${g.players[g.winner].name} gana: ${reason}`);
  }

  function draw(g, pi, n = 1) {
    const p = g.players[pi];
    for (let i = 0; i < n; i++) {
      if (!p.castle.length) { lose(g, pi, `${p.name} no tiene cartas para robar`); return; }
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

  function gold(g, pi) {
    const p = g.players[pi];
    return p.reserve.length + hasTotem(p, "totem_oro") - p.goldUsed;
  }

  function startTurn(g, first = false) {
    g.turn++;
    const pi = g.active, p = g.players[pi];
    p.goldUsed = 0; p.playedGold = false; p.attacked = false;
    for (const a of p.allies) { a.sick = false; a.temp = 0; }
    g.phase = "main"; g.attack = null;
    log(g, `── Turno ${g.turn}: ${p.name} ──`, pi);
    if (!first) draw(g, pi, 1 + hasTotem(p, "totem_saber"));
    else if (hasTotem(p, "totem_saber")) draw(g, pi, 1);
  }

  // ---------------- fuerza ----------------
  function weaponBonus(ally, mode) {
    let s = 0, unb = false;
    for (const w of ally.weapons) {
      const [atk, blk, u] = C.WEAPON[w.card.id] || [0, 0, false];
      s += mode === "blk" ? blk : mode === "atk" ? atk : Math.max(atk, 0);
      unb = unb || u;
    }
    return { s, unb };
  }

  /* mode: "atk" (atacando), "blk" (bloqueando) o "base" (lo que se muestra en la mesa) */
  function strength(g, pi, ally, mode = "base") {
    const p = g.players[pi], c = ally.card;
    let s = c.str + (ally.temp || 0) + weaponBonus(ally, mode).s;
    if (p.allies.some(o => o !== ally && o.card.race === c.race)) s += 1;   // Hermandad
    if (mode === "atk") s += hasTotem(p, "totem_guerra");
    if (mode === "blk" && c.abil.includes("guardian")) s += 2;
    return s;
  }
  function unblockable(ally) { return ally.card.abil.includes("imbloqueable") || weaponBonus(ally, "atk").unb; }
  function hasBrotherhood(g, pi, ally) {
    return g.players[pi].allies.some(o => o !== ally && o.card.race === ally.card.race);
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
    if (c.cost > gold(g, pi)) return { ok: false, reason: `Te falta oro (cuesta ${c.cost}, tienes ${gold(g, pi)}).` };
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
    p.allies.splice(k, 1);
    p.cem.push(ally.inst, ...ally.weapons);
    log(g, `☠️ ${ally.card.name} va al cementerio`, pi);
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
      log(g, `🪙 ${p.name} baja un oro (reserva ${p.reserve.length})`, pi);
      return { ok: true };
    }
    p.goldUsed += c.cost;
    const findAlly = (pl, id) => pl.allies.find(a => a.inst.iid === id);
    if (c.type === "aliado") {
      const ally = { inst, card: c, sick: !c.abil.includes("furia"), weapons: [], temp: 0 };
      p.allies.push(ally);
      log(g, `✨ ${p.name} invoca a ${c.name} (${c.str})`, pi);
      if (c.abil.includes("sanador")) {
        const n = returnFromCem(p, 2);
        if (n) log(g, `💚 ${c.name} devuelve ${n} carta${n === 1 ? "" : "s"} al castillo`, pi);
      }
      if (c.abil.includes("leyenda")) draw(g, pi, 1);
    } else if (c.type === "arma") {
      const a = findAlly(p, targetIid); a.weapons.push(inst);
      log(g, `${c.emoji} ${p.name} equipa ${c.name} a ${a.card.name}`, pi);
    } else if (c.type === "totem") {
      p.totems.push(inst);
      log(g, `${c.emoji} ${p.name} levanta el tótem ${c.name}`, pi);
    } else {
      log(g, `${c.emoji} ${p.name} usa ${c.name}`, pi);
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
        for (const side of [0, 1]) for (const a of g.players[side].allies.slice()) if (strength(g, side, a) <= 2) destroyAlly(g, side, a);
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
    let dmg = 0;
    const results = [];
    for (const atkId of g.attack.attackers) {
      const att = A.allies.find(a => a.inst.iid === atkId);
      if (!att) continue;
      const as = strength(g, ai, att, "atk");
      const bId = blocks[atkId];
      const blk = (!unblockable(att) && bId != null && !used.has(bId)) ? D.allies.find(a => a.inst.iid === bId) : null;
      if (!blk) { dmg += as; results.push({ att: att.card.name, blk: null, as }); continue; }
      used.add(bId);
      const bs = strength(g, di, blk, "blk");
      log(g, `🛡️ ${blk.card.name} (${bs}) bloquea a ${att.card.name} (${as})`, di);
      results.push({ att: att.card.name, blk: blk.card.name, as, bs });
      if (as >= bs) destroyAlly(g, di, blk);
      if (bs >= as) destroyAlly(g, ai, att);
    }
    const wall = 2 * hasTotem(D, "totem_muralla");
    if (wall && dmg) { log(g, `🧱 La Muralla frena ${Math.min(wall, dmg)} de daño`, di); dmg = Math.max(0, dmg - wall); }
    if (dmg) damage(g, di, dmg); else log(g, `🛡️ ${D.name} no recibe daño`, di);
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
    g.active = other(pi);
    startTurn(g);
    return { ok: true };
  }

  // ---------------- IA del rival ----------------
  function aiScore(g, pi, inst) {
    const p = g.players[pi], q = g.players[other(pi)], c = inst.card, e = c.effect;
    const chk = canPlay(g, pi, inst.iid);
    if (!chk.ok) return null;
    const best = (ids, pl, side) => ids.map(id => pl.allies.find(a => a.inst.iid === id))
      .sort((x, y) => strength(g, side, y) - strength(g, side, x))[0];
    if (c.type === "aliado") return { s: 10 + c.str * 2 + c.cost, t: null };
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
    const goldCard = p.hand.find(x => x.card.type === "oro");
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
    const unb = ready.filter(unblockable).reduce((s, a) => s + strength(g, pi, a, "atk"), 0);
    if (unb - wall >= q.castle.length || (!blockers.length && total - wall >= q.castle.length)) return ready.map(a => a.inst.iid);
    const aggressive = (g.aiLevel[pi] || 1) >= 2;
    return ready.filter(a => {
      const s = strength(g, pi, a, "atk");
      if (unblockable(a) || !blockers.length) return true;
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
      if (unblockable(a)) continue;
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
      if (blocks[a.inst.iid] != null || unblockable(a) || !free.length) continue;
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
    { name: "Bosque de los Novatos", emoji: "🌲" }, { name: "Ruinas Olvidadas", emoji: "🏚️" },
    { name: "Desierto de Cristal", emoji: "🏜️" }, { name: "Mar de la Bruma", emoji: "🌫️" },
    { name: "Ciudad Tormenta", emoji: "⛈️" }, { name: "Cumbres del Dragón", emoji: "🐉" },
    { name: "Reino de las Sombras", emoji: "🌑" }, { name: "Trono Celestial", emoji: "👑" },
  ];
  const BOSS_EVERY = 5, PACK_EVERY = 3;

  function towerInfo(floor) {
    const zone = TOWER_ZONES[Math.min(Math.floor((floor - 1) / BOSS_EVERY), TOWER_ZONES.length - 1)];
    const boss = floor % BOSS_EVERY === 0;
    return { floor, zone, boss, aiLevel: floor >= 8 ? 2 : 1,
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
    if (info.boss) allies.push(allyFn(floor >= 10 ? "legendario" : "epico", rng));
    while (allies.length < nAllies) {
      const a = allyFn(tierRoll(), rng);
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
  };
  /* Devuelve los espacios del sobre: [{kind:"ally", tier} | {kind:"obj", id}].
   * La interfaz resuelve cada aliado con Catalog.randomAlly(tier). */
  function packSlots(kind, rng = Math.random) {
    const P = PACKS[kind];
    const roll = ws => { let r = rng() * Object.values(ws).reduce((a, b) => a + b, 0);
      for (const t of C.TIERS) { if ((r -= ws[t] || 0) < 0) return t; } return "comun"; };
    const slots = [];
    for (let i = 0; i < P.allies; i++) slots.push({ kind: "ally", tier: roll(P.weights) });
    if (P.guarantee && !slots.some(s => C.RARITIES[s.tier].order >= 2)) slots[slots.length - 1].tier = P.guarantee;
    const objIds = Object.keys(C.OBJECTS).map(Number);
    for (let i = 0; i < P.objects; i++) {
      const tier = roll(kind === "epico" ? { raro: 50, epico: 50 } : { comun: 65, raro: 28, epico: 7 });
      const opts = objIds.filter(id => C.OBJECTS[id].tier === tier);
      slots.push({ kind: "obj", id: opts[Math.floor(rng() * opts.length)] });
    }
    return slots;
  }

  // Objetos de regalo al empezar (para que el primer mazo tenga algo más que aliados)
  const STARTER_OBJECTS = { 101: 2, 102: 1, 103: 2, 104: 1, 111: 2, 113: 1 };
  const STARTER_ALLIES = { comun: 8, raro: 3, epico: 1 };   // sobre de bienvenida

  const api = {
    DECK_SIZE, MAX_NON_GOLD, MIN_ALLIES, MAX_OBJ_COPIES, START_HAND, MAX_HAND, MAX_ALLIES, MAX_TOTEMS,
    mulberry32, shuffle, validateDeck, autoDeck, newGame, gold, strength, unblockable, hasBrotherhood,
    canPlay, play, readyAttackers, attack, block, endTurn, aiTurn, aiFinish, aiBlocks,
    towerInfo, towerDeck, TOWER_ZONES, BOSS_EVERY, PACK_EVERY, PACKS, packSlots, STARTER_OBJECTS, STARTER_ALLIES,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SBT_ENGINE = api;
})(typeof window !== "undefined" ? window : globalThis);

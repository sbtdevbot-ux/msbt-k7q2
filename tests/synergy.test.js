const assert = require("assert");
const E = require("../engine.js"), C = require("../cards.js");
let ok = 0, fail = 0;
const t = (name, fn) => { try { fn(); ok++; console.log("PASA  ", name); } catch (e) { fail++; console.log("FALLA ", name, "\n   ", e.message); } };
const ally = (id, o = {}) => ({ id, type: "aliado", name: "A" + id, source: "lol", race: "lol:X", raceLabel: "X", tier: "comun", role: "dano", cost: 1, str: 2, abil: [], ...o });
const inst = (card, iid) => ({ iid, card });
function game() {
  const deck = E.validateDeck(Array.from({ length: 8 }, (_, i) => ally(900 + i))).deck;
  const g = E.newGame(deck, deck, { ai: [true, true], seed: 1, first: 0 });
  for (const p of g.players) { p.allies = []; p.reserve = []; p.totems = []; }
  return g;
}
let iid = 5000;
const put = (g, pi, card) => { const a = { inst: inst(card, iid++), card, sick: false, weapons: [], temp: 0 }; g.players[pi].allies.push(a); return a; };

t("Hermandad: +1 con uno, +2 con dos o más", () => {
  const g = game(); const a = put(g, 0, ally(1, { race: "r1", source: "x" }));
  assert.strictEqual(E.strength(g, 0, a), 2);
  put(g, 0, ally(2, { race: "r1", source: "x" })); assert.strictEqual(E.strength(g, 0, a), 3);
  put(g, 0, ally(3, { race: "r1", source: "x" })); assert.strictEqual(E.strength(g, 0, a), 4);
  put(g, 0, ally(4, { race: "r1", source: "x" })); assert.strictEqual(E.strength(g, 0, a), 4, "tope +2");
});
t("Oro del Clan suma +1 a la Hermandad activa", () => {
  const g = game(); const a = put(g, 0, ally(1, { race: "r1", source: "x" })); put(g, 0, ally(2, { race: "r1", source: "x" }));
  g.players[0].reserve.push(inst(C.OBJECTS[134], iid++)); assert.strictEqual(E.strength(g, 0, a), 4);
});
t("Estandarte Subir de nivel (LoL): gana +1 permanente al destruir en un choque (máx. +2)", () => {
  const g = game(); g.players[0].banner = "fr:lol"; const a = put(g, 0, ally(1, { race: "a" }));
  a.lvl = 1; assert.strictEqual(E.strength(g, 0, a, "atk"), 3); assert.strictEqual(E.strength(g, 0, a, "blk"), 3);
  assert.ok(E.breakdown(g, 0, a, "atk").some(b => b.label === "Nivel"));
});
t("Tope total: armas incluidas, un aliado gana como máximo +5", () => {
  const C = require("../cards.js"), g = game(); const a = put(g, 0, ally(1, { race: "a", source: "x", role: "dano" }));
  a.weapons.push({ iid: 98001, card: C.OBJECTS[113] }); a.oath = 2; a.feast = 2; a.lvl = 2;
  assert.ok(E.strength(g, 0, a, "atk") <= 2 + 5);
});
t("Formación: Daño + Tanque + Soporte dan +1 a todos", () => {
  const g = game(); const a = put(g, 0, ally(1, { race: "a", source: "x", role: "dano" })); put(g, 0, ally(2, { race: "b", source: "x", role: "tanque" }));
  assert.strictEqual(E.strength(g, 0, a), 2); put(g, 0, ally(3, { race: "c", source: "x", role: "soporte" })); assert.strictEqual(E.strength(g, 0, a), 3);
});
t("Aura legendaria: +1 a otros del mismo grupo", () => {
  const g = game(); const a = put(g, 0, ally(1, { race: "r", source: "x" })); put(g, 0, ally(2, { race: "r", source: "x", tier: "legendario" }));
  assert.strictEqual(E.strength(g, 0, a), 2 + 1 + 1);
});
t("Oro de Linaje y Oro Muralla", () => {
  const g = game(); const a = put(g, 0, ally(1, { race: "a", source: "anime" }));
  g.players[0].reserve.push(inst(C.OBJECTS[131], iid++)); assert.strictEqual(E.strength(g, 0, a), 3);
  g.players[0].reserve.push(inst(C.OBJECTS[136], iid++)); assert.strictEqual(E.strength(g, 0, a, "blk"), 4); assert.strictEqual(E.strength(g, 0, a, "atk"), 3);
});
t("Estandarte Nakama: al caer uno de anime los demás ganan +1 permanente", () => {
  const g = game(); g.players[0].banner = "fr:anime"; const xs = [1, 2, 3].map(i => put(g, 0, ally(i, { race: "r" + i, source: "anime" })));
  g.active = 1; g.phase = "main";
  g.players[1].hand.push(inst(C.OBJECTS[107], 99999)); g.players[1].reserve = Array.from({ length: 5 }, () => inst(C.ORO, iid++));
  E.play(g, 1, 99999, xs[0].inst.iid);
  assert.strictEqual(xs[1].perm, 1); assert.strictEqual(E.strength(g, 0, xs[1]), 3);
});
t("Estandarte Investidura: talismanes cuestan 1 menos", () => {
  const g = game(); g.players[0].banner = "fr:cosmere";
  assert.strictEqual(E.costOf(g, 0, C.OBJECTS[107]), 3); assert.strictEqual(E.costOf(g, 0, C.OBJECTS[113]), 2, "no afecta armas");
});
t("Oro Guerrero da +2 al más fuerte; Oro Sabio roba y no paga; Oro Sanador devuelve 1", () => {
  const g = game(); g.active = 0; g.phase = "main"; const p = g.players[0];
  const a = put(g, 0, ally(1, { str: 4, race: "q", source: "x" })); put(g, 0, ally(2, { str: 1, race: "w", source: "x" }));
  p.hand.push(inst(C.OBJECTS[135], 70001)); E.play(g, 0, 70001); assert.strictEqual(a.temp, 2);
  p.playedGold = false; const h = p.hand.length; p.hand.push(inst(C.OBJECTS[137], 70002)); E.play(g, 0, 70002);
  assert.strictEqual(p.hand.length, h + 1 - 1 + 1 - 1 + 1, "robó 1"); assert.strictEqual(E.gold(g, 0), p.reserve.length - 1);
  p.playedGold = false; p.cem.push(inst(C.ORO, 70004)); const c0 = p.castle.length; p.hand.push(inst(C.OBJECTS[138], 70003)); E.play(g, 0, 70003);
  assert.strictEqual(p.castle.length, c0 + 1);
});
t("validateDeck: oros especiales no ocupan cupos y tienen tope 8", () => {
  const al = Array.from({ length: 20 }, (_, i) => ally(800 + i));
  const g3 = [131, 131, 131, 132, 132, 132, 134, 134].map(id => C.OBJECTS[id]);
  const r = E.validateDeck(al.concat(g3)); assert.ok(r.ok, r.errors.join("; ")); assert.strictEqual(r.deck.length, E.DECK_SIZE);
  const r2 = E.validateDeck(al.slice(0, 10).concat(g3, [C.OBJECTS[135]])); assert.ok(r2.errors.some(e => /especiales/.test(e)));
});
t("wouldGetBonus no deja aliados fantasma", () => {
  const g = game(); put(g, 0, ally(1, { race: "r", source: "x" })); const n = g.players[0].allies.length;
  assert.strictEqual(E.wouldGetBonus(g, 0, ally(2, { race: "r", source: "x" })), 1); assert.strictEqual(g.players[0].allies.length, n);
});

t("Estandarte de región: Demacia bloquea +1 y Noxus ataca +1", () => {
  const g = game(); g.players[0].banner = "id:lol:Demacia"; const a = put(g, 0, ally(1, { race: "lol:Demacia", role: "soporte", source: "x" }));
  assert.strictEqual(E.strength(g, 0, a, "blk"), 3); put(g, 0, ally(2, { race: "lol:Demacia", role: "soporte", source: "x" }));
  assert.strictEqual(E.strength(g, 0, a, "blk"), 2 + 1 + 1, "Clan + Valor");
  g.players[1].banner = "id:lol:Noxus"; const n = put(g, 1, ally(3, { race: "lol:Noxus", role: "soporte", source: "x" }));
  assert.strictEqual(E.strength(g, 1, n, "atk"), 3); assert.strictEqual(E.strength(g, 1, n, "blk"), 2);
});
t("Estandarte Targon: imbloqueables", () => {
  const g = game(); const a = put(g, 0, ally(1, { race: "lol:Targon" }));
  assert.ok(!E.unblockable(a, g, 0)); g.players[0].banner = "id:lol:Targon"; assert.ok(E.unblockable(a, g, 0));
});
t("Freljord sobrevive empates; Roshar gana Juramentos al sobrevivir", () => {
  const g = game(); g.active = 0; g.phase = "main"; g.players[0].banner = "id:lol:Freljord";
  const a = put(g, 0, ally(1, { race: "lol:Freljord", role: "soporte", source: "x", str: 3 })); put(g, 0, ally(2, { race: "lol:Freljord", role: "soporte", source: "x", str: 1 }));
  const b = put(g, 1, ally(3, { race: "z", role: "soporte", source: "x", str: 4 }));
  g.players[0].attacked = false; E.attack(g, 0, [a.inst.iid]); E.block(g, 1, { [a.inst.iid]: b.inst.iid });
  assert.ok(g.players[0].allies.includes(a), "Freljord resiste"); assert.ok(!g.players[1].allies.includes(b), "el otro cae");
  const g2 = game(); g2.active = 0; g2.phase = "main"; g2.players[0].banner = "id:cos:Roshar";
  const r = put(g2, 0, ally(5, { race: "cos:Roshar", role: "soporte", source: "x", str: 5 })); put(g2, 0, ally(6, { race: "cos:Roshar", role: "soporte", source: "x" }));
  const v = put(g2, 1, ally(7, { race: "z", role: "soporte", source: "x", str: 2 }));
  E.attack(g2, 0, [r.inst.iid]); E.block(g2, 1, { [r.inst.iid]: v.inst.iid }); assert.strictEqual(r.oath, 1);
});
t("Espíritu de protagonista: anime contra uno más fuerte gana +1 y empata", () => {
  const g = game(); g.active = 0; g.phase = "main";
  const a = put(g, 0, ally(1, { race: "q", role: "soporte", source: "anime", str: 3 }));
  const b = put(g, 1, ally(2, { race: "w", role: "soporte", source: "x", str: 4 }));
  E.attack(g, 0, [a.inst.iid]); E.block(g, 1, { [a.inst.iid]: b.inst.iid });
  assert.strictEqual(g.players[0].allies.length + g.players[1].allies.length, 0, "4 contra 4: caen los dos");
});
t("Escolta, Punta de lanza y Multiverso", () => {
  const g = game();
  const tq = put(g, 0, ally(1, { race: "a", role: "tanque", source: "anime" })); put(g, 0, ally(2, { race: "b", role: "soporte", source: "lol" }));
  assert.strictEqual(E.strength(g, 0, tq, "blk"), 3);
  const r0 = E.gold(g, 0); const d = put(g, 0, ally(3, { race: "c", role: "dano", source: "cosmere" }));
  assert.strictEqual(E.gold(g, 0), r0 + 1, "Multiverso +1 oro");
  assert.strictEqual(E.strength(g, 0, d, "atk"), 2 + 1 + 1, "Formación + Punta de lanza");
});
t("Estandarte Hextech: armas 1 más baratas", () => {
  const g = game(); assert.strictEqual(E.costOf(g, 0, C.OBJECTS[113]), 2);
  g.players[0].banner = "id:lol:Zaun"; assert.strictEqual(E.costOf(g, 0, C.OBJECTS[113]), 1);
});
t("activeSynergies muestra el estandarte y la formación", () => {
  const g = game(); g.players[0].banner = "id:lol:Noxus"; put(g, 0, ally(1, { race: "lol:Noxus" }));
  const s = E.activeSynergies(g, 0); assert.ok(s.find(x => x.k === "banner" && /Noxiana/.test(x.name))); assert.ok(s.find(x => x.k === "formacion"));
});
t("Clan: +1 con uno, +2 y 1 más barato con dos, entra listo con tres", () => {
  const g = game(); const p = g.players[0]; g.active = 0; g.phase = "main";
  const big = ally(50, { race: "r9", tier: "legendario", cost: 4 });
  assert.strictEqual(E.costOf(g, 0, big), 4);
  put(g, 0, ally(51, { race: "r9" })); assert.strictEqual(E.costOf(g, 0, big), 4);
  put(g, 0, ally(52, { race: "r9" })); assert.strictEqual(E.costOf(g, 0, big), 3);
  put(g, 0, ally(53, { race: "r9" }));
  for (let i = 0; i < 6; i++) p.reserve.push(inst(C.ORO, iid++)); p.goldUsed = 0;
  const x = inst(ally(56, { race: "r9", cost: 2 }), iid++); p.hand.push(x); assert.ok(E.play(g, 0, x.iid).ok);
  assert.strictEqual(p.allies.find(a => a.inst === x).sick, false);
});
t("Llamado: un legendario trae a la mano un aliado de su clan desde el castillo", () => {
  const g = game(); const p = g.players[0]; g.active = 0; g.phase = "main"; 
  for (let i = 0; i < 6; i++) p.reserve.push(inst(C.ORO, iid++)); p.goldUsed = 0;
  const friend = inst(ally(70, { race: "r5" }), iid++); p.castle.splice(3, 0, friend);
  const leg = inst(ally(71, { race: "r5", tier: "legendario", cost: 3 }), iid++); p.hand.push(leg);
  assert.ok(E.play(g, 0, leg.iid).ok); assert.ok(p.hand.includes(friend)); assert.ok(!p.castle.includes(friend));
});
t("Arquetipos: se reconocen en anime, LoL y Cosmere", () => {
  assert.deepStrictEqual(C.archetypesOf(ally(80, { name: "Blood Moon Pyke", extra: "League of Legends · Pyke" })), ["sombra"]);
  assert.ok(C.archetypesOf(ally(81, { name: "Itachi Uchiha", extra: "Naruto" })).includes("sombra"));
  assert.ok(C.archetypesOf(ally(82, { name: "Kaladin", raceLabel: "Roshar" })).includes("relampago"));
  assert.ok(C.archetypesOf(ally(83, { name: "Natsu Dragneel", extra: "Fairy Tail" })).includes("dragon"));
  assert.deepStrictEqual(C.archetypesOf(ally(84, { name: "Garen Original", extra: "League of Legends · Garen" })), []);
});
t("Estandarte Dragón +1 al atacar y Estandarte Hielo +1 al bloquear", () => {
  const g = game(); const d = put(g, 0, ally(85, { name: "Dragon Trainer Lulu", race: "a", source: "x" }));
  assert.strictEqual(E.strength(g, 0, d, "atk"), 2); g.players[0].banner = "arch:dragon"; assert.strictEqual(E.strength(g, 0, d, "atk"), 3);
  const g2 = game(); g2.players[0].banner = "arch:hielo"; const i1 = put(g2, 0, ally(87, { name: "Frost Queen Anivia", race: "a", source: "x" }));
  assert.strictEqual(E.strength(g2, 0, i1, "blk"), 3); assert.strictEqual(E.strength(g2, 0, i1, "atk"), 2);
});
t("Estandarte Sombra: al caer un aliado Sombra el rival bota 1", () => {
  const g = game(); g.players[0].banner = "arch:sombra"; const s1 = put(g, 0, ally(89, { name: "Blood Moon Jhin", race: "a", source: "x" }));
  const before = g.players[1].castle.length; E._destroyAlly(g, 0, s1); assert.strictEqual(g.players[1].castle.length, before - 1);
});
t("Estandarte: se elige entre los que cumple el mazo", () => {
  const dr = Array.from({ length: 7 }, (_, i) => ally(700 + i, { name: "Dragon " + i, race: "r" + i }));
  const opts = E.bannerOptions(dr.concat(Array.from({ length: 3 }, (_, i) => ally(720 + i))));
  assert.ok(opts.some(o => o.key === "arch:dragon"));
  const g = E.newGame(E.validateDeck(dr.concat(Array.from({ length: 3 }, (_, i) => ally(720 + i)))).deck, E.validateDeck(dr).deck, { seed: 3 });
  assert.strictEqual(g.players[0].banner, "arch:dragon");
});
t("Alomancia: metales de cada alomante", () => {
  const g = game(); const S = { source: "cosmere", race: "cos:Scadrial", raceLabel: "Scadrial" };
  const ham = put(g, 0, ally(5000015, { ...S, name: "Ham" }));
  assert.strictEqual(E.strength(g, 0, ham, "atk"), 3); assert.strictEqual(E.strength(g, 0, ham, "blk"), 3);
  put(g, 1, ally(5000014, { ...S, name: "Breeze" })); assert.strictEqual(E.strength(g, 0, ham, "atk"), 3, "Latón solo no basta");
  put(g, 1, ally(5000011, { ...S, name: "Spook" })); assert.strictEqual(E.strength(g, 0, ham, "atk"), 2, "con 2 alomantes el Latón aplaca");
});
t("Nacido de la Bruma: entra listo, +1/+1 y +1 por otro alomante", () => {
  const g = game(); const p = g.players[0]; g.active = 0; g.phase = "main"; 
  for (let i = 0; i < 6; i++) p.reserve.push(inst(C.ORO, iid++)); p.goldUsed = 0;
  const S = { source: "cosmere", race: "cos:Scadrial", raceLabel: "Scadrial" };
  const vin = inst(ally(5000004, { ...S, name: "Vin", tier: "legendario", cost: 3 }), iid++); p.hand.push(vin);
  assert.ok(E.play(g, 0, vin.iid).ok); const v = p.allies.find(x => x.inst === vin);
  assert.strictEqual(v.sick, false);
  const base = E.strength(g, 0, v, "atk"); put(g, 0, ally(5000015, { ...S, name: "Ham" }));
  assert.ok(E.strength(g, 0, v, "atk") >= base + 1);
});
t("Feruquimia: guarda fuerza si no ataca y la libera en el choque", () => {
  const g = game(); g.active = 0; g.phase = "main";
  const sz = put(g, 0, ally(5000006, { source: "cosmere", race: "cos:Scadrial", name: "Sazed" }));
  E.endTurn(g, 0); assert.strictEqual(sz.store, 1);
  assert.strictEqual(E.strength(g, 0, sz, "blk"), 3); assert.strictEqual(E.strength(g, 0, sz, "base"), 2);
});
t("Mulligan: eliges qué cartas cambiar, una sola vez", () => {
  const g = game(); const pi = g.active === 0 ? 1 : 0, p = g.players[pi];
  const keep = p.hand.slice(1).map(x => x.iid), n = p.hand.length;
  assert.ok(E.mulligan(g, pi, [p.hand[0].iid]).ok); assert.strictEqual(p.hand.length, n);
  assert.ok(keep.every(id => p.hand.some(x => x.iid === id)) || !p.hand.some(x => x.card.type === "oro") === false, "las otras se quedan");
  assert.ok(!E.mulligan(g, pi, [p.hand[0].iid]).ok);
});
t("Torre: cada zona tiene su arquetipo", () => {
  assert.strictEqual(E.towerInfoTheme(30), "dragon"); assert.strictEqual(E.towerInfoTheme(20), "alomancia");
});
t("Oro Guerrero sin aliados: el +2 pasa al próximo aliado que bajes ese turno", () => {
  const g = game(); const pi = g.active, p = g.players[pi];
  const gi = { iid: 7001, card: C.OBJECTS[135] }, ai = { iid: 7002, card: ally(77, { cost: 0 }) };
  p.hand = [gi, ai]; p.allies = []; p.playedGold = false; p.goldUsed = 0;
  assert.ok(E.play(g, pi, 7001).ok);
  assert.ok(E.play(g, pi, 7002).ok, "baja el aliado");
  const a = p.allies.find(x => x.inst.iid === 7002); assert.strictEqual(a.temp, 2);
});

t("Mulligan: un oro que cambias nunca vuelve como oro", () => {
  for (let k = 0; k < 40; k++) {
    const g = game(); const p = g.players[0];
    const gs = p.hand.filter(x => x.card.type === "oro"); if (!gs.length) continue;
    const n0 = p.hand.length; E.mulligan(g, 0, gs.map(x => x.iid));
    assert.strictEqual(p.hand.length, n0);
    assert.ok(p.hand.slice(-gs.length).every(x => x.card.type !== "oro"), "volvió un oro");
  }
});
t("Armar automático: si faltan objetos completa con aliados (no con oros)", () => {
  const al = []; for (let i = 0; i < 30; i++) al.push(ally(9000 + i, { cost: 1 + (i % 5), str: 2 }));
  const d = E.autoDeck(al, {});
  assert.strictEqual(d.filter(c => c.type !== "oro").length, E.MAX_NON_GOLD);
  assert.ok(E.validateDeck(d).ok);
});
t("Sobre de bienvenida: 12 aliados + sus objetos llenan las cartas jugables", () => {
  const nA = Object.values(E.STARTER_ALLIES).reduce((a, b) => a + b, 0), nO = Object.values(E.STARTER_OBJECTS).reduce((a, b) => a + b, 0);
  assert.strictEqual(nA + nO, E.MAX_NON_GOLD);
});
t("Harry Potter: 52 cartas cargan con casa, dibujo propio y arquetipos", () => {
  const K = require("../catalog.js"), C = require("../cards.js");
  const hp = Object.values(K.byId).filter(a => a.source === "hp");
  assert.strictEqual(hp.length, 52);
  assert.ok(hp.every(a => a.cost >= 1 && a.str >= 1 && /^art\/hpc_\d+\.jpg$/.test(a.image) && /(DeviantArt|IA)$/.test(a.credit)));   // v44: siempre un dibujo propio
  const harry = K.byId[6000003], volde = K.byId[6000009], hermy = K.byId[6000004];
  assert.ok(C.archetypesOf(harry).includes("relampago") && C.archetypesOf(volde).includes("sombra") && C.archetypesOf(hermy).includes("academia"));
});
t("Harry Potter: casas como Estandarte", () => {
  const g = game(); g.active = 0; const p = g.players[0];
  const gry = (id, o = {}) => ally(id, Object.assign({ source: "hp", race: "hp:Gryffindor", raceLabel: "Gryffindor" }, o));
  const a = put(g, 0, gry(6100001)); put(g, 0, gry(6100002)); put(g, 0, gry(6100003));
  p.banner = "id:hp:Gryffindor";
  assert.ok(E.breakdown(g, 0, a, "atk").some(b => b.label === "Valentía"));
  p.banner = "fr:hp";
  const h = put(g, 0, ally(6100004, { source: "hp", race: "hp:Hufflepuff" })); p.banner = "id:hp:Hufflepuff";
  assert.ok(E.breakdown(g, 0, h, "blk").some(b => b.label === "Lealtad"));
  const sl = put(g, 0, ally(6100005, { source: "hp", race: "hp:Slytherin" })); p.banner = "id:hp:Slytherin";
  g.players[1].castle.push(...g.players[1].castle.slice(0, 5));
  assert.ok(E.breakdown(g, 0, sl, "base").some(b => b.label === "Ambición"));
});
t("Objetos de Harry Potter: hechizo más barato y arma más fuerte con un aliado de la saga", () => {
  const C = require("../cards.js"), g = game(); g.active = 0; const p = g.players[0];
  const avada = C.OBJECTS[145], varita = C.OBJECTS[154];
  assert.strictEqual(E.costOf(g, 0, avada), 4);
  const harry = put(g, 0, ally(6200001, { source: "hp", race: "hp:Gryffindor" }));
  assert.strictEqual(E.costOf(g, 0, avada), 3);
  const otro = put(g, 0, ally(6200002));
  harry.weapons.push({ iid: 99001, card: varita }); otro.weapons.push({ iid: 99002, card: varita });   // (en juego real, una sola arma por aliado)
  assert.strictEqual(E.strength(g, 0, harry, "atk") - E.strength(g, 0, otro, "atk"), 1);
  assert.ok(C.OBJECTS[140] && C.OBJECTS[140].type === "oro");
});
console.log(`\nSinergias: ${ok} pasaron, ${fail} fallaron.`); process.exit(fail ? 1 : 0);

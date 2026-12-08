"use strict";
/* v48: cada oro especial hace lo que dice, y el Robo ordenado. Uso: node tests/oros.test.js */
const E=require('../engine.js'),C=require('../cards.js'),K=require('../catalog.js');
let uid=900000;const inst=c=>({iid:++uid,card:c});
const mk=(o)=>Object.assign({id:++uid,type:'aliado',name:'A'+uid,source:'lol',race:'lol:R',raceLabel:'R',tier:'raro',value:50,role:'dano',cost:2,str:3,abil:[],image:''},o);
function fresh(){const g=E.newGame(E.towerDeck(5,K.offlineAlly,1).deck,E.towerDeck(5,K.offlineAlly,2).deck,{ai:[false,false],seed:3,first:0});for(const p of g.players){p.allies=[];p.hand=[];p.reserve=[];p.cem=[];p.totems=[];p.banner=null}return g}
const put=(g,pi,c,o={})=>{const a={inst:inst(c),card:c,sick:false,weapons:[],temp:0,...o};g.players[pi].allies.push(a);return a};
const res=[];const ok=(c,m)=>res.push((c?'ok   ':'FALLA')+' · '+m);
for(const [id,src] of [[131,'anime'],[132,'lol'],[133,'cosmere'],[139,'hp']]){const g=fresh();const a=put(g,0,mk({source:src,race:src+':x'}));const b=E.strength(g,0,a);g.players[0].hand=[inst(C.OBJECTS[id])];const r=E.play(g,0,g.players[0].hand[0].iid);ok(r.ok&&E.strength(g,0,a)===b+1,`${C.OBJECTS[id].name}: +1 a ${src} (${b}→${E.strength(g,0,a)})`);
 const o=put(g,0,mk({source:src==='lol'?'anime':'lol',race:'otro:y'}));ok(E.strength(g,0,o)===o.card.str,`${C.OBJECTS[id].name}: no afecta otra franquicia`)}
{const g=fresh();const a=put(g,0,mk({race:'lol:Z'}));put(g,0,mk({race:'lol:Z'}));const b=E.strength(g,0,a);g.players[0].hand=[inst(C.OBJECTS[134])];E.play(g,0,g.players[0].hand[0].iid);ok(E.strength(g,0,a)===b+1,`Oro del Clan: Clan +1 extra (${b}→${E.strength(g,0,a)})`);}
{const g=fresh();const a=put(g,0,mk({str:5}));put(g,0,mk({str:2}));g.players[0].hand=[inst(C.OBJECTS[135])];E.play(g,0,g.players[0].hand[0].iid);ok(a.temp===2,'Oro Guerrero: +2 al más fuerte');}
{const g=fresh();const c=mk({cost:1});g.players[0].hand=[inst(C.OBJECTS[135]),inst(c)];E.play(g,0,g.players[0].hand[0].iid);E.play(g,0,g.players[0].hand[0].iid);const a=g.players[0].allies[0];ok(a&&a.temp===2,'Oro Guerrero sin aliados: el próximo que bajes gana +2 (temp='+(a&&a.temp)+')');}
{const g=fresh();const a=put(g,0,mk());const b=E.strength(g,0,a,'blk');g.players[0].hand=[inst(C.OBJECTS[136])];E.play(g,0,g.players[0].hand[0].iid);ok(E.strength(g,0,a,'blk')===b+1&&E.strength(g,0,a,'atk')===E.strength(g,0,a,'atk'),'Oro Muralla: +1 al bloquear');}
for(const id of [137,140]){const g=fresh();const p=g.players[0];p.reserve=[inst(C.ORO)];const n=p.hand.length;p.hand=[inst(C.OBJECTS[id])];const gold0=E.gold(g,0);E.play(g,0,p.hand[0].iid);ok(p.hand.length===1&&E.gold(g,0)===gold0,`${C.OBJECTS[id].name}: roba 1 y ese turno no paga (oro ${gold0}→${E.gold(g,0)})`);}
{const g=fresh();const p=g.players[0];p.cem=[inst(C.ORO),inst(mk())];const c0=p.castle.length;p.hand=[inst(C.OBJECTS[138])];E.play(g,0,p.hand[0].iid);ok(p.castle.length===c0+1&&p.cem.length===1,'Oro Sanador: 1 del cementerio al castillo');}
// los oros especiales pagan como oro normal al turno siguiente
{const g=fresh();const p=g.players[0];p.reserve=[inst(C.OBJECTS[137]),inst(C.OBJECTS[131])];ok(E.gold(g,0)===2,'Los oros especiales en la reserva pagan 1 cada uno');}
// Robo ordenado
{const g=fresh();const p=g.players[0];p.hand=[inst(C.ORO),inst(C.ORO)];const top=p.castle.findIndex(x=>x.card.type!=='oro');p.castle.unshift(inst(C.ORO));const n=p.castle.length;
 const g0=g.players[0].castle[0];require('assert');const before=p.castle.length;
 // forzar: robar con 2 oros en mano y oro arriba
 const E2=E;E2.RULES.handGold=2;const drawn=(()=>{const h0=p.hand.length;E.mulligan&&0;return h0})();
 g.active=0;const r=E.endTurn(g,0);/* turno del rival */E.endTurn(g,1);
 const last=p.hand[p.hand.length-1];ok(last.card.type!=='oro'&&p.castle.length===before-1,'Robo ordenado: con 2 oros en la mano no robas otro oro');}
{const g=fresh();const p=g.players[0];p.hand=[inst(mk())];p.reserve=[];p.nTurns=2;const ally=inst(mk());p.castle=[ally,inst(mk()),inst(C.ORO)].concat(p.castle);
 E.endTurn(g,0);E.endTurn(g,1);ok(p.hand.some(x=>x.card.type==='oro'),'Robo ordenado: sin oro y atrasado, busca uno entre las 3 primeras');}
{const tot=g=>g.players.reduce((n,p)=>n+p.castle.length+p.hand.length+p.cem.length+p.reserve.length+p.allies.length+p.totems.length,0);
 const g=E.newGame(E.towerDeck(9,K.offlineAlly,7).deck,E.towerDeck(9,K.offlineAlly,8).deck,{ai:[true,true],seed:9});const t0=tot(g);let s=0;while(g.phase!=='over'&&s++<300)E.aiTurn(g,g.active);
 ok(g.phase==='over','Robo ordenado: la partida igual termina');}
console.log(res.join('\n'));
const bad=res.filter(x=>x.startsWith('FALLA'));console.log(`\nOros: ${res.length-bad.length} pasaron, ${bad.length} fallaron.`);process.exitCode=bad.length?1:0;
// v49: una sola arma por aliado y Copa de las Casas
{const g=fresh();const p=g.players[0];g.active=0;g.phase='main';p.reserve=[inst(C.ORO),inst(C.ORO),inst(C.ORO),inst(C.ORO)];const a=put(g,0,mk());
 p.hand=[inst(C.OBJECTS[111]),inst(C.OBJECTS[113])];E.play(g,0,p.hand[0].iid,a.inst.iid);E.play(g,0,p.hand[0].iid,a.inst.iid);
 const r2=[];console.log((a.weapons.length===1&&a.weapons[0].card.id===113&&p.cem.some(x=>x.card.id===111)?'ok   ':'FALLA')+' · Una sola arma: la nueva reemplaza a la anterior');}
{const g=fresh();const p=g.players[0];g.active=0;g.phase='main';p.banner='fr:hp';p.reserve=Array.from({length:6},()=>inst(C.ORO));put(g,0,mk({source:'hp',race:'hp:Gryffindor'}));
 p.hand=[inst(mk({source:'hp',race:'hp:Ravenclaw',cost:1}))];const n=p.hand.length;E.play(g,0,p.hand[0].iid);
 console.log((p.hand.length===1?'ok   ':'FALLA')+' · Copa de las Casas: alumno de otra casa roba 1');}

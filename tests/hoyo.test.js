"use strict";
/* v58: sagas Genshin y Star Rail. Uso: node tests/hoyo.test.js */
const E=require('../engine.js'),C=require('../cards.js'),K=require('../catalog.js');
let uid=950000;const inst=c=>({iid:++uid,card:c});const res=[];const ok=(c,m)=>res.push((c?'ok   ':'FALLA')+' · '+m);
const gi=Object.values(K.byId).filter(a=>a.source==='gi'),hs=Object.values(K.byId).filter(a=>a.source==='hsr');
ok(gi.length>=35&&hs.length>=35,`Cartas: ${gi.length} de Genshin y ${hs.length} de Star Rail`);
for(const t of C.TIERS)ok((K.byTier.gi[t]||[]).length>=4&&(K.byTier.hsr[t]||[]).length>=4,`Hay ${t} en las dos sagas`);
ok(gi.every(a=>a.elem&&a.gender)&&hs.every(a=>a.elem&&a.gender),'Todas traen elemento y género');
function fresh(){const g=E.newGame(E.towerDeck(5,K.offlineAlly,1).deck,E.towerDeck(5,K.offlineAlly,2).deck,{ai:[false,false],seed:3,first:0});for(const p of g.players){p.allies=[];p.hand=[];p.reserve=Array.from({length:8},()=>inst(C.ORO));}g.active=0;g.phase='main';return g;}
{const g=fresh(),p=g.players[0];p.banner='fr:gi';const a=gi.find(x=>x.elem==='Pyro'&&x.cost<=3),b=gi.find(x=>x.elem==='Hydro'&&x.cost<=3),c=gi.find(x=>x.elem==='Cryo'&&x.cost<=3);
 p.allies.push({inst:inst(a),card:a,sick:false,weapons:[],temp:0});p.hand=[inst(b),inst(c)];E.play(g,0,p.hand[0].iid);E.play(g,0,p.hand[0].iid);
 const B=p.allies.find(x=>x.card.id===b.id),Cc=p.allies.find(x=>x.card.id===c.id);ok(B&&B.rx===1&&Cc&&!Cc.rx,'Reacción elemental: +1 al que entra con otro elemento, una vez por partida');
 ok(E.strength(g,0,B,'atk')===E.strength(g,0,B,'def')+1,'Reacción elemental: +1 solo al atacar');
 g.active=0;g.phase='main';p.rxTurn=false;const d=gi.find(x=>x.elem==='Anemo'&&x.cost<=3);p.hand=[inst(d)];E.play(g,0,p.hand[0].iid);ok(!p.allies.find(x=>x.card.id===d.id).rx,'Reacción elemental: no se repite en otro turno');}
{const g=fresh(),p=g.players[0];p.banner='fr:gi';const a=gi.find(x=>x.elem==='Pyro'&&x.cost<=3),b=gi.filter(x=>x.elem==='Pyro'&&x.cost<=3)[1];
 p.allies.push({inst:inst(a),card:a,sick:false,weapons:[],temp:0});p.hand=[inst(b)];E.play(g,0,p.hand[0].iid);ok(!p.allies.find(x=>x.card.id===b.id).rx,'Reacción elemental: mismo elemento no reacciona');}
{const g=fresh(),p=g.players[0];p.banner='fr:hsr';const lo=hs.find(x=>x.cost<=2),hi=hs.find(x=>x.cost>=3);const L={inst:inst(lo),card:lo,sick:false,weapons:[],temp:0},H={inst:inst(hi),card:hi,sick:false,weapons:[],temp:0};p.allies.push(L,H);
 const la=E.strength(g,0,L,'atk'),ha=E.strength(g,0,H,'atk');p.banner=null;ok(la===E.strength(g,0,L,'atk')+1&&ha===E.strength(g,0,H,'atk'),'Ruptura: +1 al atacar solo a coste 2 o menos');}
// v59: oros de las sagas nuevas
{for(const [id,eff] of [[164,'oro_gi'],[165,'oro_hsr'],[166,'oro_sabio'],[167,'oro_guerrero']]){const o=C.OBJECTS[id];ok(o&&o.type==='oro'&&o.special&&o.effect===eff,`Oro ${id} (${o&&o.name}) existe con efecto ${eff}`);}
 for(const [src,id,list] of [['gi',164,gi],['hsr',165,hs]]){const g=fresh(),p=g.players[0];const a=list.find(x=>x.cost<=3);const A={inst:inst(a),card:a,sick:false,weapons:[],temp:0};p.allies.push(A);const s0=E.strength(g,0,A);p.reserve.push(inst(C.OBJECTS[id]));ok(E.strength(g,0,A)===s0+1,`Oro de Linaje ${src}: +1 a sus aliados (${s0} → ${E.strength(g,0,A)})`);}
 {const g=fresh(),p=g.players[0];const a=gi.find(x=>x.cost<=3);const A={inst:inst(a),card:a,sick:false,weapons:[],temp:0};p.allies.push(A);const s0=E.strength(g,0,A);p.reserve.push(inst(C.OBJECTS[165]));ok(E.strength(g,0,A)===s0,'Linaje de Star Rail no le da a Genshin');}}
console.log(res.join('\n'));const bad=res.filter(x=>x.startsWith('FALLA'));console.log(`\nHoYoverse: ${res.length-bad.length} pasaron, ${bad.length} fallaron.`);process.exitCode=bad.length?1:0;

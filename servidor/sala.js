/* ============================================================================================
 * Mitos SBT · servidor del 1 vs 1 (salas privadas con código)
 * Cloudflare Worker + Durable Object "Sala" (una sala = un objeto). Corre el MISMO motor que el juego
 * (engine.js + cards.js, pegados arriba de este archivo) como árbitro: revisa cada jugada antes de
 * pasársela al otro teléfono. Guarda la semilla y la lista de jugadas; con eso rearma la partida.
 * ============================================================================================ */
import { DurableObject } from "cloudflare:workers";
const E = globalThis.SBT_ENGINE, C = globalThis.SBT_CARDS;

const ORIGINS = ["https://sbtdevbot-ux.github.io"];
const CODE_RE = /^[A-HJ-NP-Z2-9]{5}$/;          // sin I, O, 0 ni 1 para que no se confundan
const MS = { wait: 15 * 60e3, mull: 45e3, turn: 100e3, block: 50e3, over: 10 * 60e3 };
const MAX_MISSES = 3;                            // turnos seguidos sin jugar (se fue) → pierde
const FID_RE = /^[A-HJ-NP-Z2-9]{8}$/;            // v48: código de amigo (público, 8 letras)
const EMOTES = 8;                                // v48: emotes del duelo (la lista de textos vive en la app)
const MS_TRATO = 30 * 60e3, TRATO_MAX = 12;      // v48: intercambio: la sala dura 30 min, máx. 12 cartas por lado
const INV_TTL = 20 * 60e3, INV_MAX = 8;          // v48: invitaciones del buzón: duran 20 min, máx. 8 guardadas

const text = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").slice(0, n);
const url = s => { s = text(s, 1200); return /^https:\/\//.test(s) || /^art\/[\w.-]+$/.test(s) ? s : ""; };   // v43: links largos de DeviantArt y escudos locales
const num = x => (Number.isSafeInteger(Number(x)) ? Number(x) : null);

/* Las cartas llegan del teléfono: se rearman acá (fuerza, coste y habilidades las calcula el servidor). */
function cleanCard(c) {
  if (!c || typeof c !== "object") return null;
  if (c.type === "aliado") {
    const id = num(c.id); if (id == null) return null;
    return C.makeAlly({ id, name: text(c.name, 80), source: ["anime", "lol", "cosmere", "hp"].includes(c.source) ? c.source : "anime",
      race: text(c.race, 80), raceLabel: text(c.raceLabel, 80), tier: c.tier, value: Math.max(0, Math.min(1000, num(c.value) || 0)),
      role: c.role, image: url(c.image), splash: url(c.splash) || null, credit: text(c.credit, 120), extra: text(c.extra, 120) });
  }
  const id = num(c.id);
  if (id === 0 || c.id === C.ORO.id) return C.ORO;
  return C.OBJECTS[id] || null;
}
function cleanDeck(list) {
  if (!Array.isArray(list) || list.length > E.DECK_SIZE) return { ok: false, errors: ["Mazo inválido."] };
  const cards = list.map(cleanCard);
  if (cards.some(c => !c)) return { ok: false, errors: ["El mazo trae una carta desconocida."] };
  return E.validateDeck(cards);
}
/* v48: lo que ofrece un jugador en un intercambio: [{a: carta}] aliados (se rearman) y [{o: id, n}] objetos */
function cleanOffer(list) {
  if (!Array.isArray(list)) return [];
  const out = [], seenA = new Set(), objs = {};
  for (const x of list.slice(0, 40)) {
    if (x && x.a) { const c = cleanCard(Object.assign({}, x.a, { type: "aliado" })); if (c && !seenA.has(c.id)) { seenA.add(c.id); out.push({ a: c }); } }
    else if (x && x.o != null) { const id = num(x.o), n = Math.max(1, Math.min(3, num(x.n) || 1)); if (C.OBJECTS[id]) objs[id] = Math.min(3, (objs[id] || 0) + n); }
  }
  for (const [id, n] of Object.entries(objs)) out.push({ o: Number(id), n });
  let total = 0; return out.filter(x => (total += x.n || 1) <= TRATO_MAX);
}
async function sha(t) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }

function cleanAct(a) {
  if (!a || typeof a !== "object") return null;
  const ids = l => (Array.isArray(l) ? l.slice(0, 40).map(num).filter(x => x != null) : []);
  switch (a.k) {
    case "mull": return { k: "mull", iids: ids(a.iids) };
    case "play": return { k: "play", iid: num(a.iid), target: a.target == null ? null : num(a.target) };
    case "attack": return { k: "attack", iids: ids(a.iids) };
    case "block": { const b = {}; for (const [k, v] of Object.entries(a.blocks || {}).slice(0, 20)) if (num(k) != null && num(v) != null) b[num(k)] = num(v); return { k: "block", blocks: b }; }
    case "end": return { k: "end" };
    case "give": return a.why === "idle" ? { k: "give", why: "idle" } : { k: "give" };
  }
  return null;
}

/* Dibujos de fans para las cartas: /arte?u=<link de DeviantArt>. Se pide la imagen con la API pública oEmbed de
   DeviantArt (así el link de la imagen siempre está vigente) y se redirige a ella. Solo DeviantArt y solo obras no adultas.
   La respuesta se guarda un día en la caché de Cloudflare. */
const ART_RE = /^https:\/\/www\.deviantart\.com\/[A-Za-z0-9_-]{1,40}\/art\/[A-Za-z0-9%._~-]{1,200}-\d{4,12}$/;
async function arte(link, ctx) {
  if (!ART_RE.test(link)) return new Response("Link no permitido", { status: 400 });
  const cache = caches.default, key = new Request("https://arte.mitos-sbt/" + encodeURIComponent(link));
  const hit = await cache.match(key); if (hit) return hit;
  let res;
  try {
    const r = await fetch("https://backend.deviantart.com/oembed?format=json&url=" + encodeURIComponent(link), { headers: { "User-Agent": "MitosSBT/1.0 (juego de fans)" } });
    const j = r.ok ? await r.json() : null;
    const img = j && (j.url || j.thumbnail_url);
    if (!img || j.safety === "adult" || !/^https:\/\/[a-z0-9.-]+\.(wixmp\.com|deviantart\.net)\//.test(img))
      return new Response("Sin imagen (DeviantArt respondió " + r.status + (j ? ", " + (j.safety || "") + ", " + String(img).slice(0, 40) : "") + ")", { status: 404, headers: { "Cache-Control": "no-store" } });
    else res = new Response(null, { status: 302, headers: { Location: img, "Cache-Control": "public, max-age=86400", "Access-Control-Allow-Origin": "*" } });
  } catch (e) { return new Response("DeviantArt no respondió", { status: 502 }); }
  ctx && ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

const BK_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function cors(req, res) {
  const o = req.headers.get("Origin") || "";
  if (ORIGINS.includes(o) || /^http:\/\/localhost(:\d+)?$/.test(o)) { res.headers.set("Access-Control-Allow-Origin", o); res.headers.set("Vary", "Origin"); }
  res.headers.set("Access-Control-Allow-Methods", "GET, PUT, POST, OPTIONS"); res.headers.set("Access-Control-Allow-Headers", "content-type, x-k");
  res.headers.set("Cache-Control", "no-store"); return res;
}
async function respaldo(req, env, code) {
  if (req.method === "OPTIONS") return cors(req, new Response(null, { status: 204 }));
  const o = req.headers.get("Origin") || "";
  if (!ORIGINS.includes(o) && !/^http:\/\/localhost(:\d+)?$/.test(o)) return new Response("Origen no permitido", { status: 403 });
  if (!code) {
    if (req.method !== "POST") return cors(req, new Response("Falta el código", { status: 400 }));
    const b = new Uint8Array(12); crypto.getRandomValues(b); code = [...b].map(x => BK_ABC[x % 32]).join("");
  }
  const stub = env.SALAS.get(env.SALAS.idFromName("respaldo:" + code));
  const r = await stub.fetch(new Request("https://do/respaldo/" + code, { method: req.method === "POST" ? "PUT" : req.method, body: req.method === "GET" ? null : await req.text() }));
  return cors(req, new Response(await r.text(), { status: r.status, headers: { "content-type": "application/json" } }));
}

/* v48: buzón de invitaciones. POST (sin clave): un amigo deja {de, fid, code, kind}. GET con encabezado x-k = su clave: el dueño lee las suyas.
   La primera lectura deja guardada la huella de la clave del dueño; después solo esa clave puede leer. */
async function buzon(req, env, fid) {
  if (req.method === "OPTIONS") return cors(req, new Response(null, { status: 204 }));
  const o = req.headers.get("Origin") || "";
  if (!ORIGINS.includes(o) && !/^http:\/\/localhost(:\d+)?$/.test(o)) return new Response("Origen no permitido", { status: 403 });
  if (!FID_RE.test(fid)) return cors(req, new Response("{}", { status: 400 }));
  const k = text(req.headers.get("x-k"), 64);      // la clave del jugador va en un encabezado, nunca en el link
  const stub = env.SALAS.get(env.SALAS.idFromName("buzon:" + fid));
  const r = await stub.fetch(new Request("https://do/buzon/" + fid, { method: req.method, headers: { "x-k": k ? await sha(k) : "" },
    body: req.method === "POST" ? (await req.text()).slice(0, 2000) : null }));
  return cors(req, new Response(await r.text(), { status: r.status, headers: { "content-type": "application/json" } }));
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname === "/") return new Response("Mitos SBT · salas 1 vs 1 funcionando", { headers: { "content-type": "text/plain; charset=utf-8" } });
    if (u.pathname === "/arte") return arte(u.searchParams.get("u") || "", ctx);
    const bk = u.pathname.match(/^\/respaldo(?:\/([A-Z2-9]{12}))?$/);      // v47: respaldo de la colección en la nube (con código, sin cuentas)
    if (bk) return respaldo(req, env, bk[1] || null);
    const bz = u.pathname.match(/^\/buzon\/([A-Z2-9]{8})$/);            // v48: buzón de invitaciones de amigos
    if (bz) return buzon(req, env, bz[1]);
    const m = u.pathname.match(/^\/(sala|trato)\/([A-Za-z0-9]{5})$/);   // v48: "trato" = sala de intercambio
    if (!m) return new Response("No encontrado", { status: 404 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Se necesita WebSocket", { status: 426 });
    const origin = req.headers.get("Origin") || "";
    if (!ORIGINS.includes(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin)) return new Response("Origen no permitido", { status: 403 });
    const code = m[2].toUpperCase();
    if (!CODE_RE.test(code)) return new Response("Código inválido", { status: 400 });
    return env.SALAS.get(env.SALAS.idFromName(m[1] === "trato" ? "trato:" + code : code)).fetch(req);
  },
};

export class Sala extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.st = undefined; this.g = null; }

  async load() { if (this.st === undefined) this.st = (await this.ctx.storage.get("st")) || null; return this.st; }
  async save() { await this.ctx.storage.put("st", this.st); }
  game() {
    if (!this.g && this.st && this.st.start) {
      const s = this.st.start;
      this.g = E.newGame(s.decks[0], s.decks[1], { seed: s.seed, first: s.first, names: s.names, banners: s.banners, ai: [false, false] });
      for (const x of this.st.acts) E.applyAct(this.g, x.p, x.a);
    }
    return this.g;
  }

  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname.startsWith("/respaldo/")) {          // respaldo: se guarda en trozos de 100 KB
      const code = u.pathname.split("/")[2];
      if (req.method === "GET") {
        const meta = await this.ctx.storage.get("bk_meta"); if (!meta) return new Response(JSON.stringify({ ok: false, msg: "No hay respaldo con ese código." }), { status: 404 });
        const parts = await this.ctx.storage.get([...Array(meta.n).keys()].map(i => "bk_" + i));
        const data = [...Array(meta.n).keys()].map(i => parts.get("bk_" + i) || "").join("");
        return new Response(JSON.stringify({ ok: true, code, t: meta.t, data }));
      }
      if (req.method === "PUT") {
        const body = await req.text();
        if (body.length > 2_500_000) return new Response(JSON.stringify({ ok: false, msg: "Respaldo muy grande." }), { status: 413 });
        try { const j = JSON.parse(body); if (!j || typeof j !== "object" || !j.allies) throw 0; } catch (e) { return new Response(JSON.stringify({ ok: false, msg: "Respaldo inválido." }), { status: 400 }); }
        const old = await this.ctx.storage.get("bk_meta"), CH = 100000, n = Math.ceil(body.length / CH), put = {};
        for (let i = 0; i < n; i++) put["bk_" + i] = body.slice(i * CH, (i + 1) * CH);
        put.bk_meta = { n, t: Date.now() };
        await this.ctx.storage.put(put);
        if (old && old.n > n) await this.ctx.storage.delete([...Array(old.n - n).keys()].map(i => "bk_" + (n + i)));
        return new Response(JSON.stringify({ ok: true, code, t: put.bk_meta.t }));
      }
      return new Response("{}", { status: 405 });
    }
    if (u.pathname.startsWith("/buzon/")) return this.buzon(req);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ pi: null, w: Date.now(), c: 0, kind: u.pathname.startsWith("/trato/") ? "trato" : "sala" });
    return new Response(null, { status: 101, webSocket: client });
  }
  /* v48: buzón de invitaciones (este objeto se llama "buzon:<código de amigo>") */
  async buzon(req) {
    const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
    const now = Date.now();
    let list = ((await this.ctx.storage.get("inv")) || []).filter(x => now - x.t < INV_TTL);
    if (req.method === "POST") {
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return J({ ok: false }, 400); }
      const code = text(b.code, 5).toUpperCase(), kind = b.kind === "trato" ? "trato" : "sala", from = text(b.fid, 8);
      if (!CODE_RE.test(code) || !FID_RE.test(from)) return J({ ok: false, msg: "Invitación inválida." }, 400);
      if (list.filter(x => x.fid === from && now - x.t < 10e3).length) return J({ ok: false, msg: "Espera unos segundos." }, 429);
      list = list.filter(x => !(x.fid === from && x.kind === kind)).concat({ de: text(b.de, 20) || "Un amigo", fid: from, code, kind, t: now }).slice(-INV_MAX);
      await this.ctx.storage.put("inv", list);
      await this.ctx.storage.setAlarm(now + INV_TTL + 1000);
      return J({ ok: true });
    }
    if (req.method === "GET") {
      const k = req.headers.get("x-k") || "", own = await this.ctx.storage.get("own");
      if (!k) return J({ ok: false }, 401);
      if (!own) await this.ctx.storage.put("own", k);
      else if (own !== k) return J({ ok: false, msg: "Este código de amigo es de otro teléfono." }, 403);
      return J({ ok: true, inv: list.map(x => ({ de: x.de, fid: x.fid, code: x.code, kind: x.kind, t: x.t })), now });
    }
    return J({}, 405);
  }

  /* v48: sala de intercambio entre dos amigos. Cada uno pone lo que ofrece; cuando los dos aceptan la MISMA oferta,
     el trato queda cerrado y guardado (cada teléfono lo aplica una vez, aunque se corte la conexión). */
  tratoMsg(pi) {
    const st = this.st;
    return { t: "trato", you: pi, code: st.code, names: st.players.map(p => p && p.name), fids: st.players.map(p => p && p.fid),
      offers: st.players.map(p => (p ? p.offer : [])), ok: st.players.map(p => !!(p && p.ok)), done: st.done || null, deadline: st.deadline };
  }
  tratoAll() { for (const i of [0, 1]) for (const w of this.socketsOf(i)) this.send(w, this.tratoMsg(i)); }
  async trato(ws, m, att) {
    let st = this.st;
    if (st && st.kind !== "trato") return this.send(ws, { t: "err", msg: "Ese código es de un duelo." });
    if (m.t === "thello") {
      const token = text(m.token, 64);
      if (token.length < 16) return this.send(ws, { t: "err", msg: "Falta tu clave de jugador." });
      const back = st ? st.players.findIndex(p => p && p.token === token) : -1;
      if (back >= 0) { att.pi = back; ws.serializeAttachment(att); return this.tratoAll(); }
      const P = { token, name: text(m.name, 20) || "Jugador", fid: FID_RE.test(m.fid || "") ? m.fid : null, offer: [], ok: false };
      if (m.create) {
        if (st) return this.send(ws, { t: "err", code: "taken", msg: "Ese código ya está en uso." });
        this.st = st = { kind: "trato", code: text(m.code, 5).toUpperCase(), players: [P, null], done: null, deadline: Date.now() + MS_TRATO };
        att.pi = 0;
      } else {
        if (!st) return this.send(ws, { t: "err", code: "none", msg: "No hay ningún intercambio con ese código." });
        if (st.players[1]) return this.send(ws, { t: "err", code: "full", msg: "Ese intercambio ya tiene dos jugadores." });
        st.players[1] = P; att.pi = 1;
      }
      ws.serializeAttachment(att);
      await this.save(); await this.ctx.storage.setAlarm(st.deadline);
      return this.tratoAll();
    }
    if (att.pi == null || !st) return this.send(ws, { t: "err", msg: "Primero entra al intercambio." });
    const me = st.players[att.pi];
    if (m.t === "tsync") return this.send(ws, this.tratoMsg(att.pi));
    if (st.done) return this.send(ws, this.tratoMsg(att.pi));
    if (m.t === "offer") { me.offer = cleanOffer(m.cards); for (const p of st.players) if (p) p.ok = false; }
    else if (m.t === "tok") {
      if (!st.players[1]) return this.send(ws, { t: "err", msg: "Todavía no llega tu amigo." });
      // acepta solo si lo que vio es lo que hay (huella de las dos ofertas)
      if (text(m.h, 200) !== JSON.stringify(st.players.map(p => p.offer.map(x => x.a ? "a" + x.a.id : "o" + x.o + "x" + x.n)))) return this.send(ws, this.tratoMsg(att.pi));
      me.ok = true;
      if (st.players.every(p => p && p.ok)) {
        if (!st.players.some(p => p.offer.length)) { for (const p of st.players) p.ok = false; }
        else { const b = new Uint8Array(8); crypto.getRandomValues(b); st.done = { id: [...b].map(x => BK_ABC[x % 32]).join(""), offers: st.players.map(p => p.offer), t: Date.now() };
               st.deadline = Date.now() + 24 * 3600e3; await this.ctx.storage.setAlarm(st.deadline); }
      }
    }
    else if (m.t === "tno") me.ok = false;
    else return;
    await this.save();
    this.tratoAll();
  }

  /* v48: emotes del duelo (máx. 1 cada 3 s por jugador) */
  emo(pi, e, att, ws) {
    const n = num(e); if (n == null || n < 0 || n >= EMOTES) return;
    const now = Date.now(); if (now - (att.ew || 0) < 3000) return;
    att.ew = now; ws.serializeAttachment(att);
    this.broadcast({ t: "emo", p: pi, e: n });
  }

  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch (e) { } }
  socketsOf(pi) { return this.ctx.getWebSockets().filter(w => (w.deserializeAttachment() || {}).pi === pi); }
  broadcast(m) { for (const w of this.ctx.getWebSockets()) if ((w.deserializeAttachment() || {}).pi != null) this.send(w, m); }
  syncMsg(pi) {
    const st = this.st, g = this.game();
    return { t: "sync", you: pi, phase: st.phase, start: st.start || null, acts: st.acts, n: st.acts.length, h: g ? E.stateHash(g) : "",
      names: st.players.map(p => (p ? p.name : null)), fids: st.players.map(p => (p ? p.fid || null : null)), deadline: st.deadline, now: Date.now() };
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 150000) { ws.close(1009, "Mensaje muy grande"); return; }
    const att = ws.deserializeAttachment() || {};
    const now = Date.now();
    if (now - att.w > 60e3) { att.w = now; att.c = 0; }
    if (++att.c > 150) { ws.close(1008, "Demasiados mensajes"); return; }
    ws.serializeAttachment(att);
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    await this.load();
    if (m.t === "ping") return this.send(ws, { t: "pong" });
    if (att.kind === "trato") return this.trato(ws, m, att);
    if (this.st && this.st.kind === "trato") return this.send(ws, { t: "err", msg: "Ese código es de un intercambio." });
    if (m.t === "hello") return this.hello(ws, m, att);
    if (att.pi == null || !this.st) return this.send(ws, { t: "err", msg: "Primero entra a la sala." });
    if (m.t === "sync") return this.send(ws, this.syncMsg(att.pi));
    if (m.t === "act") return this.act(att.pi, cleanAct(m.a), ws);
    if (m.t === "rematch") return this.rematch(att.pi);
    if (m.t === "emo") return this.emo(att.pi, m.e, att, ws);
  }

  /* v47: revancha en la misma sala (mismos mazos, nueva semilla) cuando los dos la piden */
  async rematch(pi) {
    const st = this.st;
    if (!st || st.phase !== "over" || !st.start || !st.players[0] || !st.players[1]) return;
    st.players[pi].rem = true;
    if (!(st.players[0].rem && st.players[1].rem)) { await this.save(); return this.broadcast({ t: "rem", p: pi }); }
    const rnd = new Uint32Array(2); crypto.getRandomValues(rnd);
    st.start = Object.assign({}, st.start, { seed: rnd[0] >>> 1, first: rnd[1] & 1 });
    st.acts = []; st.phase = "mull"; st.deadline = Date.now() + MS.mull; st.dkey = "mull";
    for (const P of st.players) { P.rem = false; P.miss = 0; }
    this.g = null; this.game();
    await this.save(); await this.ctx.storage.setAlarm(st.deadline);
    for (const i of [0, 1]) for (const w of this.socketsOf(i)) this.send(w, this.syncMsg(i));
  }

  async hello(ws, m, att) {
    const token = text(m.token, 64);
    if (token.length < 16) return this.send(ws, { t: "err", msg: "Falta tu clave de jugador." });
    const st = this.st;
    // vuelve alguien que ya estaba en la sala (se le cortó internet o recargó)
    const back = st ? st.players.findIndex(p => p && p.token === token) : -1;
    if (back >= 0) {
      for (const w of this.socketsOf(back)) if (w !== ws) try { w.close(1000, "Entraste desde otra conexión"); } catch (e) { }
      att.pi = back; ws.serializeAttachment(att);
      this.broadcast({ t: "back", p: back });
      return this.send(ws, this.syncMsg(back));
    }
    const name = text(m.name, 20) || "Jugador";
    const chk = cleanDeck(m.deck);
    if (!chk.ok) return this.send(ws, { t: "err", msg: "Tu mazo no está listo: " + (chk.errors[0] || "revísalo") });
    const P = { token, name, fid: FID_RE.test(m.fid || "") ? m.fid : null, deck: chk.deck, banner: text(m.banner, 40) || null, miss: 0 };
    if (m.create) {
      if (st) return this.send(ws, { t: "err", code: "taken", msg: "Ese código ya está en uso." });
      this.st = { created: Date.now(), players: [P, null], acts: [], phase: "wait", start: null, deadline: Date.now() + MS.wait };
      att.pi = 0; ws.serializeAttachment(att);
      await this.save(); await this.ctx.storage.setAlarm(this.st.deadline);
      return this.send(ws, this.syncMsg(0));
    }
    if (!st) return this.send(ws, { t: "err", code: "none", msg: "No hay ninguna sala con ese código." });
    if (st.players[1]) return this.send(ws, { t: "err", code: "full", msg: "Esa sala ya está llena." });
    st.players[1] = P;
    att.pi = 1; ws.serializeAttachment(att);
    const rnd = new Uint32Array(2); crypto.getRandomValues(rnd);
    st.start = { seed: rnd[0] >>> 1, first: rnd[1] & 1, decks: [st.players[0].deck, P.deck],
      names: [st.players[0].name, P.name], banners: [st.players[0].banner, P.banner] };
    st.phase = "mull"; st.deadline = Date.now() + MS.mull; st.dkey = "mull";
    this.g = null; this.game();
    await this.save(); await this.ctx.storage.setAlarm(st.deadline);
    for (const pi of [0, 1]) for (const w of this.socketsOf(pi)) this.send(w, this.syncMsg(pi));
  }

  async act(pi, a, ws) {
    const st = this.st;
    if (!a) return this.send(ws, { t: "no", reason: "Jugada inválida.", n: st.acts.length });
    if (st.phase === "wait") return this.send(ws, { t: "no", reason: "Todavía no llega tu rival.", n: st.acts.length });
    if (st.phase === "over") return this.send(ws, { t: "no", reason: "La partida terminó.", n: st.acts.length });
    if ((st.phase === "mull") !== (a.k === "mull") && a.k !== "give") return this.send(ws, { t: "no", reason: st.phase === "mull" ? "Espera a que los dos elijan su mano." : "Ya no puedes cambiar la mano.", n: st.acts.length });
    const r = E.applyAct(this.game(), pi, a);
    if (!r.ok) return this.send(ws, { t: "no", reason: r.reason || "Jugada no válida.", n: st.acts.length });
    st.players[pi].miss = 0;
    await this.commit(pi, a, false);
  }

  /* la jugada ya se aplicó en this.g: se guarda, se programa el reloj y se manda a los dos */
  async commit(pi, a, auto) {
    const st = this.st, g = this.g;
    st.acts.push({ p: pi, a });
    if (st.phase === "mull" && g.players.every(p => p.mulled)) st.phase = "play";
    if (g.phase === "over") st.phase = "over";
    const now = Date.now();
    if (st.phase === "over") { st.deadline = now + MS.over; st.dkey = "over"; }
    else if (st.phase === "play") {
      const key = g.phase === "block" ? "b" + st.acts.length : "t" + g.turn;
      if (key !== st.dkey) { st.dkey = key; st.deadline = now + (g.phase === "block" ? MS.block : MS.turn); }
    }
    await this.save(); await this.ctx.storage.setAlarm(st.deadline);
    this.broadcast({ t: "act", p: pi, a, n: st.acts.length, h: E.stateHash(g), auto: !!auto, deadline: st.deadline, now });
  }

  async alarm() {
    await this.load();
    const st = this.st;
    if (!st) {        // buzón: se limpian las invitaciones vencidas
      const inv = await this.ctx.storage.get("inv");
      if (inv) { const now = Date.now(), l = inv.filter(x => now - x.t < INV_TTL); if (l.length) { await this.ctx.storage.put("inv", l); await this.ctx.storage.setAlarm(Math.min(...l.map(x => x.t)) + INV_TTL + 1000); } else await this.ctx.storage.delete("inv"); }
      return;
    }
    if (st.kind === "trato") {
      if (Date.now() < st.deadline - 500) { await this.ctx.storage.setAlarm(st.deadline); return; }
      for (const w of this.ctx.getWebSockets()) try { w.close(1000, "Intercambio cerrado"); } catch (e) { }
      this.st = null; await this.ctx.storage.delete("st"); return;
    }
    if (Date.now() < st.deadline - 500) { await this.ctx.storage.setAlarm(st.deadline); return; }
    if (st.phase === "wait" || st.phase === "over") {       // sala vencida: se borra
      for (const w of this.ctx.getWebSockets()) try { w.close(1000, st.phase === "wait" ? "Nadie entró a la sala" : "Sala cerrada"); } catch (e) { }
      this.st = null; this.g = null; await this.ctx.storage.deleteAll(); return;
    }
    const g = this.game();
    if (st.phase === "mull") {
      for (const pi of [0, 1]) if (!g.players[pi].mulled) { E.applyAct(g, pi, { k: "mull", iids: [] }); await this.commit(pi, { k: "mull", iids: [] }, true); }
      return;
    }
    if (g.phase === "block") { const di = 1 - g.active; E.applyAct(g, di, { k: "block", blocks: {} }); return this.commit(di, { k: "block", blocks: {} }, true); }
    const pi = g.active, P = st.players[pi];
    if (++P.miss >= MAX_MISSES) { const a = { k: "give", why: "idle" }; E.applyAct(g, pi, a); return this.commit(pi, a, true); }
    E.applyAct(g, pi, { k: "end" }); return this.commit(pi, { k: "end" }, true);
  }

  async webSocketClose(ws, code) {
    const att = ws.deserializeAttachment() || {};
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, "Chao"); } catch (e) { }
    if (att.pi != null && !this.socketsOf(att.pi).filter(w => w !== ws).length) this.broadcast({ t: "gone", p: att.pi });
  }
  async webSocketError(ws) { return this.webSocketClose(ws, 1011); }
}

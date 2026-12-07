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
  res.headers.set("Access-Control-Allow-Methods", "GET, PUT, POST, OPTIONS"); res.headers.set("Access-Control-Allow-Headers", "content-type");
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

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname === "/") return new Response("Mitos SBT · salas 1 vs 1 funcionando", { headers: { "content-type": "text/plain; charset=utf-8" } });
    if (u.pathname === "/arte") return arte(u.searchParams.get("u") || "", ctx);
    const bk = u.pathname.match(/^\/respaldo(?:\/([A-Z2-9]{12}))?$/);      // v47: respaldo de la colección en la nube (con código, sin cuentas)
    if (bk) return respaldo(req, env, bk[1] || null);
    const m = u.pathname.match(/^\/sala\/([A-Za-z0-9]{5})$/);
    if (!m) return new Response("No encontrado", { status: 404 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Se necesita WebSocket", { status: 426 });
    const origin = req.headers.get("Origin") || "";
    if (!ORIGINS.includes(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin)) return new Response("Origen no permitido", { status: 403 });
    const code = m[1].toUpperCase();
    if (!CODE_RE.test(code)) return new Response("Código inválido", { status: 400 });
    return env.SALAS.get(env.SALAS.idFromName(code)).fetch(req);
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
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ pi: null, w: Date.now(), c: 0 });
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch (e) { } }
  socketsOf(pi) { return this.ctx.getWebSockets().filter(w => (w.deserializeAttachment() || {}).pi === pi); }
  broadcast(m) { for (const w of this.ctx.getWebSockets()) if ((w.deserializeAttachment() || {}).pi != null) this.send(w, m); }
  syncMsg(pi) {
    const st = this.st, g = this.game();
    return { t: "sync", you: pi, phase: st.phase, start: st.start || null, acts: st.acts, n: st.acts.length, h: g ? E.stateHash(g) : "",
      names: st.players.map(p => (p ? p.name : null)), deadline: st.deadline, now: Date.now() };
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
    if (m.t === "hello") return this.hello(ws, m, att);
    if (att.pi == null || !this.st) return this.send(ws, { t: "err", msg: "Primero entra a la sala." });
    if (m.t === "sync") return this.send(ws, this.syncMsg(att.pi));
    if (m.t === "act") return this.act(att.pi, cleanAct(m.a), ws);
    if (m.t === "rematch") return this.rematch(att.pi);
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
    const P = { token, name, deck: chk.deck, banner: text(m.banner, 40) || null, miss: 0 };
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
    const st = this.st; if (!st) return;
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

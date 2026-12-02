/* Mitos SBT · interfaz móvil (PWA). JavaScript puro, sin dependencias.
 * Las reglas viven en engine.js; aquí solo se dibuja el estado y se llama a su API. */
(function () {
  "use strict";
  const C = window.SBT_CARDS, E = window.SBT_ENGINE, K = window.SBT_CATALOG;
  const KEY = "mitos_sbt_v1";
  // Contraseña del modo pruebas: se guarda solo su SHA-256 (el repositorio es público). "PENDIENTE" = menú no configurado.
  const ADMIN_HASH = "b5d2fc7eebdccf7e2da43fd113eb5a9f82f747a2ccadc6bdd9df15b4ae5f811d";
  const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const AI_PAUSE = 700;
  const DUP_POINTS = { comun: 10, raro: 25, epico: 60, legendario: 150 };
  const PRACTICE_MAX = 10, PRACTICE_REWARD = 5;
  const ABIL_ICON = { furia: "🔥", guardian: "🛡️", sanador: "💚", imbloqueable: "👻", leyenda: "⭐", hermandad: "🤝" };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fx = ms => sleep(RM ? Math.min(ms, 80) : ms);       // pausas de animación (se acortan con movimiento reducido)

  /* ---------------------------------------------------------------- utilidades */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const $ = s => document.querySelector(s);
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2400);
  }
  const today = () => new Date().toLocaleDateString("en-CA");
  const fmt = n => Number(n).toLocaleString("es-CL");

  /* ---------------------------------------------------------------- guardado */
  const DEF = () => ({ v: 1, player: "", points: 0, allies: {}, objects: {}, deck: [], floor: 1,
    packs: { normal: 0, epico: 0 }, practice: { date: "", n: 0 }, welcomed: false, sound: true, speed: "normal", admin: false });
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return DEF();
      const o = JSON.parse(raw), d = DEF();
      return Object.assign(d, o, { packs: Object.assign(d.packs, o.packs || {}), practice: Object.assign(d.practice, o.practice || {}),
        allies: o.allies || {}, objects: o.objects || {}, deck: Array.isArray(o.deck) ? o.deck : [] });
    } catch (e) { return DEF(); }
  }
  let S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("No se pudo guardar tu progreso"); } }

  /* ---------------------------------------------------------------- mazo y colección */
  const aKey = id => "a" + id, oKey = id => "o" + id;
  function deckCards() {
    const out = [], used = {};
    for (const k of S.deck) {
      if (k[0] === "a") { const c = S.allies[k.slice(1)]; if (c) out.push(c); }
      else { const id = k.slice(1), c = C.OBJECTS[id]; used[id] = (used[id] || 0) + 1; if (c && used[id] <= (S.objects[id] || 0)) out.push(c); }
    }
    return out;
  }
  function setDeckFromCards(cards) { S.deck = cards.map(c => c.type === "aliado" ? aKey(c.id) : oKey(c.id)); }
  function deckCheck() { return E.validateDeck(deckCards()); }
  function autoBuild() { setDeckFromCards(E.autoDeck(Object.values(S.allies), S.objects)); save(); }
  function ownedList(f, excludeDeck) {
    const inDeck = {};
    if (excludeDeck) for (const k of S.deck) inDeck[k] = (inDeck[k] || 0) + 1;
    const list = [];
    for (const c of Object.values(S.allies)) {
      if (excludeDeck && inDeck[aKey(c.id)]) continue;
      list.push({ card: c, count: 1 });
    }
    for (const [id, n] of Object.entries(S.objects)) {
      const c = C.OBJECTS[id]; if (!c) continue;
      const left = n - (inDeck[oKey(id)] || 0);
      if (left > 0 || (!excludeDeck && n > 0)) list.push({ card: c, count: excludeDeck ? left : n });
    }
    return list.filter(x => (!f.src || (x.card.type === "aliado" && x.card.source === f.src)) &&
      (!f.tier || x.card.tier === f.tier) && (!f.type || x.card.type === f.type))
      .sort((a, b) => (C.RARITIES[b.card.tier].order - C.RARITIES[a.card.tier].order) ||
        ((a.card.type === "aliado" ? 0 : 1) - (b.card.type === "aliado" ? 0 : 1)) || a.card.name.localeCompare(b.card.name, "es"));
  }

  /* ---------------------------------------------------------------- componente carta */
  function imgFor(card) {
    const img = h("img", { alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" });
    img.addEventListener("load", () => img.classList.add("ok"));
    img.addEventListener("error", () => img.remove());       // queda el fondo de color con el emoji
    img.src = card.image;
    return img;
  }
  /* opts: compact, big, str (fuerza a mostrar), count, extra (clases), hideCredit */
  function cardEl(card, opts = {}) {
    const isAlly = card.type === "aliado";
    const cls = ["card", "t-" + card.tier, isAlly ? "ally" : "obj t-" + card.type, opts.compact ? "compact" : "", opts.big ? "big" : "", opts.extra || ""];
    const el = h("div", { class: cls.join(" ") });
    const frame = h("div", { class: "cf" });
    const art = h("div", { class: "art" });
    if (isAlly) {
      art.append(h("span", { class: "fb" }, (C.SOURCES[card.source] || {}).emoji || "🃏"));
      if (card.image) art.append(imgFor(card));
    } else art.append(h("span", { class: "fb" }, card.emoji));
    frame.append(art, h("div", { class: "shade" }));
    if (card.type !== "oro") frame.append(h("div", { class: "cost" }, card.cost));
    const info = h("div", { class: "info" }, h("div", { class: "name" }, card.name));
    if (isAlly) {
      frame.append(h("div", { class: "abils" }, card.abil.map(a => h("i", { title: C.ABILITIES[a].name }, ABIL_ICON[a]))));
      info.append(h("div", { class: "race" }, C.ROLES[card.role].emoji + " " + card.raceLabel));
      if (card.credit && !opts.hideCredit) info.append(h("div", { class: "credit" }, card.credit));
      const s = opts.str != null ? opts.str : card.str;
      frame.append(h("div", { class: "str" + (s > card.str ? " up" : s < card.str ? " down" : "") }, s));
    } else {
      frame.append(h("div", { class: "tlab" }, C.TYPE_LABEL[card.type]));
      info.append(h("div", { class: "race" }, C.TYPE_LABEL[card.type]), h("div", { class: "otext" }, card.text));
    }
    frame.append(info, h("div", { class: "sheen" }));
    if (opts.count > 1) frame.append(h("div", { class: "cnt" }, "×" + opts.count));
    el.append(frame);
    return el;
  }

  /* ---------------------------------------------------------------- modales */
  const modalRoot = () => $("#modal");
  function closeModal(all) { const m = modalRoot(); if (all) m.replaceChildren(); else if (m.lastChild) m.lastChild.remove(); }
  function openOverlay(content, cls = "") {
    const ov = h("div", { class: "overlay " + cls }, content);
    ov.addEventListener("click", e => { if (e.target === ov && !ov.dataset.sticky) ov.remove(); });
    modalRoot().append(ov);
    return ov;
  }
  function confirmBox(title, text, okLabel, onOk, danger) {
    const ov = openOverlay(h("div", { class: "sheet", style: "max-width:360px" },
      h("h3", null, title), h("p", { class: "sub", style: "margin-top:8px" }, text),
      h("div", { class: "row" },
        h("button", { class: "btn ghost grow", onclick: () => ov.remove() }, "Cancelar"),
        h("button", { class: "btn grow " + (danger ? "red" : "gold"), onclick: () => { ov.remove(); onOk(); } }, okLabel))));
  }
  /* Detalle de carta: grande, con texto, habilidades y crédito. actions: [{label, cls, disabled, reason, onClick}] */
  function openCard(card, o = {}) {
    const d = h("div", { class: "desc" });
    if (card.type === "aliado") {
      d.append(h("div", null, h("b", null, card.name), " · ", C.RARITIES[card.tier].emoji, " ", C.RARITIES[card.tier].name,
        " · ", C.ROLES[card.role].emoji, " ", C.ROLES[card.role].name));
      d.append(h("div", { class: "muted" }, `Coste ${card.cost} · Fuerza ${card.str} · ${card.raceLabel}`));
      if (card.extra) d.append(h("div", { class: "muted" }, card.extra));
      for (const a of card.abil) d.append(h("div", { class: "ab" }, `${ABIL_ICON[a]} `, h("b", null, C.ABILITIES[a].name), ": ", C.ABILITIES[a].text));
      d.append(h("div", { class: "ab" }, "🤝 ", h("b", null, "Hermandad"), `: ${C.ABILITIES.hermandad.text}`));
      if (o.live) for (const l of o.live) d.append(h("div", { class: "ab" }, l));
      d.append(h("div", { class: "cr" }, "🖼️ " + (card.credit || "Sin crédito")));
    } else {
      d.append(h("div", null, h("b", null, card.name), " · ", C.TYPE_LABEL[card.type], card.type !== "oro" ? ` · ${C.RARITIES[card.tier].emoji} ${C.RARITIES[card.tier].name}` : ""));
      if (card.type !== "oro") d.append(h("div", { class: "muted" }, `Coste ${card.cost}`));
      d.append(h("div", { class: "ab" }, card.text));
    }
    const reason = h("div", { class: "reason" });
    const acts = h("div", { class: "acts" });
    let ov;
    for (const a of (o.actions || [])) {
      const b = h("button", { class: "btn " + (a.cls || ""), disabled: !!a.disabled, onclick: () => { ov.remove(); a.onClick(); } }, a.label);
      acts.append(b);
      if (a.disabled && a.reason) reason.textContent = a.reason;
    }
    acts.append(h("button", { class: "btn ghost", onclick: () => ov.remove() }, "Cerrar"));
    ov = openOverlay(h("div", { class: "zoom" }, h("div", { class: "bigcard" }, cardEl(card, { big: true, str: o.str })), d, reason, acts));
    return ov;
  }

  /* ---------------------------------------------------------------- navegación */
  const UI = { screen: "home", f: { src: null, tier: null, type: null }, df: { src: null, tier: null, type: null }, deckTab: "deck", practiceFloor: 1, installEv: null };
  const TABS = [["home", "🏠", "Inicio"], ["tower", "🗼", "Torre"], ["packs", "🎁", "Sobres"], ["collection", "🃏", "Colección"], ["deck", "🛠️", "Mazo"]];
  function go(screen) { UI.screen = screen; render(); $("#view").scrollTop = 0; }
  function renderNav() {
    const nav = $("#nav");
    const hide = UI.screen === "game" || UI.screen === "welcome";
    nav.classList.toggle("hidden", hide);
    nav.replaceChildren(...TABS.map(([id, ic, lab]) => {
      const b = h("button", { class: UI.screen === id ? "on" : "", onclick: () => go(id), "aria-label": lab }, h("span", { class: "ic" }, ic), lab);
      const n = S.packs.normal + S.packs.epico;
      if (id === "packs" && n > 0) b.append(h("span", { class: "dot" }, n));
      return b;
    }));
  }
  function render() {
    const view = $("#view");
    view.classList.toggle("game-view", UI.screen === "game");
    renderNav();
    if (UI.screen === "game") return;      // la mesa se dibuja sola
    if (!S.welcomed) UI.screen = "welcome";
    const fn = SCREENS[UI.screen] || SCREENS.home;
    view.replaceChildren(fn());
    renderNav();
  }

  /* ---------------------------------------------------------------- Bienvenida */
  function screenWelcome() {
    const input = h("input", { type: "text", id: "player-name", maxlength: "16", placeholder: "Tu nombre de jugador", autocomplete: "off", value: S.player || "" });
    return h("div", { class: "center", style: "padding-top:7vh" },
      h("div", { style: "font-size:64px" }, "🎴"),
      h("h1", { class: "logo" }, "MITOS SBT"),
      h("p", { class: "sub", style: "margin:10px 4px 22px" }, "Un juego de cartas de fans, estilo Mitos y Leyendas. Arma tu mazo, sube la Torre y derrota a todos los rivales."),
      h("div", { class: "panel", style: "margin-bottom:16px" },
        h("p", { style: "margin:0 0 10px;font-weight:800" }, "¿Cómo te llamas?"), input),
      h("p", { class: "sub" }, "🎁 Te regalamos un sobre de bienvenida con 12 aliados y varios talismanes y armas."),
      h("button", { class: "btn gold block", id: "btn-welcome", style: "min-height:58px;font-size:18px", onclick: () => doWelcome(input.value.trim()) }, "Recibir mi regalo"));
  }
  async function doWelcome(name) {
    S.player = name || "Jugador";
    const ov = openOverlay(h("div", { class: "sheet center", style: "max-width:300px" }, h("div", { class: "spinner" }, ""), h("p", null, "Preparando tu sobre…")));
    ov.dataset.sticky = "1";
    const tiers = [];
    for (const [t, n] of Object.entries(E.STARTER_ALLIES)) for (let i = 0; i < n; i++) tiers.push(t);
    const cards = await resolveAllies(tiers);
    // sin repetidas dentro del sobre de bienvenida
    const seen = new Set();
    for (let i = 0; i < cards.length; i++) {
      for (let tries = 0; seen.has(cards[i].id) && tries < 30; tries++) cards[i] = K.offlineAlly(tiers[i], Math.random);
      seen.add(cards[i].id);
    }
    for (const c of cards) S.allies[c.id] = c;
    const items = cards.map(c => ({ card: c, isNew: true }));
    for (const [id, n] of Object.entries(E.STARTER_OBJECTS)) { S.objects[id] = (S.objects[id] || 0) + n; items.push({ card: C.OBJECTS[id], count: n, isNew: true }); }
    autoBuild();
    S.welcomed = true; save();
    ov.remove();
    await packReveal("Sobre de bienvenida", items, "gold");
    UI.screen = "home"; render();
  }

  /* ---------------------------------------------------------------- Inicio */
  function screenHome() {
    const chk = deckCheck();
    const packs = S.packs.normal + S.packs.epico;
    const v = h("div", null,
      h("div", { class: "hero" }, h("h1", { class: "logo", id: "logo", onclick: logoTap }, "MITOS SBT"), h("p", { class: "sub", style: "margin:2px 0 0" }, `¡Hola, ${S.player || "jugador"}!`)),
      h("div", { class: "stats" },
        h("div", { class: "stat" }, h("b", null, "⭐ " + fmt(S.points)), h("span", null, "SBT points")),
        h("div", { class: "stat" }, h("b", null, "🗼 " + S.floor), h("span", null, "Piso de la Torre")),
        h("div", { class: "stat" }, h("b", null, "🎁 " + packs), h("span", null, "Sobres sin abrir"))),
      chk.ok ? null : h("div", { class: "panel", style: "margin-bottom:12px;border-color:var(--bad)" },
        h("div", { class: "err" }, "⚠️ Tu mazo no está listo: " + chk.errors[0]),
        h("button", { class: "btn sm gold", onclick: () => go("deck") }, "Arreglar mazo")),
      h("div", { class: "bigbtns" },
        h("button", { class: "bigbtn b1", id: "home-tower", onclick: () => go("tower") }, h("span", { class: "ic" }, "🗼"), "Torre", h("small", null, "Piso " + S.floor)),
        h("button", { class: "bigbtn b2", onclick: () => go("packs") }, h("span", { class: "ic" }, "🎁"), "Sobres", h("small", null, "Abrir y comprar"), packs ? h("span", { class: "badge" }, packs) : null),
        h("button", { class: "bigbtn b3", onclick: () => go("deck") }, h("span", { class: "ic" }, "🛠️"), "Mazo", h("small", null, chk.ok ? "Listo ✓" : "Por arreglar")),
        h("button", { class: "bigbtn b4", onclick: () => go("practice") }, h("span", { class: "ic" }, "🎯"), "Práctica", h("small", null, "Sin presión"))),
      h("div", { class: "panel settings", style: "margin-top:14px" },
        h("div", { class: "row" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Velocidad del combate"),
          h("button", { class: "chip" + (S.sound === false ? "" : " on"), id: "home-sound", onclick: toggleSound }, S.sound === false ? "🔇 Sin sonido" : "🔊 Sonido")),
        h("div", { class: "chips", style: "padding:8px 0 0" }, Object.keys(SPEED_NAME).map(k =>
          h("button", { class: "chip grow" + (S.speed === k ? " on" : ""), "data-speed": k, onclick: () => { S.speed = k; save(); render(); } }, `${SPEED_ICON[k]} ${SPEED_NAME[k]}`)))),
      S.admin ? h("button", { class: "btn ghost block sm", style: "margin-top:12px", id: "btn-admin-home", onclick: () => go("admin") }, "🛠️ Modo pruebas") : null,
      h("div", { class: "row", style: "margin-top:16px" },
        h("button", { class: "btn ghost grow sm", onclick: () => go("credits") }, "📖 Cómo se juega y créditos"),
        UI.installEv ? h("button", { class: "btn gold grow sm", onclick: installApp }, "📲 Instalar") : null));
    return v;
  }
  function installApp() { const e = UI.installEv; if (!e) return; e.prompt(); e.userChoice.finally(() => { UI.installEv = null; render(); }); }

  /* ---------------------------------------------------------------- Torre */
  function rewardChips(info) {
    const r = info.reward;
    return h("div", { class: "prizes" }, h("span", { class: "prize" }, `⭐ ${r.points} puntos`),
      r.pack === "normal" ? h("span", { class: "prize" }, "🎁 1 sobre") : null,
      r.pack === "epico" ? h("span", { class: "prize" }, "🎁 1 sobre épico") : null);
  }
  function screenTower() {
    const info = E.towerInfo(S.floor), td = E.towerDeck(S.floor, K.offlineAlly);
    const now = h("div", { class: "floor-now" + (info.boss ? " boss" : "") },
      h("div", { class: "zone" }, `${info.zone.emoji} ${info.zone.name}`),
      h("h2", null, info.boss ? `👹 Piso ${S.floor} · Jefe` : `Piso ${S.floor}`),
      h("div", { class: "muted" }, info.boss ? td.name.replace(/^.*Jefe: /, "Jefe: ") : "Rival de la zona"),
      h("div", { class: "muted", style: "font-size:12px" }, info.aiLevel >= 2 ? "🔥 Rival agresivo" : "Rival tranquilo"),
      h("div", { style: "margin-top:8px;font-size:13px;font-weight:700" }, "Premio al ganar:"), rewardChips(info),
      h("button", { class: "btn gold block", id: "btn-fight", style: "min-height:56px;font-size:18px", onclick: () => startGame("tower", S.floor) }, "⚔️ Combatir"),
      h("p", { class: "sub", style: "margin:8px 0 0;font-size:12px" }, "Si pierdes no pasa nada: puedes reintentar cuantas veces quieras."));
    const list = h("div", { class: "floors" });
    const top = Math.max(S.floor + 7, 12);
    for (let f = top; f >= 1; f--) {
      const i = E.towerInfo(f), st = f < S.floor ? "done" : f === S.floor ? "now" : "locked";
      list.append(h("div", { class: `fl ${st} ${i.boss ? "boss" : ""}` },
        h("div", { class: "n" }, st === "done" ? "✓" : f),
        h("div", { class: "grow" }, h("b", null, `${i.zone.emoji} ${i.boss ? "Jefe · " : ""}Piso ${f}`), h("small", null, i.zone.name)),
        h("div", { class: "muted", style: "font-size:12px;text-align:right" }, `⭐${i.reward.points}`, i.reward.pack === "epico" ? " 🎁✨" : i.reward.pack ? " 🎁" : "")));
    }
    return h("div", null, h("h1", { class: "title" }, "🗼 La Torre"), h("p", { class: "sub" }, "Sube piso a piso. Cada 3 pisos hay un sobre y cada 5 un jefe con sobre épico."), now,
      h("h2", { class: "sec" }, "Todos los pisos"), list);
  }

  /* ---------------------------------------------------------------- Sobres */
  function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("tiempo")), ms))]); }
  async function resolveAlly(tier) {
    try {
      if (navigator.onLine === false) throw new Error("sin conexión");
      const a = await withTimeout(K.randomAlly(tier, Math.random), 5000);
      if (a) return a;
    } catch (e) { /* sin internet: LoL / Cosmere */ }
    return K.offlineAlly(tier, Math.random);
  }
  const resolveAllies = tiers => Promise.all(tiers.map(resolveAlly));

  function screenPacks() {
    const box = (kind, cls, icon) => {
      const P = E.PACKS[kind], n = S.packs[kind];
      return h("div", { class: "panel packbox" },
        h("div", { class: "pack " + cls }, h("span", { class: "pi" }, icon), h("b", null, "SBT")),
        h("div", { class: "grow" },
          h("h3", null, P.name), h("p", { class: "sub", style: "margin:2px 0 8px;font-size:13px" },
            `${P.allies} aliados + ${P.objects} objeto${P.objects > 1 ? "s" : ""}` + (P.guarantee ? ". Al menos un épico." : ".")),
          h("div", { class: "row", style: "flex-wrap:wrap" },
            h("button", { class: "btn gold sm", id: "open-" + kind, disabled: n < 1, onclick: () => openPack(kind) }, `Abrir (${n})`),
            h("button", { class: "btn sm", id: "buy-" + kind, disabled: S.points < P.price, onclick: () => buyPack(kind) }, `Comprar ⭐${fmt(P.price)}`))));
    };
    return h("div", null, h("h1", { class: "title" }, "🎁 Sobres"),
      h("p", { class: "sub" }, `Tienes ⭐ ${fmt(S.points)} SBT points. Si te sale un aliado repetido, se convierte en puntos.`),
      box("normal", "", "🎴"), box("epico", "epic", "👑"),
      h("div", { class: "legal" }, "Repetidas: común ⭐10 · raro ⭐25 · épico ⭐60 · legendario ⭐150."));
  }
  function buyPack(kind) {
    const P = E.PACKS[kind];
    if (S.points < P.price) return toast("Te faltan puntos");
    S.points -= P.price; S.packs[kind]++; save(); toast(`Compraste un ${P.name}`); render();
  }
  async function openPack(kind) {
    if (S.packs[kind] < 1) return;
    const ov = openOverlay(h("div", { class: "sheet center", style: "max-width:300px" }, h("div", { class: "spinner" }, ""), h("p", null, "Abriendo sobre…")));
    ov.dataset.sticky = "1";
    const slots = E.packSlots(kind);
    const allyIdx = slots.map((s, i) => s.kind === "ally" ? i : -1).filter(i => i >= 0);
    const cards = await resolveAllies(allyIdx.map(i => slots[i].tier));
    const items = [], seen = new Set(Object.keys(S.allies));
    let ptsGain = 0, ci = 0;
    for (const s of slots) {
      if (s.kind === "ally") {
        const c = cards[ci++];
        if (seen.has(String(c.id))) { const p = DUP_POINTS[c.tier]; ptsGain += p; items.push({ card: c, dup: p }); }
        else { seen.add(String(c.id)); S.allies[c.id] = c; items.push({ card: c, isNew: true }); }
      } else {
        S.objects[s.id] = (S.objects[s.id] || 0) + 1; items.push({ card: C.OBJECTS[s.id] });
      }
    }
    S.packs[kind]--; S.points += ptsGain; save();
    ov.remove();
    await packReveal(E.PACKS[kind].name, items, kind === "epico" ? "epic" : "", ptsGain);
    render();
  }

  /* Animación: se toca el sobre, se rasga y las cartas se dan vuelta una por una. */
  function packReveal(title, items, packCls, ptsGain = 0) {
    return new Promise(resolve => {
      const root = h("div", { class: "reveal" });
      const ov = openOverlay(root); ov.dataset.sticky = "1"; ov.style.alignItems = "stretch"; ov.style.background = "radial-gradient(100% 60% at 50% 30%, #2a1f78, #07061a)";
      const face = () => h("div", { class: "pack " + (packCls === "epic" ? "epic" : "") }, h("span", { class: "pi" }, packCls === "epic" ? "👑" : "🎴"), h("b", null, "SBT"));
      const pk = h("div", { class: "pk3", id: "pack-tap", role: "button", "aria-label": "Rasgar el sobre" },
        h("div", { class: "half bot" }, face()), h("div", { class: "half top" }, face()));
      root.append(h("h2", null, title), h("div", { class: "stage-pack" }, h("div", null, pk, h("p", { class: "tap-hint" }, "Toca el sobre para abrirlo"))));
      let opened = false;
      pk.addEventListener("click", async () => {
        if (opened) return; opened = true;
        SFX.play("rip"); pk.classList.add("shake"); await fx(450); pk.classList.remove("shake"); pk.classList.add("ripped"); await fx(650);
        showCards();
      });
      async function showCards() {
        const grid = h("div", { class: "grid" });
        const flips = items.map(it => {
          const card = cardEl(it.card, { big: false, count: it.count });
          const fc = h("div", { class: "flipc t-" + it.card.tier + (it.dup ? " dup" : "") },
            h("div", { class: "glowl" }),
            h("div", { class: "in" }, h("div", { class: "face front" }, "SBT"), h("div", { class: "face back" }, card)));
          if (it.dup) fc.append(h("div", { class: "dupnote" }, `Repetida → +${it.dup} ⭐`));
          const flip = () => { if (fc.classList.contains("on")) { openCard(it.card); return; } fc.classList.add("on"); SFX.play("reveal", it.card.tier); if (it.card.tier === "legendario") sparks(fc); };
          fc.addEventListener("click", flip);
          grid.append(fc);
          return { fc, flip };
        });
        const stage = h("div", { class: "cards-stage" }, grid);
        const foot = h("div", { class: "foot" });
        const btnAll = h("button", { class: "btn gold", id: "btn-reveal-all", onclick: () => reveal() }, "Dar vuelta todas");
        foot.append(btnAll);
        root.replaceChildren(h("h2", null, title), stage, foot);
        await fx(300);
        let stopped = false;
        async function reveal() {
          btnAll.disabled = true;
          for (const f of flips) { if (!f.fc.classList.contains("on")) { f.fc.scrollIntoView({ block: "nearest", behavior: RM ? "auto" : "smooth" }); f.flip(); await fx(420); } }
          finish();
        }
        function finish() {
          if (stopped) return; stopped = true;
          const dups = items.filter(i => i.dup);
          foot.replaceChildren(h("div", { style: "width:100%" },
            dups.length ? h("p", { class: "okmsg center", style: "margin:2px 0 8px" }, `${dups.length} repetida${dups.length > 1 ? "s" : ""} convertida${dups.length > 1 ? "s" : ""} en ⭐ ${ptsGain} SBT points`) : null,
            h("button", { class: "btn gold block", id: "btn-pack-done", onclick: () => { ov.remove(); resolve(); } }, "¡Listo!")));
        }
        // se da vuelta una por una automáticamente; también se puede tocar cada carta
        (async () => { for (const f of flips) { if (stopped) return; if (!f.fc.classList.contains("on")) { f.fc.scrollIntoView({ block: "nearest", behavior: RM ? "auto" : "smooth" }); f.flip(); } await fx(650); } finish(); })();
      }
    });
  }
  function sparks(el) {
    if (RM) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const s = h("div", { class: "spark", style: `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--dx:${(Math.random() - .5) * 220}px;--dy:${(Math.random() - .5) * 220}px` }, "✨");
      document.body.append(s); setTimeout(() => s.remove(), 1000);
    }
  }

  /* ---------------------------------------------------------------- Colección y filtros */
  function filterBar(f, rerender, withType = true) {
    const mk = (label, key, val, cls = "") => h("button", { class: `chip ${cls} ${f[key] === val ? "on" : ""}`, onclick: () => { f[key] = f[key] === val ? null : val; rerender(); } }, label);
    return h("div", null,
      h("div", { class: "chips" }, mk("Todas", "src", null), ...Object.entries(C.SOURCES).map(([k, s]) => mk(`${s.emoji} ${s.name}`, "src", k))),
      h("div", { class: "chips" }, ...C.TIERS.map(t => mk(`${C.RARITIES[t].emoji} ${C.RARITIES[t].name}`, "tier", t, "t-" + t))),
      withType ? h("div", { class: "chips" }, ...Object.entries({ aliado: "Aliados", talisman: "Talismanes", arma: "Armas", totem: "Tótems" }).map(([t, l]) => mk(l, "type", t))) : null);
  }
  function screenCollection() {
    const wrap = h("div", null), body = h("div");
    let limit = 60;
    function draw() {
      const list = ownedList(UI.f, false);
      const nAll = Object.keys(S.allies).length, nObj = Object.values(S.objects).reduce((a, b) => a + b, 0);
      body.replaceChildren(
        h("p", { class: "sub" }, `${nAll} aliados · ${nObj} objetos · mostrando ${Math.min(list.length, limit)} de ${list.length}`),
        list.length ? h("div", { class: "grid" }, list.slice(0, limit).map(x => {
          const el = cardEl(x.card, { count: x.count }); el.addEventListener("click", () => openCard(x.card)); return el;
        })) : h("div", { class: "empty" }, "No hay cartas con esos filtros."),
        list.length > limit ? h("button", { class: "btn ghost block", style: "margin-top:12px", onclick: () => { limit += 60; draw(); } }, "Ver más") : null);
    }
    wrap.append(h("h1", { class: "title" }, "🃏 Colección"), filterBar(UI.f, () => { render(); }), body);
    draw();
    return wrap;
  }

  /* ---------------------------------------------------------------- Mazo */
  function screenDeck() {
    const cards = deckCards(), chk = E.validateDeck(cards), nonGold = cards.length;
    const wrap = h("div", null, h("h1", { class: "title" }, "🛠️ Tu mazo"));
    wrap.append(h("div", { class: "counter", id: "deck-counter" },
      h("div", { class: "row" }, h("div", { class: "grow" }, h("b", { id: "deck-count" }, `${nonGold}/20 cartas`), ` + ${chk.gold} oros = 30`),
        chk.ok ? h("span", { class: "okmsg" }, "Listo ✓") : null),
      h("div", { class: "meter" }, h("i", { style: `width:${Math.min(100, nonGold / 20 * 100)}%` }))));
    if (!chk.ok) wrap.append(h("div", { id: "deck-errors", style: "margin-top:8px" }, chk.errors.map(e => h("div", { class: "err" }, "⚠️ " + e))));
    wrap.append(h("div", { class: "row", style: "margin:10px 0" },
      h("button", { class: "btn gold grow", id: "btn-auto", onclick: () => { autoBuild(); toast("Mazo armado automáticamente"); render(); } }, "✨ Armar automático"),
      h("button", { class: "btn ghost", onclick: () => confirmBox("Vaciar mazo", "Se quitan todas las cartas del mazo (siguen en tu colección).", "Vaciar", () => { S.deck = []; save(); render(); }, true) }, "Vaciar")));
    wrap.append(h("h2", { class: "sec" }, "En el mazo (toca para quitar)"));
    const sorted = cards.slice().sort((a, b) => (a.type === "aliado" ? 0 : 1) - (b.type === "aliado" ? 0 : 1) || a.cost - b.cost);
    wrap.append(sorted.length ? h("div", { class: "grid g5" }, sorted.map(c => deckTile(c, "remove"))) : h("div", { class: "empty" }, "Tu mazo está vacío. Toca \"Armar automático\" o agrega cartas abajo."));
    wrap.append(h("h2", { class: "sec" }, "Agregar desde tu colección"), filterBar(UI.df, () => render()));
    const avail = ownedList(UI.df, true);
    wrap.append(avail.length ? h("div", { class: "grid g4" }, avail.slice(0, 80).map(x => deckTile(x.card, "add", x.count))) : h("div", { class: "empty" }, "No quedan cartas con esos filtros."));
    if (avail.length > 80) wrap.append(h("p", { class: "sub center" }, "Usa los filtros para ver el resto."));
    return wrap;
  }
  function deckTile(card, mode, count) {
    const el = cardEl(card, { compact: true, count });
    const key = card.type === "aliado" ? aKey(card.id) : oKey(card.id);
    el.append(h("button", { class: "infobtn", "aria-label": "Ver carta", onclick: e => { e.stopPropagation(); openCard(card); } }, "i"));
    el.addEventListener("click", () => {
      if (mode === "remove") { S.deck.splice(S.deck.indexOf(key), 1); save(); keepScroll(render); return; }
      const cur = deckCards();
      if (cur.length >= E.MAX_NON_GOLD) return toast("Máximo 20 cartas que no sean oro");
      if (card.type !== "aliado" && S.deck.filter(k => k === key).length >= E.MAX_OBJ_COPIES) return toast(`Máximo ${E.MAX_OBJ_COPIES} copias de ${card.name}`);
      S.deck.push(key); save(); keepScroll(render);
    });
    return el;
  }
  function keepScroll(fn) { const v = $("#view"), y = v.scrollTop; fn(); v.scrollTop = y; }

  /* ---------------------------------------------------------------- Práctica */
  function practiceLeft() { return S.practice.date === today() ? Math.max(0, PRACTICE_MAX - S.practice.n) : PRACTICE_MAX; }
  function screenPractice() {
    if (!UI.practiceFloor) UI.practiceFloor = Math.min(S.floor, 40);
    const lbl = h("b", { style: "font-size:30px;color:var(--gold)" }, "Piso " + UI.practiceFloor);
    const info = () => E.towerInfo(UI.practiceFloor);
    const zone = h("div", { class: "muted" }, "");
    const upd = () => { lbl.textContent = "Piso " + UI.practiceFloor; zone.textContent = `${info().zone.emoji} ${info().zone.name}${info().boss ? " · Jefe" : ""}`; };
    upd();
    const step = d => () => { UI.practiceFloor = Math.max(1, Math.min(40, UI.practiceFloor + d)); upd(); };
    return h("div", null, h("h1", { class: "title" }, "🎯 Práctica"),
      h("p", { class: "sub" }, `Juega contra un mazo de cualquier piso. Ganar da ⭐ ${PRACTICE_REWARD} (máximo ${PRACTICE_MAX} veces al día) y no sube la Torre.`),
      h("div", { class: "panel center" }, h("p", { style: "margin:0 0 6px" }, "Elige el piso del rival"),
        h("div", { class: "row", style: "justify-content:center;gap:18px" },
          h("button", { class: "btn ghost", "aria-label": "Piso anterior", onclick: step(-1) }, "−"), lbl,
          h("button", { class: "btn ghost", "aria-label": "Piso siguiente", onclick: step(1) }, "+")), zone,
        h("p", { class: "muted", style: "font-size:13px" }, `Premios de práctica hoy: ${practiceLeft()} de ${PRACTICE_MAX} disponibles.`)),
      h("button", { class: "btn gold block", id: "btn-practice", style: "margin-top:14px;min-height:56px;font-size:18px", onclick: () => startGame("practice", UI.practiceFloor) }, "🎯 Jugar práctica"));
  }

  /* ---------------------------------------------------------------- Créditos y reglas */
  function rulesList() {
    return h("ul", { class: "rules" },
      h("li", null, "🏰 Tu mazo de 30 cartas es tu ", h("b", null, "castillo"), ". El daño bota cartas del castillo. Pierdes si tu castillo queda en 0 o si debes robar y no quedan cartas."),
      h("li", null, "✋ Empiezas con 6 cartas en mano (siempre con al menos 1 oro). Robas 1 al inicio de tu turno; quien parte no roba en su primer turno. Al terminar el turno puedes tener máximo 8 cartas."),
      h("li", null, "🪙 ", h("b", null, "Oro"), ": bajas 1 por turno a tu reserva. Cada oro de la reserva paga 1 de coste por turno."),
      h("li", null, "✨ ", h("b", null, "Aliados"), ": entran cansados 💤 y no atacan ese turno (salvo los de Furia). Máximo 6 en juego."),
      h("li", null, "⚔️ ", h("b", null, "Guerra"), ": eliges los atacantes una vez por turno. El rival asigna un bloqueador por atacante. Si hay bloqueo, gana el de mayor fuerza y el otro va al cementerio; si empatan, mueren los dos. Si no hay bloqueo, la fuerza del atacante es daño al castillo."),
      h("li", null, "🤝 ", h("b", null, "Hermandad"), ": +1 de fuerza si tienes otro aliado del mismo anime, región o mundo."),
      h("li", null, "🃏 Talismanes (efecto y al cementerio), Armas (se equipan a un aliado) y Tótems (efecto permanente, máximo 3)."),
      h("li", null, "🛠️ Mazo: 20 cartas como máximo que no sean oro (mínimo 8 aliados, sin aliados repetidos, hasta 3 copias de cada objeto). El resto hasta 30 se llena con oros."));
  }
  function screenCredits() {
    const L = C.LEGAL;
    const legal = (t, s) => h("div", { class: "legal" }, h("b", null, t), s);
    return h("div", null, h("h1", { class: "title" }, "📖 Cómo se juega"), rulesList(),
      h("h2", { class: "sec" }, "Créditos y legal"),
      legal("Riot Games", L.riot), legal("Anime (AniList)", L.anime), legal("Cosmere", L.cosmere), legal("Proyecto de fans", L.fan),
      h("p", { class: "sub" }, "📲 Para instalar: en el menú del navegador elige «Agregar a la pantalla de inicio»."),
      h("h2", { class: "sec" }, "Tus datos"),
      h("p", { class: "sub" }, "Tu progreso se guarda solo en este teléfono."),
      h("button", { class: "btn red block", id: "btn-reset", onclick: () => confirmBox("¿Borrar todo tu progreso?", "Se pierden tus cartas, puntos, sobres, mazo y el piso de la Torre. Esto no se puede deshacer.", "Sí, borrar todo", resetAll, true) }, "🗑️ Borrar progreso"));
  }
  function resetAll() {
    try { localStorage.removeItem(KEY); } catch (e) { /* nada */ }
    S = DEF(); UI.screen = "welcome"; closeModal(true); render(); toast("Progreso borrado");
  }

  /* ---------------------------------------------------------------- Modo pruebas (oculto) */
  let logoTaps = 0, logoT = 0;
  function logoTap() {
    const now = Date.now();
    logoTaps = now - logoT < 2500 ? logoTaps + 1 : 1; logoT = now;
    if (logoTaps >= 7) { logoTaps = 0; openAdminGate(); }
  }
  async function sha256(txt) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  }
  function openAdminGate() {
    if (S.admin) return go("admin");
    if (ADMIN_HASH === "PENDIENTE") {
      const ov = openOverlay(h("div", { class: "sheet center", style: "max-width:320px" }, h("h3", null, "Menú no configurado"),
        h("p", { class: "sub" }, "Todavía no tiene contraseña."), h("button", { class: "btn ghost block", onclick: () => ov.remove() }, "Cerrar")));
      return;
    }
    const inp = h("input", { type: "text", id: "admin-pass", placeholder: "Contraseña", autocomplete: "off", autocapitalize: "off", style: "-webkit-text-security:disc" });
    const msg = h("div", { class: "err center", id: "admin-msg" });
    const ov = openOverlay(h("div", { class: "sheet", style: "max-width:340px" }, h("h3", null, "🛠️ Modo pruebas"), h("p", { class: "sub", style: "margin:6px 0 10px" }, "Escribe la contraseña."), inp, msg,
      h("div", { class: "row", style: "margin-top:10px" },
        h("button", { class: "btn ghost grow", onclick: () => ov.remove() }, "Cancelar"),
        h("button", { class: "btn gold grow", id: "admin-ok", onclick: async () => {
          try {
            if (!(window.crypto && crypto.subtle)) { msg.textContent = "Este navegador no permite verificar la contraseña."; return; }
            const hs = await sha256(inp.value);
            if (hs === String(ADMIN_HASH).toLowerCase()) { S.admin = true; save(); ov.remove(); toast("Modo pruebas activado"); go("admin"); }
            else { msg.textContent = "Contraseña incorrecta."; inp.value = ""; }
          } catch (e) { msg.textContent = "No se pudo verificar."; }
        } }, "Entrar"))));
    setTimeout(() => inp.focus(), 50);
  }
  function screenAdmin() {
    if (!S.admin) { UI.screen = "home"; return screenHome(); }
    const status = h("div", { class: "okmsg", id: "adm-status", style: "min-height:20px;margin:6px 0" });
    const pre = h("pre", { class: "adm-pre", id: "adm-pre" });
    const say = m => { status.textContent = m; refresh(); };
    const refresh = () => {
      const snapS = Object.assign({}, S, { allies: Object.fromEntries(Object.values(S.allies).map(a => [a.id, a.name])) });
      pre.textContent = JSON.stringify(snapS, null, 1);
    };
    const inp = (id, ph) => h("input", { type: "text", inputmode: "numeric", id, placeholder: ph, class: "adm-in" });
    const num = el => Math.max(0, Math.floor(Number(String(el.value).replace(/[.\s]/g, "")) || 0));
    const box = (t, ...k) => h("div", { class: "panel", style: "margin-bottom:10px" }, h("b", null, t), h("div", { style: "margin-top:8px" }, k));
    const pts = inp("adm-pts", "Cantidad de puntos");
    const packN = inp("adm-packn", "Cantidad"); packN.value = "1";
    const floorI = inp("adm-floor", "Piso");
    const q = h("input", { type: "text", id: "adm-q", placeholder: "Buscar carta por nombre (LoL / Cosmere)", class: "adm-in" });
    const res = h("div", { class: "grid g4", id: "adm-results", style: "margin-top:8px" });
    q.addEventListener("input", () => {
      const t = q.value.trim().toLowerCase(); res.replaceChildren();
      if (t.length < 2) return;
      Object.values(K.byId).filter(a => a.name.toLowerCase().includes(t)).slice(0, 16).forEach(a => {
        const el = cardEl(a, { compact: true });
        el.addEventListener("click", () => { S.allies[a.id] = a; save(); el.classList.add("dim"); say(`Agregada: ${a.name}`); });
        res.append(el);
      });
      if (!res.children.length) res.append(h("div", { class: "muted", style: "grid-column:1/-1" }, "Sin resultados."));
    });
    const tierSel = h("select", { id: "adm-tier", class: "adm-in" }, C.TIERS.map(t => h("option", { value: t }, `${C.RARITIES[t].emoji} ${C.RARITIES[t].name}`)));
    const kindSel = h("select", { id: "adm-kind", class: "adm-in" }, h("option", { value: "normal" }, "Sobre normal"), h("option", { value: "epico" }, "Sobre épico"));
    const b = (label, fn, cls = "ghost") => h("button", { class: `btn sm ${cls}`, style: "margin:3px", onclick: fn }, label);
    const wrap = h("div", null,
      h("h1", { class: "title" }, "🛠️ Modo pruebas"),
      h("div", { class: "panel", style: "border-color:var(--gold);margin-bottom:10px" }, h("p", { class: "sub", style: "margin:0" }, "⚠️ Esto es solo para testear el juego. Los cambios se guardan en este teléfono.")),
      box("SBT points", b("+500", () => { S.points += 500; save(); say("+500 puntos"); }), b("+5.000", () => { S.points += 5000; save(); say("+5.000 puntos"); }),
        h("div", { class: "row", style: "margin-top:6px" }, pts, b("Dar", () => { const n = num(pts); S.points += n; save(); say(`+${fmt(n)} puntos`); }, "gold"))),
      box("Sobres", h("div", { class: "row" }, kindSel, packN), b("Dar sobres", () => { const n = num(packN), k = kindSel.value; S.packs[k] += n; save(); say(`+${n} sobre(s) ${k}`); }, "gold")),
      box("Torre", h("div", { class: "row" }, floorI, b("Ir al piso", () => { const n = Math.max(1, num(floorI)); S.floor = n; save(); say(`Ahora estás en el piso ${n}`); }, "gold"))),
      box("Agregar cartas", q, res,
        h("div", { class: "row", style: "margin-top:10px" }, tierSel, b("20 aliados al azar", async () => {
          const ov = openOverlay(h("div", { class: "sheet center", style: "max-width:300px" }, h("div", { class: "spinner" }, ""), h("p", null, "Buscando aliados…")));
          ov.dataset.sticky = "1";
          const cards = await resolveAllies(Array(20).fill(tierSel.value)); let nuevos = 0;
          for (const c of cards) { if (!S.allies[c.id]) nuevos++; S.allies[c.id] = c; }
          save(); ov.remove(); say(`${nuevos} aliados nuevos (de 20)`);
        }, "gold"))),
      box("Objetos", b("Dar todos los objetos ×3", () => { for (const id of Object.keys(C.OBJECTS)) S.objects[id] = (S.objects[id] || 0) + 3; save(); say("Objetos +3 de cada uno"); }),
        b("Reiniciar práctica del día", () => { S.practice = { date: "", n: 0 }; save(); say("Contador de práctica reiniciado"); })),
      status,
      box("Progreso guardado (solo lectura)", pre),
      h("div", { class: "row" },
        h("button", { class: "btn red grow", id: "btn-reset-admin", onclick: () => confirmBox("¿Borrar todo tu progreso?", "Se pierden tus cartas, puntos, sobres, mazo y el piso de la Torre.", "Sí, borrar todo", resetAll, true) }, "🗑️ Borrar progreso")),
      h("button", { class: "btn ghost block", id: "btn-admin-out", style: "margin-top:10px", onclick: () => { S.admin = false; save(); toast("Sesión de pruebas cerrada"); go("home"); } }, "Cerrar sesión de pruebas"));
    refresh();
    return wrap;
  }

  /* ---------------------------------------------------------------- Mesa de juego */
  let G = null;
  const SPEED = { lenta: 1.5, normal: 1, rapida: 0.5 };
  const SPEED_ICON = { lenta: "🐢", normal: "▶️", rapida: "⚡" };
  const SPEED_NAME = { lenta: "Lenta", normal: "Normal", rapida: "Rápida" };
  const other = i => 1 - i;
  const mult = () => (SPEED[S.speed] || 1) * (G && G.own ? 0.4 : 1);
  const EM = /^((?:\p{Extended_Pictographic}|️|‍)+)\s*/u;

  function snap(g) {       // foto liviana del estado, para reproducir las jugadas paso a paso
    return { turn: g.turn, active: g.active, phase: g.phase, winner: g.winner, aiLevel: g.aiLevel,
      attack: g.attack ? { attackers: g.attack.attackers.slice() } : null,
      players: g.players.map(p => ({ name: p.name, isAI: p.isAI, castle: new Array(p.castle.length), cem: new Array(p.cem.length),
        hand: p.hand.slice(), reserve: p.reserve.slice(), goldUsed: p.goldUsed, playedGold: p.playedGold, attacked: p.attacked, totems: p.totems.slice(),
        allies: p.allies.map(a => ({ inst: a.inst, card: a.card, sick: a.sick, weapons: a.weapons.slice(), temp: a.temp })) })) };
  }

  /* ----- efectos visuales (solo transform y opacity) ----- */
  function fxLayer() { let l = $("#fx"); if (!l) { l = h("div", { id: "fx" }); $("#app").append(l); } return l; }
  const fxOn = () => !RM && G && !G.skip;
  function anim(el, kf, opt) {
    if (!el || !fxOn() || !el.animate) return Promise.resolve();
    const o = Object.assign({ duration: 400, easing: "ease-out", fill: "both" }, opt);
    o.duration *= mult();
    try { return el.animate(kf, o).finished.catch(() => { }); } catch (e) { return Promise.resolve(); }
  }
  function rel(el) {
    const a = $("#app").getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height, cx: r.left - a.left + r.width / 2, cy: r.top - a.top + r.height / 2 };
  }
  function spawn(cls, content, x, y, style) {
    const e = h("div", { class: "fxe " + cls, style: `left:${x}px;top:${y}px;${style || ""}` }, content);
    fxLayer().append(e); return e;
  }
  async function floatText(text, el, cls) {
    if (!el || !fxOn()) return;
    const r = rel(el), e = spawn("float " + (cls || ""), text, r.cx, r.cy);
    await anim(e, [{ transform: "translateY(0) scale(.6)", opacity: 0 }, { transform: "translateY(-14px) scale(1.3)", opacity: 1, offset: .25 },
      { transform: "translateY(-56px) scale(1)", opacity: 0 }], { duration: 1200 });
    e.remove();
  }
  async function shake(el) {
    await anim(el, [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }], { duration: 380 });
  }
  async function pulse(el) { await anim(el, [{ transform: "scale(1)" }, { transform: "scale(1.6)" }, { transform: "scale(1)" }], { duration: 450 }); }
  async function sparksAt(x, y, glyph = "✨") {
    if (!fxOn()) return;
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const e = spawn("spk", glyph, x, y), a = (Math.PI * 2 * i) / 7 + Math.random(), d = 34 + Math.random() * 30;
      parts.push(anim(e, [{ transform: "translate(0,0) scale(.5)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(1.1)`, opacity: 0 }], { duration: 600 }).then(() => e.remove()));
    }
    await Promise.all(parts);
  }
  async function glowAt(el, color = "#ffd24a") {
    if (!el || !fxOn()) return;
    const r = rel(el), e = spawn("glowfx", "", r.cx, r.cy, `width:${r.w + 12}px;height:${r.h + 12}px;--gc:${color}`);
    await anim(e, [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "scale(1.08)", offset: .4 }, { opacity: 0, transform: "scale(1.2)" }], { duration: 800 });
    e.remove();
  }
  async function bigFlash(emoji, caption) {
    if (!fxOn()) return;
    const a = $("#app").getBoundingClientRect();
    const e = spawn("flash", [h("div", { class: "fe" }, emoji), caption ? h("div", { class: "fc" }, caption) : null], a.width / 2, a.height * 0.42);
    await anim(e, [{ transform: "scale(.3)", opacity: 0 }, { transform: "scale(1.25)", opacity: 1, offset: .35 }, { transform: "scale(1)", opacity: 1, offset: .75 }, { transform: "scale(1.1)", opacity: 0 }], { duration: 950 });
    e.remove();
  }
  async function banner(text, sub) {
    if (RM || !G || G.skip) return;
    const a = $("#app").getBoundingClientRect();
    const e = spawn("banner", [h("div", { class: "bt" }, text), sub ? h("div", { class: "bs" }, sub) : null], a.width / 2, a.height * 0.3);
    await anim(e, [{ transform: "scale(.5)", opacity: 0 }, { transform: "scale(1.05)", opacity: 1, offset: .22 }, { transform: "scale(1)", opacity: 1, offset: .8 }, { transform: "scale(1.15)", opacity: 0 }], { duration: 1000 });
    e.remove();
  }
  function bubble(el, text, cls) {
    if (!el || !fxOn()) return;
    const r = rel(el), e = spawn("bubble " + cls, text, r.cx, r.y - 6);
    anim(e, [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1, offset: .2 }, { transform: "scale(1)", opacity: 1, offset: .85 }, { transform: "scale(1)", opacity: 0 }], { duration: 1300 }).then(() => e.remove());
  }
  function confetti(win) {
    if (RM) return;
    const l = fxLayer(), A = $("#app").getBoundingClientRect(), cols = ["#ffd24a", "#ff5c6c", "#3ddc84", "#5b8cff", "#c28bff", "#ffffff"];
    for (let i = 0; i < (win ? 56 : 40); i++) {
      const e = h("i", { class: win ? "cfet" : "rain", style: `left:${Math.random() * 100}%;${win ? `background:${cols[i % cols.length]}` : ""}` });
      l.append(e);
      const dur = win ? 2400 + Math.random() * 1800 : 900 + Math.random() * 700;
      e.animate(win ? [{ transform: "translate(0,-30px) rotate(0)", opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 140}px,${A.height + 40}px) rotate(${Math.random() * 900}deg)`, opacity: .9 }]
        : [{ transform: "translateY(-40px)", opacity: .8 }, { transform: `translateY(${A.height + 40}px)`, opacity: .4 }],
      { duration: dur, delay: Math.random() * 900, easing: win ? "ease-in" : "linear", fill: "both" }).finished.then(() => e.remove()).catch(() => e.remove());
    }
  }

  /* ----- sonidos sintetizados (Web Audio, sin archivos) ----- */
  const SFX = (() => {
    let ctx = null, master = null;
    const on = () => S.sound !== false;
    function ensure() {
      if (ctx) return ctx;
      try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.45; master.connect(ctx.destination); }
      catch (e) { ctx = null; }
      return ctx;
    }
    function resume() { const c = ensure(); if (c && c.state === "suspended") c.resume().catch(() => { }); }
    function tone(f, d, type = "sine", v = .2, t0 = 0, f2 = null) {
      const c = ensure(); if (!c) return;
      const t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .03);
    }
    function noise(d, v = .2, t0 = 0, hp = 800) {
      const c = ensure(); if (!c) return;
      const n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + t0;
      src.buffer = buf; f.type = "highpass"; f.frequency.value = hp;
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      src.connect(f); f.connect(g); g.connect(master); src.start(t);
    }
    const arp = (notes, type, v, step) => notes.forEach((f, i) => tone(f, .3, type, v, i * step));
    const lib = {
      click: () => tone(900, .04, "square", .04),
      draw: () => { noise(.12, .1, 0, 2500); tone(500, .1, "sine", .06, 0, 900); },
      play: () => { tone(170, .18, "sine", .3, 0, 70); noise(.06, .1, 0, 1500); },
      gold: () => { tone(1320, .2, "sine", .16); tone(1760, .26, "sine", .14, .07); tone(2200, .2, "triangle", .07, .13); },
      talisman: () => { arp([523, 659, 784, 1047], "triangle", .13, .07); noise(.3, .05, 0, 3000); },
      alert: () => { tone(196, .35, "sawtooth", .12); tone(262, .35, "sawtooth", .1, .05); },
      hit: () => { noise(.12, .28, 0, 300); tone(140, .15, "sine", .35, 0, 60); },
      block: () => { tone(900, .12, "square", .1, 0, 600); tone(1350, .2, "square", .06, .01); noise(.05, .14, 0, 3000); },
      destroy: () => { tone(300, .4, "sawtooth", .15, 0, 50); noise(.35, .18, 0, 400); },
      castle: () => { tone(110, .45, "sine", .4, 0, 40); noise(.25, .2, 0, 200); },
      heal: () => arp([660, 880, 1100], "sine", .1, .08),
      rip: () => { noise(.45, .22, 0, 1200); tone(220, .3, "sawtooth", .05, 0, 120); },
      reveal: tier => {
        if (tier === "legendario") { arp([523, 659, 784, 1047, 1319, 1568], "triangle", .14, .08); tone(2093, .8, "sine", .06, .4); tone(2637, .8, "sine", .05, .5); tone(98, .8, "sine", .15, 0, 130); }
        else if (tier === "epico") { arp([659, 784, 988, 1319], "triangle", .12, .08); tone(1760, .5, "sine", .05, .3); }
        else if (tier === "raro") { tone(988, .35, "sine", .12); tone(1319, .35, "sine", .09, .08); }
        else tone(600, .08, "triangle", .06);
      },
      win: () => { arp([523, 659, 784, 1047], "triangle", .16, .14); tone(1047, .9, "triangle", .12, .6); tone(784, .9, "triangle", .1, .6); tone(659, .9, "triangle", .08, .6); },
      lose: () => arp([392, 330, 262, 196], "sawtooth", .08, .22),
    };
    return {
      resume, ensure,
      play(name, arg) { if (!on() || (G && G.skip)) return; try { ensure(); lib[name](arg); } catch (e) { /* sin audio */ } },
      vibrate(ms) { try { if (on() && !(G && G.skip) && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* nada */ } },
    };
  })();
  document.addEventListener("pointerdown", e => {
    SFX.resume();
    if (e.target.closest && e.target.closest("button") && !e.target.closest(".hc")) SFX.play("click");
  }, true);
  function toggleSound() { S.sound = S.sound === false; save(); if (S.sound) SFX.play("click"); if (UI.screen === "game" && G) renderGame(); else render(); }
  function cycleSpeed() { const ks = Object.keys(SPEED); S.speed = ks[(ks.indexOf(S.speed) + 1) % ks.length]; save(); toast("Velocidad: " + SPEED_NAME[S.speed]); if (UI.screen === "game" && G) renderGame(); else render(); }

  /* ----- partida ----- */
  function startGame(kind, floor) {
    const chk = deckCheck();
    if (!chk.ok) { toast("Tu mazo no está listo: " + chk.errors[0]); return go("deck"); }
    const td = E.towerDeck(floor, K.offlineAlly, kind === "practice" ? Math.floor(Math.random() * 1e9) : undefined);
    const info = td.info;
    const g = E.newGame(chk.deck, td.deck, { names: [S.player || "Tú", info.boss ? "Jefe" : "Rival"], ai: [false, true], aiLevel: [1, info.aiLevel] });
    G = { g, kind, floor, info, mode: "main", sel: new Set(), pending: null, blocks: {}, view: null, busy: false, ticker: "", rewarded: null, handScroll: 0,
      skip: false, skipFns: new Set(), logShown: null, rivalStart: null, plan: null, own: false, sheetShown: false };
    UI.screen = "game"; closeModal(true); render();
    $("#fx") && $("#fx").replaceChildren();
    renderGame();
    if (g.active === 1) { G.rivalStart = 0; banner("Turno del rival"); runBurst(() => E.aiTurn(g, 1)); }
    else { setTicker(); banner("Tu turno"); }
  }
  const liveView = () => G.view || G.g;
  function setTicker(text) {
    const g = G.g;
    if (text) { G.ticker = text; return; }
    if (g.phase === "over") G.ticker = "Fin de la partida";
    else if (G.mode === "target") G.ticker = `🎯 Elige el objetivo para ${G.pending.card.name}`;
    else if (G.mode === "attack") G.ticker = `⚔️ Elige los atacantes (${G.sel.size} elegido${G.sel.size === 1 ? "" : "s"}) y confirma`;
    else if (G.mode === "block") G.ticker = "🛡️ ¡Te atacan! Elige cómo bloquear";
    else if (g.active === 0) {
      const p = g.players[0];
      G.ticker = !p.playedGold && p.hand.some(x => x.card.type === "oro") ? "Tu turno · baja un oro 🪙 y juega tus cartas" : "Tu turno · juega cartas, ataca o termina el turno";
    }
  }
  function tickerSet(t) { G.ticker = t; const el = $("#ticker"); if (el) { el.textContent = t; } }

  function wait(ms) {
    if (!G || G.skip) return Promise.resolve();
    return new Promise(res => {
      let t; const done = () => { clearTimeout(t); if (G) G.skipFns.delete(done); res(); };
      t = setTimeout(done, ms * mult()); G.skipFns.add(done);
    });
  }
  function skipAnim() { if (!G) return; G.skip = true; for (const f of [...G.skipFns]) f(); }
  function showView(v, n) {
    G.view = v; if (n != null) G.logShown = n;
    if (!G.skip) renderGame(true);
  }
  const boardEl = iid => document.querySelector(`#view .board .card[data-iid="${iid}"]`);
  const castleEl = pi => document.querySelector(`#view [data-castle="${pi}"]`);
  const cemEl = pi => document.querySelector(`#view [data-cem="${pi}"]`);
  function findAllyByName(view, name) {
    for (const pi of [0, 1]) { const a = view.players[pi].allies.find(x => x.card.name === name); if (a) return { pi, a }; }
    return null;
  }

  /* Plan de combate: qué atacante choca contra qué bloqueador (mismo orden que usa el motor). */
  function buildPlan(g, atkSide, blocks) {
    const di = other(atkSide), A = g.players[atkSide], D = g.players[di], used = new Set(), items = [];
    for (const id of g.attack.attackers) {
      const att = A.allies.find(a => a.inst.iid === id); if (!att) continue;
      const as = E.strength(g, atkSide, att, "atk"), bId = blocks[id];
      const blk = (!E.unblockable(att) && bId != null && !used.has(bId)) ? D.allies.find(a => a.inst.iid === bId) : null;
      if (blk) used.add(bId);
      items.push({ att, blk, as, bs: blk ? E.strength(g, di, blk, "blk") : 0, atkSide });
    }
    return { atkSide, items };
  }

  async function destroyEl(el, pi) {
    if (!el) return;
    SFX.play("destroy");
    const c = cemEl(pi), r = rel(el), t = c ? rel(c) : { cx: r.cx, cy: r.cy };
    const crack = spawn("crack", "", r.cx, r.cy, `width:${r.w}px;height:${r.h}px`);
    anim(crack, [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: 600 }).then(() => crack.remove());
    await anim(el, [{ transform: "translate(0,0) rotate(0) scale(1)", opacity: 1 },
      { transform: "translate(0,0) rotate(-6deg) scale(1.05)", opacity: 1, offset: .25 },
      { transform: `translate(${t.cx - r.cx}px,${t.cy - r.cy}px) rotate(18deg) scale(.15)`, opacity: 0 }], { duration: 650, easing: "ease-in" });
  }

  /* Un choque: atacante contra bloqueador (o golpe directo al castillo). */
  async function clash(it, view, acc, post, deaths, logs, parsed) {
    const GG = G, di = other(it.atkSide);
    const as = parsed ? parsed.as : it.as, bs = parsed ? parsed.bs : it.bs;
    const attName = it.att.card.name, blkName = it.blk ? it.blk.card.name : null;
    tickerSet(it.blk ? `⚔️ ${attName} (${as}) contra 🛡️ ${blkName} (${bs})` : `⚔️ ${attName} (${as}) ataca directo al castillo`);
    showView(adjust(view, di, acc), logs.first);
    if (G.skip) return;
    const A = boardEl(it.att.inst.iid), B = it.blk ? boardEl(it.blk.inst.iid) : null;
    bubble(A, `⚔️ ${as}`, "atk"); if (B) bubble(B, `🛡️ ${bs}`, "blk");
    await wait(600); if (G !== GG || G.skip) return;
    const T = B || castleEl(di);
    let pl = Promise.resolve();
    if (A && T) {
      const ar = rel(A), tr = rel(T), f = B ? .72 : .85, dx = (tr.cx - ar.cx) * f, dy = (tr.cy - ar.cy) * f;
      A.style.zIndex = 10;
      pl = anim(A, [{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${dx}px,${dy}px) scale(1.15)`, offset: .45 },
        { transform: `translate(${dx}px,${dy}px) scale(1.15)`, offset: .58 }, { transform: "translate(0,0) scale(1)" }], { duration: 750, easing: "ease-in-out" });
      await wait(340); if (G !== GG || G.skip) return;
      const mx = B ? (ar.cx + tr.cx) / 2 : tr.cx, my = B ? (ar.cy + tr.cy) / 2 : tr.cy;
      if (B) { SFX.play(bs >= as ? "block" : "hit"); shake(B); sparksAt(mx, my, "✨"); }
      else { SFX.play("castle"); SFX.vibrate(di === 0 ? 70 : 0); shake(T); sparksAt(mx, my, "💥"); floatText(`−${as}`, T, "dmg"); T.classList.add("hit"); }
      await pl;
    } else await wait(400);
    if (G !== GG || G.skip) return;
    if (!it.blk) { tickerSet(`💥 Golpe directo: −${as} al castillo`); showView(adjust(view, di, acc + as)); await wait(500); return; }
    const aDie = deaths.includes(attName), bDie = deaths.includes(blkName);
    tickerSet(aDie && bDie ? `🤝 Empate: caen ${attName} y ${blkName}` : bDie ? `💀 ${attName} (${as}) destruye a ${blkName} (${bs})`
      : aDie ? `💀 ${blkName} (${bs}) destruye a ${attName} (${as})` : "Nadie cae");
    await Promise.all([aDie ? destroyEl(A, it.atkSide) : null, bDie ? destroyEl(B, di) : null]);
    if (G !== GG) return;
    showView(adjust(post || view, di, acc), logs.last);
    if (!G.skip) { if (aDie) pulse(cemEl(it.atkSide)); if (bDie) pulse(cemEl(di)); }
    await wait(500);
  }
  function adjust(v, di, n) {     // castillo con los golpes directos ya mostrados (el motor aplica el total al final)
    if (!n) return v;
    const players = v.players.slice(), p = Object.assign({}, players[di]);
    p.castle = new Array(Math.max(0, players[di].castle.length - n)); players[di] = p;
    return Object.assign({}, v, { players });
  }
  async function combat(frames, i, plan, startView) {
    const GG = G, di = other(plan.atkSide);
    let cur = startView, acc = 0;
    for (const it of plan.items) {
      if (G !== GG) return i;
      let post = null, deaths = [], parsed = null, first = null, last = null;
      if (it.blk) {
        while (i < frames.length && !(frames[i].kind === "log" && frames[i].text.includes("bloquea a"))) i++;
        if (i >= frames.length) break;
        const f = frames[i++]; first = last = f.logN; post = f.view;
        const m = f.text.match(/\((\d+)\) bloquea a .+ \((\d+)\)$/); if (m) parsed = { bs: +m[1], as: +m[2] };
        while (i < frames.length && frames[i].kind === "log" && frames[i].text.startsWith("☠️")) {
          const d = frames[i++]; deaths.push(d.text.replace(/^☠️ /, "").replace(/ va al cementerio$/, "")); post = d.view; last = d.logN;
        }
      }
      await clash(it, cur, acc, post, deaths, { first, last }, parsed);
      if (post) cur = post; else acc += it.as;
    }
    let dmgFrame = null, wall = null, lastView = cur, lastN = null;
    while (i < frames.length && frames[i].kind === "log") {
      const t = frames[i].text;
      if (/^🧱/.test(t) && !wall) wall = frames[i];
      else if (/^💥/.test(t) && !dmgFrame) dmgFrame = frames[i];
      else if (/^🛡️/.test(t) && t.includes("no recibe")) dmgFrame = frames[i];
      else break;
      lastView = frames[i].view; lastN = frames[i].logN; i++;
    }
    if (wall) { tickerSet(wall.text); }
    showView(lastView, lastN);
    if (dmgFrame && /^💥/.test(dmgFrame.text)) {
      const n = +(dmgFrame.text.match(/bota (\d+)/) || [0, 0])[1];
      if (fxOn()) {
        SFX.play("castle"); SFX.vibrate(di === 0 ? 120 : 0);
        const c = castleEl(di); if (c) { c.classList.add("hit"); shake(c); if (!acc) floatText(`−${n}`, c, "dmg"); }
      }
      await wait(800);
    } else if (dmgFrame) { tickerSet("🛡️ Sin daño al castillo"); await wait(600); }
    return i;
  }

  /* Reproduce, con pausas, lo que hizo el motor en una llamada. */
  async function playFrames(frames, baseView) {
    const GG = G; let i = 0;
    if (G.plan && G.plan.begin) i = await combat(frames, 0, G.plan, baseView);
    while (i < frames.length) {
      if (G !== GG) return;
      const f = frames[i++], v = f.view, pv = G.view || baseView;
      if (f.kind === "final") { showView(v, f.logN); break; }
      if (f.kind === "draw") {
        showView(v, f.logN);
        if (fxOn()) { SFX.play("draw"); fxDraw(f.pi, pv, v); }
        await wait(480); continue;
      }
      const t = f.text; tickerSet(/^──/.test(t) ? `🔔 Turno ${v.turn} · ${f.who === 0 ? "Tú" : "Rival"}` : t);
      if (/^──/.test(t)) {
        showView(v, f.logN);
        await banner(f.who === 0 ? "Tu turno" : "Turno del rival", `Turno ${v.turn}`);
        await wait(250);
      } else if (/ equipa /.test(t)) {
        showView(v, f.logN);
        const m = t.match(/ equipa (.+?) a (.+)$/), tgt = m && findAllyByName(v, m[2]);
        if (tgt && fxOn()) { SFX.play("play"); glowAt(boardEl(tgt.a.inst.iid), "#7fd0ff"); }
        await wait(1300);
      } else if (/ levanta el tótem /.test(t)) {
        showView(v, f.logN); SFX.play("play"); await wait(1300);
      } else if (/ baja un oro/.test(t)) {
        showView(v, f.logN);
        if (fxOn()) { SFX.play("gold"); fxGold(f.who, pv); }
        await wait(1300);
      } else if (/ usa /.test(t)) {
        showView(v, f.logN);
        const m = t.match(/^(\S+) .+ usa (.+)$/);
        if (fxOn()) { SFX.play("talisman"); await bigFlash(m ? m[1] : "✨", m ? m[2] : ""); }
        await wait(700);
      } else if (/ invoca a /.test(t)) {
        showView(v, f.logN);
        if (fxOn()) { SFX.play("play"); fxSummon(f.who, pv, v); }
        await wait(1300);
      } else if (/ ataca con /.test(t)) {
        const mine = f.who === 0, n = v.attack ? v.attack.attackers.length : 1;
        tickerSet(mine ? `⚔️ ¡Atacas con ${n} aliado${n > 1 ? "s" : ""}!` : "⚔️ ¡El rival va a atacar!");
        showView(v, f.logN);
        if (fxOn()) { SFX.play("alert"); if (!mine) banner("⚔️ ¡El rival va a atacar!"); }
        await wait(mine ? 900 : 1500);
        if (G.plan && !G.plan.begin && G.plan.items.length) i = await combat(frames, i, G.plan, v);
      } else if (/^☠️/.test(t)) {
        const name = t.replace(/^☠️ /, "").replace(/ va al cementerio$/, ""), hit = findAllyByName(pv, name);
        if (hit && fxOn()) await destroyEl(boardEl(hit.a.inst.iid), hit.pi);
        showView(v, f.logN);
        if (hit && fxOn()) pulse(cemEl(hit.pi));
        await wait(600);
      } else if (/^💥/.test(t)) {
        showView(v, f.logN);
        const n = +(t.match(/bota (\d+)/) || [0, 0])[1], pi = f.who;
        if (fxOn() && pi != null) {
          SFX.play("castle"); SFX.vibrate(pi === 0 ? 120 : 0);
          const c = castleEl(pi); if (c) { c.classList.add("hit"); shake(c); floatText(`−${n}`, c, "dmg"); }
        }
        await wait(1100);
      } else if (/^💚/.test(t)) {
        showView(v, f.logN);
        if (fxOn()) { SFX.play("heal"); floatText("💚", castleEl(f.who), "heal"); }
        await wait(900);
      } else if (/^🕯️/.test(t)) {
        showView(v, f.logN); SFX.play("talisman"); await wait(900);
      } else if (/^🗑️/.test(t)) {
        showView(v, f.logN); await wait(700);
      } else if (/^🏁/.test(t)) {
        showView(v, f.logN); await wait(800);
      } else { showView(v, f.logN); await wait(700); }
    }
  }
  function fxDraw(pi, pv, v) {
    const src = castleEl(pi); if (!src) return;
    const sr = rel(src);
    if (pi === 0) {
      const had = new Set(pv.players[0].hand.map(x => x.iid));
      for (const inst of v.players[0].hand) {
        if (had.has(inst.iid)) continue;
        const el = document.querySelector(`#view .hc[data-iid="${inst.iid}"]`); if (!el) continue;
        const r = rel(el), end = getComputedStyle(el).transform;
        anim(el, [{ transform: `translate(${sr.cx - r.cx}px,${sr.cy - r.cy}px) scale(.3) rotate(-25deg)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: end === "none" ? "none" : end, opacity: 1 }], { duration: 550 });
      }
    } else {
      const el = document.querySelector("#strip-foe .backs i:last-child"); if (!el) return;
      const r = rel(el);
      anim(el, [{ transform: `translate(${sr.cx - r.cx}px,0) scale(.4)`, opacity: 0 }, { transform: "translate(0,0) scale(1)", opacity: 1 }], { duration: 450 });
    }
  }
  function fxGold(pi, pv) {
    const strip = document.querySelector(pi === 0 ? "#strip-me .coins" : "#strip-foe .coins"); if (!strip) return;
    const coins = strip.querySelectorAll(".coin"), tgt = coins[coins.length - 1] || strip, tr = rel(tgt);
    const a = $("#app").getBoundingClientRect(), from = pi === 0 ? { x: a.width / 2, y: a.height - 80 } : { x: a.width * .6, y: 40 };
    const e = spawn("coinfx", "🪙", from.x, from.y);
    anim(e, [{ transform: "scale(.6) rotate(0)", opacity: 0 }, { transform: "scale(1.4) rotate(120deg)", opacity: 1, offset: .25 },
      { transform: `translate(${tr.cx - from.x}px,${tr.cy - from.y}px) scale(.8) rotate(360deg)`, opacity: 1, offset: .9 },
      { transform: `translate(${tr.cx - from.x}px,${tr.cy - from.y}px) scale(.5)`, opacity: 0 }], { duration: 900, easing: "ease-in-out" }).then(() => e.remove());
    pulse(tgt);
  }
  function fxSummon(pi, pv, v) {
    const had = new Set(pv.players[pi].allies.map(a => a.inst.iid));
    for (const a of v.players[pi].allies) {
      if (had.has(a.inst.iid)) continue;
      const el = boardEl(a.inst.iid); if (!el) continue;
      const r = rel(el), ap = $("#app").getBoundingClientRect();
      const sy = pi === 0 ? ap.height - 90 : 30, sx = ap.width / 2;
      anim(el, [{ transform: `translate(${sx - r.cx}px,${sy - r.cy}px) scale(.6)`, opacity: 0 }, { transform: "translate(0,-12px) scale(1.18)", opacity: 1, offset: .6 },
        { transform: "translate(0,3px) scale(.96)", offset: .8 }, { transform: "translate(0,0) scale(1)", opacity: 1 }], { duration: 750, easing: "ease-out" });
      glowAt(el, "#ffd24a");
    }
  }

  async function runBurst(fn, opts = {}) {
    const GG = G, g = G.g, frames = [];
    G.own = !!opts.own; G.skip = false; G.plan = opts.plan || null;
    const oldSum = $("#summary"); if (oldSum) oldSum.remove();
    const baseView = snap(g), L0 = g.log.length, hooked = [];
    g.log.push = function (...a) { const r = Array.prototype.push.apply(this, a); frames.push({ kind: "log", text: a[0].text, who: a[0].who, view: snap(g), logN: g.log.length }); return r; };
    g.players.forEach((p, pi) => { p.hand.push = function (...a) { const r = Array.prototype.push.apply(this, a); frames.push({ kind: "draw", pi, view: snap(g), logN: g.log.length }); return r; }; hooked.push(p.hand); });
    let res;
    try { res = fn(); } finally { delete g.log.push; hooked.forEach(x => { delete x.push; }); }
    frames.push({ kind: "final", view: snap(g), logN: g.log.length });
    G.busy = true; G.mode = "ai"; G.view = baseView; G.logShown = L0; G.sheetShown = false;
    renderGame();
    try { await playFrames(frames, baseView); } catch (e) { console.error(e); }
    if (G !== GG) return;
    const own = G.own;
    G.view = null; G.busy = false; G.skip = false; G.own = false; G.plan = null; G.logShown = null; G.skipFns.clear();
    if (own && res && res.ok === false && res.reason) toast(res.reason);
    afterBurst(res);
  }
  function afterBurst(res) {
    const g = G.g;
    G.sel.clear(); G.pending = null;
    if (g.phase === "over") { G.mode = "over"; renderGame(); return showEnd(); }
    if (g.phase === "block" && g.active === 1) { G.mode = "block"; G.blocks = {}; }
    else G.mode = "main";
    setTicker(); renderGame();
    if (G.rivalStart != null && g.active === 0 && g.phase === "main") {
      const s = summarizeRival(G.rivalStart); G.rivalStart = null;
      if (s) showSummary(s);
    }
  }

  /* ----- historial ----- */
  function fmtEntry(e) {
    if (/^──/.test(e.text)) return { icon: "🔔", text: `Turno ${e.turn} · ${e.who === 0 ? "Tú" : "Rival"}`, head: true };
    const m = e.text.match(EM);
    return { icon: m ? m[1] : "•", text: m ? e.text.slice(m[0].length) : e.text, head: false };
  }
  const logCls = e => e.who === 0 ? "w0" : e.who === 1 ? "w1" : "wn";
  function histStrip() {
    const log = G.g.log, upto = G.logShown != null ? G.logShown : log.length;
    const last = log.slice(Math.max(0, upto - 3), upto);
    const shown = last.length < 3 ? Array(3 - last.length).fill(null).concat(last) : last;
    return h("div", { class: "hist", id: "hist" }, shown.map((e, i) => {
      if (!e) return h("div", { class: "hl empty" }, "·");
      const f = fmtEntry(e);
      return h("div", { class: `hl ${logCls(e)}${i === 2 ? " new" : ""}${f.head ? " head" : ""}` }, h("span", { class: "hi" }, f.icon), h("span", { class: "ht" }, f.text));
    }));
  }
  function openLog() {
    const g = G.g, upto = G.logShown != null ? G.logShown : g.log.length;
    const list = h("div", { class: "lf-list" });
    let grp = null;
    g.log.slice(0, upto).forEach(e => {
      const f = fmtEntry(e);
      if (f.head || !grp) {
        grp = h("div", { class: "lf-group" }, h("div", { class: "lf-head " + logCls(e) }, f.head ? f.text : "Inicio")); list.append(grp);
        if (f.head) return;
      }
      grp.append(h("div", { class: "lf-row " + logCls(e) }, h("span", { class: "hi" }, f.icon), h("span", { class: "lt" }, f.text)));
    });
    const ov = openOverlay(h("div", { class: "logfull" },
      h("div", { class: "row lf-top" }, h("h3", { class: "grow" }, "📜 Registro de la partida"),
        h("button", { class: "btn ghost sm", onclick: () => openOverlay(h("div", { class: "sheet" }, h("h3", null, "Cómo se juega"), rulesList()), "bottom") }, "❓ Reglas"),
        h("button", { class: "btn gold sm", id: "btn-close-log", onclick: () => ov.remove() }, "Cerrar")),
      h("div", { class: "lf-legend" }, h("span", { class: "w0" }, "● Tú"), h("span", { class: "w1" }, "● Rival")), list));
    ov.style.padding = "0"; ov.dataset.sticky = "1";
    setTimeout(() => { list.scrollTop = list.scrollHeight; }, 30);
  }
  function summarizeRival(start) {
    const log = G.g.log;
    let s = -1;
    for (let k = start; k < log.length; k++) if (/^──/.test(log[k].text) && log[k].who === 1) { s = k; break; }
    if (s < 0) return null;
    let e = log.length;
    for (let k = s + 1; k < log.length; k++) if (/^──/.test(log[k].text) && log[k].who === 0) { e = k; break; }
    const L = log.slice(s + 1, e);
    let gold = 0, atk = 0, dmg = 0; const summ = [], uses = [], eq = [], blocks = [], dead = new Set();
    for (const x of L) {
      const t = x.text; let m;
      if (/ baja un oro/.test(t)) gold++;
      else if ((m = t.match(/ invoca a (.+)$/))) summ.push(m[1]);
      else if ((m = t.match(/ equipa (.+?) a (.+)$/))) eq.push(`${m[1]} a ${m[2]}`);
      else if (/ usa /.test(t) && x.who === 1) uses.push(t.replace(/^.+ usa /, ""));
      else if ((m = t.match(/ ataca con (.+)$/)) && x.who === 1) atk = m[1].split(", ").length;
      else if ((m = t.match(/^🛡️ (.+) \(\d+\) bloquea a (.+) \(\d+\)$/))) blocks.push({ blk: m[1], att: m[2] });
      else if ((m = t.match(/^☠️ (.+) va al cementerio$/))) dead.add(m[1]);
      else if ((m = t.match(/^💥 .* bota (\d+)/)) && x.who === 0) dmg += +m[1];
    }
    const acts = [];
    if (gold) acts.push(`bajó ${gold} oro${gold > 1 ? "s" : ""}`);
    if (summ.length) acts.push(`invocó a ${summ.join(", ")}`);
    if (uses.length) acts.push(`usó ${uses.join(", ")}`);
    if (eq.length) acts.push(`equipó ${eq.join(", ")}`);
    if (atk) acts.push(`te atacó con ${atk} aliado${atk > 1 ? "s" : ""}`);
    const join = a => a.length > 1 ? a.slice(0, -1).join(", ") + " y " + a[a.length - 1] : a[0];
    let txt = acts.length ? "El rival " + join(acts) : "El rival no hizo nada este turno";
    if (atk) txt += dmg ? `: perdiste ${dmg} carta${dmg > 1 ? "s" : ""} del castillo.` : ": no perdiste cartas del castillo.";
    else if (dmg) txt += `. Perdiste ${dmg} carta${dmg > 1 ? "s" : ""} del castillo.`;
    else txt += ".";
    for (const b of blocks) {
      const a = dead.has(b.att), k = dead.has(b.blk);
      txt += ` Bloqueaste a ${b.att} con ${b.blk}` + (a && k ? ": cayeron los dos." : a ? " y lo destruiste." : k ? `: ${b.blk} cayó.` : ": nadie cayó.");
    }
    return txt;
  }
  function showSummary(txt) {
    const old = $("#summary"); if (old) old.remove();
    const el = h("div", { class: "summary", id: "summary", role: "button" },
      h("div", { class: "sm-t" }, "📋 Turno del rival"), h("div", { class: "sm-x" }, txt), h("div", { class: "sm-h" }, "Toca para cerrar"));
    const close = () => { clearTimeout(el._t); el.classList.add("out"); setTimeout(() => el.remove(), 250); };
    el.addEventListener("click", close);
    el._t = setTimeout(close, 20000);
    $("#app").append(el);
  }

  /* ----- dibujo de la mesa ----- */
  function renderGame(animTicker) {
    const view = $("#view"), v = liveView(), g = G.g;
    const oldHand = view.querySelector(".hand");
    if (oldHand) G.handScroll = oldHand.scrollLeft;
    const mine = v.players[0];
    const live = !G.view;
    const myTurn = live && v.active === 0 && v.phase === "main" && !G.busy;
    const ready = live && G.mode !== "ai" ? E.readyAttackers(g, 0) : [];
    const targets = G.mode === "target" && G.pending ? G.pending.targets : [];
    const attackers = v.phase === "block" && v.attack ? v.attack.attackers : [];

    const allyNode = (pi, a) => {
      const iid = a.inst.iid;
      const s = E.strength(v, pi, a, "base");
      const el = cardEl(a.card, { compact: true, str: s, hideCredit: true, extra: a.sick ? "sick" : "" });
      const cf = el.firstChild;
      if (a.sick) cf.append(h("div", { class: "zz", title: "Cansado: no ataca este turno" }, "💤"));
      if (a.weapons.length) cf.append(h("div", { class: "wp" }, a.weapons.map(w => h("span", null, w.card.emoji))));
      if (E.hasBrotherhood(v, pi, a)) cf.append(h("div", { class: "bro", title: "Hermandad" }, "🤝"));
      el.dataset.iid = iid;
      if (pi === 0 && G.mode === "attack" && ready.includes(iid)) el.classList.add(G.sel.has(iid) ? "sel" : "ready");
      if (pi === 0 && myTurn && G.mode === "main" && ready.includes(iid)) el.classList.add("ready");
      if (targets.includes(iid)) el.classList.add("tgt", pi === 1 ? "enemy" : "own");
      else if (G.mode === "target") el.classList.add("faded");
      if (G.mode === "attack" && pi === 0 && !ready.includes(iid)) el.classList.add("faded");
      if (attackers.includes(iid) && pi === v.active) el.classList.add("atk");
      el.addEventListener("click", () => onAllyTap(pi, a));
      return el;
    };
    const board = pi => {
      const p = v.players[pi];
      const d = h("div", { class: "board " + (pi === 0 ? "my-allies" : "foe-allies") });
      for (let i = 0; i < 6; i++) d.append(p.allies[i] ? allyNode(pi, p.allies[i]) : h("div", { class: "slot" }));
      return d;
    };
    const totems = pi => h("div", { class: "totems" }, v.players[pi].totems.length ? v.players[pi].totems.map(t =>
      h("button", { class: "totem", onclick: () => openCard(t.card) }, `${t.card.emoji} ${t.card.name}`)) : h("span", { class: "totem emptyt" }, "·"));
    const strip = pi => {
      const p = v.players[pi], gl = E.gold(v, pi), total = p.reserve.length + p.totems.filter(t => t.card.effect === "totem_oro").length;
      const coins = h("div", { class: "coins", title: "Oro disponible" }, Array.from({ length: total }, (_, i) => h("span", { class: "coin" + (i < gl ? "" : " used") })));
      if (!total) coins.append(h("span", { class: "muted", style: "font-size:11px" }, "sin oro"));
      const pct = Math.max(0, Math.min(100, p.castle.length / 30 * 100));
      const backs = pi === 1 ? h("div", { class: "backs", title: "Mano del rival" }, Array.from({ length: Math.min(p.hand.length, 8) }, () => h("i"))) : null;
      return h("div", { class: "strip", id: pi === 0 ? "strip-me" : "strip-foe" },
        h("span", { class: "nm" + (v.active === pi ? " active" : "") }, (pi === 0 ? "👤 " : "👹 ") + p.name),
        backs, pi === 1 ? h("span", { title: "Cartas en mano" }, p.hand.length) : null,
        coins,
        h("span", { class: "castle" + (p.castle.length <= 8 ? " low" : ""), title: "Castillo", "data-castle": pi }, "🏰 ", h("b", { class: "castle-n" }, p.castle.length), h("span", { class: "bar" }, h("i", { style: `width:${pct}%` }))),
        h("span", { class: "cem", title: "Cementerio", "data-cem": pi }, "🪦" + p.cem.length));
    };
    const hand = h("div", { class: "hand", id: "hand" });
    const n = mine.hand.length;
    const hw = window.innerHeight < 760 ? 72 : 92, avail = Math.min(view.clientWidth || 390, 480) - 36;
    const gap = n * hw <= avail ? 6 : -Math.min(30, (n * hw - avail) / Math.max(1, n - 1));
    mine.hand.forEach((inst, i) => {
      const chk = live && g.phase === "main" && g.active === 0 ? E.canPlay(g, 0, inst.iid) : { ok: false };
      const mid = (n - 1) / 2, rot = (i - mid) * 3, dy = Math.abs(i - mid) * 2;
      const hc = h("div", { class: `hc ${chk.ok ? "can" : "cant"}`, style: `transform:rotate(${rot}deg) translateY(${dy}px);margin-right:${gap}px`, "data-iid": inst.iid },
        cardEl(inst.card, { compact: true, hideCredit: true }));
      hc.addEventListener("click", () => onHandTap(inst));
      hand.append(hc);
    });

    const turnTxt = g.phase === "over" ? "Fin" : v.active === 0 ? "Tu turno" : "Turno del rival";
    const top = h("div", { class: "g-top" },
      h("button", { class: "btn ghost sm", id: "btn-exit", onclick: exitGame, "aria-label": "Salir" }, "✕"),
      h("div", { class: "turn " + (v.active === 0 ? "me" : "rival"), id: "turn-lbl" }, h("b", null, `Turno ${v.turn}`), h("span", null, turnTxt)),
      h("button", { class: "btn ghost sm", id: "btn-speed", onclick: cycleSpeed, "aria-label": "Velocidad: " + SPEED_NAME[S.speed] }, SPEED_ICON[S.speed] || "▶️"),
      h("button", { class: "btn ghost sm", id: "btn-sound", onclick: toggleSound, "aria-label": "Sonido" }, S.sound === false ? "🔇" : "🔊"),
      h("button", { class: "btn ghost sm", id: "btn-log", onclick: openLog, "aria-label": "Registro" }, "📜"),
      S.admin ? h("button", { class: "btn ghost sm", id: "btn-admin", onclick: openGameAdmin, "aria-label": "Modo pruebas" }, "🛠️") : null);
    const ticker = h("div", { class: "ticker" + (G.mode === "target" || G.mode === "attack" || G.mode === "block" ? " warn" : "") + (animTicker ? " anim" : ""), id: "ticker" }, G.ticker);

    const actions = h("div", { class: "actions" });
    if (G.busy) {
      actions.append(G.own ? h("div", { class: "muted center grow", style: "min-height:50px" }, "") : h("button", { class: "btn ghost", id: "btn-skip", onclick: skipAnim }, "⏩ Saltar"));
    } else if (G.mode === "attack") {
      actions.append(
        h("button", { class: "btn ghost", id: "btn-cancel-attack", onclick: () => { G.mode = "main"; G.sel.clear(); setTicker(); renderGame(); } }, "Cancelar"),
        h("button", { class: "btn ghost", id: "btn-all", onclick: () => { ready.forEach(i => G.sel.add(i)); setTicker(); renderGame(); } }, "Todos"),
        h("button", { class: "btn red", id: "btn-confirm-attack", disabled: !G.sel.size, onclick: confirmAttack }, `⚔️ Atacar (${G.sel.size})`));
    } else if (G.mode === "target") {
      actions.append(h("button", { class: "btn ghost", id: "btn-cancel-target", onclick: () => { G.mode = "main"; G.pending = null; setTicker(); renderGame(); } }, "Cancelar jugada"));
    } else {
      const canAtk = myTurn && ready.length > 0 && G.mode === "main";
      actions.append(
        h("button", { class: "btn red", id: "btn-attack", disabled: !canAtk || G.mode === "block", onclick: startAttackMode }, "⚔️ Atacar"),
        h("button", { class: "btn gold", id: "btn-end", disabled: !myTurn || G.mode !== "main", onclick: endMyTurn }, "Terminar turno"));
    }

    const game = h("div", { class: "game" }, top, histStrip(),
      h("div", { class: "zone enemy" }, strip(1), totems(1), board(1)),
      ticker,
      h("div", { class: "zone me" }, board(0), totems(0), strip(0)),
      hand, actions);
    if (G.mode === "block" && live) { const bs = blockSheet(); if (G.sheetShown) bs.style.animation = "none"; G.sheetShown = true; game.append(bs); }
    else G.sheetShown = false;
    view.replaceChildren(game);
    hand.scrollLeft = G.handScroll;
  }

  /* ----- interacción en la mesa ----- */
  function onHandTap(inst) {
    const g = G.g;
    if (G.busy) return toast("Espera: se está resolviendo la jugada");
    if (G.mode === "block") return;
    const chk = E.canPlay(g, 0, inst.iid), c = inst.card;
    openCard(c, { actions: [{ label: c.type === "oro" ? "Bajar oro" : "Jugar", cls: "gold", disabled: !chk.ok, reason: chk.reason, onClick: () => {
      if (chk.target) { G.mode = "target"; G.pending = { iid: inst.iid, targets: chk.targets, card: c }; setTicker(); renderGame(); }
      else doPlay(inst.iid, null);
    } }] });
  }
  function doPlay(iid, target) {
    G.mode = "main"; G.pending = null; G.sel.clear();
    runBurst(() => E.play(G.g, 0, iid, target), { own: true });
  }
  function allyDetail(pi, a) {
    const v = liveView(), card = a.card, p = v.players[pi];
    const live = [`Fuerza ahora: ${E.strength(v, pi, a, "base")} · atacando ${E.strength(v, pi, a, "atk")} · bloqueando ${E.strength(v, pi, a, "blk")}`];
    if (a.sick) live.push("💤 Cansado: no puede atacar este turno.");
    const eff = [];
    if (E.hasBrotherhood(v, pi, a)) eff.push("🤝 Hermandad: +1 de fuerza");
    for (const w of a.weapons) {
      const [atk, blk, unb] = C.WEAPON[w.card.id] || [0, 0, false], bits = [];
      if (atk) bits.push(`+${atk} al atacar`); if (blk) bits.push(`+${blk} al bloquear`); if (unb) bits.push("imbloqueable");
      eff.push(`${w.card.emoji} ${w.card.name}: ${bits.join(", ")}`);
    }
    if (a.temp > 0) eff.push(`💨 Impulso: +${a.temp} este turno`);
    const war = p.totems.filter(t => t.card.effect === "totem_guerra").length;
    if (war) eff.push(`🚩 Estandarte de Guerra: +${war} al atacar`);
    if (card.abil.includes("guardian")) eff.push("🛡️ Guardián: +2 al bloquear");
    if (E.unblockable(a)) eff.push("👻 Imbloqueable: no se puede bloquear");
    live.push(eff.length ? "✨ Efectos actuales:" : "✨ Sin efectos extra por ahora.");
    live.push(...eff.map(x => "• " + x));
    openCard(card, { str: E.strength(v, pi, a, "base"), live });
  }
  function onAllyTap(pi, a) {
    if (G.busy) return allyDetail(pi, a);
    const iid = a.inst.iid;
    if (G.mode === "target" && G.pending && G.pending.targets.includes(iid)) return doPlay(G.pending.iid, iid);
    if (G.mode === "attack" && pi === 0) {
      if (!E.readyAttackers(G.g, 0).includes(iid)) return allyDetail(pi, a);
      G.sel.has(iid) ? G.sel.delete(iid) : G.sel.add(iid); setTicker(); return renderGame();
    }
    allyDetail(pi, a);
  }
  function startAttackMode() {
    const ready = E.readyAttackers(G.g, 0);
    if (!ready.length) return toast("No tienes aliados listos para atacar");
    G.mode = "attack"; G.sel.clear(); setTicker(); renderGame();
  }
  function confirmAttack() {
    const ids = [...G.sel], g = G.g;
    if (!ids.length) return;
    runBurst(() => {
      const r = E.attack(g, 0, ids);
      if (r.ok && g.phase === "block") { const bl = E.aiBlocks(g, 1); G.plan = buildPlan(g, 0, bl); E.block(g, 1, bl); }
      return r;
    });
  }
  function endMyTurn() {
    const g = G.g;
    G.rivalStart = g.log.length;
    runBurst(() => { E.endTurn(g, 0); return E.aiTurn(g, 1); });
  }
  function confirmBlocks() {
    const g = G.g, blocks = Object.assign({}, G.blocks);
    const plan = Object.assign({ begin: true }, buildPlan(g, 1, blocks));
    runBurst(() => { E.block(g, 0, blocks); return E.aiFinish(g, 1); }, { plan });
  }
  function exitGame() {
    if (G.g.phase === "over") { leaveGame(); return; }
    confirmBox("¿Abandonar la partida?", "Contará como derrota. No pierdes nada: puedes reintentar.", "Abandonar", leaveGame, true);
  }
  function leaveGame() {
    const k = G && G.kind; G = null; UI.screen = k === "practice" ? "practice" : "tower"; closeModal(true);
    const s = $("#summary"); if (s) s.remove(); const f = $("#fx"); if (f) f.replaceChildren();
    render();
  }

  /* ----- modo bloqueo ----- */
  function blockSheet() {
    const g = G.g, A = g.players[1], D = g.players[0];
    const atks = g.attack.attackers.map(id => A.allies.find(a => a.inst.iid === id)).filter(Boolean);
    const sheet = h("div", { class: "sheet block", id: "block-sheet", style: "position:absolute;left:0;right:0;bottom:0;max-height:64%;border-radius:22px 22px 0 0;z-index:20;padding:12px 12px calc(12px + var(--safe-b))" });
    sheet.append(h("h3", null, "🛡️ Elige cómo bloquear"));
    const wall = 2 * D.totems.filter(t => t.card.effect === "totem_muralla").length;
    let dmg = 0;
    const usedBy = {};
    for (const [a, b] of Object.entries(G.blocks)) usedBy[b] = a;
    for (const att of atks) {
      const aid = att.inst.iid, as = E.strength(g, 1, att, "atk"), unb = E.unblockable(att);
      const row = h("div", { class: "brow", "data-atk": aid });
      row.append(h("div", { class: "atkc" }, cardEl(att.card, { compact: true, str: as, hideCredit: true, extra: "atk" }), `⚔️ ${as}`));
      const opts = h("div", { class: "opts" });
      if (unb) opts.append(h("div", { class: "muted", style: "font-size:13px;align-self:center" }, "👻 Imbloqueable: no se puede bloquear."));
      else {
        const none = h("button", { class: "opt none" + (G.blocks[aid] == null ? " pick" : ""), "data-none": aid, onclick: () => { delete G.blocks[aid]; renderGame(); } }, "No bloquear");
        opts.append(none);
        for (const b of D.allies) {
          const bid = b.inst.iid, bs = E.strength(g, 0, b, "blk");
          const taken = usedBy[bid] != null && String(usedBy[bid]) !== String(aid);
          const res = bs > as ? ["win", "Gana"] : bs === as ? ["tie", "Empate"] : ["lose", "Pierde"];
          opts.append(h("button", { class: "opt" + (G.blocks[aid] === bid ? " pick" : "") + (taken ? " used" : ""), "data-blk": bid, "data-for": aid,
            onclick: () => { G.blocks[aid] = bid; for (const k of Object.keys(G.blocks)) if (k !== String(aid) && G.blocks[k] === bid) delete G.blocks[k]; renderGame(); } },
            cardEl(b.card, { compact: true, str: bs, hideCredit: true }), h("span", { class: "res " + res[0] }, `🛡️${bs} ${res[1]}`)));
        }
      }
      row.append(opts); sheet.append(row);
      if (unb || G.blocks[aid] == null) dmg += as;
    }
    const real = Math.max(0, dmg - wall), left = D.castle.length - real;
    sheet.append(h("div", { class: "preview" + (real >= D.castle.length ? " danger" : "") },
      real ? `💥 Recibirás ${real} de daño${wall ? ` (Muralla frena ${Math.min(wall, dmg)})` : ""} · castillo ${D.castle.length} → ${Math.max(0, left)}` : "✅ No recibirás daño"));
    sheet.append(h("button", { class: "btn gold block", id: "btn-confirm-blocks", onclick: confirmBlocks }, "Confirmar bloqueos"));
    return sheet;
  }

  /* ----- fin de la partida y premios ----- */
  function grantReward() {
    if (G.rewarded) return G.rewarded;
    const won = G.g.winner === 0, list = [];
    if (won) {
      if (G.kind === "tower") {
        const r = G.info.reward;
        S.points += r.points; list.push(`⭐ +${r.points} SBT points`);
        if (r.pack) { S.packs[r.pack]++; list.push(r.pack === "epico" ? "🎁 +1 sobre épico" : "🎁 +1 sobre"); }
        if (G.floor === S.floor) { S.floor++; list.push(`🗼 ¡Subes al piso ${S.floor}!`); }
      } else {
        if (S.practice.date !== today()) S.practice = { date: today(), n: 0 };
        if (S.practice.n < PRACTICE_MAX) { S.practice.n++; S.points += PRACTICE_REWARD; list.push(`⭐ +${PRACTICE_REWARD} SBT points (práctica ${S.practice.n}/${PRACTICE_MAX} de hoy)`); }
        else list.push("Hoy ya cobraste los 10 premios de práctica.");
      }
      save();
    }
    G.rewarded = { won, list };
    return G.rewarded;
  }
  function showEnd() {
    const g = G.g, rw = grantReward(), won = rw.won;
    const sm = $("#summary"); if (sm) sm.remove();
    const again = () => { const k = G.kind, f = G.floor; ov.remove(); startGame(k, k === "tower" ? S.floor : f); };
    const card = h("div", { class: "endcard" + (won ? "" : " lose"), id: "end-card" },
      h("div", { class: "big" }, won ? "🏆" : "💀"), h("h1", null, won ? "¡Victoria!" : "Derrota"),
      h("p", { class: "sub", style: "margin:0" }, g.endReason ? g.endReason.charAt(0).toUpperCase() + g.endReason.slice(1) + "." : ""),
      rw.list.length ? h("ul", null, rw.list.map(t => h("li", null, t))) : (won ? null : h("p", { class: "sub", style: "margin:12px 0" }, "No pasa nada. Ajusta tu mazo y vuelve a intentarlo.")),
      h("button", { class: "btn gold", id: "btn-again", onclick: again }, won && G.kind === "tower" ? "⚔️ Siguiente piso" : won ? "Jugar otra vez" : "Reintentar"),
      h("button", { class: "btn ghost", id: "btn-leave", onclick: () => { ov.remove(); leaveGame(); } }, G.kind === "tower" ? "Volver a la Torre" : "Volver"),
      h("button", { class: "btn ghost sm", onclick: () => { ov.style.display = "none"; toast("Toca ✕ para salir"); } }, "Ver la mesa"));
    const ov = openOverlay(card); ov.dataset.sticky = "1";
    SFX.play(won ? "win" : "lose"); confetti(won);
    return ov;
  }

  /* ----- modo pruebas dentro de la partida ----- */
  function openGameAdmin() {
    if (!S.admin || !G) return;
    const g = G.g, ov = openOverlay(null, "bottom");
    const btn = (label, fn) => h("button", { class: "btn ghost block", style: "margin:6px 0", onclick: () => { fn(); } }, label);
    const guard = fn => () => { if (G.busy) return toast("Espera a que termine la animación"); ov.remove(); fn(); };
    ov.replaceChildren(h("div", { class: "sheet" }, h("h3", null, "🛠️ Modo pruebas"), h("p", { class: "sub" }, "Solo para probar. Nada de esto cuenta como juego normal."),
      btn("🏆 Ganar ahora", guard(() => { g.winner = 0; g.phase = "over"; g.endReason = "modo pruebas"; G.mode = "over"; renderGame(); showEnd(); })),
      btn("👀 Ver la mano del rival", () => { ov.remove(); openOverlay(h("div", { class: "sheet" }, h("h3", null, "Mano del rival"),
        h("div", { class: "grid g4" }, g.players[1].hand.map(x => { const el = cardEl(x.card, { compact: true }); el.addEventListener("click", () => openCard(x.card)); return el; })),
        h("button", { class: "btn ghost block", style: "margin-top:10px", onclick: e => e.target.closest(".overlay").remove() }, "Cerrar")), "bottom"); }),
      btn("🪙 +3 oro este turno", guard(() => { g.players[0].goldUsed -= 3; setTicker("🛠️ +3 oro este turno"); renderGame(); })),
      btn("🃏 Robar 1 carta", guard(() => { const p = g.players[0]; if (p.castle.length > 1) p.hand.push(p.castle.shift()); setTicker("🛠️ Robaste 1 carta"); renderGame(); })),
      btn("Cerrar", () => ov.remove())));
  }

  /* ---------------------------------------------------------------- arranque */
  const SCREENS = { welcome: screenWelcome, home: screenHome, tower: screenTower, packs: screenPacks, collection: screenCollection,
    deck: screenDeck, practice: screenPractice, credits: screenCredits, admin: screenAdmin };
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); UI.installEv = e; if (UI.screen === "home") render(); });
  window.__mitos = { get S() { return S; }, get G() { return G; }, E, K, C };   // ayuda para pruebas
  if (!S.welcomed) UI.screen = "welcome";
  if (S.welcomed && !S.deck.length && Object.keys(S.allies).length) autoBuild();
  render();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { /* sin SW: igual funciona */ }));
  }
})();

/* Mitos SBT · interfaz móvil (PWA). JavaScript puro, sin dependencias.
 * Las reglas viven en engine.js; aquí solo se dibuja el estado y se llama a su API. */
(function () {
  "use strict";
  const C = window.SBT_CARDS, E = window.SBT_ENGINE, K = window.SBT_CATALOG;
  const KEY = "mitos_sbt_v1";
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
    packs: { normal: 0, epico: 0 }, practice: { date: "", n: 0 }, welcomed: false });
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
      h("div", { class: "hero" }, h("h1", { class: "logo" }, "MITOS SBT"), h("p", { class: "sub", style: "margin:2px 0 0" }, `¡Hola, ${S.player || "jugador"}!`)),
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
        pk.classList.add("shake"); await fx(450); pk.classList.remove("shake"); pk.classList.add("ripped"); await fx(650);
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
          const flip = () => { if (fc.classList.contains("on")) { openCard(it.card); return; } fc.classList.add("on"); if (it.card.tier === "legendario") sparks(fc); };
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

  /* ---------------------------------------------------------------- Mesa de juego */
  let G = null;
  const other = i => 1 - i;
  function snap(g) {       // foto liviana del estado, para reproducir la jugada de la IA paso a paso
    return { turn: g.turn, active: g.active, phase: g.phase, winner: g.winner, aiLevel: g.aiLevel,
      attack: g.attack ? { attackers: g.attack.attackers.slice() } : null,
      players: g.players.map(p => ({ name: p.name, isAI: p.isAI, castle: new Array(p.castle.length), cem: new Array(p.cem.length),
        hand: p.hand.slice(), reserve: p.reserve.slice(), goldUsed: p.goldUsed, playedGold: p.playedGold, attacked: p.attacked, totems: p.totems.slice(),
        allies: p.allies.map(a => ({ inst: a.inst, card: a.card, sick: a.sick, weapons: a.weapons.slice(), temp: a.temp })) })) };
  }
  function startGame(kind, floor) {
    const chk = deckCheck();
    if (!chk.ok) { toast("Tu mazo no está listo: " + chk.errors[0]); return go("deck"); }
    const td = E.towerDeck(floor, K.offlineAlly, kind === "practice" ? Math.floor(Math.random() * 1e9) : undefined);
    const info = td.info;
    const g = E.newGame(chk.deck, td.deck, { names: [S.player || "Tú", info.boss ? "Jefe" : "Rival"], ai: [false, true], aiLevel: [1, info.aiLevel] });
    G = { g, kind, floor, info, mode: "main", sel: new Set(), pending: null, blocks: {}, view: null, busy: false, ticker: "", seen: new Set(), rewarded: null, handScroll: 0 };
    UI.screen = "game"; closeModal(true); render();
    renderGame();
    if (g.active === 1) { runBurst(() => E.aiTurn(g, 1)); } else setTicker();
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
  /* Ejecuta acciones del motor (IA) registrando una foto por cada línea del registro y luego las reproduce con pausas. */
  async function runBurst(fn) {
    const g = G.g, frames = [];
    g.log.push = function (...a) { const r = Array.prototype.push.apply(this, a); frames.push({ text: a[0].text, view: snap(g) }); return r; };
    let res;
    try { res = fn(); } finally { delete g.log.push; }
    G.busy = true; G.mode = "ai";
    for (const f of frames) {
      G.view = f.view; G.ticker = f.text; renderGame(true);
      await sleep(/^──/.test(f.text) ? 350 : AI_PAUSE);
    }
    G.view = null; G.busy = false;
    afterBurst(res);
  }
  function afterBurst(res) {
    const g = G.g;
    G.sel.clear(); G.pending = null;
    if (g.phase === "over") { G.mode = "over"; renderGame(); return showEnd(); }
    if (g.phase === "block" && g.active === 1) { G.mode = "block"; G.blocks = {}; }
    else G.mode = "main";
    setTicker(); renderGame();
  }

  function renderGame(animTicker) {
    const view = $("#view"), v = liveView(), g = G.g;
    const oldHand = view.querySelector(".hand");
    if (oldHand) G.handScroll = oldHand.scrollLeft;
    const mine = v.players[0], foe = v.players[1];
    const myTurn = v.active === 0 && v.phase === "main" && !G.busy;
    const live = !G.view;
    const ready = live && G.mode !== "ai" ? E.readyAttackers(g, 0) : [];
    const targets = G.mode === "target" && G.pending ? G.pending.targets : [];
    const attackers = v.phase === "block" && v.attack ? v.attack.attackers : [];
    const newSeen = new Set();

    const allyNode = (pi, a) => {
      const iid = a.inst.iid, isNew = !G.seen.has(iid); newSeen.add(iid);
      const s = E.strength(v, pi, a, "base");
      const el = cardEl(a.card, { compact: true, str: s, hideCredit: true, extra: (a.sick ? "sick " : "") + (isNew ? "enter " : "") });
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
    const totems = pi => h("div", { class: "totems" }, v.players[pi].totems.length ? v.players[pi].totems.map(t => {
      const el = h("button", { class: "totem", onclick: () => openCard(t.card) }, `${t.card.emoji} ${t.card.name}`); return el;
    }) : h("span", { class: "totem emptyt" }, "·"));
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
        h("span", { class: "castle" + (p.castle.length <= 8 ? " low" : ""), title: "Castillo" }, "🏰 ", h("b", { class: "castle-n" }, p.castle.length), h("span", { class: "bar" }, h("i", { style: `width:${pct}%` }))),
        h("span", { title: "Cementerio" }, "🪦" + p.cem.length));
    };
    const hand = h("div", { class: "hand", id: "hand" });
    const n = mine.hand.length;
    const hw = window.innerHeight < 760 ? 72 : 92, avail = Math.min(view.clientWidth || 390, 480) - 36;
    const gap = n * hw <= avail ? 6 : -Math.min(30, (n * hw - avail) / Math.max(1, n - 1));
    mine.hand.forEach((inst, i) => {
      const chk = live && g.phase === "main" && g.active === 0 ? E.canPlay(g, 0, inst.iid) : { ok: false };
      const isNew = !G.seen.has(inst.iid); newSeen.add(inst.iid);
      const mid = (n - 1) / 2, rot = (i - mid) * 3, dy = Math.abs(i - mid) * 2;
      const hc = h("div", { class: `hc ${chk.ok ? "can" : "cant"}`, style: `transform:rotate(${rot}deg) translateY(${dy}px);margin-right:${gap}px`, "data-iid": inst.iid },
        cardEl(inst.card, { compact: true, hideCredit: true, extra: isNew ? "enter" : "" }));
      hc.addEventListener("click", () => onHandTap(inst));
      hand.append(hc);
    });
    G.seen = newSeen;

    const turnTxt = g.phase === "over" ? "Fin" : v.active === 0 ? "Tu turno" : "Turno del rival";
    const top = h("div", { class: "g-top" },
      h("button", { class: "btn ghost sm", id: "btn-exit", onclick: exitGame, "aria-label": "Salir" }, "✕"),
      h("div", { class: "turn " + (v.active === 0 ? "me" : "rival") }, `Turno ${v.turn} · ${turnTxt}`),
      h("button", { class: "btn ghost sm", id: "btn-rules", onclick: () => openOverlay(h("div", { class: "sheet" }, h("h3", null, "Cómo se juega"), rulesList()), "bottom"), "aria-label": "Reglas" }, "❓"),
      h("button", { class: "btn ghost sm", id: "btn-log", onclick: openLog, "aria-label": "Registro" }, "📜"));
    const ticker = h("div", { class: "ticker" + (G.mode === "target" || G.mode === "attack" || G.mode === "block" ? " warn" : "") + (animTicker ? " anim" : ""), id: "ticker" }, G.ticker);

    // botones
    const actions = h("div", { class: "actions" });
    if (G.mode === "attack") {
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

    const game = h("div", { class: "game" }, top,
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
    if (G.busy && G.view) return toast("Espera: juega el rival");
    if (G.mode === "block") return;
    const chk = E.canPlay(g, 0, inst.iid), c = inst.card;
    openCard(c, { actions: [{ label: c.type === "oro" ? "Bajar oro" : "Jugar", cls: "gold", disabled: !chk.ok, reason: chk.reason, onClick: () => {
      if (chk.target) { G.mode = "target"; G.pending = { iid: inst.iid, targets: chk.targets, card: c }; setTicker(); renderGame(); }
      else doPlay(inst.iid, null);
    } }] });
  }
  function doPlay(iid, target) {
    const r = E.play(G.g, 0, iid, target);
    if (!r.ok) toast(r.reason);
    G.mode = "main"; G.pending = null; G.sel.clear();
    if (G.g.phase === "over") { renderGame(); return showEnd(); }
    setTicker(); renderGame();
  }
  function allyDetail(pi, a) {
    const v = liveView(), card = a.card;
    const live = [`Fuerza ahora: ${E.strength(v, pi, a, "base")} · atacando ${E.strength(v, pi, a, "atk")} · bloqueando ${E.strength(v, pi, a, "blk")}`];
    if (a.sick) live.push("💤 Cansado: no puede atacar este turno.");
    if (E.hasBrotherhood(v, pi, a)) live.push("🤝 Hermandad activa (+1).");
    if (E.unblockable(a)) live.push("👻 No se puede bloquear.");
    if (a.weapons.length) live.push("Armas: " + a.weapons.map(w => `${w.card.emoji} ${w.card.name}`).join(", "));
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
    runBurst(() => { const r = E.attack(g, 0, ids); if (r.ok && g.phase === "block") E.block(g, 1, E.aiBlocks(g, 1)); return r; });
  }
  function endMyTurn() {
    const g = G.g;
    runBurst(() => { E.endTurn(g, 0); return E.aiTurn(g, 1); });
  }
  function confirmBlocks() {
    const g = G.g, blocks = Object.assign({}, G.blocks);
    runBurst(() => { E.block(g, 0, blocks); return E.aiFinish(g, 1); });
  }
  function exitGame() {
    if (G.g.phase === "over") { leaveGame(); return; }
    confirmBox("¿Abandonar la partida?", "Contará como derrota. No pierdes nada: puedes reintentar.", "Abandonar", leaveGame, true);
  }
  function leaveGame() { const k = G && G.kind; G = null; UI.screen = k === "practice" ? "practice" : "tower"; closeModal(true); render(); }
  function openLog() {
    const g = G.g, list = h("div");
    for (const l of g.log) list.append(h("div", { class: "logline " + (/^──/.test(l.text) ? "head" : "l" + (l.who === 0 ? 0 : 1)) }, l.text));
    const ov = openOverlay(h("div", { class: "sheet", style: "max-height:78dvh" }, h("div", { class: "row" }, h("h3", { class: "grow" }, "📜 Registro de jugadas"),
      h("button", { class: "btn ghost sm", onclick: () => ov.remove() }, "Cerrar")), list), "bottom");
    const sh = ov.firstChild; sh.scrollTop = sh.scrollHeight;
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
    const again = () => { const k = G.kind, f = G.floor; ov.remove(); startGame(k, k === "tower" ? S.floor : f); };
    const card = h("div", { class: "endcard" + (won ? "" : " lose"), id: "end-card" },
      h("div", { class: "big" }, won ? "🏆" : "💀"), h("h1", null, won ? "¡Victoria!" : "Derrota"),
      h("p", { class: "sub", style: "margin:0" }, g.endReason ? g.endReason.charAt(0).toUpperCase() + g.endReason.slice(1) + "." : ""),
      rw.list.length ? h("ul", null, rw.list.map(t => h("li", null, t))) : (won ? null : h("p", { class: "sub", style: "margin:12px 0" }, "No pasa nada. Ajusta tu mazo y vuelve a intentarlo.")),
      h("button", { class: "btn gold", id: "btn-again", onclick: again }, won && G.kind === "tower" ? "⚔️ Siguiente piso" : won ? "Jugar otra vez" : "Reintentar"),
      h("button", { class: "btn ghost", id: "btn-leave", onclick: () => { ov.remove(); leaveGame(); } }, G.kind === "tower" ? "Volver a la Torre" : "Volver"),
      h("button", { class: "btn ghost sm", onclick: () => { ov.style.display = "none"; ov.dataset.hidden = 1; toast("Toca ✕ para salir"); } }, "Ver la mesa"));
    const ov = openOverlay(card); ov.dataset.sticky = "1";
    if (won && !RM) sparks(card);
    return ov;
  }

  /* ---------------------------------------------------------------- arranque */
  const SCREENS = { welcome: screenWelcome, home: screenHome, tower: screenTower, packs: screenPacks, collection: screenCollection,
    deck: screenDeck, practice: screenPractice, credits: screenCredits };
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); UI.installEv = e; if (UI.screen === "home") render(); });
  window.__mitos = { get S() { return S; }, get G() { return G; }, E, K, C };   // ayuda para pruebas
  if (!S.welcomed) UI.screen = "welcome";
  if (S.welcomed && !S.deck.length && Object.keys(S.allies).length) autoBuild();
  render();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { /* sin SW: igual funciona */ }));
  }
})();

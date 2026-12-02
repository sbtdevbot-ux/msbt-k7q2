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
    packs: { normal: 0, epico: 0 }, practice: { date: "", n: 0 }, welcomed: false, sound: true, vib: true, speed: "normal", admin: false });
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return DEF();
      const o = JSON.parse(raw), d = DEF();
      // al cargar: las cartas de LoL y Cosmere toman imagen, splash y crédito actuales del catálogo
      for (const a of Object.values(o.allies || {})) {
        if (a && (a.source === "lol" || a.source === "cosmere") && K.byId[a.id]) { const c = K.byId[a.id]; a.image = c.image; a.splash = c.splash || null; a.credit = c.credit; }
      }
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
    const cls = ["card", "t-" + card.tier, isAlly ? "ally src-" + card.source : "obj t-" + card.type, opts.compact ? "compact" : "", opts.big ? "big" : "", opts.extra || ""];
    const el = h("div", { class: cls.join(" ") });
    const frame = h("div", { class: "cf" });
    const art = h("div", { class: "art" });
    if (isAlly) {
      art.append(h("span", { class: "fb" }, (C.SOURCES[card.source] || {}).emoji || "🃏"));
      if (card.image) art.append(imgFor(card));
    } else {
      art.append(h("span", { class: "fb" }, card.emoji));
      if (card.image) art.append(imgFor(card));
    }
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
      if (card.credit && !opts.hideCredit) info.append(h("div", { class: "credit" }, card.credit));
    }
    frame.append(info, h("div", { class: "sheen" }));
    if (!opts.compact && (card.tier === "epico" || card.tier === "legendario")) frame.append(h("div", { class: "holo" }, h("i")));
    if (opts.count > 1) frame.append(h("div", { class: "cnt" }, "×" + opts.count));
    el.append(frame);
    return el;
  }

  /* ---------------------------------------------------------------- modales */
  const modalRoot = () => $("#modal");
  /* ---------------------------------------------------------------- inclinación 3D y brillo holográfico */
  function attachTilt(el, strong) {
    if (RM) return;
    const max = strong ? 16 : 9;
    let raf = 0, nx = .5, ny = .5, active = false;
    const apply = () => {
      raf = 0;
      el.style.transform = active ? `perspective(650px) rotateX(${((.5 - ny) * max).toFixed(2)}deg) rotateY(${((nx - .5) * max).toFixed(2)}deg) scale(${strong ? 1.03 : 1.04})` : "";
      el.style.setProperty("--mx", nx.toFixed(3)); el.style.setProperty("--my", ny.toFixed(3));
    };
    const move = e => { const r = el.getBoundingClientRect(); nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); active = true; if (!raf) raf = requestAnimationFrame(apply); };
    const end = () => { active = false; nx = ny = .5; el.style.removeProperty("--mx"); el.style.removeProperty("--my"); if (!raf) raf = requestAnimationFrame(apply); };
    el.addEventListener("pointerdown", move); el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("pointerleave", end);
    el.classList.add("tilty");
  }
  (function gyro() {        // giroscopio solo donde no pide permiso (Android); en iOS queda el dedo
    if (RM || !window.DeviceOrientationEvent || typeof DeviceOrientationEvent.requestPermission === "function") return;
    let raf = 0, gx = .5, gy = .5;
    window.addEventListener("deviceorientation", e => {
      if (e.gamma == null) return;
      gx = .5 + Math.max(-.5, Math.min(.5, e.gamma / 60)); gy = .5 + Math.max(-.5, Math.min(.5, (e.beta - 45) / 60));
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; const r = document.documentElement.style; r.setProperty("--gx", gx.toFixed(3)); r.setProperty("--gy", gy.toFixed(3)); });
    }, { passive: true });
  })();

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
    const big = cardEl(card, { big: true, str: o.str });
    ov = openOverlay(h("div", { class: "zoom" }, h("div", { class: "bigcard" }, big), d, reason, acts));
    if (card.splash) {      // fondo difuminado con el splash horizontal
      const bg = h("div", { class: "ov-bg" }); bg.style.backgroundImage = `url("${card.splash}")`;
      ov.prepend(bg);
    }
    attachTilt(big, true);
    return ov;
  }

  /* ---------------------------------------------------------------- navegación */
  const UI = { screen: "home", f: { src: null, tier: null, type: null }, df: { src: null, tier: null, type: null }, deckTab: "deck", practiceFloor: 1, installEv: null };
  const TABS = [["home", "🏠", "Inicio"], ["tower", "🗼", "Torre"], ["packs", "🎁", "Sobres"], ["collection", "🃏", "Colección"], ["deck", "🛠️", "Mazo"]];
  function go(screen) {
    const from = TABS.findIndex(t => t[0] === UI.screen), to = TABS.findIndex(t => t[0] === screen);
    UI.dir = to >= from || to < 0 || from < 0 ? 1 : -1; UI.anim = true;
    UI.screen = screen; render(); $("#view").scrollTop = 0;
  }
  function renderNav() {
    const nav = $("#nav");
    const hide = UI.screen === "game" || UI.screen === "welcome";
    nav.classList.toggle("hidden", hide);
    if (!nav.firstChild) {
      nav.append(h("i", { class: "nav-ind" }));
      TABS.forEach(([id, ic, lab]) => nav.append(h("button", { "data-tab": id, onclick: () => { if (UI.screen !== id) go(id); }, "aria-label": lab }, h("span", { class: "ic" }, ic), lab)));
    }
    const idx = TABS.findIndex(t => t[0] === UI.screen);
    nav.querySelectorAll("button").forEach((b, i) => {
      b.classList.toggle("on", i === idx);
      let dot = b.querySelector(".dot"); const n = S.packs.normal + S.packs.epico;
      if (b.dataset.tab === "packs" && n > 0) { if (!dot) { dot = h("span", { class: "dot" }); b.append(dot); } dot.textContent = n; } else if (dot) dot.remove();
    });
    const ind = nav.querySelector(".nav-ind");
    ind.style.opacity = idx < 0 ? 0 : 1;
    if (idx >= 0) ind.style.transform = `translateX(${idx * 100}%)`;
  }
  function render() {
    const view = $("#view");
    view.classList.toggle("game-view", UI.screen === "game");
    renderNav();
    const dust = $("#dust"); if (dust) dust.style.display = UI.screen === "game" ? "none" : "";
    if (UI.screen === "game") return;      // la mesa se dibuja sola
    if (!S.welcomed) UI.screen = "welcome";
    const fn = SCREENS[UI.screen] || SCREENS.home;
    const root = fn();
    view.replaceChildren(root);
    if (UI.anim && !RM) {
      root.classList.add("screen-in"); root.style.setProperty("--dir", UI.dir || 1);
      [...root.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 9)));
    }
    UI.anim = false;
    runCounters(root);
    renderNav();
  }
  /* contadores que suben animados cuando cambian */
  const shown = {};
  function runCounters(root) {
    root.querySelectorAll("[data-count]").forEach(el => {
      const key = el.dataset.count, to = Number(el.dataset.value), pre = el.dataset.pre || "", from = shown[key] != null ? shown[key] : 0;
      shown[key] = to;
      if (RM || from === to) { el.textContent = pre + fmt(to); return; }
      const t0 = performance.now(), dur = Math.min(1100, 400 + Math.abs(to - from) * 8);
      el.textContent = pre + fmt(from);
      const step = now => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = pre + fmt(Math.round(from + (to - from) * e));
        if (k < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------------------------------------------------------------- Bienvenida */
  function screenWelcome() {
    const input = h("input", { type: "text", id: "player-name", maxlength: "16", placeholder: "Tu nombre de jugador", autocomplete: "off", value: S.player || "" });
    return h("div", { class: "center", style: "padding-top:7vh" },
      h("h1", { class: "logo img" }, h("img", { src: "art/logo.webp", alt: "Mitos SBT" })),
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
      h("div", { class: "hero" }, h("h1", { class: "logo img", id: "logo", onclick: logoTap }, h("img", { src: "art/logo.webp", alt: "Mitos SBT", draggable: "false" })), h("p", { class: "sub", style: "margin:2px 0 0" }, `¡Hola, ${S.player || "jugador"}!`)),
      h("div", { class: "stats" },
        h("div", { class: "stat" }, h("b", { "data-count": "points", "data-value": S.points, "data-pre": "⭐ " }, "⭐ " + fmt(S.points)), h("span", null, "SBT points")),
        h("div", { class: "stat" }, h("b", { "data-count": "floor", "data-value": S.floor, "data-pre": "🗼 " }, "🗼 " + S.floor), h("span", null, "Piso de la Torre")),
        h("div", { class: "stat" }, h("b", { "data-count": "packs", "data-value": packs, "data-pre": "🎁 " }, "🎁 " + packs), h("span", null, "Sobres sin abrir"))),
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
        h("div", { class: "row", style: "margin-top:8px" }, h("span", { class: "grow", style: "font-weight:800;font-size:14px" }, "Vibración", h("small", { style: "display:block;font-weight:600;opacity:.65;font-size:11px" }, navigator.vibrate ? "Al rasgar sobres y en el combate" : "Puede no funcionar en todos los iPhone")),
          h("button", { class: "chip" + (S.vib === false ? "" : " on"), id: "home-vib", onclick: () => { S.vib = S.vib === false; save(); render(); haptic("medium"); } }, S.vib === false ? "Sin vibración" : "📳 Vibración")),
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
  async function resolveAllies(tiers) {      // en tandas, para no pedir decenas de veces a AniList a la vez
    const out = new Array(tiers.length); let next = 0;
    const worker = async () => { while (next < tiers.length) { const i = next++; out[i] = await resolveAlly(tiers[i]); } };
    await Promise.all(Array.from({ length: Math.min(6, tiers.length) }, worker));
    return out;
  }

  function screenPacks() {
    const box = (kind, cls, icon) => {
      const P = E.PACKS[kind], n = S.packs[kind];
      const openBtns = [1, 5, 10].filter(k => n >= k && (k === 1 || n > k - 0)).map(k => h("button", { class: "btn gold sm", id: k === 1 ? "open-" + kind : `open${k}-${kind}`, onclick: () => openPack(kind, k) }, `Abrir ${k}`));
      if (n > 1) openBtns.push(h("button", { class: "btn gold sm", id: "openall-" + kind, onclick: () => openPack(kind, n) }, `Abrir todos (${n})`));
      if (n < 1) openBtns.push(h("button", { class: "btn gold sm", id: "open-" + kind, disabled: true }, "Abrir 1"));
      const buy = k => h("button", { class: "btn sm", id: k === 1 ? "buy-" + kind : `buy${k}-${kind}`, disabled: S.points < P.price * k, onclick: () => buyPack(kind, k) }, `Comprar ${k} · ⭐${fmt(P.price * k)}`);
      return h("div", { class: "panel packbox" },
        h("div", { class: "pack art " + cls, style: `background-image:url("${cls.includes("epic") ? PACK_ART.epic : PACK_ART.normal}")` }),
        h("div", { class: "grow" },
          h("h3", null, `${P.name} `, h("span", { class: "muted", style: "font-size:13px" }, `(${n} sin abrir)`)),
          h("p", { class: "sub", style: "margin:2px 0 8px;font-size:13px" }, `${P.allies} aliados + ${P.objects} objeto${P.objects > 1 ? "s" : ""}` + (P.guarantee ? ". Al menos un épico." : ".")),
          h("div", { class: "row", style: "flex-wrap:wrap;gap:6px" }, openBtns),
          h("div", { class: "row", style: "flex-wrap:wrap;gap:6px;margin-top:6px" }, buy(1), buy(5))));
    };
    return h("div", null, h("h1", { class: "title" }, "🎁 Sobres"),
      h("p", { class: "sub" }, `Tienes ⭐ ${fmt(S.points)} SBT points. Si te sale un aliado repetido, se convierte en puntos.`),
      box("normal", "", "🎴"), box("epico", "epic", "👑"),
      h("div", { class: "legal" }, "Repetidas: común ⭐10 · raro ⭐25 · épico ⭐60 · legendario ⭐150."));
  }
  function buyPack(kind, k = 1) {
    const P = E.PACKS[kind];
    if (S.points < P.price * k) return toast("Te faltan puntos");
    S.points -= P.price * k; S.packs[kind] += k; save(); toast(`Compraste ${k} ${P.name}${k > 1 ? "s" : ""}`); render();
  }
  async function openPack(kind, count = 1) {
    count = Math.min(count, S.packs[kind]);
    if (count < 1) return;
    const ov = openOverlay(h("div", { class: "sheet center", style: "max-width:300px" }, h("div", { class: "spinner" }, ""), h("p", null, count > 1 ? `Abriendo ${count} sobres…` : "Abriendo sobre…")));
    ov.dataset.sticky = "1";
    const slots = [];
    for (let i = 0; i < count; i++) slots.push(...E.packSlots(kind));
    const allyIdx = slots.map((s, i) => s.kind === "ally" ? i : -1).filter(i => i >= 0);
    const cards = await resolveAllies(allyIdx.map(i => slots[i].tier));
    let items = [], dups = [], ptsGain = 0, ci = 0;
    const seen = new Set(Object.keys(S.allies)), objCount = {};
    for (const s of slots) {
      if (s.kind === "ally") {
        const c = cards[ci++];
        if (seen.has(String(c.id))) { const p = DUP_POINTS[c.tier]; ptsGain += p; dups.push({ card: c, dup: p }); }
        else { seen.add(String(c.id)); S.allies[c.id] = c; items.push({ card: c, isNew: true }); }
      } else { S.objects[s.id] = (S.objects[s.id] || 0) + 1; objCount[s.id] = (objCount[s.id] || 0) + 1; }
    }
    if (count === 1) {
      items = []; ci = 0;     // un solo sobre: se muestran las repetidas como carta con su aviso
      const seen2 = new Set(); const seq = [];
      for (const s of slots) {
        if (s.kind === "ally") { const c = cards[ci++]; const d = dups.find(x => x.card === c); seq.push(d ? { card: c, dup: d.dup } : { card: c, isNew: true }); }
        else seq.push({ card: C.OBJECTS[s.id] });
      }
      items = seq;
    } else {
      for (const [id, n] of Object.entries(objCount)) items.push({ card: C.OBJECTS[id], count: n });
      const ord = x => C.RARITIES[x.card.tier].order * 10 + (x.card.type === "aliado" ? 1 : 0);
      items.sort((a, b) => ord(b) - ord(a) || a.card.name.localeCompare(b.card.name, "es"));
    }
    S.packs[kind] -= count; S.points += ptsGain; save();
    ov.remove();
    await packReveal(count > 1 ? `${count} × ${E.PACKS[kind].name}` : E.PACKS[kind].name, items, kind === "epico" ? "epic" : "", ptsGain,
      count > 1 ? { stack: count, dupInfo: { n: dups.length, pts: ptsGain } } : {});
    render();
  }

  /* ----- sobre 2.5D en capas (SVG + CSS): borde con dientes de sello, franja superior que se rasga, laminado holográfico ----- */
  const PK_H = 414;                       // alto interno del sobre (ancho 220), igual a la ilustración
  const PACK_ART = { normal: "art/sobre_normal.webp", epic: "art/sobre_epico.webp", gold: "art/sobre_normal.webp" };
  let pkUid = 0, pkD = null;
  function pkGeom() {
    if (pkD) return pkD;
    const H = PK_H, X0 = 3, X1 = 217, SY = 58;
    const zig = (yA, yB, dx) => { const pts = []; let i = 0, x = X0; for (; x < X1 - .1; x += dx, i++) pts.push([x, i % 2 ? yB : yA]); pts.push([X1, i % 2 ? yB : yA]); return pts; };
    const P = pts => pts.map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" L"), rev = a => a.slice().reverse();
    const top = zig(5, 0, 5.5), bot = zig(H - 5, H, 5.5), jag = zig(SY + 3, SY - 3, 7);
    return (pkD = { full: `M${P(top)} L${P(rev(bot))} Z`, strip: `M${P(top)} L${P(rev(jag))} Z`, body: `M${P(jag)} L${P(rev(bot))} Z`, jag: `M${P(jag)}` });
  }
  const RUNES = ["M2,0 V14 M2,3 L8,7 L2,10", "M2,0 V14 M2,0 L8,5 L2,8", "M1,0 L9,14 M9,0 L1,14", "M5,0 V14 M1,4 L5,0 L9,4", "M2,0 V14 M8,0 V14 M2,4 L8,10", "M2,14 V0 L8,5 L2,10 L8,14", "M5,0 L9,7 L5,14 L1,7 Z", "M1,14 L5,0 L9,14 M2.5,9 H7.5"];
  function pkSvgMarkup(kind, label, id) {
    if (PACK_ART[kind]) {
      const gold = kind === "gold" ? `<rect width="220" height="${PK_H}" fill="#ffc642" opacity=".28" style="mix-blend-mode:color"/>` : "";
      return `<svg width="220" height="${PK_H}" viewBox="0 0 220 ${PK_H}" xmlns="http://www.w3.org/2000/svg"><image href="${PACK_ART[kind]}" x="0" y="0" width="220" height="${PK_H}" preserveAspectRatio="xMidYMid slice"/>${gold}</svg>`;
    }
    const pal = kind === "epic" ? { a: "#a45bff", b: "#521fa6", c: "#1e0a4d", glow: "#e0b8ff" } : kind === "gold" ? { a: "#ffdc7a", b: "#d38a00", c: "#5e3400", glow: "#fff2b0" } : { a: "#4a82ff", b: "#1c3dab", c: "#0a1450", glow: "#a8ccff" };
    const dk = kind === "gold" ? "#3a2000" : pal.c;
    const g = pkGeom(), stars = [[86, 240], [103, 208], [127, 215], [141, 191], [123, 246], [99, 264], [139, 255]];
    let ridges = ""; for (let x = 7; x < 214; x += 4.5) ridges += `<path d="M${x},10 V42" stroke="#fff" stroke-opacity=".16" stroke-width="1.4"/><path d="M${x + 2},10 V42" stroke="#000" stroke-opacity=".2" stroke-width="1.4"/>`;
    let runes = ""; for (let i = 0; i < 8; i++) { const a = i * 45; runes += `<g transform="rotate(${a} 110 224)"><circle cx="110" cy="160" r="10.5" fill="${dk}" stroke="url(#${id}au)" stroke-width="1.2"/><path transform="translate(105 153)" d="${RUNES[i]}" fill="none" stroke="url(#${id}au)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>`; }
    const crown = kind === "epic" ? `<path transform="translate(110 94) scale(.9)" d="M-16,0 L-16,-14 L-8,-6 L0,-17 L8,-6 L16,-14 L16,0 Z" fill="url(#${id}au)" stroke="#5a3a00" stroke-width=".8"/>` : `<path transform="translate(110 90)" d="M0,-9 L5,0 L0,9 L-5,0 Z" fill="url(#${id}au)" stroke="#5a3a00" stroke-width=".8"/>`;
    return `<svg width="220" height="340" viewBox="0 0 220 340" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="${id}bg" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${pal.a}"/><stop offset=".45" stop-color="${pal.b}"/><stop offset="1" stop-color="${pal.c}"/></linearGradient>
<linearGradient id="${id}au" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f5c542"/><stop offset="1" stop-color="#b8860b"/></linearGradient>
<linearGradient id="${id}sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient>
<radialGradient id="${id}gl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${pal.glow}" stop-opacity=".85"/><stop offset="1" stop-color="${pal.glow}" stop-opacity="0"/></radialGradient>
<pattern id="${id}pt" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="4" height="9" fill="#fff" fill-opacity=".05"/></pattern>
</defs>
<rect width="220" height="340" fill="url(#${id}bg)"/><rect width="220" height="340" fill="url(#${id}pt)"/>
${ridges}<rect x="0" y="45" width="220" height="3" fill="url(#${id}au)" opacity=".85"/>
<path d="${g.jag}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1" stroke-dasharray="3 3"/>
<rect x="12" y="70" width="196" height="258" rx="13" fill="none" stroke="url(#${id}au)" stroke-width="2.2"/><rect x="17" y="75" width="186" height="248" rx="10" fill="none" stroke="url(#${id}au)" stroke-width=".7" opacity=".6"/>
${crown}
<text x="110" y="124" text-anchor="middle" font-family="system-ui,'Segoe UI',Roboto,Arial,sans-serif" font-weight="900" font-size="35" letter-spacing="3" fill="url(#${id}au)" stroke="#4a2c00" stroke-width="1" paint-order="stroke">MITOS</text>
<text x="110" y="143" text-anchor="middle" font-family="system-ui,'Segoe UI',Roboto,Arial,sans-serif" font-weight="800" font-size="14" letter-spacing="13" fill="#fff" opacity=".92">SBT</text>
<circle cx="110" cy="224" r="70" fill="url(#${id}gl)" opacity=".7"/>
<circle cx="110" cy="224" r="64" fill="none" stroke="url(#${id}au)" stroke-width="1.8"/><circle cx="110" cy="224" r="52" fill="none" stroke="#fff" stroke-opacity=".5" stroke-dasharray="2 4"/>
${runes}
<polyline points="${stars.map(q => q.join(",")).join(" ")}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><path d="M103,208 L141,191 M127,215 L123,246" stroke="#fff" stroke-opacity=".35"/>
${stars.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${i === 1 ? 4.2 : 2.6}" fill="#fff"/><circle cx="${q[0]}" cy="${q[1]}" r="${i === 1 ? 9 : 5.5}" fill="${pal.glow}" opacity=".3"/>`).join("")}
<text x="110" y="313" text-anchor="middle" font-family="system-ui,Arial,sans-serif" font-weight="800" font-size="11" letter-spacing="3" fill="#fff" opacity=".9">${label.toUpperCase().replace(/[<&]/g, "")}</text>
<path d="${g.full}" fill="none" stroke="url(#${id}sh)" stroke-width="3"/>
</svg>`;
  }
  function pkInner(kind, label, id, d) {
    const el = h("div", { class: "pk-in", style: `clip-path:path('${d}')` }); el.innerHTML = pkSvgMarkup(kind, label, "pk" + id) + '<i class="holo"></i><i class="gloss"></i>'; return el;
  }
  function pkSvgEl(kind, label, id) { const el = h("div", { style: "position:absolute;inset:0" }); el.innerHTML = pkSvgMarkup(kind, label, "pk" + id) + '<i class="gloss"></i>'; return el; }

  /* Apertura de sobre: se rasga deslizando el dedo por la franja de arriba (o tocando varias veces),
   * las cartas salen boca abajo en abanico y cada una se da vuelta con anticipación según su rareza. */
  function packReveal(title, items, packCls, ptsGain = 0, opts = {}) {
    return new Promise(resolve => {
      const root = h("div", { class: "reveal rv3" });
      const ov = openOverlay(root); ov.dataset.sticky = "1"; ov.style.alignItems = "stretch"; ov.style.background = "radial-gradient(100% 60% at 50% 30%, #2a1f78, #07061a)";
      const kind = packCls === "epic" ? "epic" : packCls === "gold" ? "gold" : "normal";
      const label = title.replace(/^\d+ × /, "");
      const uid = ++pkUid;
      const G_ = pkGeom();
      const layer = (cls, d, n) => h("div", { class: "pk-ly " + cls }, pkInner(kind, label, uid + "" + n, d));
      const hole = h("div", { class: "pk-ly hole" }, h("div", { class: "pk-in hole", style: `clip-path:path('${G_.strip}')` }));
      const body = layer("body", G_.body, "b"), sL = layer("sL", G_.strip, "l"), sM = layer("sM", G_.strip, "m"), sR = layer("sR", G_.strip, "r");
      const strips = h("div", { class: "pk-strips" }, sL, sR, sM);
      const cut = h("div", { class: "cutline" }); cut.innerHTML = `<svg width="220" height="${PK_H}" viewBox="0 0 220 ${PK_H}"><path d="${G_.jag}" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="bevel"/></svg>`;
      const zone = h("div", { class: "tear-zone" });
      const hint = h("div", { class: "tear-hint" }, h("span", null, "👆"), " Desliza por la franja de arriba");
      const peek = h("div", { class: "pk-peek" }, h("div", { class: "pk-peekcard", style: "transform:rotate(-4deg)" }), h("div", { class: "pk-peekcard", style: "transform:rotate(3deg)" }), h("div", { class: "pk-peekcard" }));
      const tilt = h("div", { class: "pk-tilt" }, hole, peek, body, strips, cut, zone, hint);
      const wob = h("div", { class: "pk-wob" }, h("div", { class: "pk-shadow" }), tilt);
      const behind = opts.stack > 1 ? [1, 2].map(n => h("div", { class: "pk-behind b" + (3 - n) }, h("div", { class: "pk-in", style: `clip-path:path('${G_.full}')` }, pkSvgEl(kind, label, uid + "z" + n)))) : [];
      const sc = h("div", { class: "pk-scale" }, behind, wob, opts.stack > 1 ? h("div", { class: "pk-badge" }, "×" + opts.stack) : null);
      const pk = h("div", { class: "pk3d", id: "pack-tap", role: "button", "aria-label": "Rasgar el sobre" }, sc);
      const tip = h("p", { class: "tap-hint" }, "Rasga el sobre deslizando el dedo por arriba, o toca 3 veces");
      root.append(h("h2", null, title), h("div", { class: "stage-pack" }, h("div", { class: "pk-col" }, pk, tip)));
      // el sobre se escala al ancho disponible (coordenadas internas fijas 220 x PK_H)
      const fit = () => { const s = Math.max(.7, Math.min(1.35, innerWidth * .66 / 220, (innerHeight - 330) / PK_H)); sc.style.transform = `scale(${s})`; pk.style.width = 220 * s + "px"; pk.style.height = PK_H * s + "px"; };
      fit();

      let p = 0, L = 0, R = 0, seeded = false, done = false, dragging = false, startX = 0, startY = 0, moved = 0, lastGx = 0, lastT = 0, hapAt = 0, alive = true;
      const tg = { x: .5, y: .5, on: false, gx: null, gy: null };     // inclinación objetivo: dedo, giroscopio o balanceo suave
      const tcur = { x: 0, y: 0 };
      const clipRange = (el, l, r) => { el.style.clipPath = `inset(0 ${((1 - r) * 100).toFixed(2)}% 0 ${(l * 100).toFixed(2)}%)`; };
      const showCut = () => {
        clipRange(cut, L, R); clipRange(sM, L, R); clipRange(sL, 0, L); clipRange(sR, R, 1); clipRange(hole, L, R);
        sM.style.setProperty("--lift", (R > L ? Math.min(1, .3 + (R - L) * .9) : 0).toFixed(3));
      };
      clipRange(cut, 0, 0); clipRange(sL, 0, 1); clipRange(sR, 1, 1); clipRange(sM, 0, 0); clipRange(hole, 0, 0);
      const trem = () => { wob.classList.remove("trem"); void wob.offsetWidth; wob.classList.add("trem"); };
      const fracX = e => { const r = pk.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
      const fracY = e => { const r = pk.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); };
      const grow = (x) => {     // el corte crece desde sus extremos; empezar por el otro lado también vale
        if (!seeded) { L = R = x; seeded = true; return; }
        if (x > R && x - R < .24) R = x; else if (x < L && L - x < .24) L = x;
      };
      const progress = () => { p = Math.max(p, R - L); if (p > .02) hint.style.opacity = 0; };
      const hapStep = () => { const q = Math.floor(p * 4); if (q > hapAt) { hapAt = q; haptic("soft"); } };

      // inclinación 3D (el sobre sigue al dedo, hasta ~15 grados)
      const tick = t => {
        if (!alive || !pk.isConnected) return;
        let ax, ay;
        if (tg.on) { ax = tg.x; ay = tg.y; }
        else if (tg.gx != null) { ax = .5 + tg.gx; ay = .5 + tg.gy; }
        else { ax = .5 + Math.sin(t / 900) * .22; ay = .5 + Math.cos(t / 1300) * .16; }
        tcur.x += (ax - tcur.x) * .16 || 0; tcur.y += (ay - tcur.y) * .16 || 0;
        if (!tcur.init) { tcur.x = ax; tcur.y = ay; tcur.init = 1; }
        const ry = Math.max(-15, Math.min(15, (tcur.x - .5) * 30)), rx = Math.max(-15, Math.min(15, -(tcur.y - .5) * 30));
        tilt.style.setProperty("--rx", rx.toFixed(2) + "deg"); tilt.style.setProperty("--ry", ry.toFixed(2) + "deg");
        tilt.style.setProperty("--hx", (tcur.x * 100).toFixed(1) + "%"); tilt.style.setProperty("--hy", (tcur.y * 100).toFixed(1) + "%");
        tilt.style.setProperty("--hp", (100 - tcur.x * 100).toFixed(1) + "%"); tilt.style.setProperty("--hq", (100 - tcur.y * 100).toFixed(1) + "%");
        requestAnimationFrame(tick);
      };
      if (!RM) requestAnimationFrame(tick);
      const gyro = e => { if (e.gamma == null) return; tg.gx = Math.max(-.5, Math.min(.5, e.gamma / 60)); tg.gy = Math.max(-.5, Math.min(.5, (e.beta - 45) / 60)); };
      const gyroOK = typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission !== "function";
      if (gyroOK) window.addEventListener("deviceorientation", gyro);
      const closeUp = () => { alive = false; window.removeEventListener("deviceorientation", gyro); window.removeEventListener("resize", fit); };
      window.addEventListener("resize", fit);

      pk.addEventListener("pointerdown", e => {
        if (done) return;
        SFX.resume(); dragging = true; moved = 0; startX = e.clientX; startY = e.clientY;
        pk._inZone = fracY(e) < .26;
        tg.on = true; tg.x = fracX(e); tg.y = fracY(e);
        lastGx = fracX(e); lastT = performance.now();
        if (pk._inZone) grow(fracX(e));
        try { pk.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
      });
      pk.addEventListener("pointermove", e => {
        if (!dragging || done) return;
        tg.x = fracX(e); tg.y = fracY(e);
        moved = Math.max(moved, Math.hypot(e.clientX - startX, e.clientY - startY));
        if (!pk._inZone) return;
        const x = fracX(e), now = performance.now(), dx = Math.abs(x - lastGx);
        if (dx > .02) { SFX.play("tearGrain", dx / Math.max(1, now - lastT) * 90); lastGx = x; lastT = now; }
        grow(x); progress(); showCut(); hapStep();
        if (p >= .85) complete();
      });
      const up = () => {
        if (!dragging) return; dragging = false; tg.on = false;
        if (!done && moved < 10) {      // toque: cada toque corta un tercio
          if (!seeded || R - L < .001) { L = 0; R = .34; seeded = true; } else if (R < 1) R = Math.min(1, R + .34); else L = Math.max(0, L - .34);
          progress(); showCut();
          for (let i = 0; i < 3; i++) setTimeout(() => SFX.play("tearGrain", .8), i * 45);
          haptic("light"); trem();
          if (p >= .85 || R - L >= .85) complete();
        }
      };
      pk.addEventListener("pointerup", up); pk.addEventListener("pointercancel", up);

      async function complete() {
        if (done) return; done = true; p = 1; L = 0; R = 1; showCut(); tg.on = false; hint.style.opacity = 0;
        SFX.play("rip"); haptic("strong");
        const burst = h("div", { class: "pk-burst" }); tilt.append(burst);
        anim2(burst, [{ opacity: 0, transform: "scaleY(.2)" }, { opacity: 1, transform: "scaleY(1)", offset: .3 }, { opacity: 0, transform: "scaleY(1.8)" }], 650);
        hole.remove(); zone.remove();
        await flyStrips();
        SFX.play("takeout");
        await anim2(peek, [{ transform: "translateY(40px)" }, { transform: "translateY(-120px)" }], 520, "cubic-bezier(.2,.8,.3,1)");
        anim2(body, [{ transform: "translateY(0) rotate(0)", opacity: 1 }, { transform: "translateY(480px) rotate(5deg)", opacity: 0 }], 520, "cubic-bezier(.5,0,.9,.4)");
        anim2(peek, [{ opacity: 1 }, { opacity: 0 }], 420);
        await fx(430); burst.remove(); closeUp();
        stage2();
      }
      /* la franja sale volando con rotación y gravedad simulada */
      function flyStrips() {
        return new Promise(res => {
          if (RM) { strips.remove(); return res(); }
          const dir = (R + L) / 2 > .5 ? 1 : -1;
          let x = 0, y = 0, vx = 170 * dir + (Math.random() - .5) * 90, vy = -560, rot = 0, vr = (240 + Math.random() * 180) * dir, last = performance.now(), t0 = last;
          const step = now => {
            const dt = Math.min(.034, (now - last) / 1000); last = now;
            vy += 1900 * dt; x += vx * dt; y += vy * dt; rot += vr * dt;
            const age = now - t0;
            strips.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
            strips.style.opacity = Math.max(0, 1 - Math.max(0, age - 380) / 360);
            if (age > 760 || !pk.isConnected) { strips.remove(); return res(); }
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      }
      function anim2(el, kf, dur, easing = "ease-out") { if (RM || !el.animate) return Promise.resolve(); return el.animate(kf, { duration: dur, easing, fill: "forwards" }).finished.catch(() => { }); }

      /* ---------- cartas ---------- */
      function stage2() {
        const fan = items.length <= 8 && !opts.stack;
        const slots = items.map((it, i) => {
          const card = cardEl(it.card, { count: it.count });
          const fc = h("div", { class: "flipc t-" + it.card.tier + (it.dup ? " dup" : "") },
            h("div", { class: "glowl" }),
            h("div", { class: "in" }, h("div", { class: "face front" }, h("span", null, "SBT")), h("div", { class: "face back" }, card)));
          if (it.dup) fc.append(h("div", { class: "dupnote" }, `Repetida → +${it.dup} ⭐`));
          const slot = h("div", { class: "slot3" }, fc);
          const rec = { it, fc, slot, on: false, busy: false, i };
          slot.addEventListener("click", () => { if (rec.on) openCard(it.card); else reveal(rec, false); });
          return rec;
        });
        let stage;
        if (fan) {
          const n = slots.length, spread = Math.min(11, 66 / Math.max(1, n - 1)), mid = (n - 1) / 2;
          stage = h("div", { class: "fan", id: "fan" });
          slots.forEach((r, i) => { r.angle = (i - mid) * spread; r.slot.style.transform = `rotate(${r.angle}deg)`; r.slot.style.zIndex = i; stage.append(r.slot); });
        } else {
          const dupLine = opts.dupInfo && opts.dupInfo.n ? h("div", { class: "dup-line" }, `♻️ Repetidas (${opts.dupInfo.n}) → +${opts.dupInfo.pts} SBT points`) : null;
          stage = h("div", { class: "cards-stage" }, dupLine, h("div", { class: "grid" }, slots.map(r => r.slot)));
        }
        const foot = h("div", { class: "foot" });
        const btnAll = h("button", { class: "btn gold", id: "btn-reveal-all", onclick: revealAll }, "Voltear todas");
        const btnSkip = h("button", { class: "btn ghost", id: "btn-skip-reveal", style: "display:none", onclick: () => { skipAll = true; if (spotDismiss) spotDismiss(); } }, "⏩ Saltar");
        foot.append(btnAll, btnSkip);
        let skipAll = false, spotDismiss = null;
        const counter = h("div", { class: "pk-count" }, `0 / ${items.length}`);
        root.replaceChildren(h("h2", null, title), counter, stage, h("p", { class: "tap-hint", style: "min-height:20px" }, "Toca una carta para darla vuelta"), foot);
        // las cartas salen del sobre en abanico
        SFX.play("fan");
        if (!RM) slots.forEach((r, i) => { r.slot.animate([{ transform: `translateY(260px) scale(.4) rotate(0deg)`, opacity: 0 }, { transform: `rotate(${r.angle || 0}deg)`, opacity: 1 }], { duration: 650, delay: i * 90, easing: "cubic-bezier(.2,1.2,.4,1)", fill: "backwards" }); if (i < 6) setTimeout(() => SFX.play("draw"), i * 90); });
        let finished = false;
        const checkDone = () => {
          const n = slots.filter(r => r.on).length; counter.textContent = `${n} / ${items.length}`;
          if (n < items.length || finished) return; finished = true;
          const dups = items.filter(i => i.dup), nd = opts.dupInfo ? opts.dupInfo.n : dups.length;
          foot.replaceChildren(h("div", { style: "width:100%" },
            nd ? h("p", { class: "okmsg center", style: "margin:2px 0 8px" }, opts.dupInfo ? `Repetidas → +${ptsGain} SBT points` : `${nd} repetida${nd > 1 ? "s" : ""} convertida${nd > 1 ? "s" : ""} en ⭐ ${ptsGain} SBT points`) : null,
            h("button", { class: "btn gold block", id: "btn-pack-done", onclick: () => { ov.remove(); resolve(); } }, "¡Listo!")));
        };
        async function reveal(r, auto) {
          if (r.on || r.busy) return; r.busy = true;
          const tier = r.it.card.tier;
          r.slot.style.zIndex = 50;
          r.fc.classList.add("ant");
          if (skipAll) { /* sin anticipación */ }
          else if (tier === "legendario") { await legendary(r, auto); }
          else if (tier === "epico") {
            SFX.play("thump"); SFX.play("rumble", .7);
            await anim2(r.slot, [{ transform: `rotate(${r.angle || 0}deg) translateX(0) scale(1.06)` }, { transform: `rotate(${r.angle || 0}deg) translateX(-5px) scale(1.1)` }, { transform: `rotate(${r.angle || 0}deg) translateX(5px) scale(1.12)` }, { transform: `rotate(${r.angle || 0}deg) translateX(-3px) scale(1.14)` }, { transform: `rotate(${r.angle || 0}deg) translateX(0) scale(1.1)` }], 800);
          } else if (tier === "raro") await fx(opts.stack ? 200 : 380);
          else await fx(opts.stack ? 30 : 90);
          r.fc.classList.add("on"); r.on = true; r.busy = false;
          if (!skipAll || tier === "legendario" || tier === "epico") SFX.play("reveal", tier);
          if (!skipAll && (tier === "epico" || tier === "legendario")) sparks(r.fc);
          if (!skipAll && tier === "epico") haptic("medium");
          if (!skipAll && tier === "raro") haptic("light");
          setTimeout(() => { r.slot.style.zIndex = r.i; }, 500);
          checkDone();
        }
        async function legendary(r, auto) {
          const card = cardEl(r.it.card, { big: true });
          const sc = h("div", { class: "spot-card" }, h("div", { class: "in" }, h("div", { class: "face front" }, h("span", null, "SBT")), h("div", { class: "face back" }, card)));
          const dark = h("div", { class: "spot-dark" }), rays = h("div", { class: "rays" }), flash = h("div", { class: "spot-flash" });
          const nm = h("div", { class: "spot-name" }, h("div", { class: "sn1" }, "¡LEGENDARIA!"), h("div", { class: "sn2" }, r.it.card.name));
          const hint2 = h("div", { class: "spot-hint" }, "Toca para continuar");
          const sp = h("div", { class: "spot" }, dark, rays, sc, flash, nm, hint2);
          ov.append(sp);
          anim2(dark, [{ opacity: 0 }, { opacity: .92 }], 500); anim2(rays, [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1)" }], 1400);
          SFX.play("thump"); await fx(550); SFX.play("thump"); SFX.play("rumble", 1.3);
          if (!RM) {
            sc.animate([{ transform: "translate(0,0) scale(1)" }, { transform: "translate(-3px,2px) scale(1.02)" }, { transform: "translate(4px,-3px) scale(1.04)" }, { transform: "translate(-6px,4px) scale(1.06)" },
              { transform: "translate(7px,-5px) scale(1.08)" }, { transform: "translate(-9px,6px) scale(1.1)" }, { transform: "translate(0,0) scale(1.12)" }], { duration: 1300, easing: "ease-in", fill: "forwards" });
          }
          haptic([40, 40, 60, 40, 90]);
          await fx(1300);
          SFX.play("reveal", "legendario");
          sc.classList.add("on"); anim2(flash, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 0 }], 600);
          anim2(nm, [{ opacity: 0, transform: "translateY(20px) scale(.8)" }, { opacity: 1, transform: "translateY(0) scale(1)" }], 700, "cubic-bezier(.2,1.4,.4,1)");
          haptic([120]);
          if (!RM) {
            const r0 = sc.getBoundingClientRect(), a0 = ov.getBoundingClientRect(), cx = r0.left - a0.left + r0.width / 2, cy = r0.top - a0.top + r0.height / 2;
            for (let i = 0; i < 36; i++) {
              const e = h("i", { class: "gp", style: `left:${cx}px;top:${cy}px` }); sp.append(e);
              const ang = Math.random() * Math.PI * 2, d = 90 + Math.random() * 190;
              e.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(ang) * d}px,${Math.sin(ang) * d}px) scale(.2)`, opacity: 0 }], { duration: 900 + Math.random() * 700, easing: "cubic-bezier(.1,.8,.3,1)", fill: "forwards" }).finished.then(() => e.remove()).catch(() => e.remove());
            }
          }
          await fx(900); hint2.style.opacity = 1;
          await new Promise(res => { let t; const go2 = () => { clearTimeout(t); spotDismiss = null; res(); }; spotDismiss = go2; if (auto && !opts.stack) t = setTimeout(go2, 1800); sp.addEventListener("click", go2, { once: true }); });
          await anim2(sp, [{ opacity: 1 }, { opacity: 0 }], 350); sp.remove();
        }
        async function revealAll() {
          btnAll.disabled = true; btnSkip.style.display = opts.stack ? "" : "none";
          for (const r of slots) { if (!r.on) { r.slot.scrollIntoView({ block: "nearest", behavior: "auto" }); await reveal(r, true); if (!skipAll) await fx(opts.stack && r.it.card.tier === "comun" ? 90 : 260); } }
          btnSkip.style.display = "none";
        }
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
          const el = cardEl(x.card, { count: x.count }); el.addEventListener("click", () => openCard(x.card)); attachTilt(el); return el;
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
      legal("Sonidos", "Kenney (kenney.nl): Casino Audio e Impact Sounds, licencia CC0. HaelDB (OpenGameArt): Card Game sounds, licencia CC0."), legal("Ilustraciones de talismanes, armas y tótems", "J. W. Bjerk (eleazzaar), www.jwbjerk.com/art. Painterly Spell Icons, licencia CC-BY 3.0, desde opengameart.org."), legal("Riot Games", L.riot), legal("Anime (AniList)", L.anime), legal("Cosmere", L.cosmere), legal("Proyecto de fans", L.fan),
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
    if (/^(Tu turno|Turno del rival)$/.test(text)) SFX.play("turn");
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

  /* ----- háptica: vibrate en Android; en iPhone (Safari 17.4+) el truco del interruptor <input switch> oculto.
   * Solo funciona dentro de un gesto del usuario; si Apple lo bloquea no pasa nada y no se muestra error. ----- */
  let hapLabel = null, hapLast = 0;
  function hapPulse() {
    try {
      if (!hapLabel) {
        hapLabel = document.createElement("label"); hapLabel.setAttribute("aria-hidden", "true");
        hapLabel.style.cssText = "position:fixed;left:-120px;top:-120px;width:44px;height:44px;opacity:.01;overflow:hidden;pointer-events:none";
        const i = document.createElement("input"); i.type = "checkbox"; i.setAttribute("switch", ""); i.tabIndex = -1; hapLabel.append(i); document.body.append(hapLabel);
      }
      hapLabel.click();
    } catch (e) { /* nada */ }
  }
  function haptic(kind) {
    try {
      if (S.vib === false || (G && G.skip)) return;
      const named = { soft: 8, light: 14, medium: 28, strong: [45, 45, 60, 45, 90] };
      const pat = typeof kind === "string" ? (named[kind] || 14) : kind;
      if (!pat) return;
      if (navigator.vibrate) { navigator.vibrate(pat); return; }
      const now = performance.now(); if (now - hapLast < 45) return; hapLast = now;
      const n = Array.isArray(pat) ? Math.min(3, Math.ceil(pat.length / 2)) : (pat >= 60 ? 2 : 1);
      hapPulse();
      for (let i = 1; i < n; i++) setTimeout(hapPulse, i * 70);
    } catch (e) { /* nada */ }
  }

  /* ----- sonidos: síntesis "física" (ruido filtrado + envolventes + reverb) o archivos en sounds/ ----- */
  /* sonidos reales (Kenney, CC0) en sounds/*.m4a; la síntesis queda de respaldo y para efectos mágicos */
  const SOUND_GROUPS = {
    pack_open: ["pack_open_1", "pack_open_2"], pack_takeout: ["pack_takeout_1", "pack_takeout_2"], card_fan: ["card_fan_1", "card_fan_2"],
    card_place: [1, 2, 3, 4].map(i => "card_place_" + i), card_slide: [1, 2, 3, 4].map(i => "card_slide_" + i), card_shove: [1, 2, 3, 4].map(i => "card_shove_" + i),
    chips: [1, 2, 3, 4].map(i => "chips_collide_" + i), chip_lay: [1, 2, 3].map(i => "chip_lay_" + i), shuffle: ["card_shuffle"],
    hit: [1, 2, 3, 4].map(i => "hit_" + i), crash: [1, 2, 3, 4].map(i => "crash_" + i), thud: [1, 2, 3, 4].map(i => "thud_" + i),
    clang: [1, 2, 3, 4].map(i => "clang_" + i), alert: ["alert_1"], turn: ["turn_1"] };
  const FILEMAP = { draw: "card_slide", play: "card_place", gold: "chips", rip: "pack_open", takeout: "pack_takeout", shuffle: "shuffle", flip: "card_shove", fan: "card_fan",
    castle: "hit", destroy: "crash", thud: "thud", block: "clang", hit: "hit", alert: "alert", turn: "turn" };
  const SFX = (() => {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* Safari 17+ suena aunque esté en silencio */ }
    let ctx = null, master = null, verbIn = null, pink = null;
    const files = {};
    const on = () => S.sound !== false;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const curves = {};
    function distCurve(k) {
      if (curves[k]) return curves[k];
      const c = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); }
      return (curves[k] = c);
    }
    function impulse(c, sec, decay) {
      const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
      return b;
    }
    function makePink(c, sec) {
      const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
        b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
      }
      return b;
    }
    let filesLoaded = false;
    function build() {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = 0.9;
      master.connect(comp); comp.connect(ctx.destination);
      verbIn = ctx.createGain(); const conv = ctx.createConvolver(); conv.buffer = impulse(ctx, 1.9, 2.8);
      const wet = ctx.createGain(); wet.gain.value = .55; verbIn.connect(conv); conv.connect(wet); wet.connect(master);
      pink = makePink(ctx, 3);
      return ctx;
    }
    function ensure() {
      if (ctx && ctx.state === "closed") ctx = null;      // iOS puede cerrarlo: se arma uno nuevo con sus nodos
      if (ctx) return ctx;
      try { build(); if (ctx && !filesLoaded) { filesLoaded = true; loadFiles(); } } catch (e) { ctx = null; }
      return ctx;
    }
    async function loadOne(n) {
      try { const c = ctx; const r = await fetch(`sounds/${n}.m4a`); if (!r.ok) return false; const ab = await r.arrayBuffer(); files[n] = await new Promise((ok, no) => c.decodeAudioData(ab, ok, no)); return true; } catch (e) { return false; }
    }
    function loadFiles() { Object.values(SOUND_GROUPS).flat().forEach(n => { if (!files[n]) loadOne(n); }); }
    function unlock(c) {      // buffer silencioso de 1 muestra: "desbloquea" el audio en iOS con el primer toque
      if (c._unlocked) return; c._unlocked = true;
      try { const bf = c.createBuffer(1, 1, 22050), src = c.createBufferSource(); src.buffer = bf; src.connect(c.destination); src.start(0); } catch (e) { /* nada */ }
    }
    function remake() { try { if (ctx && ctx.close) ctx.close().catch(() => { }); } catch (e) { /* nada */ } ctx = null; const c = ensure(); if (c) { unlock(c); c.resume && c.resume().catch(() => { }); } }
    function resume() {
      const c = ensure(); if (!c) return;
      unlock(c);
      if (c.state === "running") return;
      let p; try { p = c.resume(); } catch (e) { return remake(); }
      if (p && p.then) p.then(() => { if (ctx === c && c.state !== "running") setTimeout(() => { if (ctx === c && c.state !== "running") remake(); }, 350); }).catch(remake);
    }
    function out(node, wet) {
      node.connect(master);
      if (wet) { const g = ctx.createGain(); g.gain.value = wet; node.connect(g); g.connect(verbIn); }
    }
    const env = (g, T, a, d, v) => { g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + a); g.gain.exponentialRampToValueAtTime(0.0001, T + a + d); };
    /* ráfaga de ruido rosa filtrado */
    function nz(o) {
      const { t = 0, dur = .1, type = "bandpass", f = 2000, f2 = null, q = 1, v = .2, a = .003, pan = 0, wet = 0, drive = 0 } = o;
      const T = ctx.currentTime + t, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = pink; fl.type = type; fl.frequency.setValueAtTime(f, T); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, T + dur); fl.Q.value = q;
      env(g, T, Math.min(a, dur * .6), dur, v);
      s.connect(fl);
      if (drive) { const w = ctx.createWaveShaper(); w.curve = distCurve(drive); fl.connect(w); w.connect(g); } else fl.connect(g);
      let last = g;
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); last = p; }
      out(last, wet);
      s.start(T, Math.random() * (pink.duration - dur - .2), dur + .2); s.stop(T + dur + .15);
    }
    /* tono con envolvente (se usa para golpes graves y parciales de campana/metal) */
    function ton(o) {
      const { t = 0, f = 440, f2 = null, dur = .2, type = "sine", v = .2, a = .004, wet = 0, drive = 0 } = o;
      const T = ctx.currentTime + t, os = ctx.createOscillator(), g = ctx.createGain();
      os.type = type; os.frequency.setValueAtTime(f, T); if (f2) os.frequency.exponentialRampToValueAtTime(Math.max(1, f2), T + dur);
      env(g, T, a, dur, v);
      if (drive) { const w = ctx.createWaveShaper(); w.curve = distCurve(drive); os.connect(w); w.connect(g); } else os.connect(g);
      out(g, wet); os.start(T); os.stop(T + dur + a + .05);
    }
    const bell = (f, t = 0, v = .12, wet = .7) => [1, 2, 2.76, 5.4, 8.93].forEach((r, i) => ton({ t, f: f * r, dur: 1.5 / (1 + i * .9), v: v * [1, .5, .35, .2, .1][i], a: .002, wet }));
    const metal = (f, t = 0, v = .1) => [1, 2.32, 3.9, 5.7].forEach((r, i) => ton({ t, f: f * r, dur: .32 / Math.sqrt(1 + i), v: v / (1 + i * .5), a: .001, type: "sine" }));
    const drum = (t = 0, v = .45) => { ton({ t, f: 130, f2: 52, dur: .38, v, a: .003, drive: 3 }); nz({ t, dur: .14, type: "lowpass", f: 400, v: v * .6, a: .002 }); };
    const grains = (n, span, o) => { for (let i = 0; i < n; i++) nz(Object.assign({}, o, { t: Math.random() * span, f: rnd(o.f, o.f2 || o.f * 1.5), f2: null, dur: rnd(.02, .06), pan: rnd(-.6, .6) })); };
    const lib = {
      click: () => { nz({ dur: .03, f: 3000, q: 1.4, v: .06 }); nz({ dur: .012, type: "highpass", f: 6500, v: .025 }); },
      draw: () => nz({ dur: .17, f: 1100, f2: 3600, q: .8, v: .13, a: .05, pan: rnd(-.2, .2) }),
      play: () => { nz({ dur: .08, type: "lowpass", f: 520, v: .4, a: .002 }); ton({ f: 150, f2: 62, dur: .13, v: .3, a: .002 }); nz({ dur: .018, type: "highpass", f: 3200, v: .1 }); },
      gold: () => { [1750, 2350].forEach((f, k) => { [1, 2.76, 5.4, 8.93].forEach((r, i) => ton({ t: k * .075, f: f * r * rnd(.99, 1.01), dur: .3 / (1 + i * .7), v: .07 / (1 + i * .4), a: .001, wet: .25 })); nz({ t: k * .075, dur: .02, type: "highpass", f: 6000, v: .1 }); }); },
      talisman: () => { nz({ dur: .5, f: 700, f2: 3200, q: .7, v: .1, a: .2, wet: .3 }); bell(1568, .05, .09); bell(2093, .15, .07); grains(8, .5, { type: "highpass", f: 6000, f2: 9000, v: .05, q: .5 }); },
      alert: () => { drum(0, .45); drum(.3, .5); nz({ dur: .7, type: "lowpass", f: 120, f2: 260, v: .25, a: .4 }); },
      hit: () => { nz({ dur: .16, type: "lowpass", f: 1000, f2: 180, v: .55, drive: 5 }); ton({ f: 170, f2: 44, dur: .24, v: .5, drive: 4 }); nz({ dur: .05, type: "highpass", f: 2500, v: .14 }); },
      block: () => { metal(1100, 0, .11); nz({ dur: .05, type: "highpass", f: 3500, v: .22 }); ton({ f: 90, f2: 50, dur: .1, v: .2 }); },
      destroy: () => { nz({ dur: .6, type: "lowpass", f: 2600, f2: 140, v: .32, q: .7, a: .02 }); grains(7, .45, { type: "lowpass", f: 300, f2: 900, v: .12, q: 1 }); ton({ f: 95, f2: 38, dur: .4, v: .3, drive: 3 }); },
      castle: () => { ton({ f: 92, f2: 34, dur: .6, v: .65, drive: 5, a: .004 }); nz({ dur: .45, type: "lowpass", f: 320, f2: 70, v: .45, drive: 3 }); },
      heal: () => { bell(880, 0, .09, .8); bell(1320, .1, .07, .8); },
      rip: () => { for (let i = 0; i < 9; i++) nz({ t: i * .022 + rnd(0, .01), dur: rnd(.025, .06), f: rnd(2000, 6000), q: rnd(.8, 2), v: rnd(.12, .28), pan: rnd(-.5, .5) });
        nz({ dur: .4, type: "lowpass", f: 3200, f2: 250, v: .2, a: .01, wet: .2 }); },
      tearGrain: speed => { const s = Math.min(1, speed || .5); nz({ dur: rnd(.025, .07), f: rnd(2000, 6000), q: rnd(.8, 2.2), v: .1 + .22 * s * Math.random(), pan: rnd(-.4, .4) }); if (Math.random() < .35) nz({ dur: .02, type: "highpass", f: 7000, v: .06 }); },
      pop: () => { ton({ f: 220, f2: 70, dur: .12, v: .45, a: .002, drive: 2 }); nz({ dur: .07, type: "lowpass", f: 1800, f2: 300, v: .4, a: .001 }); nz({ dur: .04, type: "highpass", f: 4000, v: .2, a: .001 }); },
      whoosh: () => nz({ dur: .35, f: 500, f2: 2800, q: .6, v: .14, a: .12 }),
      thump: () => { ton({ f: 60, f2: 44, dur: .26, v: .55, a: .004, drive: 2 }); nz({ dur: .1, type: "lowpass", f: 200, v: .25 }); },
      rumble: d => nz({ dur: d || 1, type: "lowpass", f: 70, f2: 260, v: .4, a: (d || 1) * .85, q: .6 }),
      legendary: () => {
        ton({ f: 62, f2: 36, dur: 1.1, v: .7, drive: 4 }); nz({ dur: .5, type: "lowpass", f: 600, f2: 90, v: .5, drive: 3 });
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => bell(f, .08 + i * .09, .1, 1));
        grains(14, .9, { type: "highpass", f: 6000, f2: 10000, v: .07, q: .5, wet: .5 });
      },
      reveal: tier => {
        if (tier === "legendario") return lib.legendary();
        if (tier === "epico") { nz({ dur: .22, f: 1100, f2: 3000, q: .8, v: .1, a: .05 }); [659, 880, 1175].forEach((f, i) => bell(f, i * .08, .09)); grains(7, .5, { type: "highpass", f: 6000, f2: 9000, v: .05, q: .5, wet: .4 }); }
        else if (tier === "raro") { lib.draw(); bell(1319, .05, .08); }
        else lib.draw();
      },
      win: () => { [523, 659, 784, 1047].forEach((f, i) => bell(f, i * .14, .12, 1)); bell(1568, .6, .1, 1); grains(12, 1.2, { t: 0, type: "highpass", f: 6000, f2: 10000, v: .06, q: .5, wet: .5 }); drum(0, .3); },
      lose: () => { drum(0, .4); drum(.35, .35); nz({ dur: 1.1, type: "lowpass", f: 900, f2: 110, v: .22, a: .1, wet: .3 }); bell(311, .3, .06, 1); bell(262, .6, .06, 1); },
    };
    const pickFile = grp => { const l = (SOUND_GROUPS[grp] || []).filter(n => files[n]); return l.length ? files[l[Math.floor(Math.random() * l.length)]] : null; };
    function playBuf(b, o = {}) {
      const s = ctx.createBufferSource(), g = ctx.createGain(), T = ctx.currentTime, v = (o.vol == null ? .9 : o.vol);
      s.buffer = b; s.playbackRate.value = o.rate || 1;
      const off = o.off || 0, dur = o.dur ? Math.min(o.dur, b.duration - off) : b.duration - off;
      if (o.dur) { g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + Math.min(.006, dur / 3)); g.gain.setValueAtTime(v, T + dur * .6); g.gain.linearRampToValueAtTime(0.0001, T + dur); }
      else g.gain.value = v;
      s.connect(g); g.connect(master); if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(verbIn); }
      s.start(T, off, dur);
    }
    /* grano de rasgado: un trocito del sonido real de abrir el sobre; más rápido el dedo = más fuerte y más agudo */
    function grain(speed) {
      const b = pickFile("pack_open"); if (!b) return false;
      const sp = Math.min(1, speed || .5), dur = rnd(.035, .09);
      playBuf(b, { off: rnd(.05, Math.max(.06, b.duration - dur - .05)), dur, rate: .85 + sp * .5 + rnd(-.05, .05), vol: .25 + .65 * sp });
      return true;
    }
    return {
      resume, ensure, _ctx: () => ctx, _files: files,
      play(name, arg) {
        if (!on() || (G && G.skip)) return;
        try {
          if (!ensure()) return;
          if (ctx.state !== "running") resume();
          if (name === "tearGrain" && grain(arg)) return;
          if (name === "pop") { lib.pop(); return; }
          if (name === "rip") { lib.pop(); const b = pickFile("pack_open"); if (b) return playBuf(b, { vol: .95 }); }
          else if (name === "reveal" && (arg === "comun" || arg === "raro")) { const b = pickFile("card_shove"); if (b) { playBuf(b, { vol: .8 }); if (arg === "raro") bell(1319, .05, .08); return; } }
          else if (FILEMAP[name] && name !== "rip") { const b = pickFile(FILEMAP[name]); if (b) return playBuf(b, { vol: name === "gold" ? .8 : (name === "castle" || name === "destroy") ? .85 : .9, rate: name === "gold" ? rnd(.95, 1.08) : rnd(.97, 1.03) }); }
          if (lib[name]) lib[name](arg);
        } catch (e) { /* sin audio */ }
      },
      vibrate: haptic,
    };
  })();
  ["touchstart", "touchend", "keydown"].forEach(ev => document.addEventListener(ev, () => SFX.resume(), { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) SFX.resume(); });
  window.addEventListener("pageshow", () => SFX.resume());
  window.addEventListener("focus", () => SFX.resume());
  document.addEventListener("pointerdown", e => {
    SFX.resume();
    const t = e.target.closest && e.target.closest("button");
    if (t && !t.closest(".hc")) SFX.play("click");
    const rb = e.target.closest && e.target.closest(".btn, .bigbtn, .chip, #nav button");
    if (rb && !RM) {
      const r = rb.getBoundingClientRect(), d = Math.max(r.width, r.height) * 1.6;
      const rp = h("span", { class: "ripple", style: `left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px;width:${d}px;height:${d}px` });
      rb.append(rp); setTimeout(() => rp.remove(), 650);
    }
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
    SFX.play("shuffle");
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
      else { SFX.play("castle"); haptic(di === 0 ? 70 : 0); shake(T); sparksAt(mx, my, "💥"); floatText(`−${as}`, T, "dmg"); T.classList.add("hit"); }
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
        SFX.play("castle"); haptic(di === 0 ? 120 : 0);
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
          SFX.play("castle"); haptic(pi === 0 ? 120 : 0);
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
    haptic("light");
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
    haptic("medium");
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
    haptic("medium");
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
    SFX.play(won ? "win" : "lose"); confetti(won); if (won) haptic("strong");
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
  window.__mitos = { get S() { return S; }, get G() { return G; }, E, K, C, SFX };   // ayuda para pruebas
  /* polvo mágico de fondo: canvas liviano, 30 fps como máximo, en pausa si la pestaña no se ve */
  (function dust() {
    const app = $("#app"), cv = h("canvas", { id: "dust", "aria-hidden": "true" });
    app.prepend(cv);
    if (RM) { cv.style.display = "none"; return; }
    const c2 = cv.getContext("2d"); let W = 1, H = 1;
    const P = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: .7 + Math.random() * 1.8, s: .012 + Math.random() * .03, a: Math.random() * 6.28, c: Math.random() < .55 ? "255,210,74" : "170,140,255" }));
    const size = () => { const r = app.getBoundingClientRect(); W = cv.width = Math.max(1, Math.round(r.width / 2)); H = cv.height = Math.max(1, Math.round(r.height / 2)); };
    size(); window.addEventListener("resize", size);
    let last = 0;
    const tick = t => {
      requestAnimationFrame(tick);
      if (document.hidden || UI.screen === "game" || t - last < 33) return;
      const dt = Math.min(.1, (t - last) / 1000); last = t;
      c2.clearRect(0, 0, W, H);
      for (const p of P) {
        p.y -= p.s * dt * 8; p.x += Math.sin(t / 2200 + p.a) * dt * .01; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
        const al = .25 + .35 * (.5 + .5 * Math.sin(t / 700 + p.a));
        c2.fillStyle = `rgba(${p.c},${al.toFixed(3)})`; c2.beginPath(); c2.arc(p.x * W, p.y * H, p.r, 0, 6.283); c2.fill();
      }
    };
    requestAnimationFrame(tick);
  })();
  if (!S.welcomed) UI.screen = "welcome";
  if (S.welcomed && !S.deck.length && Object.keys(S.allies).length) autoBuild();
  render();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { /* sin SW: igual funciona */ }));
  }
})();

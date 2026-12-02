/* Mitos SBT · catálogo de cartas.
 * Aliados: personajes de anime (AniList), skins de LoL (Riot) y cartas del Cosmere (Coppermind),
 * igual que el bot de Discord. Se convierten a carta de juego con makeAlly().
 * Talismanes, Armas y Tótems: cartas genéricas propias del juego (ids 100+). Nunca cambiar un id.
 */
(function (root) {
  const RARITIES = {
    comun:      { name: "Común",      emoji: "🤍", color: "#95a5a6", order: 0 },
    raro:       { name: "Raro",       emoji: "💙", color: "#3498db", order: 1 },
    epico:      { name: "Épico",      emoji: "💜", color: "#9b59b6", order: 2 },
    legendario: { name: "Legendario", emoji: "🌟", color: "#f1c40f", order: 3 },
  };
  const TIERS = ["comun", "raro", "epico", "legendario"];

  const ROLES = {
    dano:    { name: "Daño",    emoji: "🗡️", abil: "furia" },
    tanque:  { name: "Tanque",  emoji: "🛡️", abil: "guardian" },
    soporte: { name: "Soporte", emoji: "💚", abil: "sanador" },
  };

  const ABILITIES = {
    furia:        { name: "Furia",        text: "Puede atacar el turno en que entra." },
    guardian:     { name: "Guardián",     text: "+2 de fuerza al bloquear." },
    sanador:      { name: "Sanador",      text: "Al entrar, devuelve 2 cartas de tu cementerio al fondo de tu castillo." },
    imbloqueable: { name: "Imbloqueable", text: "No puede ser bloqueado." },
    leyenda:      { name: "Leyenda",      text: "Al entrar, robas 1 carta." },
    hermandad:    { name: "Hermandad",    text: "+1 de fuerza si tienes otro aliado del mismo anime, región o mundo." },
  };

  const SOURCES = {
    anime:   { name: "Anime",   emoji: "🎌" },
    lol:     { name: "League of Legends", emoji: "🎮" },
    cosmere: { name: "Cosmere", emoji: "🌌" },
  };

  // Coste y fuerza por rareza: [opción baja, opción alta]; el valor decide cuál sale.
  const STATS = {
    comun:      [[1, 1], [2, 2]],
    raro:       [[2, 3], [3, 3]],
    epico:      [[3, 4], [4, 5]],
    legendario: [[4, 5], [5, 6]],
  };
  const VALUE_SPLIT = { comun: 37, raro: 70, epico: 170, legendario: 420 };

  function hash(n) {               // número fijo por id (para que la carta siempre salga igual)
    let x = (Number(n) * 2654435761) >>> 0;
    x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13;
    return (x >>> 0) / 4294967296;
  }

  function animeRole(id) {          // anime: rol al azar pero fijo por personaje (45/30/25)
    const r = hash(id + 7);
    return r < 0.45 ? "dano" : r < 0.75 ? "tanque" : "soporte";
  }

  /* src: { id, name, source: anime|lol|cosmere, race (clave de Hermandad), raceLabel,
   *        tier, value, role, image, credit, extra } */
  function makeAlly(src) {
    const tier = TIERS.includes(src.tier) ? src.tier : "comun";
    const high = (src.value || 0) >= VALUE_SPLIT[tier] || hash(src.id) < 0.25;
    const [cost, str] = STATS[tier][high ? 1 : 0];
    const role = ROLES[src.role] ? src.role : animeRole(src.id);
    const abil = [ROLES[role].abil];
    if (tier === "legendario") abil.push("leyenda");
    return {
      id: src.id, type: "aliado", name: src.name, source: src.source, race: src.race,
      raceLabel: src.raceLabel || src.race, tier, value: src.value || 0, role, cost, str, abil,
      image: src.image, splash: src.splash || null, credit: src.credit || "", extra: src.extra || "",
    };
  }

  // Objetos: [id, nombre, tipo, rareza, coste, emoji, efecto, texto]
  const O = [
    [101, "Impulso",            "talisman", "comun", 1, "💨", "impulso",      "Un aliado tuyo gana +2 de fuerza este turno."],
    [102, "Sanación",           "talisman", "comun", 1, "💚", "sanacion",     "Devuelve 3 cartas de tu cementerio al fondo de tu castillo."],
    [103, "Refuerzos",          "talisman", "comun", 2, "📯", "refuerzos",    "Roba 2 cartas."],
    [104, "Rayo",               "talisman", "raro",  2, "🌩️", "rayo",         "Destruye un aliado rival de fuerza 3 o menos."],
    [105, "Asedio",             "talisman", "raro",  2, "🔥", "asedio",       "El rival bota 3 cartas de su castillo."],
    [106, "Resurrección",       "talisman", "raro",  3, "🕯️", "resurreccion", "Regresa a tu mano el último aliado de tu cementerio."],
    [107, "Destierro",          "talisman", "epico", 4, "🌀", "destierro",    "Destruye un aliado rival."],
    [108, "Tormenta",           "talisman", "epico", 4, "🌪️", "tormenta",     "Destruye todos los aliados de fuerza 2 o menos (de ambos lados)."],
    [111, "Daga",               "arma",     "comun", 1, "🗡️", "arma",         "El aliado equipado gana +1 de fuerza."],
    [112, "Escudo de Bronce",   "arma",     "comun", 1, "🛡️", "arma",         "El aliado equipado gana +3 de fuerza al bloquear."],
    [113, "Espada",             "arma",     "raro",  2, "⚔️", "arma",         "El aliado equipado gana +2 de fuerza."],
    [114, "Lanza Celeste",      "arma",     "epico", 3, "🔱", "arma",         "El aliado equipado gana +1 de fuerza y es Imbloqueable."],
    [121, "Altar del Oro",      "totem",    "raro",  3, "🪙", "totem_oro",    "Tienes 1 oro extra cada turno."],
    [122, "Muralla",            "totem",    "epico", 3, "🧱", "totem_muralla","Cada vez que el rival ataca, recibes 2 de daño menos en total."],
    [123, "Estandarte de Guerra","totem",   "epico", 4, "🚩", "totem_guerra", "Tus aliados tienen +1 de fuerza al atacar."],
    [124, "Biblioteca Antigua", "totem",    "epico", 4, "📚", "totem_saber",  "Robas 1 carta extra al inicio de tu turno."],
  ];
  // Bonus de cada arma: [al atacar, al bloquear, imbloqueable]
  const WEAPON = { 111: [1, 1, false], 112: [0, 3, false], 113: [2, 2, false], 114: [1, 1, true] };

  const ORO = { id: 0, type: "oro", name: "Oro", tier: "comun", cost: 0, emoji: "🪙",
                text: "Bájalo a tu reserva (1 por turno). Cada oro de la reserva paga 1 de coste por turno." };

  const OBJECTS = {};
  for (const [id, name, type, tier, cost, emoji, effect, text] of O) {
    OBJECTS[id] = { id, type, name, tier, cost, emoji, effect, text,
                    image: "art/obj_" + id + ".jpg", credit: "Arte: J. W. Bjerk · CC-BY 3.0" };
  }
  const TYPE_LABEL = { oro: "Oro", aliado: "Aliado", talisman: "Talismán", arma: "Arma", totem: "Tótem" };

  const LEGAL = {
    riot: "Mitos SBT no está respaldado por Riot Games y no refleja las opiniones de Riot Games ni de " +
          "nadie oficialmente involucrado en producir o administrar las propiedades de Riot Games. " +
          "Riot Games y todas las propiedades asociadas son marcas comerciales o marcas registradas de Riot Games, Inc.",
    anime: "Imágenes de personajes desde AniList (anilist.co). Cada personaje e ilustración pertenece a los " +
           "autores y estudios de su serie.",
    cosmere: "Cosmere © Brandon Sanderson / Dragonsteel. Ilustraciones de fans desde la Coppermind " +
             "(coppermind.net), con el nombre de su artista en cada carta. Uso no comercial.",
    fan: "Proyecto de fans gratuito y sin fines de lucro. No se vende ninguna carta.",
  };

  const api = { RARITIES, TIERS, ROLES, ABILITIES, SOURCES, OBJECTS, WEAPON, ORO, TYPE_LABEL, LEGAL,
                makeAlly, hash };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SBT_CARDS = api;
})(typeof window !== "undefined" ? window : globalThis);

/* Mitos SBT · servidor 1 vs 1 · generado por juntar.py (cards.js + engine.js + sala.js). No editar a mano. */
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
    hermandad:    { name: "Clan",         text: "Siempre: +1 si tienes otro aliado de su grupo (mismo anime, región o mundo) en juego. Con 2 o más: +2 y cuesta 1 menos al bajar. Con 3 o más: además entra listo para atacar." },
  };

  const SOURCES = {
    anime:   { name: "Anime",   emoji: "🎌" },
    lol:     { name: "League of Legends", emoji: "🎮" },
    cosmere: { name: "Cosmere", emoji: "🌌" },
    hp:      { name: "Harry Potter", emoji: "🪄" },
    gi:      { name: "Genshin Impact", emoji: "🌀" },
    hsr:     { name: "Honkai: Star Rail", emoji: "🚂" },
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
      image: src.image, splash: src.splash || null, credit: src.credit || "", extra: src.extra || "", gender: src.gender || null, elem: src.elem || null,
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
    [108, "Tormenta",           "talisman", "epico", 3, "🌪️", "tormenta",     "Destruye todos los aliados de fuerza 2 o menos (de ambos lados)."],
    [111, "Daga",               "arma",     "comun", 1, "🗡️", "arma",         "El aliado equipado gana +1 de fuerza."],
    [112, "Escudo de Bronce",   "arma",     "comun", 1, "🛡️", "arma",         "El aliado equipado gana +3 de fuerza al bloquear."],
    [113, "Espada",             "arma",     "raro",  2, "⚔️", "arma",         "El aliado equipado gana +2 de fuerza."],
    [114, "Lanza Celeste",      "arma",     "epico", 3, "🔱", "arma",         "El aliado equipado gana +1 de fuerza y es Imbloqueable en su próximo ataque (después de atacar, la Lanza se gasta)."],
    [121, "Altar del Oro",      "totem",    "raro",  3, "🪙", "totem_oro",    "Tienes 1 oro extra cada turno."],
    [122, "Muralla",            "totem",    "epico", 3, "🧱", "totem_muralla","Cada vez que el rival ataca, recibes 2 de daño menos en total."],
    [123, "Estandarte de Guerra","totem",   "epico", 3, "🚩", "totem_guerra", "Tus aliados tienen +1 de fuerza al atacar."],
    [124, "Biblioteca Antigua", "totem",    "epico", 3, "📚", "totem_saber",  "Robas 1 carta extra al inicio de tu turno."],
    // Harry Potter (ids 141+): funcionan en cualquier mazo; con un aliado de Harry Potter en juego rinden más (ver HP_OBJ_TEXT)
    [141, "Expecto Patronum",   "talisman", "comun", 1, "🦌", "sanacion",     "Devuelve 3 cartas de tu cementerio al fondo de tu castillo."],
    [142, "Accio",              "talisman", "comun", 2, "🪶", "refuerzos",    "Roba 2 cartas."],
    [143, "Expelliarmus",       "talisman", "raro",  2, "✨", "rayo",         "Destruye un aliado rival de fuerza 3 o menos."],
    [144, "Piedra de la Resurrección", "talisman", "raro", 3, "💎", "resurreccion", "Regresa a tu mano el último aliado de tu cementerio."],
    [145, "Avada Kedavra",      "talisman", "epico", 4, "💚", "destierro",    "Destruye un aliado rival."],
    [146, "Fuego Maldito",      "talisman", "epico", 3, "🔥", "tormenta",     "Destruye todos los aliados de fuerza 2 o menos (de ambos lados)."],
    [151, "Varita de Acebo",    "arma",     "comun", 1, "🪄", "arma",         "El aliado equipado gana +1 de fuerza."],
    [152, "Capa de Invisibilidad", "arma",  "raro",  2, "🧥", "arma",         "El aliado equipado es Imbloqueable en su próximo ataque (después, la Capa se gasta)."],
    [153, "Espada de Gryffindor", "arma",   "raro",  2, "🗡️", "arma",         "El aliado equipado gana +2 al atacar."],
    [154, "Varita de Saúco",    "arma",     "epico", 3, "🪄", "arma",         "El aliado equipado gana +2 al atacar y +2 al bloquear."],
    [161, "Gringotts",          "totem",    "raro",  3, "🏦", "totem_oro",    "Tienes 1 oro extra cada turno."],
    [162, "Sala de los Menesteres", "totem", "epico", 3, "🚪", "totem_muralla","Cada vez que el rival ataca, recibes 2 de daño menos en total."],
    [163, "Sombrero Seleccionador", "totem", "epico", 3, "🎩", "totem_saber", "Robas 1 carta extra al inicio de tu turno."],
  ];
  // Oros especiales: cuentan como oro (no ocupan los 20 cupos), máx. 3 copias y 8 en total por mazo.
  // [id, nombre, rareza, emoji, efecto, texto]
  const GOLDS = [
    [131, "Oro de Linaje: Anime",   "raro",  "🎌", "oro_anime",    "Mientras esté en tu reserva, tus aliados de anime tienen +1."],
    [132, "Oro de Linaje: LoL",     "raro",  "🎮", "oro_lol",      "Mientras esté en tu reserva, tus aliados de LoL tienen +1."],
    [133, "Oro de Linaje: Cosmere", "raro",  "🌌", "oro_cosmere",  "Mientras esté en tu reserva, tus aliados del Cosmere tienen +1."],
    [139, "Oro de Linaje: Harry Potter", "raro", "🪄", "oro_hp",   "Mientras esté en tu reserva, tus aliados de Harry Potter tienen +1."],
    [140, "Galeón de Gringotts", "comun", "🪙", "oro_sabio",   "Al bajarlo robas 1 carta, pero ese turno no te da oro. Desde el turno siguiente paga 1, como cualquier oro."],
    [164, "Oro de Linaje: Genshin", "raro", "🌀", "oro_gi",      "Mientras esté en tu reserva, tus aliados de Genshin Impact tienen +1."],
    [165, "Oro de Linaje: Star Rail", "raro", "🚂", "oro_hsr",   "Mientras esté en tu reserva, tus aliados de Honkai: Star Rail tienen +1."],
    [166, "Mora",                   "comun", "🪙", "oro_sabio",   "Al bajarlo robas 1 carta, pero ese turno no te da oro. Desde el turno siguiente paga 1, como cualquier oro."],
    [167, "Jade Estelar",           "comun", "💎", "oro_guerrero", "Al bajarlo, tu aliado más fuerte gana +2 este turno (si no tienes, el próximo que bajes)."],
    [134, "Oro del Clan",           "epico", "🤝", "oro_clan",     "Mientras esté en tu reserva, el bonus de Clan da +1 extra."],
    [135, "Oro Guerrero",           "comun", "⚔️", "oro_guerrero", "Al bajarlo, tu aliado más fuerte gana +2 este turno (si no tienes, el próximo que bajes)."],
    [136, "Oro Muralla",            "raro",  "🛡️", "oro_muralla",  "Mientras esté en tu reserva, tus aliados tienen +1 al bloquear."],
    [137, "Oro Sabio",              "comun", "📜", "oro_sabio",    "Al bajarlo robas 1 carta, pero ese turno no te da oro. Desde el turno siguiente paga 1, como cualquier oro."],
    [138, "Oro Sanador",            "comun", "💧", "oro_sanador",  "Al bajarlo, devuelve 1 carta de tu cementerio al fondo de tu castillo."],
  ];
  // Sinergias de franquicia (con 3 o más aliados de esa franquicia en juego)
  const FRANCHISE = {
    lol:     { name: "Subir de nivel",      text: "Siempre: cuando un aliado de LoL destruye a otro en un choque y sobrevive, sube de nivel: +1 permanente (máx. +2)." },
    anime:   { name: "Nakama",              text: "Al ser destruido: cuando cae un aliado de anime, tus otros aliados de anime ganan +1 permanente." },
    cosmere: { name: "Investidura",         text: "Siempre: tus talismanes cuestan 1 menos." },
    hp:      { name: "Copa de las Casas",   text: "Al bajar: si bajas a alguien de una casa de Hogwarts y ya tienes en juego a alguien de otra casa, robas 1 carta (una vez por turno)." },
    gi:      { name: "Reacción elemental",  text: "Una vez por partida: al bajar un aliado de Genshin teniendo en juego otro de distinto elemento, el que bajas gana +1 al atacar para siempre." },
    hsr:     { name: "Ruptura",             text: "Siempre: tus aliados de Star Rail de coste 2 o menos tienen +1 al atacar." },
  };
  // Identidades: se activan si las eliges como Estandarte de tu mazo (5+ aliados de esa región o mundo).
  const IDENTITIES = {
    "lol:Demacia":            { name: "Valor de Demacia",   emoji: "🛡️", text: "Tus aliados de Demacia tienen +1 al bloquear." },
    "lol:Noxus":              { name: "Fuerza Noxiana",     emoji: "🪓", text: "Tus aliados de Noxus tienen +1 al atacar." },
    "lol:Jonia":              { name: "Equilibrio",         emoji: "🍃", text: "Cuando entra un aliado de Jonia, devuelve 1 carta de tu cementerio al castillo." },
    "lol:Freljord":           { name: "Corazón de Hielo",   emoji: "❄️", text: "Tus aliados de Freljord sobreviven a los empates." },
    "lol:Zaun":               { name: "Hextech",            emoji: "⚙️", text: "Con 2+ aliados de Zaun o Piltover, tus armas cuestan 1 menos." },
    "lol:Piltover":           { name: "Hextech",            emoji: "⚙️", text: "Con 2+ aliados de Zaun o Piltover, tus armas cuestan 1 menos." },
    "lol:Islas de la Sombra": { name: "Niebla Negra",       emoji: "👻", text: "Cuando cae un aliado de las Islas de la Sombra, robas 1 carta." },
    "lol:Shurima":            { name: "Ascensión",          emoji: "☀️", text: "Tus aliados de Shurima tienen +1 por cada 5 cartas en tu cementerio (máx. +2)." },
    "lol:Targon":             { name: "Aspecto Celestial",  emoji: "🌠", text: "Tus aliados de Targon no pueden ser bloqueados." },
    "lol:El Vacío":           { name: "Hambre del Vacío",   emoji: "🕳️", text: "Cuando un aliado del Vacío destruye a otro en un choque, gana +1 permanente (máx. +2)." },
    "lol:Aguas Estancadas":   { name: "Saqueo",             emoji: "🏴‍☠️", text: "Si un aliado de Aguas Estancadas hace daño directo, robas 1 carta." },
    "lol:Ciudad de Bandle":   { name: "Travesura",          emoji: "🍄", text: "Tus aliados de Bandle de coste 2 o menos tienen +1." },
    "lol:Ixtal":              { name: "Elementalismo",      emoji: "🌿", text: "Después de usar un talismán, tus aliados de Ixtal tienen +1 este turno." },
    "cos:Scadrial":           { name: "Alomancia",          emoji: "🔩", text: "Tus aliados de Scadrial tienen +1 al atacar por cada talismán que usaste este turno (máx. +2)." },
    "cos:Roshar":             { name: "Juramentos",         emoji: "⚡", text: "Cuando un aliado de Roshar sobrevive a un choque, gana +1 permanente (máx. +2)." },
    "hp:Gryffindor":          { name: "Valentía",           emoji: "🦁", text: "Tus aliados de Gryffindor tienen +1 al atacar." },
    "hp:Slytherin":           { name: "Ambición",           emoji: "🐍", text: "Tus aliados de Slytherin tienen +1 mientras tu castillo tenga menos cartas que el del rival." },
    "hp:Ravenclaw":           { name: "Ingenio",            emoji: "🦅", text: "Tus aliados de Ravenclaw tienen +1 mientras tengas 4 o más cartas en la mano." },
    "hp:Hufflepuff":          { name: "Lealtad",            emoji: "🦡", text: "Tus aliados de Hufflepuff tienen +1 al bloquear." },
    "cos:Nalthis":            { name: "Aliento",            emoji: "🌈", text: "Cuando entra un aliado de Nalthis, devuelve 1 carta de tu cementerio al castillo." },
  };
  /* Arquetipos: tipos que cruzan las tres franquicias (como las razas de Mitos y Leyendas: Dragón, Sombra…).
     Se reconocen por el nombre, la skin, el campeón, la serie o el mundo. Una carta puede tener más de uno. */
  const ARCHETYPES = {
    sombra:    { name: "Sombra",     emoji: "🌑", text: "Maldición: Al ser destruido: cuando cae uno de tus aliados Sombra, el rival bota 1 carta.",
      kw: /\b(voldemort|bellatrix|mortífagos?|greyback|nagini|tom riddle|lucius malfoy|quirrell|pettigrew|umbridge|shadow\w*|blood ?moon|death ?sworn|nightbringer|dark ?star|darkness|night ?hunter|reaper|vampir\w*|ghoul|cursed?|uchiha|itachi|madara|sasuke|obito|akaza|muzan|sukuna|geto|mahito|kaneki|lelouch|yagami|ryuk|aizen|ulquiorra|makima|marsh|inquisitor|nightblood|lord ruler|threnody|darkin|eclipse|tokyo ghoul|jujutsu kaisen|chainsaw man|death note|berserk)\b/i },
    relampago: { name: "Relámpago",  emoji: "⚡", text: "Velocidad del rayo: Al bajar: tus aliados Relámpago entran listos para atacar.",
      kw: /\b(storm\w*|thunder\w*|lightning|electro\w*|volt\w*|zeus|raiden|killua|zenitsu|kakashi|misaka|laxus|enel|kaladin|szeth|dalinar|windrunner|kennen|zeri|volibear|roshar|palabras radiantes|juramentada|el camino de los reyes)\b/i },
    dragon:    { name: "Dragón",     emoji: "🐉", text: "Aliento de dragón: Siempre: tus aliados Dragón tienen +1 al atacar.",
      kw: /\b(colacuerno|dragon\w*|drake|wyrm|fire\w*|flame\w*|blaze|ember\w*|inferno|infernal|phoenix|solar|smolder|shyvana|aurelion|brand|annie|natsu|rengoku|ace|endeavor|escanor|mustang|zuko|igneel|pyro\w*|fairy tail|dragon ball)\b/i },
    hielo:     { name: "Hielo",      emoji: "❄️", text: "Escarcha: Siempre: tus aliados Hielo tienen +1 al bloquear.",
      kw: /\b(ice|frost\w*|snow\w*|winter|glacial|cryo\w*|freez\w*|frozen|todoroki|esdeath|fullbuster|rukia|hitsugaya|aokiji|kuzan|lissandra|anivia|ashe|sejuani|nunu|braum|trundle)\b/i },
    estelar:   { name: "Estelar",    emoji: "✨", text: "Constelación: Al bajar: un aliado Estelar te hace robar 1 carta (una vez por turno).",
      kw: /\b(sirius black|fawkes|luna lovegood|star\w*|cosmic|celestial|dawnbringer|arcana|astral|galax\w*|sunlight|zoe|taric|leona|diana|pantheon|soraka|sailor moon|usagi|stardust|hoid|frieren|gurren lagann)\b/i },
    mecha:     { name: "Mecha",      emoji: "🤖", text: "Sobrecarga: Siempre: tus armas cuestan 1 menos y tus aliados Mecha con arma tienen +1.",
      kw: /\b(mecha|mech|project|pulsefire|battlecast|arcade|cyber\w*|robot\w*|android|program|gundam|evangelion|shinji|asuka|ayanami|elric|genos|alphonse|wax|wayne|marasi|hextech|fullmetal alchemist|code geass)\b/i },
    academia:  { name: "Academia",   emoji: "🎓", text: "Compañeros de clase: Siempre: tus aliados Academia tienen +1 por cada otro Academia en juego (hasta +2).",
      kw: /\b(academy|academia|school|student|classroom|alumno de hogwarts|haikyu\w*|midoriya|bakugo|all might|koro|nagisa|kageyama|kuroko)\b/i },
  };
  /* Alomancia (Scadrial): cada alomante quema un metal con su propio efecto. Los Nacidos de la Bruma queman todos. */
  const METALS = {
    acero:    { name: "Acero",    emoji: "🔩", who: "Lanzamonedas", text: "+1 al atacar." },
    peltre:   { name: "Peltre",   emoji: "💪", who: "Violento",     text: "+1 al atacar y al bloquear." },
    estano:   { name: "Estaño",   emoji: "👁️", who: "Ojo de estaño", text: "+1 al bloquear." },
    laton:    { name: "Latón",    emoji: "😌", who: "Aplacador",    text: "Si tienes otro alomante en juego, los aliados rivales tienen -1 al atacar." },
    bronce:   { name: "Bronce",   emoji: "🔔", who: "Buscador",     text: "Al entrar, robas 1 carta." },
    bendaleo: { name: "Bendaleo", emoji: "⏩", who: "Deslizador",   text: "Entra listo para atacar." },
    cadmio:   { name: "Cadmio",   emoji: "⏳", who: "Pulsador",     text: "Al entrar, el rival bota 1 carta." },
    nacido:   { name: "Todos los metales", emoji: "🌫️", who: "Nacido de la Bruma",
                text: "Quema todos los metales: entra listo, +1 al atacar y al bloquear, y +1 más si tienes otro alomante en juego." },
  };
  const ALLOMANCY = {   // id de la carta del Cosmere → metal (nunca cambiar los ids)
    5000001: "nacido", 5000003: "nacido", 5000004: "nacido", 5000005: "nacido", 5000008: "nacido", 5000009: "nacido",
    5000010: "nacido", 5000013: "nacido", 5000011: "estano", 5000012: "bronce", 5000014: "laton", 5000015: "peltre",
    5000018: "acero", 5000019: "acero", 5000020: "bendaleo", 5000021: "cadmio",
  };
  const metalOf = card => (card && ALLOMANCY[card.id]) || null;
  /* Feruquimia (Sazed, el Lord Legislador, Wax): cada turno que no ataca guarda 1 de fuerza (máx. 2) y la libera toda en su próximo choque. */
  const FERUCHEMY = { 5000006: 1, 5000007: 1, 5000008: 1, 5000009: 1, 5000018: 1, 5000019: 1 };
  const FERU_TEXT = "Feruquimia: cada turno en que no ataca guarda 1 de fuerza (hasta 2) y la libera toda en su próximo choque.";

  const _arch = new Map();
  function archetypesOf(card) {
    if (!card || card.type !== "aliado") return [];
    const key = card.id + "|" + card.name;
    if (_arch.has(key)) return _arch.get(key);
    // v58: en Genshin y Star Rail no se mira la saga ("Star Rail" no es Estelar), sino nombre, región y elemento
    const txt = (card.source === "gi" || card.source === "hsr" ? [card.name, card.raceLabel, card.elem] : [card.name, card.extra, card.raceLabel]).filter(Boolean).join(" ");
    const out = Object.keys(ARCHETYPES).filter(k => ARCHETYPES[k].kw.test(txt));
    // v49: en Harry Potter solo Harry es Relámpago (antes "Harry Potter" en la saga hacía Relámpago a las 52 cartas)
    if (card.source === "hp" && /^Harry Potter\b/.test(card.name) && !out.includes("relampago")) out.unshift("relampago");
    _arch.set(key, out); return out;
  }

  const SYNERGY_TEXT = {
    escolta: "Escolta: con un Tanque y un Soporte en juego, tus Tanques tienen +1 al bloquear.",
    lanza: "Punta de lanza: con un Daño y un Tanque en juego, tus Daños tienen +1 al atacar.",
    maestro: "Maestro de armas: un aliado de Daño con arma recibe +1 extra.",
    multiverso: "Multiverso: con al menos un aliado de anime, uno de LoL y uno del Cosmere en juego, tienes +1 oro cada turno.",
    protagonista: "Espíritu de protagonista: un aliado de anime que choca contra uno más fuerte gana +1 en ese choque.",
    hermandad: "Clan: Siempre: +1 con otro aliado de su grupo en juego. Con 2 o más: +2 y cuesta 1 menos al bajar. Con 3 o más: además entra listo para atacar.",
    formacion: "Formación: si tienes un Daño, un Tanque y un Soporte en juego, todos tus aliados tienen +1.",
    aura: "Aura legendaria: cada Legendario da +1 a los otros aliados de su mismo grupo.",
    llamado: "Llamado: Al bajar: un Legendario busca en tu castillo un aliado de su grupo o arquetipo y lo pone en tu mano.",
  };

  // Bonus de cada arma: [al atacar, al bloquear, imbloqueable]
  const WEAPON = { 111: [1, 1, false], 112: [0, 3, false], 113: [2, 2, false], 114: [1, 1, true],
                   151: [1, 1, false], 152: [0, 0, true], 153: [2, 0, false], 154: [2, 2, false] };
  // Objetos de Harry Potter: arte propio y un extra si hay un aliado de la saga
  const HP_OBJ = new Set([141, 142, 143, 144, 145, 146, 151, 152, 153, 154, 161, 162, 163, 140]);
  const HP_OBJ_TEXT = "Magia de Hogwarts: con un aliado de Harry Potter en juego, sus hechizos cuestan 1 menos y sus armas dan +1 más a los aliados de la saga.";

  const ORO = { id: 0, type: "oro", name: "Oro", tier: "comun", cost: 0, emoji: "🪙", image: "art/coin_0.svg", coin: "art/coinm_0.svg",
                text: "Bájalo a tu reserva (1 por turno). Cada oro de la reserva paga 1 de coste por turno." };

  const OBJECTS = {};
  for (const [id, name, type, tier, cost, emoji, effect, text] of O) {
    OBJECTS[id] = HP_OBJ.has(id)
      ? { id, type, name, tier, cost, emoji, effect, text: text + (type === "talisman" ? " ✨ Con un aliado de Harry Potter en juego cuesta 1 menos." : type === "arma" ? " ✨ En un aliado de Harry Potter da +1 más." : ""), hp: type === "talisman" || type === "arma",
          image: "art/obj_" + id + ".jpg", credit: "Arte: J. W. Bjerk · CC-BY 3.0" }
      : { id, type, name, tier, cost, emoji, effect, text,
          image: "art/obj_" + id + ".jpg", credit: "Arte: J. W. Bjerk · CC-BY 3.0" };
  }
  for (const [id, name, tier, emoji, effect, text] of GOLDS) {
    OBJECTS[id] = { id, type: "oro", special: true, name, tier, cost: 0, emoji, effect, text, image: "art/coin_" + id + ".svg", coin: "art/coinm_" + id + ".svg" };
  }
  const TYPE_LABEL = { oro: "Oro", aliado: "Aliado", talisman: "Talismán", arma: "Arma", totem: "Tótem" };

  const LEGAL = {
    riot: "Mitos SBT no está respaldado por Riot Games y no refleja las opiniones de Riot Games ni de " +
          "nadie oficialmente involucrado en producir o administrar las propiedades de Riot Games. " +
          "Riot Games y todas las propiedades asociadas son marcas comerciales o marcas registradas de Riot Games, Inc.",
    anime: "Imágenes de personajes desde AniList (anilist.co). Cada personaje e ilustración pertenece a los " +
           "autores y estudios de su serie.",
    hp: "Harry Potter y sus personajes © J. K. Rowling / Warner Bros. Proyecto de fans sin relación con ellos. " +
        "Los escudos de las casas son dibujos propios del juego; los dibujos de fans llevan el nombre de su artista.",
    cosmere: "Cosmere © Brandon Sanderson / Dragonsteel. Ilustraciones de fans desde la Coppermind " +
             "(coppermind.net), con el nombre de su artista en cada carta. Uso no comercial.",
    hoyo: "Genshin Impact y Honkai: Star Rail © HoYoverse (COGNOSPHERE). Arte y voces de los juegos, servidos por Project Amber / Yatta " +
          "(yatta.moe). Contenido de fans, privado y sin fines de lucro, según las pautas de creaciones de fans de HoYoverse. " +
          "Mitos SBT no está respaldado por HoYoverse.",
    fan: "Proyecto de fans gratuito y sin fines de lucro. No se vende ninguna carta.",
  };

  const api = { HP_OBJ_TEXT, RARITIES, TIERS, ROLES, ABILITIES, SOURCES, OBJECTS, WEAPON, ORO, TYPE_LABEL, LEGAL, FRANCHISE, SYNERGY_TEXT, IDENTITIES,
                ARCHETYPES, archetypesOf, METALS, ALLOMANCY, metalOf, FERUCHEMY, FERU_TEXT, makeAlly, hash };
  root.SBT_CARDS = api;
})(typeof window !== "undefined" ? window : globalThis);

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
  const C = root.SBT_CARDS || null;

  const DECK_SIZE = 40, MAX_NON_GOLD = 26, MIN_ALLIES = 8, MAX_OBJ_COPIES = 3, MAX_SPECIAL_GOLD = 8;
  const OPEN_GOLD = 1, SECOND_BONUS = 0, SECOND_DRAW = 0, LUCKY_COIN = 1, LUCK_LAST = 2, SECOND_HAND = 0;      // quien juega segundo: Moneda de la suerte, +1 oro solo en su primer turno (LUCK_LAST)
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
      else if (c.id !== 0) { copies[c.id] = (copies[c.id] || 0) + 1; }
    }
    for (const [id, n] of Object.entries(copies)) {
      if (n > MAX_OBJ_COPIES) errors.push(`Máximo ${MAX_OBJ_COPIES} copias de ${C.OBJECTS[id].name}.`);
    }
    if (allies.length < MIN_ALLIES) errors.push(`Necesitas al menos ${MIN_ALLIES} aliados (tienes ${allies.length}).`);
    const nonGold = cards.filter(c => c.type !== "oro").length, special = cards.filter(c => c.type === "oro" && c.id !== 0).length;
    if (nonGold > MAX_NON_GOLD) errors.push(`Máximo ${MAX_NON_GOLD} cartas que no sean oro (tienes ${nonGold}).`);
    if (special > MAX_SPECIAL_GOLD) errors.push(`Máximo ${MAX_SPECIAL_GOLD} oros especiales (tienes ${special}).`);
    if (cards.length > DECK_SIZE) errors.push(`El mazo no puede pasar de ${DECK_SIZE} cartas.`);
    const gold = Math.max(0, DECK_SIZE - cards.length);
    const deck = cards.concat(Array.from({ length: gold }, () => C.ORO));
    return { ok: errors.length === 0, errors, gold, deck };
  }

  /* Arma un mazo automático con lo que hay en la colección: los mejores aliados y objetos. */
  function autoDeck(allies, objects, theme) { return fillWithAllies(autoDeckBase(allies, objects, theme), allies); }
  /* Si no hay objetos suficientes para llegar a MAX_NON_GOLD, completa con los aliados que queden (los más baratos y fuertes primero),
     para que el mazo no se rellene con oros de más. */
  function fillWithAllies(cards, allies) {
    const nonGold = () => cards.filter(c => c.type !== "oro").length;
    if (nonGold() >= MAX_NON_GOLD) return cards;
    const inDeck = new Set(cards.filter(c => c.type === "aliado").map(c => c.id));
    const rest = allies.filter(a => !inDeck.has(a.id)).sort((a, b) => (a.cost - b.cost) || (b.str - a.str));
    const add = [];
    for (const a of rest) { if (nonGold() + add.length >= MAX_NON_GOLD) break; add.push(a); inDeck.add(a.id); }
    return add.concat(cards);
  }
  function autoDeckBase(allies, objects /* {id: cantidad} */, theme /* llave de temática, opcional */) {
    if (theme) {          // con temática: primero todos los de la temática (por curva y fuerza), después los mejores del resto
      const inT = allies.filter(a => themesOf(a).includes(theme));
      if (inT.length) {
        // v48: de la temática, solo las que hacen falta para el Estandarte (+2 de colchón), las más fuertes; el resto, lo mejor de la colección
        const kind = theme.split(":")[0], need = (BANNER_MIN[kind] || 6) + 2;
        const base = autoDeckBase(inT, {}, null).filter(c => c.type === "aliado").sort((a, b) => (b.str - a.str) || (a.cost - b.cost)).slice(0, need);
        const rest = autoDeckBase(allies.filter(a => !base.includes(a)), objects, null);
        const restA = rest.filter(c => c.type === "aliado"), restO = rest.filter(c => c.type !== "aliado");
        const pick = base.concat(restA).slice(0, Math.max(14, base.length));
        const nonGoldObjs = restO.filter(c => c.type !== "oro").slice(0, Math.max(0, MAX_NON_GOLD - pick.length));
        let golds = restO.filter(c => c.type === "oro");
        const src = theme.startsWith("fr:") ? theme.slice(3) : (inT[0] && inT[0].source);
        const linaje = Object.values(C.OBJECTS).find(o => o.effect === "oro_" + src);
        if (linaje && objects[linaje.id]) golds = Array(Math.min(objects[linaje.id], MAX_OBJ_COPIES)).fill(linaje).concat(golds.filter(g => g !== linaje));
        return pick.concat(nonGoldObjs, golds.slice(0, MAX_SPECIAL_GOLD));
      }
    }
    const sorted = allies.slice().sort((a, b) => (b.str - a.str) || (b.value - a.value));
    // Curva de costes (para no quedar con un mazo caro): 5 de coste 1-2, 4 de coste 3, 3 de coste 4 y 2 de coste 5+;
    // dentro de cada tramo, los más fuertes. Si falta en un tramo, se completa con los mejores que queden.
    const SLOTS = [[1, 2, 5], [3, 3, 4], [4, 4, 3], [5, 99, 2]];
    const pickA = [], used = new Set();
    for (const [lo, hi, n] of SLOTS) for (const a of sorted.filter(a => a.cost >= lo && a.cost <= hi).slice(0, n)) { pickA.push(a); used.add(a); }
    for (const a of sorted.slice().sort((a, b) => (a.cost - b.cost) || (b.str - a.str))) { if (pickA.length >= 14) break; if (!used.has(a)) { pickA.push(a); used.add(a); } }
    const objs = [];
    const golds = [];
    for (const id of Object.keys(objects).map(Number).filter(id => C.OBJECTS[id] && C.OBJECTS[id].type === "oro")) {
      for (let k = 0; k < Math.min(objects[id], MAX_OBJ_COPIES) && golds.length < MAX_SPECIAL_GOLD; k++) golds.push(C.OBJECTS[id]);
    }
    const order = Object.keys(objects).map(Number).filter(id => C.OBJECTS[id] && C.OBJECTS[id].type !== "oro")
      .sort((a, b) => C.RARITIES[C.OBJECTS[b].tier].order - C.RARITIES[C.OBJECTS[a].tier].order);
    for (const id of order) {
      for (let k = 0; k < Math.min(objects[id], MAX_OBJ_COPIES) && pickA.length + objs.length < MAX_NON_GOLD; k++) {
        objs.push(C.OBJECTS[id]);
      }
    }
    return pickA.concat(objs, golds);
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
    [deckA, deckB].forEach((d, i) => {
      const optsB = bannerOptions(d), want = opts.banners && opts.banners[i];
      g.players[i].banner = want && optsB.some(o => o.key === want) ? want : (optsB[0] ? optsB[0].key : null);
    });
    for (const p of g.players) drawStartingHand(g, p);
    g.active = opts.first != null ? opts.first : (rng() < 0.5 ? 0 : 1);
    if (LUCKY_COIN) { const p2 = g.players[1 - g.active]; p2.luck = LUCKY_COIN; log(g, `🍀 Moneda de la suerte: ${p2.name} tiene +${LUCKY_COIN} oro en su primer turno`, 1 - g.active); }
    if (SECOND_HAND) { const p2 = g.players[1 - g.active]; for (let k = 0; k < SECOND_HAND && p2.castle.length; k++) p2.hand.push(p2.castle.shift()); }   // quien juega segundo parte con más cartas
    // Oro inicial (como en Mitos y Leyendas): cada uno parte con oro ya en su reserva, sacado del castillo.
    // Quien juega segundo recibe uno más para compensar que el otro parte.
    for (let i = 0; i < 2; i++) {
      const p = g.players[i], n = OPEN_GOLD + (i === g.active ? 0 : SECOND_BONUS);
      for (let k = 0; k < n; k++) {
        const j = p.castle.findIndex(x => x.card.type === "oro" && !x.card.special);
        const jj = j >= 0 ? j : p.castle.findIndex(x => x.card.type === "oro");
        if (jj >= 0) p.reserve.push(p.castle.splice(jj, 1)[0]);
      }
    }
    startTurn(g, true);
    // 1 vs 1 online: la partida se arma siempre en el mismo orden (anfitrión = 0) y el invitado la da vuelta
    // para verse abajo. Desde aquí el azar solo se usa en el cambio de mano, que va en el orden del servidor.
    if (opts.swap) {
      g.players.reverse(); g.active = 1 - g.active; g.swap = true;
      for (const e of g.log) if (e.who != null) e.who = 1 - e.who;
    }
    return g;
  }

  /* Mulligan: una vez al empezar, antes de jugar nada, devuelves tu mano al castillo, barajas y robas otra. */
  /* Mulligan (como Hearthstone): una vez al empezar, eliges qué cartas devolver (iids); vuelven al castillo,
     se baraja y robas la misma cantidad. Sin lista, cambias la mano entera. Siempre te queda al menos 1 oro si hay. */
  function mulligan(g, pi, iids) {
    const p = g.players[pi];
    if (p.mulled || g.turn > 2 || p.allies.length || p.goldUsed || p.playedGold) return { ok: false, reason: "Solo al empezar la partida." };
    const picked = !!(iids && iids.length);
    const out = picked ? p.hand.filter(x => iids.includes(x.iid)) : p.hand.slice();
    if (!out.length) return { ok: false, reason: "Elige al menos una carta." };
    p.hand = p.hand.filter(x => !out.includes(x));
    // como en Hearthstone: primero robas las nuevas y DESPUÉS vuelven las que cambiaste (no te pueden salir de nuevo).
    // Cada oro que devuelves se cambia por una carta que NO es oro (si quedan); lo demás, al azar.
    shuffle(p.castle, g.rng);
    const fresh = [];
    for (const x of out) {
      let j = 0;
      if (picked && x.card.type === "oro") { j = p.castle.findIndex(y => y.card.type !== "oro"); if (j < 0) j = 0; }
      if (p.castle.length) fresh.push(p.castle.splice(j, 1)[0]);
    }
    p.hand.push(...fresh);
    p.castle.push(...out); shuffle(p.castle, g.rng);
    // cambiar la mano entera (sin elegir): igual que la mano inicial, con al menos 1 oro
    if (!picked && !p.hand.some(x => x.card.type === "oro")) { const j = p.castle.findIndex(x => x.card.type === "oro"); if (j >= 0) { p.castle.push(p.hand.pop()); p.hand.push(p.castle.splice(j, 1)[0]); } }
    p.mulled = true; log(g, `🔄 ${p.name} cambia ${out.length} carta${out.length > 1 ? "s" : ""}`, pi);
    return { ok: true, n: out.length };
  }
  function log(g, text, who = null) { g.log.push({ turn: g.turn, who, text }); }

  function lose(g, pi, reason) {
    if (g.winner != null) return;
    g.winner = other(pi); g.phase = "over"; g.endReason = reason;
    log(g, `🏁 ${g.players[g.winner].name} gana: ${reason}`);
  }

  /* v48 · Robo ordenado: si ya tienes RULES.handGold oros en la mano (o RULES.lateGold+ en la reserva y al menos 1 en la mano),
     el oro que ibas a robar se va al fondo del castillo y robas la siguiente carta (una vez por robo; el castillo no cambia de tamaño). */
  const RULES = { handGold: 2, lateGold: 6, needGold: 3 };   // needGold: sin oro en la mano y con la reserva atrasada, busca un oro entre las 3 primeras
  function goldNeed(p) {
    return RULES.needGold && p.nTurns && p.nTurns <= 8 && !p.hand.some(x => x.card.type === "oro") && p.reserve.length < p.nTurns;
  }
  function goldSkip(p) {
    const hg = p.hand.filter(x => x.card.type === "oro").length;
    return (RULES.handGold && hg >= RULES.handGold) || (RULES.lateGold && hg >= 1 && p.reserve.length >= RULES.lateGold);
  }
  function draw(g, pi, n = 1) {
    const p = g.players[pi];
    for (let i = 0; i < n; i++) {
      if (!p.castle.length) { lose(g, pi, `${p.name} no tiene cartas para robar`); return; }
      if (p.castle[0].card.type !== "oro" && goldNeed(p)) {
        const k = p.castle.slice(0, RULES.needGold).findIndex(x => x.card.type === "oro");
        if (k > 0) { p.castle.unshift(p.castle.splice(k, 1)[0]); g.goldPulls = (g.goldPulls || 0) + 1; }
      } else if (p.castle.length > 1 && p.castle[0].card.type === "oro" && goldSkip(p)) {
        const k = p.castle.findIndex(x => x.card.type !== "oro");
        if (k > 0) { p.castle.push(p.castle.shift()); g.goldSkips = (g.goldSkips || 0) + 1; }
      }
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
  function hasGold(p, effect) { return p.reserve.filter(x => x.card.effect === effect).length; }
  const FRANCHISE_MIN = 3;
  function franchiseCount(p, src) { return p.allies.filter(a => a.card.source === src).length; }
  function franchiseOn(p, src) { return !!src && p.banner === "fr:" + src; }
  function formationOn(p) {
    const r = new Set(p.allies.map(a => a.card.role));
    return r.has("dano") && r.has("tanque") && r.has("soporte");
  }
  const IDENT_MIN = 2;
  function groupCount(p, race) { return p.allies.filter(a => a.card.race === race).length; }
  function identityOn(p, race) { return !!(C.IDENTITIES && C.IDENTITIES[race]) && p.banner === "id:" + race; }
  function hextechOn(p) { return p.banner === "id:lol:Zaun" || p.banner === "id:lol:Piltover"; }
  /* Estandarte (como el formato racial de Mitos y el poder de héroe de Hearthstone): al armar el mazo eliges UNO entre
     los que cumple tu mazo (6+ aliados de un arquetipo, 5+ de una región o mundo, 10+ de una franquicia) y su efecto
     está activo toda la partida. Si no eliges, se usa el que más cartas tenga. */
  const BANNER_MIN = { arch: 6, id: 5, fr: 10 };
  function bannerOptions(cards) {
    const al = cards.filter(c => c && c.type === "aliado"), out = [], cnt = {};
    const inc = k => { cnt[k] = (cnt[k] || 0) + 1; };
    for (const c of al) { for (const k of (C.archetypesOf ? C.archetypesOf(c) : [])) inc("arch:" + k); if (C.IDENTITIES && C.IDENTITIES[c.race]) inc("id:" + c.race); inc("fr:" + c.source); }
    for (const [k, n] of Object.entries(cnt)) { const t = k.split(":")[0]; if (n >= BANNER_MIN[t]) out.push({ key: k, n, need: BANNER_MIN[t] }); }
    return out.sort((a, b) => b.n / b.need - a.n / a.need);
  }
  /* Temáticas (para armar mazos): las mismas llaves de los Estandartes. */
  function themesOf(card) {
    if (!card || card.type !== "aliado") return [];
    const out = (C.archetypesOf ? C.archetypesOf(card) : []).map(k => "arch:" + k);
    if (C.IDENTITIES && C.IDENTITIES[card.race]) out.push("id:" + card.race);
    out.push("fr:" + card.source);
    return out;
  }
  function themeList() {
    const out = [];
    for (const k of Object.keys(C.ARCHETYPES || {})) out.push("arch:" + k);
    for (const k of Object.keys(C.IDENTITIES || {})) out.push("id:" + k);
    for (const k of Object.keys(C.FRANCHISE || {})) out.push("fr:" + k);
    return out.filter(k => bannerInfo(k)).map(k => ({ key: k, need: BANNER_MIN[k.split(":")[0]], ...bannerInfo(k) }));
  }
  function bannerInfo(key) {
    if (!key) return null;
    const [t, ...r] = key.split(":"), k = r.join(":");
    if (t === "arch" && C.ARCHETYPES[k]) return { key, emoji: C.ARCHETYPES[k].emoji, name: C.ARCHETYPES[k].name, text: C.ARCHETYPES[k].text };
    if (t === "id" && C.IDENTITIES[k]) return { key, emoji: C.IDENTITIES[k].emoji, name: C.IDENTITIES[k].name, text: C.IDENTITIES[k].text, sub: k.split(":")[1] };
    if (t === "fr" && C.FRANCHISE[k]) return { key, emoji: C.SOURCES[k].emoji, name: C.FRANCHISE[k].name, text: C.FRANCHISE[k].text };
    return null;
  }
  function hasRoles(p, ...roles) { const r = new Set(p.allies.map(a => a.card.role)); return roles.every(x => r.has(x)); }
  function multiverseOn(p) { const s = new Set(p.allies.map(a => a.card.source)); return s.has("anime") && s.has("lol") && s.has("cosmere"); }
  /* Sinergias activas de un jugador, para mostrarlas en la mesa: [{k, name, on, n, need}] */
  function activeSynergies(g, pi) {
    const p = g.players[pi], out = [];
    const B = bannerInfo(p.banner); if (B) out.push({ k: "banner", name: "Estandarte: " + B.name, emoji: B.emoji, on: true });
    const races = [];
    for (const r of races) out.push({ k: "id:" + r, name: C.IDENTITIES[r].name, emoji: C.IDENTITIES[r].emoji, on: identityOn(p, r) || (C.IDENTITIES[r].name === "Hextech" && hextechOn(p)), n: groupCount(p, r), need: IDENT_MIN });
    out.push({ k: "formacion", name: "Formación", on: formationOn(p), n: new Set(p.allies.map(a => a.card.role)).size, need: 3 });
    if (hasRoles(p, "tanque", "soporte")) out.push({ k: "escolta", name: "Escolta", on: true });
    if (hasRoles(p, "dano", "tanque")) out.push({ k: "lanza", name: "Punta de lanza", on: true });
    const archs = [];
    for (const k of archs) out.push({ k: "arch:" + k, name: C.ARCHETYPES[k].name, emoji: C.ARCHETYPES[k].emoji, on: k === "academia" ? archCount(p, k) >= 2 : archOn(p, k), n: archCount(p, k), need: ARCH_MIN });
    out.push({ k: "multiverso", name: "Multiverso", on: multiverseOn(p), n: new Set(p.allies.map(a => a.card.source)).size, need: 3 });
    return out;
  }
  /* Convocatoria (estilo dragones de Mitos y Leyendas): las cartas grandes se abaratan con su clan.
     Un aliado épico o legendario cuesta 1 menos por cada aliado de su misma raza, región o mundo en juego (máx. -2, mínimo 1). */
  const SUMMON_MAX = 2, ARCH_MIN = 2;
  const archOf = c => (C.archetypesOf ? C.archetypesOf(c) : []);
  const isArch = (c, k) => archOf(c).includes(k);
  function archCount(p, k) { return p.allies.filter(a => isArch(a.card, k)).length; }
  function archOn(p, k) { return p.banner === "arch:" + k; }
  const metal = c => (C.metalOf ? C.metalOf(c) : null);
  const FERU_MAX = 2;   // v48: antes 3 (Feruquimia salía muy fuerte en el informe de balance)
  const feru = c => !!(C.FERUCHEMY && C.FERUCHEMY[c.id]);
  const sameClan = (a, b) => a.race === b.race || archOf(a).some(k => archOf(b).includes(k));
  /* Clan (escalera): con 1 aliado más de su grupo en juego, +1 de fuerza; con 2+, +2 y cuesta 1 menos al bajar;
     con 3+, además entra listo para atacar. "Grupo" = mismo anime, región o mundo. */
  const clanMates = (p, card, self) => p.allies.filter(a => a !== self && a.card.race === card.race).length;
  function summonDiscount(p, card) {
    if (card.type !== "aliado") return 0;
    return clanMates(p, card) >= 2 ? 1 : 0;
  }
  /* Coste real de una carta (Investidura del Cosmere abarata los talismanes). */
  function costOf(g, pi, card) {
    const p = g.players[pi];
    const hpMagic = card.hp && p.allies.some(a => a.card.source === "hp") ? 1 : 0;   // Magia de Hogwarts
    if (card.type === "talisman") return Math.max(0, card.cost - (franchiseOn(p, "cosmere") ? 1 : 0) - hpMagic);
    if (card.type === "arma") return Math.max(0, card.cost - (hextechOn(p) ? 1 : 0) - (archOn(p, "mecha") ? 1 : 0));
    if (card.type === "aliado") return Math.max(card.cost ? 1 : 0, (card.cost || 0) - summonDiscount(p, card));
    return card.cost || 0;
  }

  function goldBase(p) { return p.reserve.length + hasTotem(p, "totem_oro") + (multiverseOn(p) ? 1 : 0); }
  function gold(g, pi) {
    const p = g.players[pi];
    return goldBase(p) + (p.luck || 0) - p.goldUsed;
  }
  // la Moneda de la suerte se gasta sola cuando pagas más de lo que tienes en la reserva (una vez por partida)
  function spendLuck(g, pi) {
    const p = g.players[pi];
    if (p.luck && p.goldUsed > goldBase(p)) { p.luck = 0; p.goldUsed -= 1; log(g, `🍀 ${p.name} gasta la Moneda de la suerte`, pi); }
  }

  function startTurn(g, first = false) {
    g.turn++;
    const pi = g.active, p = g.players[pi];
    if (p.luck && g.turn > LUCK_LAST) { p.luck = 0; log(g, `🍀 Se acabó la Moneda de la suerte de ${p.name}`, pi); }
    p.nTurns = (p.nTurns || 0) + 1;
    p.goldUsed = 0; p.playedGold = false; p.attacked = false; p.talisTurn = 0; p.starTurn = false; p.warriorPending = 0; p.copaTurn = false; p.rxTurn = false; p.brkTurn = false;
    for (const a of p.allies) { a.sick = false; a.temp = 0; }
    g.phase = "main"; g.attack = null;
    log(g, `── Turno ${g.turn}: ${p.name} ──`, pi);
    if (!first) draw(g, pi, 1 + hasTotem(p, "totem_saber") + (g.turn === 2 ? SECOND_DRAW : 0));   // quien juega segundo roba 1 extra en su primer turno
    else if (hasTotem(p, "totem_saber")) draw(g, pi, 1);
  }

  // ---------------- fuerza ----------------
  function weaponBonus(ally, mode) {
    let s = 0, unb = false;
    for (const w of ally.weapons) {
      const [atk, blk, u] = C.WEAPON[w.card.id] || [0, 0, false];
      const hp = w.card.hp && ally.card.source === "hp" ? 1 : 0;      // Magia de Hogwarts: arma de HP en aliado de HP
      s += (mode === "blk" ? blk : mode === "atk" ? atk : Math.max(atk, 0)) + hp;
      unb = unb || u;
    }
    return { s, unb };
  }

  const SYN_CAP = 3, TOTAL_CAP = 5;
  /* mode: "atk" (atacando), "blk" (bloqueando) o "base" (lo que se muestra en la mesa) */
  function strength(g, pi, ally, mode = "base") {
    const p = g.players[pi], c = ally.card;
    return c.str + breakdown(g, pi, ally, mode).reduce((t, b) => t + b.v, 0);
  }
  /* Desglose de bonus de un aliado: [{k, label, v}] (sin efectos secundarios; la mesa lo llama seguido). */
  function breakdown(g, pi, ally, mode = "base") {
    const p = g.players[pi], c = ally.card, out = [];
    const add = (k, label, v) => { if (v) out.push({ k, label, v }); };
    add("temp", "Impulso", ally.temp || 0);
    add("perm", "Nakama", ally.perm || 0);
    add("arma", "Armas", weaponBonus(ally, mode).s);
    const bros = p.allies.filter(o => o !== ally && o.card.race === c.race).length;
    if (bros) add("hermandad", "Clan", Math.min(2, bros) + (hasGold(p, "oro_clan") ? 1 : 0));
    add("aura", "Aura legendaria", Math.min(1, p.allies.filter(o => o !== ally && o.card.tier === "legendario" && o.card.race === c.race).length));
    if (formationOn(p)) add("formacion", "Formación", 1);
    if (c.source && hasGold(p, "oro_" + c.source)) add("linaje", "Oro de Linaje", 1);
    add("oath", "Juramentos", ally.oath || 0);
    add("lvl", "Nivel", ally.lvl || 0);
    add("rx", "Reacción elemental", mode === "atk" ? (ally.rx || 0) : 0);     // v59: solo al atacar
    add("feast", "Hambre del Vacío", ally.feast || 0);
    const idOn = identityOn(p, c.race);
    if (idOn && c.race === "lol:Shurima") add("ident", "Ascensión", Math.min(2, Math.floor(p.cem.length / 5)));
    if (idOn && c.race === "lol:Ciudad de Bandle" && c.cost <= 2) add("ident", "Travesura", 1);
    if (idOn && c.race === "lol:Ixtal" && p.talisTurn) add("ident", "Elementalismo", 1);
    if (idOn && c.race === "hp:Slytherin" && g.players[1 - pi] && p.castle.length < g.players[1 - pi].castle.length) add("ident", "Ambición", 1);
    if (idOn && c.race === "hp:Ravenclaw" && p.hand.length >= 4) add("ident", "Ingenio", 1);
    if (c.role === "dano" && ally.weapons && ally.weapons.length) add("maestro", "Maestro de armas", 1);
    if (isArch(c, "mecha") && archOn(p, "mecha") && ally.weapons && ally.weapons.length) add("arch", "Sobrecarga", 1);
    const m = metal(c);
    if (mode !== "base" && ally.store) add("feru", "Feruquimia", ally.store);
    if (m === "peltre") add("metal", "Peltre", 1);
    if (m === "nacido") add("metal", "Alomantes aliados", Math.min(1, p.allies.filter(o => o !== ally && metal(o.card)).length));   // v48: antes hasta +2
    if (isArch(c, "academia") && archOn(p, "academia")) add("arch", "Compañeros de clase", Math.min(2, p.allies.filter(o => o !== ally && isArch(o.card, "academia")).length));
    if (mode === "atk") {
      add("totem", "Estandarte de Guerra", hasTotem(p, "totem_guerra"));
      if (idOn && c.race === "lol:Noxus") add("ident", "Fuerza Noxiana", 1);
      if (c.source === "hsr" && franchiseOn(p, "hsr") && c.cost <= 2) add("fr", "Ruptura", 1);     // v59 · Estandarte Star Rail: solo coste 2 o menos
      if (idOn && c.race === "hp:Gryffindor") add("ident", "Valentía", 1);
      if (idOn && c.race === "cos:Scadrial") add("ident", "Alomancia", Math.min(2, p.talisTurn || 0));
      if (c.role === "dano" && hasRoles(p, "dano", "tanque")) add("lanza", "Punta de lanza", 1);
      if (isArch(c, "dragon") && archOn(p, "dragon")) add("arch", "Aliento de dragón", 1);
      if (m === "acero" || m === "nacido") add("metal", m === "nacido" ? "Nacido de la Bruma" : "Acero", 1);
      const foe = g.players[1 - pi];
      if (foe && foe.allies && foe.allies.some(o => metal(o.card) === "laton") && foe.allies.filter(o => metal(o.card)).length >= 2) add("metal", "Aplacado (Latón)", -1);
    }
    if (mode === "blk") {
      if (c.abil.includes("guardian")) add("guardian", "Guardián", 2);
      if (hasGold(p, "oro_muralla")) add("muralla", "Oro Muralla", 1);
      if (idOn && c.race === "lol:Demacia") add("ident", "Valor de Demacia", 1);
      if (idOn && c.race === "hp:Hufflepuff") add("ident", "Lealtad", 1);
      if (c.role === "tanque" && hasRoles(p, "tanque", "soporte")) add("escolta", "Escolta", 1);
      if (isArch(c, "hielo") && archOn(p, "hielo")) add("arch", "Escarcha", 1);
      if (m === "estano" || m === "nacido") add("metal", m === "nacido" ? "Nacido de la Bruma" : "Estaño", 1);
    }
    // tope: las sinergias suman como máximo +3 por aliado (armas, impulsos, Nakama y Feruquimia van aparte); así no se descontrola al final
    const SYN_FREE = { temp: 1, perm: 1, arma: 1, feru: 1, linaje: 1 };   // v48: el Oro de Linaje siempre se nota (no lo come el tope)
    const syn = out.filter(b => !SYN_FREE[b.k] && b.v > 0).reduce((t, b) => t + b.v, 0);
    if (syn > SYN_CAP) out.push({ k: "tope", label: `Tope de sinergias (máx. +${SYN_CAP})`, v: SYN_CAP - syn });
    // v49: tope total: sobre su fuerza base, un aliado gana como máximo +TOTAL_CAP (armas y oros incluidos);
    // no cuentan los efectos de un solo turno (Impulso) ni la Feruquimia guardada
    const tot = out.filter(b => b.k !== "temp" && b.k !== "feru").reduce((t, b) => t + b.v, 0);
    if (tot > TOTAL_CAP) out.push({ k: "tope", label: `Tope total (máx. +${TOTAL_CAP})`, v: TOTAL_CAP - tot });
    return out;
  }
  function unblockable(ally, g = null, pi = null) {
    if (ally.card.abil.includes("imbloqueable") || weaponBonus(ally, "atk").unb) return true;
    return !!g && ally.card.race === "lol:Targon" && identityOn(g.players[pi], "lol:Targon");
  }
  function hasBrotherhood(g, pi, ally) {
    return g.players[pi].allies.some(o => o !== ally && o.card.race === ally.card.race);
  }
  /* Para la mano: bonus que recibiría este aliado al entrar (Hermandad, aura, linaje, formación). */
  function wouldGetBonus(g, pi, card) {
    const p = g.players[pi];
    const fake = { card, temp: 0, weapons: [] };
    p.allies.push(fake);
    const b = breakdown(g, pi, fake, "base");
    p.allies.pop();
    return b.reduce((t, x) => t + x.v, 0);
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
    const cost = costOf(g, pi, c);
    if (cost > gold(g, pi)) return { ok: false, reason: `Te falta oro (cuesta ${cost}, tienes ${gold(g, pi)}).` };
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
    const nakama = ally.card.source === "anime" && franchiseOn(p, "anime");
    const niebla = ally.card.race === "lol:Islas de la Sombra" && identityOn(p, ally.card.race);
    const maldicion = isArch(ally.card, "sombra") && archOn(p, "sombra");
    p.allies.splice(k, 1);
    p.cem.push(ally.inst, ...ally.weapons);
    log(g, `☠️ ${ally.card.name} va al cementerio`, pi);
    if (maldicion && g.phase !== "over") { log(g, `🌑 Maldición: ${ally.card.name} arrastra al rival (bota 1 carta)`, pi); damage(g, other(pi), 1); }
    if (niebla && g.phase !== "over") { log(g, `👻 Niebla Negra: ${p.name} roba 1 carta`, pi); draw(g, pi, 1); }
    if (nakama) {
      const rest = p.allies.filter(a => a.card.source === "anime");
      for (const a of rest) a.perm = (a.perm || 0) + 1;
      if (rest.length) log(g, `🎌 Nakama: tus aliados de anime ganan +1 permanente`, pi);
    }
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
      log(g, `🪙 ${p.name} baja ${c.id ? c.name : "un oro"} (reserva ${p.reserve.length})`, pi);
      if (c.effect === "oro_guerrero" && p.allies.length) {
        const best = p.allies.slice().sort((x, y) => strength(g, pi, y, "atk") - strength(g, pi, x, "atk"))[0];
        best.temp += 2; log(g, `⚔️ ${best.card.name} gana +2 este turno`, pi);
      } else if (c.effect === "oro_guerrero") {            // sin aliados: el +2 espera al próximo que bajes este turno
        p.warriorPending = (p.warriorPending || 0) + 2; log(g, `⚔️ El próximo aliado que bajes este turno gana +2`, pi);
      } else if (c.effect === "oro_sabio") { p.goldUsed += 1; spendLuck(g, pi); draw(g, pi, 1); }
      else if (c.effect === "oro_sanador") { if (returnFromCem(p, 1)) log(g, `💧 ${p.name} devuelve 1 carta al castillo`, pi); }
      return { ok: true };
    }
    p.goldUsed += costOf(g, pi, c); spendLuck(g, pi);
    const findAlly = (pl, id) => pl.allies.find(a => a.inst.iid === id);
    if (c.type === "aliado") {
      const ally = { inst, card: c, sick: !c.abil.includes("furia"), weapons: [], temp: 0 };
      // v49 · Copa de las Casas (Estandarte Harry Potter): al bajar un alumno de una casa, si ya tienes en juego uno de OTRA casa, robas 1 (una vez por turno)
      const HOUSES = /^hp:(Gryffindor|Slytherin|Ravenclaw|Hufflepuff)$/;
      const copa = HOUSES.test(c.race) && franchiseOn(p, "hp") && !p.copaTurn && p.allies.some(o => HOUSES.test(o.card.race) && o.card.race !== c.race);
      // v58 · Reacción elemental (Estandarte Genshin): si ya hay en juego un aliado de Genshin de otro elemento, el que entra gana +1 permanente (una vez por turno)
      const rx = c.source === "gi" && franchiseOn(p, "gi") && !p.rxTurn && !p.rxDone && p.allies.some(o => o.card.source === "gi" && o.card.elem && c.elem && o.card.elem !== c.elem);
      p.allies.push(ally);
      if (rx) { p.rxTurn = true; p.rxDone = true; ally.rx = 1; log(g, `🌀 Reacción elemental: ${c.name} gana +1 al atacar`, pi); }     // v59: una vez por partida
      if (copa) { p.copaTurn = true; log(g, `🏆 Copa de las Casas: ${p.name} roba 1 carta`, pi); draw(g, pi, 1); }
      if (p.warriorPending) { ally.temp += p.warriorPending; log(g, `⚔️ ${c.name} recibe el +${p.warriorPending} del Oro Guerrero`, pi); p.warriorPending = 0; }
      log(g, `✨ ${p.name} invoca a ${c.name} (${c.str})`, pi);
      const mt = metal(c);
      if ((mt === "bendaleo" || mt === "nacido") && ally.sick) { ally.sick = false; log(g, `${mt === "nacido" ? "🌫️ Nacido de la Bruma" : "⏩ Bendaleo"}: ${c.name} entra listo para atacar`, pi); }
      if (mt === "bronce") { log(g, `🔔 Bronce: ${c.name} percibe la Alomancia y ${p.name} roba 1 carta`, pi); draw(g, pi, 1); }
      if (mt === "cadmio") { log(g, `⏳ Cadmio: ${c.name} envejece al rival (bota 1 carta)`, pi); damage(g, other(pi), 1); }
      if (isArch(c, "relampago") && archOn(p, "relampago") && ally.sick) { ally.sick = false; log(g, `⚡ Velocidad del rayo: ${c.name} entra listo para atacar`, pi); }
      if (isArch(c, "estelar") && archOn(p, "estelar") && !p.starTurn) { p.starTurn = true; log(g, `✨ Constelación: ${p.name} roba 1 carta`, pi); draw(g, pi, 1); }
      if (clanMates(p, c, ally) >= 3 && ally.sick) { ally.sick = false; log(g, `🏰 Clan: ${c.name} entra listo para atacar`, pi); }
      // Llamado: un legendario busca en tu castillo un aliado de su misma raza, región o mundo y lo trae a tu mano
      if (c.tier === "legendario") {
        const k = p.castle.findIndex(x => x.card.type === "aliado" && sameClan(x.card, c));
        if (k >= 0) { const x = p.castle.splice(k, 1)[0]; p.hand.push(x); log(g, `📯 Llamado: ${c.name} trae a ${x.card.name} a la mano`, pi); }
      }
      if ((c.race === "lol:Jonia" || c.race === "cos:Nalthis") && identityOn(p, c.race)) {
        if (returnFromCem(p, 1)) log(g, `${C.IDENTITIES[c.race].emoji} ${C.IDENTITIES[c.race].name}: vuelve 1 carta al castillo`, pi);
      }
      if (c.abil.includes("sanador")) {
        const n = returnFromCem(p, 2);
        if (n) log(g, `💚 ${c.name} devuelve ${n} carta${n === 1 ? "" : "s"} al castillo`, pi);
      }
      if (c.abil.includes("leyenda")) draw(g, pi, 1);
    } else if (c.type === "arma") {
      const a = findAlly(p, targetIid);
      // v49: una sola arma por aliado (si ya tenía una, la anterior se va al cementerio)
      if (a.weapons.length) { const old = a.weapons.splice(0); p.cem.push(...old); log(g, `🗡️ ${a.card.name} suelta ${old.map(w => w.card.name).join(", ")}`, pi); }
      a.weapons.push(inst);
      log(g, `${c.emoji} ${p.name} equipa ${c.name} a ${a.card.name}`, pi);
    } else if (c.type === "totem") {
      p.totems.push(inst);
      log(g, `${c.emoji} ${p.name} levanta el tótem ${c.name}`, pi);
    } else {
      log(g, `${c.emoji} ${p.name} usa ${c.name}`, pi);
      p.talisTurn = (p.talisTurn || 0) + 1;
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
        for (const side of (g.swap ? [1, 0] : [0, 1])) for (const a of g.players[side].allies.slice()) if (strength(g, side, a) <= 2) destroyAlly(g, side, a);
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
    for (const a of p.allies) if (iids.includes(a.inst.iid)) a.atkTurn = g.turn;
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
    let dmg = 0, plunder = false;
    const results = [];
    for (const atkId of g.attack.attackers) {
      const att = A.allies.find(a => a.inst.iid === atkId);
      if (!att) continue;
      let as = strength(g, ai, att, "atk");
      if (att.store) { log(g, `🧠 Feruquimia: ${att.card.name} libera +${att.store}`, ai); att.store = 0; }
      const bId = blocks[atkId];
      const blk = (!unblockable(att, g, ai) && bId != null && !used.has(bId)) ? D.allies.find(a => a.inst.iid === bId) : null;
      if (!blk) {
        dmg += as; if (att.card.race === "lol:Aguas Estancadas" && identityOn(A, att.card.race)) plunder = true; results.push({ att: att.card.name, blk: null, as });
        // v48: un arma que da Imbloqueable se gasta al usarse (antes duraba toda la partida y era lo más fuerte del juego)
        if (!att.card.abil.includes("imbloqueable") && !(att.card.race === "lol:Targon" && identityOn(A, "lol:Targon"))) {
          const k = att.weapons.findIndex(w => (C.WEAPON[w.card.id] || [])[2]);
          if (k >= 0) { const w = att.weapons.splice(k, 1)[0]; A.cem.push(w); log(g, `🧥 ${w.card.name} se gasta tras el ataque de ${att.card.name}`, ai); }
        }
        continue;
      }
      used.add(bId);
      let bs = strength(g, di, blk, "blk");
      if (blk.store) { log(g, `🧠 Feruquimia: ${blk.card.name} libera +${blk.store}`, di); blk.store = 0; }
      // Espíritu de protagonista: anime contra alguien más fuerte, +1 en este choque
      if (att.card.source === "anime" && bs > as) { as += 1; log(g, `🎌 Espíritu de protagonista: ${att.card.name} +1`, ai); }
      else if (blk.card.source === "anime" && as > bs) { bs += 1; log(g, `🎌 Espíritu de protagonista: ${blk.card.name} +1`, di); }
      log(g, `🛡️ ${blk.card.name} (${bs}) bloquea a ${att.card.name} (${as})`, di);
      results.push({ att: att.card.name, blk: blk.card.name, as, bs });
      const tie = as === bs;
      const ice = (x, pl) => tie && x.card.race === "lol:Freljord" && identityOn(pl, x.card.race);
      const blkDies = as >= bs && !ice(blk, D), attDies = bs >= as && !ice(att, A);
      if (tie && (!blkDies || !attDies)) log(g, `❄️ Corazón de Hielo: ${!blkDies ? blk.card.name : att.card.name} resiste el empate`);
      const grow = (x, pl, pIdx, survived, killed) => {
        if (survived && x.card.race === "cos:Roshar" && identityOn(pl, x.card.race) && (x.oath || 0) < 2) { x.oath = (x.oath || 0) + 1; log(g, `⚡ Juramentos: ${x.card.name} +1 permanente`, pIdx); }
        if (survived && killed && x.card.race === "lol:El Vacío" && identityOn(pl, x.card.race) && (x.feast || 0) < 2) { x.feast = (x.feast || 0) + 1; log(g, `🕳️ Hambre del Vacío: ${x.card.name} +1 permanente`, pIdx); }
      };
      grow(att, A, ai, !attDies, blkDies); grow(blk, D, di, !blkDies, attDies);
      // v49 · Subir de nivel (Estandarte LoL): el aliado de LoL que sobrevive a un choque y destruye al otro gana +1 permanente (máx. +2)
      const lvl = (x, pl, pIdx, survived, killed) => { if (survived && killed && x.card.source === "lol" && franchiseOn(pl, "lol") && (x.lvl || 0) < 2) { x.lvl = (x.lvl || 0) + 1; log(g, `⬆️ ${x.card.name} sube a nivel ${x.lvl + 1}`, pIdx); } };
      lvl(att, A, ai, !attDies, blkDies); lvl(blk, D, di, !blkDies, attDies);
      if (blkDies) destroyAlly(g, di, blk);
      if (attDies) destroyAlly(g, ai, att);
    }
    const wall = 2 * hasTotem(D, "totem_muralla");
    if (wall && dmg) { log(g, `🧱 La Muralla frena ${Math.min(wall, dmg)} de daño`, di); dmg = Math.max(0, dmg - wall); }
    if (dmg) damage(g, di, dmg); else log(g, `🛡️ ${D.name} no recibe daño`, di);
    if (dmg && plunder && g.phase !== "over") { log(g, `🏴‍☠️ Saqueo: ${A.name} roba 1 carta`, ai); draw(g, ai, 1); }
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
    for (const a of p.allies) if (feru(a.card) && a.atkTurn !== g.turn && (a.store || 0) < FERU_MAX) {   // guarda fuerza si no atacó
      a.store = (a.store || 0) + 1; log(g, `🧠 Feruquimia: ${a.card.name} guarda fuerza (${a.store})`, pi);
    }
    g.active = other(pi);
    startTurn(g);
    return { ok: true };
  }

  // ---------------- 1 vs 1 online ----------------
  /* Aplica una acción que llegó del servidor. cpi = jugador en el orden del servidor (0 anfitrión, 1 invitado).
     a.k: "mull" {iids} · "play" {iid, target} · "attack" {iids} · "block" {blocks} · "end" · "give" (se rinde) */
  function applyAct(g, cpi, a) {
    const pi = g.swap ? 1 - cpi : cpi, p = g.players[pi];
    if (!a || !p || g.phase === "over") return { ok: false, reason: "La partida terminó." };
    switch (a.k) {
      case "mull":
        if (p.mulled) return { ok: false, reason: "Ya cambiaste tu mano." };
        if (Array.isArray(a.iids) && a.iids.length) return mulligan(g, pi, a.iids.map(Number));
        p.mulled = true; return { ok: true };
      case "play": return play(g, pi, Number(a.iid), a.target == null ? null : Number(a.target));
      case "attack": if (g.active !== pi || g.phase !== "main") return { ok: false, reason: "No es tu turno." };
        return attack(g, pi, (a.iids || []).map(Number));
      case "block": { const b = {}; for (const [k, v] of Object.entries(a.blocks || {})) b[Number(k)] = Number(v); return block(g, pi, b); }
      case "end": return endTurn(g, pi);
      case "give": lose(g, pi, a.why === "idle" ? `${p.name} abandonó la partida (3 turnos sin jugar)` : `${p.name} se rinde`); return { ok: true };
    }
    return { ok: false, reason: "Acción desconocida." };
  }
  /* Huella del estado (en el orden del servidor) para revisar que los dos teléfonos van iguales. */
  function stateHash(g) {
    const ps = g.swap ? [g.players[1], g.players[0]] : g.players, ids = l => l.map(x => x.iid).join(".");
    const act = g.swap ? 1 - g.active : g.active;
    let t = [g.turn, act, g.phase, g.winner == null ? "" : (g.swap ? 1 - g.winner : g.winner)].join("|");
    for (const p of ps) t += "#" + [ids(p.castle), ids(p.hand), ids(p.cem), ids(p.reserve), p.allies.map(a => a.inst.iid + (a.sick ? "s" : "") + ":" + ids(a.weapons || [])).join(","), ids(p.totems.map(x => x.inst || x)), p.goldUsed].join("/");
    let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  // ---------------- IA del rival ----------------
  function aiScore(g, pi, inst) {
    const p = g.players[pi], q = g.players[other(pi)], c = inst.card, e = c.effect;
    const chk = canPlay(g, pi, inst.iid);
    if (!chk.ok) return null;
    const best = (ids, pl, side) => ids.map(id => pl.allies.find(a => a.inst.iid === id))
      .sort((x, y) => strength(g, side, y) - strength(g, side, x))[0];
    if (c.type === "aliado") return { s: 10 + c.str * 2 + c.cost + wouldGetBonus(g, pi, c) * 3, t: null };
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
    const golds = p.hand.filter(x => x.card.type === "oro");
    const goldCard = golds.find(x => x.card.effect === "oro_" + (p.allies[0] && p.allies[0].card.source)) ||
      golds.find(x => x.card.id && x.card.effect !== "oro_sabio") || golds.find(x => !x.card.id) || golds[0];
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
    const unb = ready.filter(a => unblockable(a, g, pi)).reduce((s, a) => s + strength(g, pi, a, "atk"), 0);
    if (unb - wall >= q.castle.length || (!blockers.length && total - wall >= q.castle.length)) return ready.map(a => a.inst.iid);
    const aggressive = (g.aiLevel[pi] || 1) >= 2;
    return ready.filter(a => {
      const s = strength(g, pi, a, "atk");
      if (unblockable(a, g, pi) || !blockers.length) return true;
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
      if (unblockable(a, g, ai)) continue;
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
      if (blocks[a.inst.iid] != null || unblockable(a, g, ai) || !free.length) continue;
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
    { name: "Bosque de los Novatos", emoji: "🌲", theme: "academia" }, { name: "Ruinas Olvidadas", emoji: "🏚️", theme: "mecha" },
    { name: "Desierto de Cristal", emoji: "🏜️", theme: "hielo" }, { name: "Mar de la Bruma", emoji: "🌫️", theme: "alomancia" },
    { name: "Ciudad Tormenta", emoji: "⛈️", theme: "relampago" }, { name: "Cumbres del Dragón", emoji: "🐉", theme: "dragon" },
    { name: "Reino de las Sombras", emoji: "🌑", theme: "sombra" }, { name: "Trono Celestial", emoji: "👑", theme: "estelar" },
  ];
  const BOSS_EVERY = 5, PACK_EVERY = 3;

  function towerInfo(floor) {
    const zone = TOWER_ZONES[Math.min(Math.floor((floor - 1) / BOSS_EVERY), TOWER_ZONES.length - 1)];
    const boss = floor % BOSS_EVERY === 0;
    return { floor, zone, boss, theme: zone.theme, aiLevel: floor >= 8 ? 2 : 1,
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
    // Mazos temáticos: cada zona tiene un arquetipo; los jefes lo llevan casi entero y los pisos normales un poco
    const fits = a => a && (info.theme === "alomancia" ? (C.metalOf && C.metalOf(a)) || a.race === "cos:Scadrial" : archOf(a).includes(info.theme));
    const themed = info.boss ? 0.75 : 0.3;
    const pickAlly = tier => {
      if (info.theme && rng() < themed) for (let t = 0; t < 40; t++) { const a = allyFn(t < 25 ? tier : C.TIERS[Math.floor(rng() * 4)], rng); if (fits(a) && !seen.has(a.id)) return a; }
      return allyFn(tier, rng);
    };
    if (info.boss) { const b = pickAlly(floor >= 10 ? "legendario" : "epico"); seen.add(b.id); allies.push(b); }
    while (allies.length < nAllies) {
      const a = pickAlly(tierRoll());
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
    legendario: { name: "Sobre Legendario", allies: 4, objects: 2, weights: { epico: 70, legendario: 30 },
              guarantee: "legendario", price: 2500, objWeights: { epico: 100 } },
  };
  /* Devuelve los espacios del sobre: [{kind:"ally", tier} | {kind:"obj", id}].
   * La interfaz resuelve cada aliado con Catalog.randomAlly(tier). */
  function packSlots(kind, rng = Math.random) {
    const P = PACKS[kind];
    const roll = ws => { let r = rng() * Object.values(ws).reduce((a, b) => a + b, 0);
      for (const t of C.TIERS) { if ((r -= ws[t] || 0) < 0) return t; } return "comun"; };
    const slots = [];
    for (let i = 0; i < P.allies; i++) slots.push({ kind: "ally", tier: roll(P.weights) });
    const gOrder = P.guarantee ? C.RARITIES[P.guarantee].order : 0;
    if (P.guarantee && !slots.some(s => C.RARITIES[s.tier].order >= gOrder)) slots[slots.length - 1].tier = P.guarantee;
    const objIds = Object.keys(C.OBJECTS).map(Number);
    for (let i = 0; i < P.objects; i++) {
      const tier = roll(P.objWeights || (kind === "epico" ? { raro: 50, epico: 50 } : { comun: 65, raro: 28, epico: 7 }));
      const opts = objIds.filter(id => C.OBJECTS[id].tier === tier);
      slots.push({ kind: "obj", id: opts[Math.floor(rng() * opts.length)] });
    }
    return slots;
  }

  // ---------------- Pase de batalla ----------------
  /* Temporada mensual de 40 niveles. XP por jugar; cada nivel pide PASS_XP.
   * Dos carriles: gratis y premium (el premium se desbloquea con SBT points). */
  const PASS_LEVELS = 40, PASS_XP = 100, PASS_PREMIUM_PRICE = 4000;
  const PASS_XP_GAIN = {
    tower_win: f => 40 + 2 * f, tower_loss: () => 10, practice_win: () => 20, practice_loss: () => 5,
    pack_open: () => 5, daily_first_win: () => 60, boss_win: () => 50,
  };
  function seasonId(date = new Date()) { return date.getFullYear() * 100 + date.getMonth() + 1; }   // 202612
  const SEASON_THEMES = ["Ecos de Runaterra", "Tormenta de Roshar", "Bruma de Scadrial", "Espíritu Nakama",
    "Fuego Noxiano", "Hielo del Freljord", "Luz de Targon", "Sombras de las Islas", "Arena de Shurima",
    "Engranajes de Piltover", "Hambre del Vacío", "Alientos de Nalthis"];
  function seasonInfo(date = new Date()) {
    const id = seasonId(date), end = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    return { id, name: SEASON_THEMES[(id % 100) - 1], endsAt: end.getTime() };
  }
  /* Premio del nivel lvl (1..40) en cada carril: {points?, packs?: {normal|epico|legendario: n}, gold?: id, title?} */
  function passReward(lvl, track) {
    if (track === "free") {
      if (lvl === PASS_LEVELS) return { packs: { legendario: 1 }, title: "Leyenda de la Temporada" };
      if (lvl % 10 === 0) return { packs: { epico: 1 } };
      if (lvl % 5 === 0) return { packs: { normal: 2 } };
      if (lvl % 2 === 0) return { packs: { normal: 1 } };
      return { points: 100 + 10 * lvl };
    }
    if (lvl === PASS_LEVELS) return { packs: { legendario: 2 }, title: "Campeón Premium" };
    if (lvl % 10 === 0) return { packs: { legendario: 1 } };
    if (lvl % 5 === 0) return { packs: { epico: 2 } };
    if (lvl % 3 === 0) return { gold: [131, 132, 133, 134, 135, 136, 137, 138][(lvl / 3) % 8 | 0] };
    if (lvl % 2 === 0) return { packs: { epico: 1 } };
    return { points: 250 + 15 * lvl };
  }
  /* Suma XP a un estado de pase {season, xp, claimed:{free:[], premium:[]}, premium}. Reinicia si cambió la temporada. */
  function passAddXp(pass, amount, date = new Date()) {
    const sid = seasonId(date);
    if (!pass || pass.season !== sid) pass = { season: sid, xp: 0, claimed: { free: [], premium: [] }, premium: false };
    pass.xp = Math.min(PASS_LEVELS * PASS_XP, pass.xp + Math.max(0, amount | 0));
    return pass;
  }
  function passLevel(pass) { return Math.min(PASS_LEVELS, Math.floor(((pass && pass.xp) || 0) / PASS_XP)); }

  // Objetos de regalo al empezar (para que el primer mazo tenga algo más que aliados)
  const STARTER_OBJECTS = { 101: 2, 102: 2, 103: 2, 104: 1, 111: 2, 112: 2, 113: 1 };   // 12 objetos: con los 12 aliados llenan las 24 jugables
  const STARTER_ALLIES = { comun: 10, raro: 3, epico: 1 };   // v48: 14 aliados + 12 objetos = 26 jugables   // sobre de bienvenida

  const api = {
    DECK_SIZE, MAX_NON_GOLD, RULES, MIN_ALLIES, MAX_OBJ_COPIES, START_HAND, MAX_HAND, MAX_ALLIES, MAX_TOTEMS,
    mulberry32, shuffle, validateDeck, autoDeck, newGame, gold, strength, unblockable, hasBrotherhood,
    breakdown, wouldGetBonus, costOf, summonDiscount, SUMMON_MAX, archCount, archOn, ARCH_MIN, _destroyAlly: destroyAlly, mulligan, bannerOptions, bannerInfo, BANNER_MIN, themesOf, themeList, clanMates, towerInfoTheme: f => towerInfo(f).theme, franchiseOn, franchiseCount, formationOn, hasGold, MAX_SPECIAL_GOLD, FRANCHISE_MIN,
    identityOn, hextechOn, multiverseOn, activeSynergies, IDENT_MIN,
    canPlay, play, readyAttackers, attack, block, endTurn, aiTurn, aiFinish, aiBlocks, applyAct, stateHash,
    towerInfo, towerDeck, TOWER_ZONES, BOSS_EVERY, PACK_EVERY, PACKS, packSlots, STARTER_OBJECTS, STARTER_ALLIES,
    PASS_LEVELS, PASS_XP, PASS_PREMIUM_PRICE, PASS_XP_GAIN, seasonId, seasonInfo, passReward, passAddXp, passLevel,
  };
  root.SBT_ENGINE = api;
})(typeof window !== "undefined" ? window : globalThis);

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

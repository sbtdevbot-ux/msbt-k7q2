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
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SBT_CARDS = api;
})(typeof window !== "undefined" ? window : globalThis);

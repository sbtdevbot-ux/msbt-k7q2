# Mitos SBT · juego de cartas para el teléfono

Juego de cartas estilo Mitos y Leyendas con las cartas del bot (anime, LoL y Cosmere). Es independiente del bot de Discord: no comparte la base de datos y guarda el progreso en el teléfono.

## Archivos
| Archivo | Qué hace |
|---|---|
| `index.html`, `styles.css`, `app.js` | Interfaz: inicio, bienvenida, Torre, sobres, colección, mazo, práctica, mesa de juego y créditos. |
| `engine.js` | Reglas, IA del rival, Torre y sobres. No depende de la interfaz y se puede probar con node. |
| `cards.js` | Rarezas, roles, habilidades, talismanes, armas, tótems, textos legales y `makeAlly()`. |
| `catalog.js` | De dónde salen los aliados: LoL y Cosmere desde `data/`, y el anime desde AniList en el momento. |
| `data/cards_data.js` | Generado con `tools/build_data.py` desde `lol_skins_v2.json`, `cosmere.json` y `lol_champions.json` del bot. No editar a mano. |
| `manifest.webmanifest`, `sw.js`, `icons/` | Hacen que se pueda instalar en la pantalla de inicio y jugar sin internet. |
| `tests/engine.test.js` | 31 pruebas del motor: `node tests/engine.test.js`. |

## Regenerar las cartas de LoL y Cosmere
Desde la carpeta `BOT SBT`, con `py app-movil/tools/build_data.py . app-movil/data/cards_data.js`.

## Publicar
Para que las imágenes y el anime funcionen, el juego tiene que estar en una web normal, como GitHub Pages: hay que subir esta carpeta completa. En la vista previa de Claude las imágenes externas están bloqueadas y se ven los emojis de respaldo.
Más adelante se puede empaquetar con Capacitor (con `webDir` apuntando a esta carpeta) para Play Store y App Store.

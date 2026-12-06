# Servidor de salas 1 vs 1 · Mitos SBT

Cloudflare Worker `mitos-sbt` con un Durable Object `Sala` por cada sala privada.

- `worker.js` se arma juntando `cards.js` + `engine.js` + `sala.js` (el árbitro corre el mismo motor del juego).
- `wrangler.jsonc` dice a Cloudflare cómo publicarlo (enlace `SALAS` y la clase `Sala` con SQLite).
- Dirección: `wss://mitos-sbt.sbtdevbot.workers.dev/sala/<CÓDIGO>`. Solo acepta conexiones desde la página del juego.

No hay claves ni secretos en esta carpeta.

Se publica solo: Cloudflare (Workers Builds) mira esta carpeta del repo y corre `npx wrangler deploy`.

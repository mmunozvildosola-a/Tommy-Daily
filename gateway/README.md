# Daily Bois — WhatsApp gateway

This separate Node.js process uses Baileys (unofficial WhatsApp Web library), not the official Meta Cloud API. There is no Chromium download. Unofficial access may violate WhatsApp's terms or cause restrictions/disconnection; use the dedicated test SIM only and stop if WhatsApp restricts the account. Get group participants' consent before enabling collection; do not connect a personal/work phone. This is not a guaranteed production integration.

## Running the gateway
Use Node.js 22+ and clone/download the **whole repository**, since the gateway imports the common parser and report logic from `../lib/`. In `gateway/`, run `npm ci` then `npm test`. Windows users may run `START.cmd`. This needs a persistent computer or VM, not a Vercel serverless function.

1. Run `npm run discover` and link the dedicated test SIM using the QR displayed locally (WhatsApp > Linked devices). Never share QR/session files. This mode lists group names and IDs locally and exits without transmitting messages or scores.
2. Copy `.env.example` to `.env`. Put the exact test group's ID into WHATSAPP_GROUP_ID, not the display name.
3. Run `node --env-file-if-exists=.env gateway.mjs --identify`. Send one message from the player in the test group. The local console displays only that message's sender ID, not its content. Stop with Ctrl+C. The administrator privately maps that sender ID to the appropriate player in Supabase's players.whatsapp_id field. If the sender uses both LID and phone-number IDs, the phone-number ID is preferred when available; do not guess or use a display name. This manual mapping is optional when automatic registration is enabled. 
4. Generate a random gateway token of at least 32 characters (one option: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`). Store it only in gateway/.env and in Vercel Production Environment Variables as GATEWAY_TOKEN (Sensitive). Also set WHATSAPP_GROUP_ID in Vercel exactly as in the gateway; redeploy. Do not share tokens in chat or commit env/auth files. The gateway does not have the Supabase secret.
5. Leave ENABLE_REPORTS=false while testing. Run `npm start`, send one actual share result for a known player in the test group, and check the site. Test duplicate submissions and an unrelated group/message (must be ignored). For photos, only supported JPEG/PNG/WebP images <=8 MB are read in memory with local OCR; recognized score text is validated before sending to the API. Images are not transmitted to the server or saved by the gateway.
6. Confirm puzzle-number/date anchors against the game's actual share text and set the same values on the gateway and Vercel if needed. Once the input flow works, set ENABLE_REPORTS=true and restart the process for the test group only.
7. Keep the process and its private authentication directory available. If disconnected it retries with backoff unless logged out/replaced or the session is invalid. If it cannot run during the report window (23:57:00–23:59:30 America/Santiago), it deliberately does not send a missed report later. A report claim is at-most-once; a failed send/ack must be checked manually to avoid duplicates. Network delay means second-accurate delivery cannot be guaranteed.
8. Only after validation, explicit group consent, and selecting an always-on free host, switch both group allowlists to the production group and restart.

Never attach a real SIM session or credentials to a public repository. `.wa-auth/` is ignored by Git; do not copy it into a cloud provider's public storage. Do not use a real group while in discovery and testing unless participants know about the bot.

## Free hosting constraint

No paid infrastructure has been enabled. Vercel and Supabase continue to host the public dashboard/API and database. The gateway itself still requires an always-on Node.js host with persistent private storage and an outbound WhatsApp connection. Test locally first; select and confirm eligibility/limits for a strictly free VM before provisioning one. A sleeping free web service is not a reliable always-on host. The dedicated SIM was paired and score ingestion tested in the test group; automatic report delivery and the new reactions still require live validation.


## Player registration
With WHATSAPP_AUTO_REGISTER=true configured on the Vercel production backend, a recognized score from an unmapped sender creates a published player from their WhatsApp display name; if unavailable or unsafe, a random non-identifying alias is generated. Before enabling this in a real group, notify members that aliases/scores are public and obtain their agreement. `!register Nombre` (or `!registro Nombre`) creates or renames only that sender's own player; score history stays attached to the same identity. Phone numbers, email addresses and links are rejected as aliases. Display name is not re-applied to existing players. Senders' phone and LID variants are mapped privately when both are available. The bot reacts ✅ to a successful registration/rename without posting a separate group message. Existing manually mapped players continue to work.

## Reactions
The bot reacts to recognized submissions: ✅ newly saved; 🌀 unreadable or temporary error; ❌ duplicate, conflict or rejected. Successful registration/rename gives ✅. Unrelated messages, unidentified images and other groups get no reaction. A failed reaction does not roll back a saved result.

To update an existing local gateway, replace gateway.mjs, core.mjs and ../lib/report.js together from the same commit, preserving .env and .wa-auth/. No new dependencies required for this update.

## Read-only commands
`!help`, `!daily`, `!monthly`, `!yearly`, `!stats`, `!records`, `!web` send a quoted reply in the configured group. No alias-based lookup, no registration or score changes from these commands. Failed requests get 🌀 (temporary) or ❌ (denied). Update gateway.mjs and core.mjs together after the backend deploys, preserving the local session and configuration.

## Daily Orbs: formatos de resultados
El parser admite los resultados originales con total numérico, los textos compartidos con encabezado DailyOrbs + enlace fechado + emojis, y capturas recortadas con las cuatro filas de círculos visibles. Solo se cuentan círculos de color completos; los corazones y trofeos no cuentan. Para capturas sin total numérico, el OCR obtiene la fecha y la detección de píxeles local verifica las cuatro filas y tres posiciones por fila; formatos ambiguos no se inventan. No se envía la imagen al servidor. Las menciones normales del nombre Daily Orbs se ignoran. Para actualizar, detener el gateway, reemplazar gateway/core.mjs, gateway/gateway.mjs, gateway/orbs-image.mjs y lib/games.js desde la misma versión y reiniciar. No se instalan dependencias nuevas ni se toca .env o .wa-auth.

La actualización de estadísticas conserva también el desglose de las cuatro categorías de Daily Orbs cuando la detección de imagen es fiable y coincide con el total impreso (si existe). El backend obtiene el desglose de los textos compartidos directamente. Una captura sin desglose verificable puede seguir registrando su total original.

## Railway deployment
The repository has a gateway-only Dockerfile at `gateway/Dockerfile` with the repository root as its build context. The cloud entrypoint defaults to standby, checks the public dashboard's connection, and does not connect to WhatsApp. Attach a persistent volume at `/data`; the cloud entrypoint refuses to activate without that mount. Set the same private `GATEWAY_TOKEN` and exact `WHATSAPP_GROUP_ID` in Railway Variables, not source code. To migrate safely, stop the PC gateway first, then set `GATEWAY_ACTIVE=true`, `ENABLE_REPORTS=true` and deploy. Scan the new link-device QR from the dedicated SIM's WhatsApp using private logs. Auth state is stored in `/data/.wa-auth`; never publish the QR or authentication files. One instance only. If rolling back to the PC, disable the Railway gateway first. Do not expose a public domain or port. The OCR worker terminates after two minutes without image processing to reduce idle memory.

### Grupo de pruebas opcional

Configura `WHATSAPP_TEST_GROUP_ID` en el gateway y en el backend (distinto de `WHATSAPP_GROUP_ID`). Los resultados y registros del grupo de pruebas se simulan exclusivamente en memoria; no se escriben en Supabase. Los duplicados y conflictos se detectan durante la sesión actual. Los comandos consultan datos oficiales en modo solo lectura y los reportes automáticos se envían únicamente al grupo de producción. Al reiniciar, se descartan los resultados simulados.

### Estadísticas en imagen

`!stats` (o `!stats games`) muestra los cuatro juegos, Games / Avg / PB del mes y año, y los puntajes de los últimos 30 días. `!stats krill`, `!stats size`, `!stats map` y `!stats orbs` muestran el gráfico anual y estadísticas específicas de cada juego. El backend genera PNG con Next.js; si falla la generación o el envío de imagen se devuelve texto. En el grupo de prueba se consultan los datos oficiales sin escribir en la base de datos.

`!cope` devuelve una de 100 excusas ficticias, sin llamadas al backend ni a la base de datos. Cada grupo recorre su propia bolsa aleatoria sin repeticiones hasta agotarla; se reinicia con el proceso.

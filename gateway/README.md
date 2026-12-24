# Tommy & Daily — WhatsApp gateway (test)

This separate Node.js process uses Baileys (unofficial WhatsApp Web library), not the official Meta Cloud API. There is no Chromium download. Unofficial access may violate WhatsApp's terms or cause restrictions/disconnection; use the dedicated test SIM only and stop if WhatsApp restricts the account. Get group participants' consent before enabling collection; do not connect a personal/work phone. This is not a guaranteed production integration.

## Running the gateway
Use Node.js 22+ and clone/download the **whole repository**, since the gateway imports the common parser and report logic from `../lib/`. In `gateway/`, run `npm ci` then `npm test`. Windows users may run `START.cmd`. This needs a persistent computer or VM, not a Vercel serverless function.

1. Run `npm run discover` and link the dedicated test SIM using the QR displayed locally (WhatsApp > Linked devices). Never share QR/session files. This mode lists group names and IDs locally and exits without transmitting messages or scores.
2. Copy `.env.example` to `.env`. Put the exact test group's ID into WHATSAPP_GROUP_ID, not the display name.
3. Run `node --env-file-if-exists=.env gateway.mjs --identify`. Send one message from the player in the test group. The local console displays only that message's sender ID, not its content. Stop with Ctrl+C. The administrator privately maps that sender ID to the appropriate player in Supabase's players.whatsapp_id field. If the sender uses both LID and phone-number IDs, the phone-number ID is preferred when available; do not guess or use a display name. An unknown identity is not auto-registered. 
4. Generate a random gateway token of at least 32 characters (one option: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`). Store it only in gateway/.env and in Vercel Production Environment Variables as GATEWAY_TOKEN (Sensitive). Also set WHATSAPP_GROUP_ID in Vercel exactly as in the gateway; redeploy. Do not share tokens in chat or commit env/auth files. The gateway does not have the Supabase secret.
5. Leave ENABLE_REPORTS=false while testing. Run `npm start`, send one actual share result for a known player in the test group, and check the site. Test duplicate submissions and an unrelated group/message (must be ignored). For photos, only supported JPEG/PNG/WebP images <=8 MB are read in memory with local OCR; recognized score text is validated before sending to the API. Images are not transmitted to the server or saved by the gateway.
6. Confirm puzzle-number/date anchors against the game's actual share text and set the same values on the gateway and Vercel if needed. Once the input flow works, set ENABLE_REPORTS=true and restart the process for the test group only.
7. Keep the process and its private authentication directory available. If disconnected it retries with backoff unless logged out/replaced or the session is invalid. If it cannot run during the report window (23:57:00–23:59:30 America/Santiago), it deliberately does not send a missed report later. A report claim is at-most-once; a failed send/ack must be checked manually to avoid duplicates. Network delay means second-accurate delivery cannot be guaranteed.
8. Only after validation, explicit group consent, and selecting an always-on free host, switch both group allowlists to the production group and restart.

Never attach a real SIM session or credentials to a public repository. `.wa-auth/` is ignored by Git; do not copy it into a cloud provider's public storage. Do not use a real group while in discovery and testing unless participants know about the bot.

## Free hosting constraint

No paid infrastructure has been enabled. Vercel and Supabase continue to host the public dashboard/API and database. The gateway itself still requires an always-on Node.js host with persistent private storage and an outbound WhatsApp connection. Test locally first; select and confirm eligibility/limits for a strictly free VM before provisioning one. A sleeping free web service is not a reliable always-on host. This gateway has not yet been paired to a real WhatsApp account or tested for end-to-end sending.

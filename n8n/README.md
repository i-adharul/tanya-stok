# n8n

`workflow.json` is the low-stock alert workflow: **Webhook** (`POST /webhook/low-stock-alert`) → **Send to Telegram** (one message to the demo channel `@tanyastok_demo`) → **Respond sent** (`200 { "sent": true }`). The request body is `{ "products": [{ "name", "stock", "minStock", "unit" }] }` (see `api_doc.md`, "n8n webhook").

## Run it locally

1. `docker compose up -d` in the repo root, then open http://localhost:5678 and create the n8n owner account.
2. In n8n: Credentials → New → Telegram API, paste the bot token, and name it exactly `TanyaStok Telegram Bot`. The token lives only in n8n, never in this repo. The bot must be an admin of the channel with permission to post.
3. Import and publish the workflow:

   ```
   docker compose cp n8n/workflow.json n8n:/tmp/workflow.json
   docker compose exec n8n n8n import:workflow --input=/tmp/workflow.json
   docker compose exec n8n n8n publish:workflow --id=TanyaStokAlert01
   docker compose restart n8n
   ```

   The credential id in `workflow.json` belongs to the local n8n. On another n8n, open the "Send to Telegram" node once and pick the `TanyaStok Telegram Bot` credential.

4. Test: `curl -X POST localhost:5678/webhook/low-stock-alert -H 'Content-Type: application/json' -d '{"products":[{"name":"Gula Aren","stock":5,"minStock":15,"unit":"kg"}]}'` → `{"sent":true}`, and the message appears in https://t.me/tanyastok_demo.

## Export after a change in the n8n editor

`docker compose exec n8n n8n export:workflow --id=TanyaStokAlert01 --pretty --output=/tmp/export.json`, copy it out with `docker compose cp`, and keep only `id`, `name`, `active`, `settings`, `nodes`, `connections` (the export also contains the local n8n project and account).

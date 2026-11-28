# TanyaStok

Asisten chat berbasis AI agent yang menjawab pertanyaan seputar stok ("produk apa yang hampir habis?") dari data asli, dan mengirim notifikasi otomatis saat stok menipis.

**Stack:** NestJS, Prisma, PostgreSQL (Neon), FastAPI, LangGraph, Gemini, Telegram Bot API, Next.js

Plan: [docs/PRD.md](docs/PRD.md) · API: [api_doc.md](api_doc.md)

## Repo layout

| Folder | What |
| ------ | ---- |
| `api/` | NestJS + Prisma API, owns the database |
| `agent/` | FastAPI + LangGraph agent (Gemini) |
| `web/` | Next.js client (static export) |

## Local setup

1. Copy each `.env.example` to `.env` in `api/`, `agent/`, and `web/`, and fill in the values. `INTERNAL_KEY` must be the same in `api/.env` and `agent/.env`.
2. Create the local databases `tanya_stok_dev` and `tanya_stok_test` (Postgres 15).
3. API: in `api/`, run `npm install`, `npm run db:migrate`, `npm run db:migrate:test`, `npm run db:seed`, then `npm test`.
4. Agent: in `agent/`, run `python3.12 -m venv .venv`, `.venv/bin/pip install -r requirements.txt`, `.venv/bin/pytest`, and start it with `.venv/bin/uvicorn main:app --port 8000`.
5. Web: in `web/`, run `npm install`, then `npm run dev -- -p 3200` (the API URL comes from `web/.env`, `NEXT_PUBLIC_API_URL`). `npm run build` writes the static site to `web/out/`.
6. Telegram alert: create a bot with @BotFather (`/mybots` → API Token), add it as an admin of the channel, and put `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` (for example `@tanyastok_demo`) in `agent/.env`. The agent calls the Telegram Bot API directly; no extra service runs.

## Operations

### Daily demo reset

The demo database is restored every day at 03:00 WIB, whatever the last visitors did. The reset runs the seed, which empties the tables (chat history included), restarts the ids, and inserts the demo data again (1 demo user, 12 products, 4 of them below their minimum). It can be run any number of times.

```bash
cd api
npm run reset:demo
```

On the server, one crontab line (`crontab -e`). Cron uses the server clock, which is UTC on EC2, so 03:00 WIB is 20:00 UTC:

```
0 20 * * * cd /home/ubuntu/tanya-stok/api && npm run reset:demo >> /home/ubuntu/logs/tanya-stok-reset.log 2>&1
```

Adjust the paths to the real checkout and create the log folder first (`mkdir -p /home/ubuntu/logs`). If Node.js was installed with nvm, cron does not see it: use the full path from `which npm`. `prisma` and `tsx` are dev dependencies, so install the API with `npm ci` (not `--omit=dev`). The reset reads `DATABASE_URL` from `api/.env`.

# TanyaStok

Asisten chat berbasis AI agent yang menjawab pertanyaan seputar stok ("produk apa yang hampir habis?") dari data asli, dan mengirim notifikasi otomatis saat stok menipis.

**Stack:** NestJS, Prisma, PostgreSQL (Neon), FastAPI, LangGraph, n8n, Next.js, Docker Compose

Plan: [docs/PRD.md](docs/PRD.md) · API: [api_doc.md](api_doc.md)

## Repo layout

| Folder | What |
| ------ | ---- |
| `api/` | NestJS + Prisma API, owns the database |
| `agent/` | FastAPI + LangGraph agent (Gemini) |
| `web/` | Next.js client (static export) |
| `n8n/` | Low-stock alert workflow (Webhook → Telegram) |

## Local setup

1. Copy each `.env.example` to `.env` in `api/`, `agent/`, and `web/`, and fill in the values. `INTERNAL_KEY` must be the same in `api/.env` and `agent/.env`.
2. Create the local databases `tanya_stok_dev` and `tanya_stok_test` (Postgres 15).
3. API: in `api/`, run `npm install`, `npm run db:migrate`, `npm run db:migrate:test`, `npm run db:seed`, then `npm test`.
4. Agent: in `agent/`, run `python3.12 -m venv .venv`, `.venv/bin/pip install -r requirements.txt`, `.venv/bin/pytest`, and start it with `.venv/bin/uvicorn main:app --port 8000`.
5. Web: in `web/`, run `npm install`, then `npm run dev -- -p 3200` (the API URL comes from `web/.env`, `NEXT_PUBLIC_API_URL`). `npm run build` writes the static site to `web/out/`.
6. n8n: `docker compose up -d`, then follow [n8n/README.md](n8n/README.md) to add the Telegram credential and import the workflow. Stop it with `docker compose down`.

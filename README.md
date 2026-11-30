# TanyaStok

A chat assistant for a small coffee shop's stock: ask in plain Indonesian ("Produk apa yang hampir habis?") and an AI agent answers from the real database, and can send a low-stock alert to Telegram.

Live demo: **https://tanyastok.adharul.my.id** (one click, no sign-up). API health: https://tanyastok-api.adharul.my.id/health. Alerts go to the public Telegram channel [@tanyastok_demo](https://t.me/tanyastok_demo).

| Landing page | Chat with the tools used | Chat on a phone |
| --- | --- | --- |
| ![Landing page](docs/screenshots/landing-desktop.png) | ![Chat page with answers, tool chips, and the stock panel](docs/screenshots/chat-desktop.png) | <img src="docs/screenshots/chat-phone.png" alt="Chat page on a phone" width="220"> |

## What this proves

- **AI agent with tool calling**: a LangGraph agent (Gemini) decides which tool to call (`get_low_stock`, `get_product_stock`, `send_low_stock_alert`), gets real data, and answers only from the tool results. The chat shows which tools were used and their input and output.
- **Multi-service backend**: TypeScript (NestJS + Prisma) and Python (FastAPI) services talking over REST, with an internal key between them. The agent never touches the database; NestJS owns the data.
- **A real action from an AI decision**: when asked, the agent sends a real message to a Telegram channel through the Telegram Bot API. The bot token never reaches logs or error messages.
- **Built for a shared demo**: one-click demo login, a daily message limit, a model fallback and timeouts so a slow model shows "Asisten sedang sibuk" instead of hanging, and a daily demo reset.

## Where to look in the code

| File | Why |
| ---- | --- |
| [agent/agent.py](agent/agent.py) | The agent: system prompt, Gemini model with a fallback, and how the tools used are returned |
| [agent/tools.py](agent/tools.py) | The three tools: NestJS calls with the internal key, and the Telegram alert |
| [api/src/chat/chat.controller.ts](api/src/chat/chat.controller.ts) | `POST /chat`: daily limit, history, the call to the agent with a 20 s timeout |
| [api/src/products/internal-key.guard.ts](api/src/products/internal-key.guard.ts) | How only the agent may read `/internal/products` |
| [web/components/StepsDrawer.tsx](web/components/StepsDrawer.tsx) | How the visitor sees the steps the agent took |

## How it works

```mermaid
flowchart LR
  Web[Next.js static site] -->|REST + JWT| API[NestJS + Prisma]
  API --> DB[(PostgreSQL)]
  API -->|POST /agent, internal key| Agent[FastAPI + LangGraph]
  Agent -->|prompt| Gemini[Gemini]
  Agent -->|tools: GET /internal/products, internal key| API
  Agent -->|sendMessage| Telegram[Telegram channel]
```

## Stack

| Part | Tools |
| ---- | ----- |
| `api/` | NestJS, Prisma, PostgreSQL, jsonwebtoken, bcryptjs |
| `agent/` | Python 3.12, FastAPI, LangGraph, Gemini, httpx |
| `web/` | Next.js (static export), Tailwind CSS, daisyUI, SweetAlert2 |
| Tests and CI | Jest + Supertest (api), pytest (agent), lint and build (web), GitHub Actions |

API contract: [api_doc.md](api_doc.md). Product plan and stories: [docs/PRD.md](docs/PRD.md).

## Demo account

`demo@mail.com` / `demo123`, or the "Coba sekarang" button on the login page. All visitors share this account, so the chat history and the daily limit are shared too.

## Run locally

Requires Node.js 20+, Python 3.12, and PostgreSQL.

```bash
# databases
createdb tanya_stok_dev
createdb tanya_stok_test

# api (http://localhost:3000)
cd api
cp .env.example .env          # set DATABASE_URL, DATABASE_URL_TEST, JWT_SECRET, INTERNAL_KEY, AGENT_URL, DEMO_MODE, DAILY_LIMIT
npm install
npm run db:migrate
npm run db:seed
npm run start:dev

# agent (http://localhost:8000)
cd ../agent
cp .env.example .env          # set GEMINI_API_KEY, INTERNAL_KEY (same as api/.env), API_URL, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --port 8000

# web (http://localhost:3200)
cd ../web
cp .env.example .env          # set NEXT_PUBLIC_API_URL, NEXT_PUBLIC_GITHUB_URL, NEXT_PUBLIC_TELEGRAM_URL
npm install
npm run dev -- -p 3200        # npm run build writes the static site to web/out/
```

Telegram alert: create a bot with @BotFather (`/mybots` → API Token), add it as an admin of the channel, and put `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` (for example `@tanyastok_demo`) in `agent/.env`. The agent calls the Telegram Bot API directly; no extra service runs.

## Tests

```bash
cd api
npm run db:migrate:test
npm test                      # Jest + Supertest end-to-end tests

cd ../agent
.venv/bin/pytest              # HTTP calls and the model are mocked
```

CI runs the api tests (with PostgreSQL), the agent tests, and the web lint and build on every pull request.

## Production

- **Web**: Vercel, built from `web/` as a static export with the three `NEXT_PUBLIC_*` values.
- **api and agent**: one shared EC2 instance. nginx is the only entry (HTTPS with Let's Encrypt via certbot); the app ports are not public, and the agent listens on localhost only, so only the API can call it. pm2 runs both (the agent with uvicorn from its own virtual environment); the process list is saved and pm2 starts at boot. The server runs Python 3.14, where the agent tests also pass.
- **Database**: PostgreSQL on Neon; `sslmode=require` in the connection string is enough for Prisma's PostgreSQL adapter.

## Operations

### Daily demo reset

The demo database is restored every day at 03:00 WIB, whatever the last visitors did. The reset runs the seed, which empties the tables (chat history included), restarts the ids, and inserts the demo data again (1 demo user, 12 products, 4 of them below their minimum). It can be run any number of times.

```bash
cd api
npm run reset:demo
```

On the server, one crontab line (`crontab -e`). Cron uses the server clock, which is UTC on EC2, so 03:00 WIB is 20:00 UTC:

```
0 20 * * * cd /srv/tanya-stok/api && /usr/bin/npm run reset:demo >> /home/ubuntu/logs/tanya-stok-reset.log 2>&1
```

This is the line used on the live server. Adjust the paths to your own checkout and create the log folder first (`mkdir -p /home/ubuntu/logs`). If Node.js was installed with nvm, cron does not see it: use the full path from `which npm`. `prisma` and `tsx` are dev dependencies, so install the API with `npm ci` (not `--omit=dev`). The reset reads `DATABASE_URL` from `api/.env`.

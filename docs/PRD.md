# PRD: TanyaStok

|         |                   |
| ------- | ----------------- |
| Product | TanyaStok         |
| Version | 1.0 (26 Nov 2026) |
| Author  | @i-adharul        |
| Status  | Draft for build   |

This document answers **what is built, for whom, and why**.

## 1. Summary

A chat assistant for a small shop's stock. The user asks in plain Indonesian ("Produk apa yang hampir habis?") and an **AI agent** answers from the real database by calling tools. When it finds low stock, it can send an **alert to Telegram** through the Telegram Bot API.

It is inspired by Simpul Stok but is a separate codebase with its own data. It does not edit stock; it only reads and reports.

## 2. Problem

- A shop owner wants a quick answer about stock without opening tables and filters.
- Low stock is noticed too late because nobody checks every day.

**Honest note:** this is a portfolio project. The problem is a realistic example, not a validated market need.

## 3. What the project proves

| # | Ability | Where it shows |
| - | ------- | -------------- |
| G1 | **AI agent with tool calling**: the LLM decides which tool to call, gets real data, then answers | LangGraph agent in FastAPI with 3 tools; the UI shows which tools were used |
| G2 | **Multi-service backend**: TypeScript and Python services talking over REST | Next.js → NestJS → FastAPI → NestJS (tools) and → Telegram Bot API |
| G3 | **Real action from an AI decision**: the agent decides to alert, and a real message is sent | Tool `send_low_stock_alert` → Telegram Bot API → channel message |
| G4 | **Modern TypeScript stack**: NestJS modules, Prisma, Next.js | Source layout and README |
| G5 | Removed in E6-05 (no supporting container: n8n was dropped to save memory on the shared EC2) | — |

## 4. Who uses it

### 4.1 Product roles

One role: **Owner** (logged-in user). No admin split; the point of this project is the agent, not permissions.

### 4.2 Project visitors (the primary audience)

| Visitor | Time they give | What they need |
| ------- | -------------- | -------------- |
| **Non-technical visitor** | 30–60 seconds | Click once, ask a question, get a sensible answer, and see the alert arrive |
| **Technical reviewer** | 5–10 minutes | See that the answer comes from tools and real data (not made up), understand the service diagram, find the agent code |

## 5. Visitor experience (requirements)

| ID | Requirement |
| -- | ----------- |
| VX-01 | **One-click demo**: "Coba sekarang" button on the login page; no password |
| VX-02 | **Suggested questions** as chips above the chat box: "Produk apa yang hampir habis?", "Berapa stok Kopi Arabika?", "Kirim peringatan stok menipis". A visitor never faces an empty box |
| VX-03 | **Transparent answers**: under each AI answer, small badges show the tools used (for example `get_low_stock`). A "Lihat langkah" toggle shows the tool inputs and outputs |
| VX-04 | **Visible automation**: when an alert is sent, the answer says so and links to the public demo Telegram channel, so the visitor can see the message arrive |
| VX-05 | **Data beside the chat**: a product panel (name, stock, minimum) next to the chat, so the visitor can check the AI against the real numbers |
| VX-06 | **Friendly limits**: a daily message limit per user, set with `DAILY_LIMIT` (default 20; the demo uses 100 because all visitors share one demo account). When reached, a clear message explains why (protects the free LLM quota) |
| VX-07 | **Graceful AI failure**: if the LLM or agent is down or slow (> 20 s), show "Asisten sedang sibuk, coba lagi" instead of an endless spinner |
| VX-08 | **Daily demo reset** of chat history and alert log at 03:00 WIB |
| VX-09 | **Works on a phone**: chat first, product panel collapses below |
| VX-10 | **README for both visitors**: pitch, demo link, GIF of one chat, architecture diagram, "What this proves", "Where to look in the code" |
| VX-11 | **Landing page** at `/` for visitors who are not logged in: what the app is, the problem, features, how it works, one-click demo buttons, a dark "Di balik layar" section for technical reviewers (stack, diagram, GitHub link), FAQ. Screens and sections in [`screens.md`](screens.md) |

## 6. Functional requirements

| ID | As a | I want to | Priority |
| -- | ---- | --------- | -------- |
| FR-01 | Visitor | Log in with email and password, or with one click as the demo owner | P0 |
| FR-02 | Owner | See the product list with stock and minimum stock | P0 |
| FR-03 | Owner | Ask a stock question in Indonesian and get an answer based on real data | P0 |
| FR-04 | Owner | Ask for the stock of one product by (partial) name | P0 |
| FR-05 | Owner | Ask the assistant to send a low-stock alert; the alert arrives in Telegram | P0 |
| FR-06 | Owner | See my previous messages when I come back | P0 |
| FR-07 | Owner | See which tools the agent used for each answer | P0 |
| FR-08 | Operator | Check that each service is up (`GET /health` on NestJS and FastAPI) | P0 |

## 7. Architecture

```
Next.js (static export, served by nginx)
   │  REST + JWT
NestJS API ──── PostgreSQL (Neon, via Prisma)
   │  POST /agent (internal key)
FastAPI agent (LangGraph + Gemini)
   ├─ tool get_low_stock()          → GET  NestJS /internal/products?low=true
   ├─ tool get_product_stock(name)  → GET  NestJS /internal/products?search=
   └─ tool send_low_stock_alert()   → POST Telegram Bot API sendMessage → channel
```

- The agent never touches the database directly; it goes through NestJS. One owner of the data.
- NestJS ↔ FastAPI calls use a shared internal key header, not the user JWT.

### API surface

| Service | Method | Path | Auth |
| ------- | ------ | ---- | ---- |
| NestJS | GET | `/health` | public |
| NestJS | POST | `/auth/login` | public |
| NestJS | POST | `/auth/demo-login` | public, only when `DEMO_MODE=true` |
| NestJS | GET | `/products` | user |
| NestJS | POST | `/chat` | user |
| NestJS | GET | `/chat/history` | user |
| NestJS | GET | `/internal/products` | internal key (agent only) |
| FastAPI | GET | `/health` | public |
| FastAPI | POST | `/agent` | internal key |

### Data

- **User**: email, password (hashed)
- **Product**: name, unit, stock, minStock
- **ChatMessage**: UserId, role (`user` \| `assistant`), content, toolsUsed (JSON), createdAt

## 8. Non-functional requirements

| Item | Decision |
| ---- | -------- |
| Size budget | NestJS ≤ 900 lines, FastAPI ≤ 350 lines, Next.js ≤ 900 lines (excluding tests and generated files) |
| AI honesty | The system prompt tells the agent to answer only from tool results and say "tidak tahu" otherwise. Answers about numbers must come from a tool call |
| Cost | Gemini free tier; daily per-user message limit; agent context = last 6 messages only |
| Security | JWT for users; internal key for service-to-service; secrets in env; Telegram bot token only in `agent/.env`, never logged or returned in errors |
| Timeouts | NestJS waits at most 20 s for the agent |
| Language | UI and agent answers in Indonesian; code, commits, docs in English |
| Tests | NestJS: Jest e2e for auth, products, chat limit. FastAPI: pytest for each tool with a mocked HTTP client |

## 9. Scope

**Built**: everything in sections 5 to 7.

**Deliberately not built**: editing stock through chat, RAG or vector database, streaming responses, multiple LLM providers, long-term memory, user registration (demo and seeded users only), Redis, multiple shops.

## 10. Build plan

Work follows GitHub flow. One story = one short-lived branch (for example `e3-01-stock-movement`) and one pull request, merged with *Squash and merge* after CI passes. Commits use Conventional Commits (`feat: add login endpoint`, `test: ...`, `fix: ...`).

| ID | Story | Size |
| -- | ----- | ---- |
| E0-01 | Repo layout (`api/`, `agent/`, `web/`), env templates (n8n folder and `docker-compose.yml` removed in E6-05) | S |
| E0-02 | NestJS skeleton, Prisma schema (User, Product, ChatMessage), migration, seed (demo user, 12 products, some low) | M |
| E0-03 | `GET /health` on NestJS, global exception filter | S |
| E0-04 | CI: GitHub Actions runs the NestJS and FastAPI tests on every pull request | S |
| E1-01 | Auth module: `POST /auth/login`, JWT guard + e2e test | M |
| E1-02 | `POST /auth/demo-login` + test | S |
| E2-01 | Products module: `GET /products`, `GET /internal/products` with internal-key guard + tests | M |
| E3-01 | FastAPI skeleton, `/health`, internal-key check | S |
| E3-02 | Tools `get_low_stock` and `get_product_stock` + pytest with mocked HTTP | M |
| E3-03 | LangGraph agent with Gemini, system prompt, `POST /agent` returning answer and tools used | M |
| E4-01 | n8n workflow (removed in E6-05) | S |
| E4-02 | Tool `send_low_stock_alert` + test (sends through the Telegram Bot API since E6-05) | S |
| E5-01 | Chat module: `POST /chat` (save, call agent, timeout, daily limit), `GET /chat/history` + tests | M |
| E6-01 | Next.js skeleton: login page with demo button, auth storage, route guard | M |
| E6-02 | Chat page: messages, input, suggested chips (VX-02), tool badges and steps (VX-03) | M |
| E6-03 | Product panel (VX-05), busy and limit states (VX-06, VX-07), phone layout (VX-09) | M |
| E6-04 | Landing page S00 (`/`), logged-in users go to `/chat` (VX-11) | M |
| E7-01 | Demo reset script and cron (VX-08) | S |
| E6-05 | Send the Telegram alert without n8n: the agent calls the Telegram Bot API; n8n and Docker Compose removed (owner decision, EC2 memory) | S |
| E6-06 | Small UI fixes: say that the demo account is shared, chat page logo without a link | S |
| E7-02 | Deploy on the shared EC2: NestJS and FastAPI under pm2, Next.js static via nginx, Neon database | M |
| E7-03 | README final with diagram and GIF (VX-10) | S |

## 11. Assumptions and dependencies

- External services: Gemini API (free tier), Telegram Bot API, Neon. Quotas and terms change; check the official pages before building the parts that depend on them.
- The EC2 instance is shared with other projects and has little memory, so no extra containers run for this app (add swap if needed).

## 12. Glossary

| Term | Meaning |
| ---- | ------- |
| Agent | An LLM that can decide to call tools (functions) before answering |
| Tool | A function the agent may call, here an HTTP call to NestJS or the Telegram Bot API |
| Low stock | `stock < minStock` |
| Internal key | A shared secret header used only between NestJS and FastAPI |

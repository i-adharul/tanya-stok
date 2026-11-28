# TanyaStok API Documentation

TanyaStok has two services:

- **NestJS API** (`api/`): the public API used by the web client. Owns the database.
- **FastAPI agent** (`agent/`): the AI agent. Only NestJS calls it.

## Models (Prisma, owned by NestJS)

_User_

```
- email : string, required, unique
- password : string, required (hashed)
```

_Product_

```
- name : string, required, unique
- unit : string, required (example: pcs, kg, box)
- stock : integer, default 0, min 0
- minStock : integer, default 0, min 0
```

_ChatMessage_

```
- userId : integer, required
- role : string, required (user | assistant)
- content : string, required
- toolsUsed : JSON, assistant messages only (list of tool calls)
- createdAt : datetime
```

## Relationship

- `User` has many `ChatMessage`

## Endpoints

### NestJS API

- `GET /health`
- `POST /auth/login`
- `POST /auth/demo-login` (only when `DEMO_MODE=true`)

Routes below need a user token:

- `GET /products`
- `POST /chat`
- `GET /chat/history`

Route below needs the internal key (agent only):

- `GET /internal/products`

### FastAPI agent

- `GET /health`
- `POST /agent` (internal key)

&nbsp;

# NestJS API

## 1. GET /health

Description:

- Checks the database (simple query) and the agent (`GET <AGENT_URL>/health`, 2 second timeout).

_Response (200 - OK)_

```json
{
  "status": "ok",
  "database": "ok",
  "agent": "ok"
}
```

_Response (503 - Service Unavailable)_

```json
{
  "status": "error",
  "database": "ok | error",
  "agent": "ok | error"
}
```

&nbsp;

## 2. POST /auth/login

Request:

- body:

```json
{
  "email": "string",
  "password": "string"
}
```

_Response (200 - OK)_

```json
{
  "access_token": "string",
  "email": "string"
}
```

_Response (400 - Bad Request)_

```json
{ "message": "Email is required" }
OR
{ "message": "Password is required" }
```

_Response (401 - Unauthorized)_

```json
{ "message": "Invalid email/password" }
```

&nbsp;

## 3. POST /auth/demo-login

Description:

- Log in as the seeded demo owner with one click. Only exists when `DEMO_MODE=true`; otherwise 404.

_Response (200 - OK)_

```json
{
  "access_token": "string",
  "email": "demo@mail.com"
}
```

_Response (404 - Not Found)_

```json
{ "message": "Not found" }
```

&nbsp;

## 4. GET /products

Description:

- All products, sorted by name. `isLow` is `true` when `stock < minStock`.

Request:

- headers:

```json
{ "Authorization": "Bearer <access_token>" }
```

_Response (200 - OK)_

```json
[
  {
    "id": 1,
    "name": "Kopi Arabika Gayo",
    "unit": "kg",
    "stock": 3,
    "minStock": 10,
    "isLow": true
  },
  ...
]
```

&nbsp;

## 5. POST /chat

Description:

- Saves the user message, sends it with the last 6 messages to the agent, saves the answer, and returns it.
- The agent call times out after 20 seconds.
- Each user can send at most `DAILY_LIMIT` messages per day (WIB). `DAILY_LIMIT` comes from the env (default 20; the demo uses 100).

Request:

- headers:

```json
{ "Authorization": "Bearer <access_token>" }
```

- body:

```json
{ "message": "string, 1-500 characters" }
```

_Response (201 - Created)_

```json
{
  "id": 42,
  "role": "assistant",
  "content": "Ada 2 produk di bawah batas minimum: Kopi Arabika Gayo (3 kg, minimum 10) dan Gula Aren (5 kg, minimum 15).",
  "toolsUsed": [
    {
      "name": "get_low_stock",
      "input": {},
      "output": [
        { "name": "Kopi Arabika Gayo", "stock": 3, "minStock": 10, "unit": "kg" },
        { "name": "Gula Aren", "stock": 5, "minStock": 15, "unit": "kg" }
      ]
    }
  ],
  "createdAt": "2026-11-26T07:50:00.000Z",
  "remainingToday": 17
}
```

_Response (400 - Bad Request)_

```json
{ "message": "Message is required" }
OR
{ "message": "Message must be at most 500 characters" }
```

_Response (429 - Too Many Requests)_

```json
{ "message": "Batas <DAILY_LIMIT> pesan per hari sudah tercapai. Coba lagi besok." }
```

_Response (503 - Service Unavailable)_

```json
{ "message": "Asisten sedang sibuk, coba lagi." }
```

&nbsp;

## 6. GET /chat/history

Description:

- The user's messages, oldest first, at most the last 50.

Request:

- headers:

```json
{ "Authorization": "Bearer <access_token>" }
```

_Response (200 - OK)_

```json
{
  "messages": [
    {
      "id": 41,
      "role": "user",
      "content": "Produk apa yang hampir habis?",
      "toolsUsed": null,
      "createdAt": "2026-11-26T07:49:58.000Z"
    },
    {
      "id": 42,
      "role": "assistant",
      "content": "Ada 2 produk di bawah batas minimum: ...",
      "toolsUsed": [ ... ],
      "createdAt": "2026-11-26T07:50:00.000Z"
    }
  ],
  "remainingToday": 17
}
```

&nbsp;

## 7. GET /internal/products

Description:

- Used only by the agent's tools. Not reachable with a user token.

Request:

- headers:

```json
{ "X-Internal-Key": "<INTERNAL_KEY>" }
```

- query (optional):

```
low    : true → only products with stock < minStock
search : string → name contains, case insensitive
```

_Response (200 - OK)_

```json
[
  { "name": "Kopi Arabika Gayo", "unit": "kg", "stock": 3, "minStock": 10 }
]
```

_Response (401 - Unauthorized)_

```json
{ "message": "Invalid internal key" }
```

&nbsp;

## Global Error (NestJS)

_Response (401 - Unauthorized)_

```json
{ "message": "Invalid token" }
```

_Response (500 - Internal Server Error)_

```json
{ "message": "Internal server error" }
```

&nbsp;

# FastAPI agent

## 8. GET /health

_Response (200 - OK)_

```json
{ "status": "ok" }
```

&nbsp;

## 9. POST /agent

Description:

- Runs the LangGraph agent once. The agent may call these tools before answering:

| Tool | What it does |
| ---- | ------------ |
| `get_low_stock()` | `GET /internal/products?low=true` on NestJS |
| `get_product_stock(name)` | `GET /internal/products?search=<name>` on NestJS |
| `send_low_stock_alert(products)` | `POST` to the Telegram Bot API (`sendMessage`), one message to the demo channel; returns `{ "sent": true, "count": n }` |

Request:

- headers:

```json
{ "X-Internal-Key": "<INTERNAL_KEY>" }
```

- body:

```json
{
  "message": "Produk apa yang hampir habis?",
  "history": [
    { "role": "user", "content": "string" },
    { "role": "assistant", "content": "string" }
  ]
}
```

_Response (200 - OK)_

```json
{
  "answer": "string (Indonesian)",
  "toolsUsed": [
    { "name": "get_low_stock", "input": {}, "output": [ ... ] }
  ]
}
```

_Response (401 - Unauthorized)_

```json
{ "detail": "Invalid internal key" }
```

_Response (502 - Bad Gateway)_

```json
{ "detail": "LLM provider error" }
```

&nbsp;

# Telegram Bot API

Called only by the `send_low_stock_alert` tool.

- `POST https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/sendMessage`
- body:

```json
{
  "chat_id": "<TELEGRAM_CHAT_ID>",
  "text": "Peringatan stok menipis (TanyaStok demo)\n\n- Kopi Arabika Gayo: 3 kg (minimum 10)"
}
```

- The token is part of the URL (the official Bot API format), so it is never logged and never returned: if Telegram fails, the tool raises a plain "Telegram did not accept the alert" error.

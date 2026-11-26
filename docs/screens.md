# Screens: TanyaStok

UI text is Indonesian. No designs exist yet; make them in Stitch with the prompts below and keep the exports in `notes/stitch/<ID name>/` (`code.html` + `screen.png`, local, not committed).

## Theme

| Token | Value | Note |
| ----- | ----- | ---- |
| Primary | `#0F766E` (teal) | Calm, "assistant" feel |
| Primary soft | `#E6F4F2` | User chat bubble, chips |
| Surface | `#F7FAF9` | |
| Text | `#18211F` | |
| Warning | `#D97706` | Low-stock badge |
| Font | Plus Jakarta Sans | |

## Screen list

| ID | Screen | Route |
| -- | ------ | ----- |
| S00 | Landing page | `/` (logged in → `/chat`) |
| S01 | Login with "Coba sekarang" button | `/login` |
| S02 | Chat (main screen): chat + product panel | `/chat` |
| P01 | "Lihat langkah" drawer: tool inputs and outputs of one answer | from S02 |

States for S02: empty chat (chips only), AI thinking, AI busy / timeout, daily limit reached, alert sent (with Telegram link), phone layout (product panel collapses under the chat).

## Stitch prompts

**Shared style (paste first in every prompt)**
> Clean modern web app, light theme, primary teal #0F766E, soft teal #E6F4F2, background #F7FAF9, font Plus Jakarta Sans, rounded-xl cards, subtle borders, no heavy shadows. All UI text in Indonesian. Product name "TanyaStok", logo: a chat bubble with a small box inside.

**S00 Landing page**
> Landing page for "TanyaStok", an AI assistant that answers stock questions for a small coffee shop. Sections: (1) navbar with logo, links "Cara kerja", "Di balik layar", button "Coba sekarang"; (2) hero: headline "Tanya stok seperti bertanya ke rekan kerja", subtext "Asisten AI yang membaca data stok asli dan mengirim peringatan otomatis ke Telegram", primary button "Coba sekarang", secondary "Lihat kode di GitHub", right side a mock chat showing the question "Produk apa yang hampir habis?" and an answer listing 2 products with a small badge "tool: get_low_stock"; (3) "Cara kerja" 3 steps: Tanya → AI memanggil tool → Jawaban + notifikasi; (4) "Di balik layar" dark section: architecture diagram with boxes Next.js → NestJS → FastAPI (LangGraph) → n8n → Telegram, and PostgreSQL under NestJS; tech badges; (5) FAQ 4 items; (6) footer "Proyek portofolio".

**S01 Login**
> Login page for TanyaStok. Centered card: logo, title "Masuk", a large primary button "Coba sekarang (tanpa password)" with helper text "Masuk sebagai pemilik toko demo", divider "atau", email and password fields, button "Masuk". Also show the loading state of the demo button and an error alert "Email atau password salah".

**S02 Chat**
> Main screen of TanyaStok, desktop. Top bar: logo, user email, "Keluar". Left (2/3 width): chat area. Above the input, suggestion chips: "Produk apa yang hampir habis?", "Berapa stok Kopi Arabika?", "Kirim peringatan stok menipis". User messages right-aligned in soft teal bubbles; assistant messages left-aligned in white cards. Under each assistant message: small grey badges with tool names (for example "get_low_stock") and a text link "Lihat langkah". One assistant message says "Peringatan terkirim ke Telegram" with a link "Buka channel demo". Input at the bottom with a send button and a counter "17 pesan tersisa hari ini". Right (1/3 width): panel "Data stok" listing 12 products with name, stock, unit, minimum, and an amber badge "Menipis" on low items. Also make: the empty state (only chips and a greeting), the "Asisten sedang berpikir..." typing state, the error state "Asisten sedang sibuk, coba lagi", the limit-reached state, and a 375 px phone version where the stock panel is a collapsible section under the chat.

**P01 Lihat langkah**
> Right-side drawer titled "Langkah asisten". A vertical timeline: step 1 "get_low_stock" with input "{}" and a small output table (product, stock, minimum); step 2 "send_low_stock_alert" with output "terkirim". Monospace for inputs and outputs, close button.

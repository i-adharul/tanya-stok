"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import StepsDrawer, { type ToolUse } from "@/components/StepsDrawer";
import { api, type ApiError } from "@/helpers/api";

type Message = { id: number; role: "user" | "assistant"; content: string; toolsUsed: ToolUse[] | null };

const suggestions = ["Produk apa yang hampir habis?", "Berapa stok Kopi Arabika?", "Kirim peringatan stok menipis"];

export default function ChatPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [openSteps, setOpenSteps] = useState<number | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  // Route guard: no token, no chat. Then load the previous messages.
  useEffect(() => {
    if (!localStorage.getItem("access_token")) return router.replace("/login");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser
    setEmail(localStorage.getItem("email") || "");
    api("/chat/history")
      .then((data) => {
        setMessages(data.messages);
        setRemaining(data.remainingToday);
      })
      .catch((err: ApiError) => setError(err.message));
  }, [router]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function send(message: string) {
    if (!message.trim() || sending) return;
    setSending(true);
    setError("");
    setText("");
    setMessages((list) => [...list, { id: Date.now(), role: "user", content: message, toolsUsed: null }]);
    try {
      const answer = await api("/chat", "POST", { message });
      setMessages((list) => [...list, answer]);
      setRemaining(answer.remainingToday);
    } catch (err) {
      setError((err as ApiError).message);
    }
    setSending(false);
  }

  function logout() {
    localStorage.clear();
    router.replace("/login");
  }

  if (!email) return null;

  const stepsIndex = openSteps === null ? -1 : messages.findIndex((m) => m.id === openSteps);

  return (
    <div className="h-dvh flex flex-col">
      <header className="h-16 shrink-0 bg-white border-b border-gray-200 px-5 md:px-8 flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-4">
          <span className="hidden sm:inline text-sm text-gray-600">{email}</span>
          <button type="button" onClick={logout} className="btn btn-ghost btn-sm" aria-label="Keluar">
            <span className="material-symbols-outlined text-[20px]">logout</span>
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>
      <p className="shrink-0 bg-teal-soft text-teal text-sm px-5 md:px-8 py-2">
        Mode demo. Data direset setiap hari pukul 03.00 WIB.
      </p>

      <main className="flex-1 min-h-0 w-full max-w-5xl mx-auto p-3 md:p-6">
        <section className="h-full bg-white rounded-xl border border-gray-200 flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col gap-4">
            {messages.map((m) =>
              m.role === "user" ? (
                <p key={m.id} className="self-end max-w-[85%] bg-teal-soft rounded-xl px-4 py-3 whitespace-pre-wrap">
                  {m.content}
                </p>
              ) : (
                <div key={m.id} className="self-start max-w-[85%] border border-gray-200 rounded-xl px-4 py-3">
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.toolsUsed?.some((t) => t.name === "send_low_stock_alert") && (
                    <p className="mt-2 text-sm text-teal">
                      Peringatan terkirim ke Telegram.{" "}
                      <a href={process.env.NEXT_PUBLIC_TELEGRAM_URL} target="_blank" rel="noreferrer" className="underline font-semibold">
                        Buka channel demo
                      </a>
                    </p>
                  )}
                  {!!m.toolsUsed?.length && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {m.toolsUsed.map((t, i) => (
                        <span key={i} className="font-mono text-xs bg-[#F2F7F6] border border-[#E2ECEA] rounded-full px-2.5 py-1">
                          tool: {t.name}
                        </span>
                      ))}
                      <button type="button" onClick={() => setOpenSteps(m.id)} className="text-sm text-teal font-semibold">
                        Lihat langkah
                      </button>
                    </div>
                  )}
                </div>
              ),
            )}
            {sending && <p className="self-start text-sm text-gray-500">Asisten sedang mengecek data...</p>}
            {error && <p className="self-start text-sm text-red-700">{error}</p>}
            <div ref={bottom} />
          </div>

          <div className="border-t border-gray-200 px-4 py-3 flex gap-2 overflow-x-auto">
            {suggestions.map((s) => (
              <button key={s} type="button" disabled={sending} onClick={() => send(s)} className="btn btn-sm shrink-0 rounded-full bg-teal-soft border-0 font-normal">
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="border-t border-gray-200 p-4 flex gap-3"
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tulis pertanyaan tentang stok..."
              className="input flex-1 h-12 rounded-xl"
            />
            <button type="submit" disabled={sending} className="btn h-12 rounded-xl bg-teal text-white border-0">
              <span className="hidden sm:inline">Kirim</span>
              <span className="material-symbols-outlined text-[20px]">send</span>
            </button>
          </form>
          <p className="px-4 pb-3 flex justify-between gap-2 text-xs text-gray-500">
            <span>Jawaban AI bisa salah. Cek angkanya di data stok.</span>
            {remaining !== null && <span className="font-mono shrink-0">{remaining} pesan tersisa hari ini</span>}
          </p>
        </section>
      </main>

      {stepsIndex >= 0 && (
        <StepsDrawer
          question={messages[stepsIndex - 1]?.content ?? ""}
          steps={messages[stepsIndex].toolsUsed ?? []}
          onClose={() => setOpenSteps(null)}
        />
      )}
    </div>
  );
}

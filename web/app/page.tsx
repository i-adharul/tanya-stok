"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { api, saveSession } from "@/helpers/api";

const githubUrl = process.env.NEXT_PUBLIC_GITHUB_URL;
const telegramUrl = process.env.NEXT_PUBLIC_TELEGRAM_URL;

const problems = [
  { icon: "schedule", title: "Cek stok makan waktu", text: "Pemilik harus membuka tabel dan filter hanya untuk tahu satu angka." },
  { icon: "warning", title: "Stok menipis telat ketahuan", text: "Tidak ada yang mengecek setiap hari, jadi barang habis saat kedai sedang ramai." },
];

const features = [
  { icon: "chat", title: "Tanya dalam bahasa Indonesia", text: "Tanpa menu atau filter. Cukup ketik pertanyaan seperti ke rekan kerja." },
  { icon: "fact_check", title: "Jawaban dari data asli", text: "Setiap jawaban menampilkan tool yang dipakai, jadi angkanya bisa dicek sendiri." },
  { icon: "send", title: "Peringatan ke Telegram", text: "Saat diminta, workflow n8n mengirim daftar stok menipis ke channel Telegram." },
  { icon: "speed", title: "Batas yang jelas", text: "Ada batas pesan harian, dan pesan ramah saat asisten sedang sibuk." },
];

const steps = [
  { title: "Tanya", text: "Ketik pertanyaan stok di chat, misalnya “Produk apa yang hampir habis?”." },
  { title: "AI memanggil tool", text: "Agent memilih tool yang tepat, misalnya get_low_stock, lalu mengambil data lewat API NestJS." },
  { title: "Jawaban + peringatan", text: "Jawaban disusun dari hasil tool. Kalau diminta, agent memicu n8n untuk mengirim pesan ke Telegram." },
];

const flow = [
  { name: "Next.js", text: "Landing page dan halaman chat (static)" },
  { name: "NestJS + Prisma", text: "API utama: login, produk, riwayat chat, batas harian. Satu-satunya yang membaca PostgreSQL." },
  { name: "FastAPI + LangGraph", text: "Agent dengan 3 tool dan model Gemini. Mengambil data lewat API NestJS." },
  { name: "n8n", text: "Workflow webhook yang dipicu agent, berjalan di Docker." },
  { name: "Telegram", text: "Channel demo publik yang menerima peringatan." },
];

const stack = ["Next.js", "NestJS", "Prisma", "PostgreSQL", "FastAPI", "LangGraph", "Gemini", "n8n", "Docker", "Telegram Bot API"];

const faqs = [
  { q: "Data stok di demo ini dari mana?", a: "Dari database PostgreSQL berisi 12 produk contoh sebuah kedai kopi. Data demo direset setiap hari pukul 03.00 WIB." },
  { q: "Apakah AI bisa salah?", a: "Bisa. Karena itu angka diambil dari tool yang membaca database, dan setiap jawaban menampilkan tool yang dipakai supaya bisa dicek di panel Data stok." },
  { q: "Bagaimana peringatan Telegram bekerja?", a: "Agent memanggil tool send_low_stock_alert yang memicu webhook n8n, lalu n8n mengirim pesan ke channel Telegram demo." },
  { q: "Kenapa ada batas pesan per hari?", a: "Demo ini memakai kuota gratis model AI dan semua pengunjung memakai satu akun demo, jadi jumlah pesan per hari dibatasi." },
];

export default function LandingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Logged-in visitors go straight to the chat
  useEffect(() => {
    if (localStorage.getItem("access_token")) router.replace("/chat");
  }, [router]);

  // Every "Coba sekarang" button logs in as the demo owner; if that fails, the login page shows the options
  async function tryDemo() {
    setLoading(true);
    try {
      saveSession(await api("/auth/demo-login", "POST"));
      router.push("/chat");
    } catch {
      router.push("/login");
    }
  }

  const demoButton = (label: string) => (
    <button type="button" onClick={tryDemo} disabled={loading} className="btn rounded-xl bg-teal hover:bg-teal-dark text-white border-0">
      {loading ? <span className="loading loading-spinner loading-sm" /> : <span className="material-symbols-outlined text-[20px]">bolt</span>}
      {label}
    </button>
  );

  return (
    <>
      <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur border-b border-gray-200">
        <nav className="max-w-6xl mx-auto h-16 px-5 flex items-center gap-6">
          <Logo />
          <div className="hidden md:flex gap-6 text-sm font-semibold text-gray-600 ml-auto">
            <a href="#fitur">Fitur</a>
            <a href="#cara-kerja">Cara kerja</a>
            <a href="#di-balik-layar">Di balik layar</a>
            <a href="#faq">FAQ</a>
          </div>
          <div className="ml-auto md:ml-0">{demoButton("Coba sekarang")}</div>
        </nav>
      </header>

      <main>
        <section className="max-w-6xl mx-auto px-5 py-14 md:py-20 grid md:grid-cols-2 gap-10 items-center">
          <div className="flex flex-col gap-5">
            <p className="text-sm font-semibold text-teal">Asisten stok untuk kedai kopi</p>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">Tanya stok seperti bertanya ke rekan kerja</h1>
            <p className="text-lg text-gray-600">Asisten AI yang membaca data stok asli dan mengirim peringatan otomatis ke Telegram.</p>
            <div className="flex flex-wrap gap-3">
              {demoButton("Coba sekarang")}
              <a href={githubUrl} target="_blank" rel="noreferrer" className="btn rounded-xl bg-white border-gray-300">
                Lihat kode di GitHub
              </a>
            </div>
            <p className="text-sm text-gray-600">Demo gratis, tanpa daftar dan tanpa password.</p>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col gap-3" aria-label="Contoh percakapan">
            <p className="self-end bg-teal-soft rounded-xl px-4 py-3">Produk apa yang hampir habis?</p>
            <div className="self-start border border-gray-200 rounded-xl px-4 py-3">
              <p>Ada produk di bawah batas minimum, misalnya:</p>
              <p>- Kopi Arabika Gayo: 3 kg (minimum 10 kg)</p>
              <p>- Gula Aren: 5 kg (minimum 15 kg)</p>
              <span className="inline-block mt-3 font-mono text-xs bg-[#F2F7F6] border border-[#E2ECEA] rounded-full px-2.5 py-1">
                tool: get_low_stock
              </span>
            </div>
            <p className="text-xs text-gray-500">Contoh dari data demo.</p>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-5 py-12">
          <h2 className="text-3xl font-bold mb-6">Masalah yang diselesaikan</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {problems.map((item) => (
              <Card key={item.title} {...item} />
            ))}
          </div>
        </section>

        <section id="fitur" className="max-w-6xl mx-auto px-5 py-12 scroll-mt-16">
          <h2 className="text-3xl font-bold mb-6">Yang bisa dilakukan TanyaStok</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {features.map((item) => (
              <Card key={item.title} {...item} />
            ))}
          </div>
        </section>

        <section id="cara-kerja" className="max-w-6xl mx-auto px-5 py-12 scroll-mt-16">
          <h2 className="text-3xl font-bold mb-6">Cara kerja</h2>
          <ol className="grid md:grid-cols-3 gap-4">
            {steps.map((step, i) => (
              <li key={step.title} className="bg-white rounded-xl border border-gray-200 p-5">
                <p className="font-mono text-sm text-teal">LANGKAH 0{i + 1}</p>
                <p className="text-lg font-semibold mt-1">{step.title}</p>
                <p className="text-gray-600 mt-2">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="di-balik-layar" className="bg-gray-900 text-gray-100 py-14 scroll-mt-16">
          <div className="max-w-6xl mx-auto px-5 flex flex-col gap-8">
            <div>
              <h2 className="text-3xl font-bold">Di balik layar</h2>
              <p className="text-gray-400 mt-2">Untuk reviewer teknis: bagaimana satu pertanyaan menjadi jawaban yang bisa dicek.</p>
            </div>
            <ol className="grid md:grid-cols-5 gap-3">
              {flow.map((item, i) => (
                <li key={item.name} className="rounded-xl border border-gray-700 bg-gray-800 p-4">
                  <p className="font-mono text-xs text-emerald-300">{i + 1}</p>
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-sm text-gray-400 mt-1">{item.text}</p>
                </li>
              ))}
            </ol>
            <p className="rounded-xl border border-emerald-800 bg-emerald-950 p-4 text-sm">
              Angka berasal dari tool, bukan tebakan: agent diinstruksikan menjawab angka hanya dari hasil tool dan bilang tidak tahu kalau
              datanya tidak ada.
            </p>
            <div className="flex flex-wrap gap-2">
              {stack.map((name) => (
                <span key={name} className="badge bg-gray-800 border-gray-700 text-gray-200">
                  {name}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <a href={githubUrl} target="_blank" rel="noreferrer" className="btn rounded-xl">Lihat kode di GitHub</a>
              <a href={`${githubUrl}/blob/main/api_doc.md`} target="_blank" rel="noreferrer" className="btn btn-outline rounded-xl border-gray-500 text-gray-100">
                Dokumentasi API
              </a>
              <a href={telegramUrl} target="_blank" rel="noreferrer" className="btn btn-outline rounded-xl border-gray-500 text-gray-100">
                Channel Telegram demo
              </a>
            </div>
          </div>
        </section>

        <section id="faq" className="max-w-3xl mx-auto px-5 py-14 scroll-mt-16">
          <h2 className="text-3xl font-bold mb-6">Pertanyaan yang sering diajukan</h2>
          <div className="flex flex-col gap-3">
            {faqs.map((item) => (
              <details key={item.q} className="collapse collapse-arrow bg-white border border-gray-200 rounded-xl">
                <summary className="collapse-title font-semibold">{item.q}</summary>
                <p className="collapse-content text-gray-600">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-5 pb-14">
          <div className="rounded-xl bg-teal-soft p-8 text-center flex flex-col items-center gap-3">
            <h2 className="text-2xl font-bold">Coba tanya stok sekarang</h2>
            <p className="text-gray-600">Masuk dengan satu klik sebagai pemilik toko demo. Tanpa daftar, tanpa password.</p>
            {demoButton("Coba TanyaStok sekarang")}
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-200 py-6 text-center text-sm text-gray-600">© 2026 TanyaStok · Proyek portofolio</footer>
    </>
  );
}

function Card({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <span className="material-symbols-outlined text-teal">{icon}</span>
      <p className="font-semibold mt-2">{title}</p>
      <p className="text-gray-600 mt-1">{text}</p>
    </div>
  );
}

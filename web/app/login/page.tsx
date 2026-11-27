"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { api, saveSession, type ApiError } from "@/helpers/api";

type Alert = { title: string; text: string } | null;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState<"demo" | "login" | null>(null);
  const [alert, setAlert] = useState<Alert>(null);

  // Already logged in: go straight to the chat
  useEffect(() => {
    if (localStorage.getItem("access_token")) router.replace("/chat");
  }, [router]);

  async function demoLogin() {
    setLoading("demo");
    setAlert(null);
    try {
      saveSession(await api("/auth/demo-login", "POST"));
      router.replace("/chat");
    } catch {
      setAlert({
        title: "Demo sedang tidak tersedia",
        text: "Coba lagi sebentar lagi, atau masuk dengan email dan password.",
      });
      setLoading(null);
    }
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setLoading("login");
    setAlert(null);
    try {
      saveSession(await api("/auth/login", "POST", { email, password }));
      router.replace("/chat");
    } catch (err) {
      setAlert({ title: "Gagal masuk", text: (err as ApiError).message });
      setLoading(null);
    }
  }

  return (
    <>
      <header className="h-16 max-w-7xl w-full mx-auto px-5 md:px-8 flex items-center justify-between">
        <Logo />
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-teal">
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          Kembali ke beranda
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[480px] bg-white rounded-xl border border-gray-200 p-6 md:p-10 flex flex-col gap-6">
          <div className="flex flex-col items-center text-center">
            <span className="w-14 h-14 rounded-xl bg-teal text-white flex items-center justify-center mb-4">
              <span className="material-symbols-outlined text-[30px]">chat</span>
            </span>
            <h1 className="text-2xl md:text-[28px] font-semibold tracking-tight">Masuk ke TanyaStok</h1>
            <p className="text-sm text-gray-600 mt-1.5">
              Tanya stok kedai dengan bahasa sehari-hari. Jawaban diambil dari data asli.
            </p>
          </div>

          {alert && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 flex gap-3 text-red-800">
              <span className="material-symbols-outlined">error</span>
              <div className="flex-1">
                <p className="font-semibold">{alert.title}</p>
                <p className="text-sm">{alert.text}</p>
              </div>
              <button type="button" aria-label="Tutup" onClick={() => setAlert(null)}>
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
          )}

          <div className="rounded-xl bg-teal-soft p-4 flex flex-col gap-2">
            <span className="text-xs font-semibold text-teal uppercase tracking-wider">Akses demo</span>
            <button
              type="button"
              onClick={demoLogin}
              disabled={loading !== null}
              className="btn h-auto py-3.5 rounded-xl border-0 bg-teal hover:bg-teal-dark text-white disabled:bg-teal disabled:text-white"
            >
              {loading === "demo" ? (
                <>
                  <span className="loading loading-spinner loading-sm" /> Menyiapkan akun demo...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[20px]">bolt</span> Coba sekarang (tanpa password)
                </>
              )}
            </button>
            <p className="text-sm text-center text-gray-600">Masuk sebagai pemilik toko demo</p>
          </div>

          <div className="divider my-0 text-xs uppercase tracking-wider text-gray-500">atau</div>

          <form onSubmit={login} className={`flex flex-col gap-4 ${loading === "demo" ? "opacity-50" : ""}`}>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading !== null}
                placeholder="nama@email.com"
                className="input w-full h-12 rounded-xl font-normal"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading !== null}
                placeholder="Masukkan password"
                className="input w-full h-12 rounded-xl font-normal"
              />
            </label>
            <button
              type="submit"
              disabled={loading !== null}
              className="btn h-12 rounded-xl bg-white border-teal text-teal hover:bg-teal-soft"
            >
              {loading === "login" ? (
                <>
                  <span className="loading loading-spinner loading-sm" /> Memeriksa...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]">login</span> Masuk
                </>
              )}
            </button>
          </form>

          <p className="text-sm text-center text-gray-600">
            Belum punya akun? Pakai akses demo di atas. Data demo direset setiap hari pukul 03.00 WIB.
          </p>
        </div>
      </main>

      <footer className="py-4 text-center text-sm text-gray-600">© 2026 TanyaStok · Proyek portofolio</footer>
    </>
  );
}

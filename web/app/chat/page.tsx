"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";

export default function ChatPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");

  // Route guard: no token, no chat
  useEffect(() => {
    if (!localStorage.getItem("access_token")) router.replace("/login");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser
    else setEmail(localStorage.getItem("email") || "");
  }, [router]);

  function logout() {
    localStorage.clear();
    router.replace("/login");
  }

  if (!email) return null;

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-5 md:px-8 flex items-center justify-between">
      <Logo />
      <div className="flex items-center gap-4">
        <span className="hidden sm:inline text-sm text-gray-600">{email}</span>
        <button type="button" onClick={logout} className="btn btn-ghost btn-sm" aria-label="Keluar">
          <span className="material-symbols-outlined text-[20px]">logout</span>
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
  );
}

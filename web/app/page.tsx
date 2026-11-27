"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// The landing page comes in E6-04; until then / sends visitors to login or chat
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(localStorage.getItem("access_token") ? "/chat" : "/login");
  }, [router]);
  return null;
}

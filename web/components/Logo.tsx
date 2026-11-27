import Link from "next/link";

export default function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2">
      <span className="w-9 h-9 rounded-lg bg-teal text-white flex items-center justify-center">
        <span className="material-symbols-outlined text-[20px]">chat</span>
      </span>
      <span className="text-lg font-semibold tracking-tight">TanyaStok</span>
    </Link>
  );
}

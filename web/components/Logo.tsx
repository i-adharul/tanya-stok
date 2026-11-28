import Link from "next/link";

// On the chat page the logo is not a link: a logged-in visitor would be sent from / straight back to /chat.
export default function Logo({ link = true }: { link?: boolean }) {
  const content = (
    <>
      <span className="w-9 h-9 rounded-lg bg-teal text-white flex items-center justify-center">
        <span className="material-symbols-outlined text-[20px]">chat</span>
      </span>
      <span className="text-lg font-semibold tracking-tight">TanyaStok</span>
    </>
  );

  if (!link) return <span className="inline-flex items-center gap-2">{content}</span>;
  return (
    <Link href="/" className="inline-flex items-center gap-2">
      {content}
    </Link>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { leadByToken, eventLabel, dateLong } from "@/lib/leads";
import ClientChat from "./ClientChat";
import "../../polecenie.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wasi fotografowie | Lenslie", robots: { index: false, follow: false } };

// Strona klienta: rozmowy z fotografami, którzy zgłosili się do zapytania (link z maila, bez konta)
export default async function Czat({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ nowe?: string; dziekujemy?: string; p?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const l = await leadByToken(token);
  if (!l) notFound();
  return (
    <main className="lc">
      <div className="lc-in">
        <a className="lc-logo" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="" width={30} height={30} />
          Lenslie
        </a>
        <ClientChat
          token={token}
          open={sp.p ?? null}
          title={`${eventLabel(l.event.type)} · ${dateLong(l.event.date)} · ${l.event.city}`}
          couple={l.event.type === "slub"}
          fresh={Boolean(sp.nowe)}
          thanks={Boolean(sp.dziekujemy)}
        />
      </div>
    </main>
  );
}

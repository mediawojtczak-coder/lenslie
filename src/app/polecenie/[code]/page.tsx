import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { proByCode, isCode, isLeadEvent, dateLong, LEAD_EVENTS, LEAD_SERVICES, LEAD_MAX_TAKERS, today } from "@/lib/leads";
import ClientForm from "./ClientForm";
import "../polecenie.css";

export const dynamic = "force-dynamic";
const OG = { url: "/og-polecenie.jpg", width: 1200, height: 630, alt: "Termin zajęty? Pomożemy znaleźć fotografa – Lenslie Polecenia" };
const DESC = "Twój fotograf ma już zlecenie? Sprawdzeni fotografowie z wolnym terminem napiszą do Ciebie sami. Za darmo, bez zakładania konta.";
export const metadata: Metadata = {
  title: "Pomożemy znaleźć fotografa | Lenslie",
  description: DESC,
  robots: { index: false, follow: false },
  openGraph: { title: "Termin zajęty? Pomożemy znaleźć fotografa", description: DESC, images: [OG], type: "website" },
  twitter: { card: "summary_large_image", title: "Termin zajęty? Pomożemy znaleźć fotografa", description: DESC, images: [OG.url] },
};

// Strona dla klienta z linku polecającego: termin zajęty – przekażemy zapytanie fotografom z wolnym dniem
export default async function Polecenie({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ d?: string; w?: string; z?: string; c?: string }> }) {
  const { code } = await params;
  const sp = await searchParams;
  if (!isCode(code)) notFound();
  const ref = await proByCode(code);
  if (!ref) notFound();
  const date = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) && sp.d >= today() ? sp.d : "";
  const type = isLeadEvent(sp.w) ? sp.w : "";
  return (
    <main className="lc">
      <div className="lc-in">
        <a className="lc-logo" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="" width={30} height={30} />
          Lenslie
        </a>
        <h1>
          Termin jest zajęty – ale <em>pomożemy</em> znaleźć fotografa.
        </h1>
        <p className="lc-p">
          {ref.name} {date ? `ma już zlecenie ${dateLong(date)}` : "ma już zlecenie w tym terminie"}. Przekażemy Wasze zapytanie sprawdzonym fotografom z Lenslie, którzy mają ten dzień wolny. Napisać do Was może najwyżej {LEAD_MAX_TAKERS} fotografów.
        </p>
        <ClientForm
          code={code}
          date={date}
          type={type}
          source={sp.z === "ig" ? "instagram" : sp.z === "kal" ? "kalendarz" : "link"}
          city={typeof sp.c === "string" ? sp.c.slice(0, 60) : ""}
          events={LEAD_EVENTS.map((e) => ({ id: e.id, label: e.label }))}
          services={LEAD_SERVICES.map((s) => ({ id: s.id, label: s.label }))}
          max={LEAD_MAX_TAKERS}
        />
        <p className="lc-foot">
          Administratorem danych jest Lenslie. Dane przekazujemy wyłącznie fotografom, którym sami pokażecie kontakt, i usuwamy je na Waszą prośbę – więcej w <a href="/polityka-prywatnosci">polityce prywatności</a>.
        </p>
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { getLang } from "@/lib/lang-server";

export const metadata: Metadata = { title: "Wypisano z nowości | Lenslie", robots: { index: false } };

export default async function Wypisano({ searchParams }: { searchParams: Promise<{ blad?: string }> }) {
  const { blad } = await searchParams;
  const en = (await getLang()) === "en";
  return (
    <section className="fs-cta" style={{ minHeight: "50vh" }}>
      <h1>{blad ? (en ? "This link does not work" : "Ten link nie działa") : en ? "You have unsubscribed" : "Wypisano z nowości"}</h1>
      <p>
        {blad
          ? en
            ? "Log in and switch off news emails in your account settings."
            : "Zaloguj się i wyłącz maile z nowościami w ustawieniach konta."
          : en
            ? "You will no longer receive Lenslie news emails. Emails about your galleries and payments still arrive as usual."
            : "Nie będziesz już dostawać maili z nowościami Lenslie. Maile o Twoich galeriach i płatnościach przychodzą jak dotąd."}
      </p>
      <p>
        <Link href="/panel/konto">{en ? "Account settings" : "Ustawienia konta"}</Link>
      </p>
    </section>
  );
}

import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { seatsLeft, STUDIO_SEATS } from "@/lib/studio-seats";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lenslie Studio – CRM dla fotografa za darmo (beta) | Lenslie",
  description:
    "Umowy online, kalendarz zleceń, faktury z KSeF, ankiety dla par, bony podarunkowe i ekipa – wszystko w jednym panelu. Lenslie Studio za darmo dla pierwszych 100 fotografów.",
  alternates: { canonical: "/studio" },
};

const FEATURES: [string, string][] = [
  ["Umowy online z podpisem", "Para podpisuje umowę w przeglądarce, Ty od razu widzisz podpis i zadatek. Własne wzory umów na zdjęcia, film albo jedno i drugie."],
  ["Klienci i kalendarz", "Wszystkie zlecenia w jednym miejscu, najbliższe na górze. Kilka zleceń w jeden dzień i kalendarz w telefonie."],
  ["Faktury z KSeF", "Fakturę wystawiasz z karty klienta i wysyłasz prosto do Krajowego Systemu e-Faktur."],
  ["Ankieta dla pary", "Para wpisuje plan dnia, adresy i ważne osoby. Przypomnienie przychodzi samo, gdy czegoś brakuje."],
  ["Bony podarunkowe", "Sprzedajesz bony na sesję online, pieniądze trafiają prosto na Twoje konto."],
  ["Ekipa, zadania i dyski", "Przypisujesz drugiego fotografa, odhaczasz zadania i wiesz, na którym dysku leżą zdjęcia i ile dni czekają na wydanie."],
];

export default async function StudioPage() {
  const left = await seatsLeft().catch(() => STUDIO_SEATS);
  const pct = Math.round(((STUDIO_SEATS - left) / STUDIO_SEATS) * 100);
  return (
    <div className="studio-lp">
      <section className="lux-hero studio-lp-hero">
        <p className="lux-eyebrow">Nowość · wersja beta</p>
        <h1>
          Lenslie Studio
          <br />
          <em>cały biznes fotografa w jednym miejscu.</em>
        </h1>
        <p className="lux-sub">Umowy, zadatki, kalendarz, ankiety, faktury z KSeF i wydanie zdjęć – w tym samym panelu, w którym oddajesz galerie. Dla pierwszych {STUDIO_SEATS} fotografów za darmo.</p>
        <div className="sj-seats studio-lp-seats">
          <div className="sj-bar">
            <span style={{ width: `${Math.min(100, Math.max(4, pct))}%` }} />
          </div>
          <p>{left > 0 ? <>Zostało <b>{left}</b> z {STUDIO_SEATS} darmowych miejsc</> : <>Wszystkie miejsca zajęte – zapisz się na listę oczekujących</>}</p>
        </div>
        <div className="lux-cta">
          <Link href="/rejestracja" className="lux-btn">
            Załóż konto i włącz Studio
          </Link>
          <Link href="/logowanie" className="lux-link">
            Mam już konto – zaloguj się
          </Link>
        </div>
        <p className="lux-note">Po zalogowaniu kliknij „Studio” na górze panelu</p>
      </section>
      <section className="sj-grid studio-lp-grid">
        {FEATURES.map(([h, p]) => (
          <div key={h} className="sj-card studio-lp-card">
            <h2>{h}</h2>
            <p>{p}</p>
          </div>
        ))}
      </section>
      <section className="fs-cta">
        <h2>Darmowe w okresie beta</h2>
        <p>
          Każdy, kto w becie pomoże nam rozwijać Studio – korzysta z niego i pisze, czego brakuje – po zakończeniu bety dostanie <b>roczny abonament za darmo</b>.
          Najbardziej aktywnych nagrodzimy <b>darmowym dostępem dożywotnio</b>.
        </p>
        <p>Dane Twoich klientów widzisz tylko Ty – nie ma do nich dostępu nikt inny, także zespół Lenslie. Są chronione PIN-em lub Google Authenticator i zawsze zostają Twoje.</p>
        <div className="fs-ctas center">
          <Link href="/rejestracja" className="btn btn-dark">
            Zajmij darmowe miejsce
          </Link>
        </div>
      </section>
    </div>
  );
}

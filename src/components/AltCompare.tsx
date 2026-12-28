import Link from "@/components/SiteLink";

// Strona porównawcza Lenslie z polską konkurencją (tylko po polsku)
export type AltProps = {
  name: string;
  kicker: string;
  h1: string;
  lead: string;
  rows: [string, string, string][];
  theirs: string; // uczciwie: co ma konkurent
  note: string;
  qa: [string, string][];
};

// Wszystkie porównania – linki między nimi (Google szybciej znajduje nowe strony)
export const ALT_PAGES: [string, string][] = [
  ["Pixieset", "/alternatywa-pixieset"],
  ["Pic-Time", "/alternatywa-pic-time"],
  ["Zalamo", "/alternatywa-zalamo"],
  ["Photonesto", "/alternatywa-photonesto"],
];

const FEATURES: [string, string][] = [
  ["Płacisz za galerię – od 5 zł", "Bez pakietów kupowanych z góry. Galeria ślubna do 50 GB zdjęć na rok to 25 zł."],
  ["Wybór i sprzedaż zdjęć", "Klient zaznacza zdjęcia, dokupuje dodatkowe (BLIK, przelew), a Ty udostępniasz je bez znaku wodnego jednym kliknięciem. Pieniądze trafiają prosto do Ciebie."],
  ["Zdjęcia od gości i „Znajdź siebie”", "Goście wrzucają zdjęcia z wesela przez kod QR na stole, a jednym selfie znajdują wszystkie zdjęcia ze sobą."],
  ["Lenslie Studio", "Umowy podpisywane online, zadatki, ankieta dla pary, kalendarz, faktury z KSeF, bony podarunkowe i dyski – w jednym panelu."],
  ["Wtyczka do Lightrooma i aplikacja", "Eksportujesz zdjęcia prosto do galerii albo wgrywasz cały folder z aplikacji na komputer."],
  ["Albumy, odbitki i filmy", "Projektor albumów z akceptacją przez klienta, zamawianie odbitek i filmy ślubne w tej samej galerii."],
];

export default function AltCompare({ name, kicker, h1, lead, rows, theirs, note, qa }: AltProps) {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  return (
    <div className="fs alt">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <section className="fs-hero alt-hero">
        <div className="fs-copy">
          <p className="fs-kicker">{kicker}</p>
          <h1>{h1}</h1>
          <p className="fs-lead">{lead}</p>
          <div className="fs-ctas">
            <Link href="/rejestracja" className="btn btn-dark">
              Załóż darmowe konto – 20 zł na start
            </Link>
            <a href="#porownanie" className="fs-link">
              Porównanie ↓
            </a>
          </div>
        </div>
      </section>

      <section className="alt-compare" id="porownanie">
        <p className="fs-label">Lenslie i {name} – porównanie</p>
        <div className="alt-table" role="table">
          <div className="alt-row alt-headrow" role="row">
            <span role="columnheader" />
            <b role="columnheader">Lenslie</b>
            <b role="columnheader">{name}</b>
          </div>
          {rows.map(([k, a, b]) => (
            <div className="alt-row" role="row" key={k}>
              <span role="rowheader">{k}</span>
              <span role="cell" className="alt-us">{a}</span>
              <span role="cell">{b}</span>
            </div>
          ))}
        </div>
        <p className="alt-note">{theirs}</p>
        <p className="alt-note">{note}</p>
      </section>

      <section className="alt-features">
        <p className="fs-label">Co dostajesz w Lenslie</p>
        <ul>
          {FEATURES.map(([h, p]) => (
            <li key={h}>
              <h3>{h}</h3>
              <p>{p}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="alt-faq">
        <h2>Najczęstsze pytania</h2>
        {qa.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <section className="fs-cta">
        <h2>Sprawdź Lenslie przy następnej sesji</h2>
        <p>Konto i panel są bezpłatne, a na start dostajesz 20 zł na pierwsze galerie. Płacisz dopiero, gdy publikujesz galerię dla klienta.</p>
        <div className="fs-ctas center">
          <Link href="/rejestracja" className="btn btn-dark">
            Załóż konto
          </Link>
          <Link href="/cennik" className="fs-link">
            Zobacz cennik
          </Link>
        </div>
      </section>
      <p className="home-guides-more">
        Inne porównania:{" "}
        {ALT_PAGES.filter(([n]) => n !== name).map(([n, href], i) => (
          <span key={href}>
            {i > 0 && " · "}
            <Link href={href}>Lenslie czy {n}?</Link>
          </span>
        ))}
      </p>
    </div>
  );
}

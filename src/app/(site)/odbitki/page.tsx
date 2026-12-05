import TutorialVideo from "@/components/TutorialVideo";
import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import Image from "next/image";
import { PHOTO_PRINT_MIN, PHOTO_PRINT_SHIPPING, PHOTO_PRINT_UNIT, zl } from "@/lib/photo-prints-prices";

// Strona reklamowa odbitek 10×15 (tylko po polsku)
const PATH = "/odbitki";
const URL = `https://www.lenslie.com${PATH}`;
const TITLE = "Odbitki zdjęć 10×15 prosto z galerii online – 1 zł | Lenslie";
const DESC =
  "Odbitki 10×15 z galerii online dla fotografów: klient sam zaznacza zdjęcia i zamawia odbitki, a Ty dostajesz 10% na saldo. 1 zł za sztukę, wysyłka InPost. Albo sprzedawaj odbitki sam – po swojej cenie.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: TITLE,
    description: DESC,
    alternates: { canonical: PATH, languages: { pl: PATH } },
    openGraph: { type: "website", siteName: "Lenslie", locale: "pl_PL", title: TITLE, description: DESC, url: URL, images: [{ url: "/odbitki/og.jpg", width: 1200, height: 628 }] },
  };
}

export default async function Odbitki() {
  if ((await headers()).get("x-lenslie-lang") === "en") notFound();

  const steps: [string, string][] = [
    ["Włączasz odbitki w galerii", "Jeden przełącznik w zakładce „Odbitki 10×15”. Nic nie konfigurujesz – cena, druk, płatność i wysyłka są gotowe."],
    ["Klient zaznacza zdjęcia", "W galerii przełącza „do albumu / do odbitek” i stuka zdjęcia – w siatce albo w powiększeniu. Liczbę sztuk ustawia przyciskami − i +."],
    ["Płaci BLIK-iem i czeka na paczkę", "Wybiera papier błyszczący albo matowy i paczkomat. Drukujemy z oryginałów i wysyłamy InPostem."],
  ];

  const qa: [string, string][] = [
    [
      "Ile kosztują odbitki?",
      `${zl(PHOTO_PRINT_UNIT)} za odbitkę 10×15, papier błyszczący albo matowy. Minimalne zamówienie to ${PHOTO_PRINT_MIN} odbitek, powyżej 500 odbitek całe zamówienie jest 10% tańsze. Wysyłka InPost do paczkomatu kosztuje ${zl(PHOTO_PRINT_SHIPPING)}.`,
    ],
    [
      "Ile zarabiam, gdy klient zamawia odbitki?",
      "10% wartości odbitek (bez wysyłki) trafia automatycznie na Twoje saldo w Lenslie – możesz nim zapłacić za kolejne galerie. Przy 100 odbitkach to 10 zł, bez żadnej pracy z Twojej strony.",
    ],
    [
      "Czy mogę sprzedawać odbitki sam, po swojej cenie?",
      "Tak – wybierz tryb „Sprzedaję sam”. Ustawiasz cenę za odbitkę, minimum i sposoby dostawy (np. paczkomat albo odbiór osobisty), a klient płaci bezpośrednio Tobie. Lenslie pobiera 10% wartości odbitek z Twojego salda; gdy saldo nie wystarczy, opłacasz prowizję po zamówieniu i dopiero wtedy widzisz wybrane zdjęcia.",
    ],
    [
      "Czy serduszka i wybór zdjęć do albumu dalej działają?",
      "Tak. Zaznaczanie do albumu działa jak dotąd, a odbitki to osobny wybór. Klient przełącza się między nimi jednym przyciskiem nad zdjęciami.",
    ],
    [
      "Czy klient może zamówić odbitki w galerii ze znakiem wodnym albo sprzedażą zdjęć?",
      "Druk przez Lenslie jest wyłączony w galeriach ze znakiem wodnym i ze sprzedażą zdjęć, żeby klient nie dostał czystych odbitek zdjęć, za które jeszcze nie zapłacił. W trybie „Sprzedaję sam” odbitki działają też przy znaku wodnym – drukujesz Ty.",
    ],
    ["Czy mogę zamówić odbitki dla siebie?", "Tak. W zakładce „Odbitki 10×15” każdej galerii zamówisz odbitki wybranych zdjęć albo całego wyboru klienta – z salda albo BLIK-iem, z fakturą."],
  ];

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Lenslie", item: "https://www.lenslie.com/" },
        { "@type": "ListItem", position: 2, name: "Odbitki 10×15", item: URL },
      ],
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];

  return (
    <div className="fs alt odb">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="odb-hero">
        <div className="odb-copy">
          <p className="fs-kicker">Nowość · Odbitki 10×15</p>
          <h1>Odbitki zdjęć prosto z galerii</h1>
          <p className="fs-lead">
            Twój klient zaznacza ulubione kadry i zamawia odbitki jednym kliknięciem. My drukujemy i wysyłamy, a Ty dostajesz 10% na saldo – bez pakowania, bez przelewów,
            bez maili „które zdjęcia mam wywołać?”.
          </p>
          <p className="odb-price">
            <b>{zl(PHOTO_PRINT_UNIT)}</b> <span>za odbitkę 10×15</span>
          </p>
          <p className="odb-facts">Błysk albo mat · min. {PHOTO_PRINT_MIN} szt. · powyżej 500 szt. −10% · InPost {zl(PHOTO_PRINT_SHIPPING)}</p>
          <div className="fs-ctas">
            <Link href="/rejestracja" className="btn btn-dark">
              Załóż darmowe konto
            </Link>
            <Link href="/galeria/demo" className="fs-link">
              Zobacz w przykładowej galerii →
            </Link>
          </div>
        </div>
        <div className="odb-visual">
          <Image src="/odbitki/odbitki-10x15.jpg" alt="Odbitki 10×15 zdjęć ślubnych na lnianym obrusie" width={1600} height={1100} priority sizes="(max-width: 900px) 100vw, 55vw" />
        </div>
      </section>

      <TutorialVideo pair={{ pl: "pl9" }} lang="pl" />

      <section className="odb-steps">
        <p className="fs-label">Jak to działa</p>
        <ol>
          {steps.map(([h, p], i) => (
            <li key={h}>
              <span className="odb-num">{i + 1}</span>
              <h3>{h}</h3>
              <p>{p}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="odb-modes">
        <p className="fs-label">Dwa sposoby – wybierasz w każdej galerii</p>
        <div className="odb-cards">
          <article>
            <p className="odb-tag">Bez pracy</p>
            <h3>Drukuje i wysyła Lenslie</h3>
            <ul>
              <li>Klient płaci Lenslie {zl(PHOTO_PRINT_UNIT)} za odbitkę</li>
              <li>Druk z oryginałów, wysyłka InPost do paczkomatu</li>
              <li>
                <b>10% wartości odbitek na Twoje saldo</b> – automatycznie
              </li>
              <li>Dostajesz tylko maila, że klient zamówił</li>
            </ul>
          </article>
          <article>
            <p className="odb-tag">Twoja cena</p>
            <h3>Sprzedaję sam</h3>
            <ul>
              <li>Ustawiasz cenę za odbitkę i minimum</li>
              <li>Własne dostawy, np. paczkomat albo odbiór osobisty</li>
              <li>Klient płaci bezpośrednio Tobie</li>
              <li>
                <b>Prowizja Lenslie: 10%</b> wartości odbitek, z salda
              </li>
            </ul>
          </article>
        </div>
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
        <h2>Daj klientom odbitki, których naprawdę chcą</h2>
        <p>Załóż konto za darmo, oddaj sesję w galerii online i włącz odbitki jednym przełącznikiem.</p>
        <div className="fs-ctas center">
          <Link href="/rejestracja" className="btn btn-dark">
            Załóż konto
          </Link>
          <Link href="/cennik#odbitki" className="fs-link">
            Zobacz cennik
          </Link>
        </div>
      </section>
    </div>
  );
}

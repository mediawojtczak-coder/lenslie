import TutorialVideo from "@/components/TutorialVideo";
import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { PLANS, PERIODS, periodLabel } from "@/lib/plans";
import { PHOTO_TIERS } from "@/lib/pro-plans";
import { GUIDES } from "@/lib/guides";
import DeviceShowcase from "@/components/DeviceShowcase";
import FeatureVisual from "@/components/FeatureVisual";
import { getLang } from "@/lib/lang-server";
import { langAlternates } from "@/lib/en-paths";
import EnClientGallery, { EN_TITLE, EN_DESC } from "./EnClientGallery";

// Strona informacyjna pod wyszukiwania „galeria online dla fotografa”, „galeria zdjęć dla klienta”.
// Wersja angielska: /en/client-photo-gallery (ceny w €/£/US$ przy płatności kartą, bez BLIK i druku albumów) – EnClientGallery.
const PATH = "/galeria-online-dla-fotografa";
const URL = `https://www.lenslie.com${PATH}`;
const TITLE = "Galeria online dla fotografa – jak działa, ceny | Lenslie";

export async function generateMetadata(): Promise<Metadata> {
  if ((await getLang()) === "en")
    return {
      title: EN_TITLE,
      description: EN_DESC,
      alternates: langAlternates(PATH, "en"),
      openGraph: { type: "article", siteName: "Lenslie", locale: "en_GB", title: EN_TITLE, url: "https://www.lenslie.com/en/client-photo-gallery" },
    };
  return {
    title: TITLE,
    description:
      "Czym jest galeria online dla fotografa, co dostaje klient, a co fotograf? Link i hasło, wybór zdjęć, pobieranie ZIP, sprzedaż zdjęć. Ceny od 5 zł za galerię, bez abonamentu.",
    alternates: langAlternates(PATH, "pl"),
    openGraph: { type: "article", siteName: "Lenslie", locale: "pl_PL", title: TITLE, url: URL },
  };
}

const zl = (n: number) => `${n} zł`;

export default async function GaleriaOnlineDlaFotografa() {
  if ((await headers()).get("x-lenslie-lang") === "en" || (await getLang()) === "en") return <EnClientGallery />;

  const forClient: [string, string][] = [
    ["Jeden link i hasło", "Klient nie zakłada konta i nie instaluje aplikacji. Otwiera galerię na telefonie albo komputerze."],
    ["Pobieranie całej sesji", "Wszystkie zdjęcia jednym kliknięciem jako ZIP – w pełnej rozdzielczości albo w lżejszej wersji do internetu."],
    ["Ulubione i wybór zdjęć", "Klient zaznacza serduszkiem zdjęcia do obróbki, albumu albo dodatkowego zakupu – Ty widzisz jego wybór w panelu."],
    ["Pokaz slajdów i sekcje", "Sesja podzielona np. na „Przygotowania”, „Ceremonię” i „Przyjęcie”, do obejrzenia jak pokaz slajdów."],
    ["Film na górze galerii", "Film z wesela można dodać do tej samej galerii – podgląd online i pobranie oryginału."],
  ];

  const forPhotographer: [string, string][] = [
    ["Wygląd Twojego studia", "Galeria z Twoim logo, do wyboru motywy, a nawet własna domena, np. galerie.twojestudio.pl."],
    ["Szybkie wgrywanie", "Przez przeglądarkę, aplikację na komputer albo wtyczkę do Lightroom Classic – bez ręcznego eksportu."],
    ["Sprzedaż dodatkowych zdjęć", "Ustalasz, ile zdjęć jest w cenie sesji i ile kosztuje każde kolejne. Pieniądze trafiają do Ciebie, bez prowizji Lenslie."],
    ["Przypomnienie dla klienta", "Tydzień przed końcem dostępu Lenslie wysyła klientowi mail podpisany nazwą Twojego studia."],
    ["Bez kompresji, w Unii Europejskiej", "Oryginały nie są kompresowane, a zdjęcia są przechowywane na serwerach w UE."],
  ];

  const qa: [string, string][] = [
    [
      "Czym jest galeria online dla fotografa?",
      "To prywatna strona internetowa z sesją zdjęciową, którą fotograf udostępnia klientowi przez link i hasło. Klient ogląda w niej zdjęcia, wybiera ulubione i pobiera całą sesję – zamiast dostawać pendrive'a albo link do WeTransfer, który po kilku dniach wygasa.",
    ],
    [
      "Ile kosztuje galeria online w Lenslie?",
      `Konto i panel są bezpłatne. Płacisz za opublikowaną galerię: od ${zl(PLANS[0].prices[1])} (mała galeria, 1 miesiąc dostępu) do ${zl(PLANS[PLANS.length - 1].prices[12])} (duża galeria na całe wesele do 50 GB, 12 miesięcy). Przy wielu sesjach możesz wybrać abonament Pro od ${zl(PHOTO_TIERS[0].monthly)} miesięcznie.`,
    ],
    [
      "Czy klient musi zakładać konto?",
      "Nie. Wystarczy link i hasło. Galeria działa w przeglądarce na telefonie, tablecie i komputerze.",
    ],
    [
      "Co się dzieje, gdy kończy się dostęp do galerii?",
      "3 dni przed końcem dostajesz przypomnienie. Możesz przedłużyć galerię jednym kliknięciem albo pozwolić jej wygasnąć – wtedy klient traci dostęp, a zdjęcia są usuwane po 30 dniach.",
    ],
    [
      "Czy w galerii mogę sprzedawać zdjęcia?",
      "Tak. Ustalasz pakiet zdjęć w cenie sesji i cenę każdego kolejnego. Klient zaznacza zdjęcia, galeria liczy dopłatę, a pieniądze trafiają prosto do Ciebie – Lenslie nie pobiera prowizji.",
    ],
    [
      "Jak mogę zapłacić?",
      "BLIK-iem, przelewem lub kartą przez Przelewy24 – za każdą galerię osobno albo z doładowanego salda konta.",
    ],
  ];

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Lenslie", item: "https://www.lenslie.com/" },
        { "@type": "ListItem", position: 2, name: "Galeria online dla fotografa", item: URL },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];

  const steps: [string, string][] = [
    ["Wgrywasz zdjęcia", "Z przeglądarki, aplikacji na komputer albo prosto z Lightrooma. Dzielisz sesję na sekcje i wybierasz motyw."],
    ["Wysyłasz link i hasło", "Gotowa wiadomość z kodem QR albo zaproszenie mailem prosto z panelu – podpisane nazwą Twojego studia."],
    ["Klient ogląda i pobiera", "Na telefonie albo komputerze: pokaz slajdów, serduszka przy ulubionych i cała sesja w jednym pliku ZIP."],
  ];
  const photos = [2, 1, 4, 3, 6, 5, 7, 1, 2, 4].map((n) => `/home/foto-${n}.jpg`);
  const guides = GUIDES.slice(0, 3);

  return (
    <div className="go">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />

      <section className="go-hero">
        <div className="go-hero-copy">
          <p className="go-kicker">Galeria zdjęć dla Twoich klientów</p>
          <h1>Galeria online dla fotografa</h1>
          <p className="go-lead">
            Galeria online dla fotografa to prywatna strona z sesją, którą oddajesz klientowi przez link i hasło. Klient ogląda zdjęcia na telefonie, wybiera ulubione i pobiera
            całość jednym kliknięciem – a Ty masz porządek, swój styl i spokój od pytań „gdzie są zdjęcia?”.
          </p>
          <div className="go-ctas">
            <Link href="/rejestracja" className="btn btn-dark">
              Załóż darmowe konto
            </Link>
            <Link href="/galeria/demo" className="go-link">
              Zobacz przykładową galerię →
            </Link>
          </div>
          <ul className="go-trust">
            <li>od {zl(PLANS[0].prices[1])} za galerię</li>
            <li>bez abonamentu</li>
            <li>serwery w UE</li>
          </ul>
        </div>
        <div className="go-hero-visual">
          <DeviceShowcase photos={photos} title="Anna & Marek" lang="pl" />
        </div>
      </section>

      <TutorialVideo pair={{ pl: "pl1" }} lang="pl" />

      <section className="go-steps">
        <p className="go-label">Jak to działa</p>
        <h2>Trzy kroki od wgrania do zachwytu</h2>
        <ol>
          {steps.map(([h, p], i) => (
            <li key={h}>
              <span className="go-num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{h}</h3>
              <p>{p}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="go-split">
        <div className="go-card">
          <p className="go-label">Dla klienta</p>
          <h2>Zdjęcia, które chce się pokazywać</h2>
          <ul className="go-checks">
            {forClient.map(([h, p]) => (
              <li key={h}>
                <strong>{h}</strong>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="go-card go-card-dark">
          <p className="go-label">Dla Ciebie</p>
          <h2>Mniej pracy, więcej Twojej marki</h2>
          <ul className="go-checks">
            {forPhotographer.map(([h, p]) => (
              <li key={h}>
                <strong>{h}</strong>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="go-extras">
        <p className="go-label">Więcej niż galeria</p>
        <h2>Dodatki, które robią różnicę</h2>
        <div className="go-extras-grid">
          {(
            [
              ["sale", "/funkcje/sprzedaz-zdjec", "Sprzedaż zdjęć", "Pakiet w cenie sesji, a za każde dodatkowe zdjęcie klient dopłaca Tobie."],
              ["album", "/funkcje/projektor-albumow", "Projektor albumów", "Klient zaznacza zdjęcia, a album projektuje się sam."],
              ["qr", "/funkcje/zdjecia-od-gosci", "Zdjęcia od gości", "Kartki z kodem QR na stołach – goście wrzucają zdjęcia z wesela."],
            ] as const
          ).map(([v, href, h, p]) => (
            <Link href={href} className="go-extra" key={href}>
              <div className="go-extra-visual">
                <FeatureVisual visual={v} lang="pl" small />
              </div>
              <h3>{h}</h3>
              <p>{p}</p>
              <span className="go-more">Dowiedz się więcej →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="go-pricing" id="ceny">
        <p className="go-label">Cennik</p>
        <h2>Ile kosztuje galeria online w Lenslie</h2>
        <p className="go-sub">Płacisz za galerię, którą oddajesz klientowi. Konto, panel i wersje robocze są bezpłatne.</p>
        <div className="go-plans">
          {PLANS.map((plan) => (
            <div className={plan.featured ? "go-plan featured" : "go-plan"} key={plan.id}>
              {plan.featured && <span className="go-badge">Najczęściej wybierana</span>}
              <h3>{plan.name}</h3>
              <p className="go-plan-for">{plan.forWhom}</p>
              <p className="go-plan-price">
                <strong>{zl(plan.prices[12])}</strong> <span>/ 12 miesięcy</span>
              </p>
              <ul>
                <li>{plan.photos}</li>
                {PERIODS.filter((p) => p !== 12).map((p) => (
                  <li key={p}>
                    {periodLabel(p)}: {zl(plan.prices[p])}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="go-note">
          Przy wielu sesjach: abonament Pro od {zl(PHOTO_TIERS[0].monthly)} miesięcznie ({PHOTO_TIERS[0].gb} GB na wszystkie galerie, dodatki w cenie).{" "}
          <Link href="/cennik">Pełny cennik →</Link>
        </p>
      </section>

      <section className="go-faq">
        <h2>Najczęstsze pytania</h2>
        {qa.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <section className="go-read">
        <p className="go-label">Poradnik</p>
        <h2>Przeczytaj też</h2>
        <div className="go-read-grid">
          {guides.map((g) => (
            <Link href={`/poradnik/${g.slug}`} className="go-read-card" key={g.slug}>
              <h3>{g.title[0]}</h3>
              <p>{g.excerpt[0]}</p>
              <span className="go-more">Czytaj →</span>
            </Link>
          ))}
          <Link href="/alternatywa-pixieset" className="go-read-card">
            <h3>Alternatywa dla Pixieset po polsku</h3>
            <p>Porównanie funkcji i cen Lenslie z Pixieset – z płatnościami BLIK i polskim wsparciem.</p>
            <span className="go-more">Porównaj →</span>
          </Link>
        </div>
      </section>

      <section className="go-final">
        <h2>Oddaj następną sesję w galerii online</h2>
        <p>Załóż konto za darmo, przygotuj galerię i zapłać dopiero wtedy, gdy ją publikujesz.</p>
        <div className="go-ctas center">
          <Link href="/rejestracja" className="btn btn-light">
            Załóż darmowe konto
          </Link>
          <Link href="/cennik" className="go-link light">
            Zobacz cennik
          </Link>
        </div>
      </section>
    </div>
  );
}

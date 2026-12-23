import TutorialVideo from "@/components/TutorialVideo";
import Link from "@/components/SiteLink";
import { langAlternates } from "@/lib/en-paths";
import type { Metadata } from "next";
import { getLang } from "@/lib/lang-server";
import { ogImage } from "@/lib/og";
import { tr } from "@/lib/lang";

const SLUG = "jak-klient-wybiera-zdjecia";
const PUBLISHED = "2026-12-01";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en ? "How clients choose photos for editing or an album | Lenslie" : "Jak klient wybiera zdjęcia do obróbki lub albumu | Lenslie",
    description: en
      ? "Client photo proofing without e-mails full of file numbers: hearts in the gallery, a selection limit, a note and a ready list of file names for Lightroom."
      : "Wybór zdjęć przez klienta bez maili z numerami plików: serduszka w galerii, limit wyboru, notatka i gotowa lista nazw plików do Lightrooma.",
    alternates: langAlternates(`/poradnik/${SLUG}`, en ? "en" : "pl"),
    openGraph: { type: "article", siteName: "Lenslie", locale: en ? "en_GB" : "pl_PL", images: [ogImage(en ? "en" : "pl")] },
  };
}

export default async function JakKlientWybieraZdjecia() {
  const lang = await getLang();
  const en = lang === "en";
  const t = (pl: string, e: string) => tr(lang, pl, e);

  const rows: [string, string, string][] = [
    [t("Jak klient zaznacza", "How the client marks photos"), t("Wypisuje numery plików w mailu lub wiadomości", "Types file numbers in an e-mail or message"), t("Klika serduszko przy zdjęciu", "Taps a heart on the photo")],
    [t("Limit zdjęć", "Photo limit"), t("Pilnujesz sam, licząc pozycje", "You enforce it yourself by counting"), t("Galeria nie pozwala wybrać więcej niż ustawisz", "The gallery won't allow more than you set")],
    [t("Pomyłki", "Mistakes"), t("Literówki w numerach, pomylone zdjęcia", "Typos in numbers, wrong photos"), t("Wybór to dokładnie te zdjęcia, które klient kliknął", "The selection is exactly what the client clicked")],
    [t("Co dostajesz", "What you get"), t("Listę do ręcznego przepisania", "A list to retype by hand"), t("Listę w panelu, nazwy plików do skopiowania i powiadomienie", "A list in your dashboard, file names to copy and a notification")],
  ];

  const qa: [string, string][] = [
    [
      t("Ile zdjęć klient powinien wybrać do obróbki?", "How many photos should a client pick for editing?"),
      t(
        "Tyle, ile obejmuje pakiet – np. 30 zdjęć z sesji rodzinnej albo 60 do albumu ślubnego. Ważne, żeby klient znał tę liczbę przed wyborem. W Lenslie ustawiasz limit w galerii i klient widzi go na bieżąco.",
        "As many as the package includes – e.g. 30 photos from a family session or 60 for a wedding album. What matters is that the client knows the number before choosing. In Lenslie you set the limit in the gallery and the client sees it as they go.",
      ),
    ],
    [
      t("Co, jeśli klient chce więcej zdjęć niż w pakiecie?", "What if the client wants more photos than the package?"),
      t(
        "Możesz włączyć sprzedaż dodatkowych zdjęć: ustalasz pakiet i cenę każdego kolejnego zdjęcia, a galeria sama liczy dopłatę. Pieniądze trafiają do Ciebie, bez prowizji Lenslie.",
        "You can turn on photo sales: set the package and the price of each extra photo, and the gallery calculates the extra cost itself. The money goes to you, with no Lenslie commission.",
      ),
    ],
    [
      t("Jak przenieść wybór klienta do Lightrooma?", "How do I bring the client's selection into Lightroom?"),
      t(
        "W panelu Lenslie przy wyborze klienta kliknij „Kopiuj nazwy plików” i wklej je w wyszukiwarkę biblioteki Lightrooma albo pobierz listę. Nie musisz przepisywać numerów ręcznie.",
        "In the Lenslie dashboard, click “Copy file names” next to the client's selection and paste them into Lightroom's library search, or download the list. No retyping numbers by hand.",
      ),
    ],
    [
      t("Czy klient może zmienić zdanie po wysłaniu wyboru?", "Can the client change their mind after sending the selection?"),
      t(
        "Tak, dopóki galeria jest otwarta, klient może odznaczyć i zaznaczyć zdjęcia. Każda zmiana jest widoczna w panelu, więc wiesz, na jakiej liście pracujesz.",
        "Yes – while the gallery is open the client can unmark and mark photos. Every change shows up in your dashboard, so you know which list you're working from.",
      ),
    ],
  ];

  const title = t("Jak klient wybiera zdjęcia do obróbki lub albumu", "How clients choose photos for editing or an album");
  const url = `https://www.lenslie.com${en ? "/en/guides/how-clients-choose-photos" : `/poradnik/${SLUG}`}`;
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: title,
      datePublished: PUBLISHED,
      dateModified: PUBLISHED,
      inLanguage: en ? "en" : "pl",
      mainEntityOfPage: url,
      author: { "@type": "Organization", name: "Lenslie", url: "https://www.lenslie.com/" },
      publisher: { "@type": "Organization", name: "Lenslie", logo: { "@type": "ImageObject", url: "https://www.lenslie.com/icon-192.png" } },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Lenslie", item: "https://www.lenslie.com/" },
        { "@type": "ListItem", position: 2, name: t("Poradnik", "Guides"), item: `https://www.lenslie.com${en ? "/en/guides" : "/poradnik"}` },
        { "@type": "ListItem", position: 3, name: title, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];

  return (
    <article className="legal guide">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav className="guide-crumbs" aria-label={t("Ścieżka", "Breadcrumb")}>
        <Link href="/poradnik">{t("Poradnik", "Guides")}</Link>
      </nav>
      <h1>{title}</h1>
      <p className="legal-meta">{t("Opublikowano 1 grudnia 2026", "Published 1 December 2026")} · Lenslie</p>

      <p>
        {t(
          "„Wybrałam te: 4821, 4823, 4830, 4902…” – każdy fotograf zna takie maile. Wybór zdjęć przez klienta to krok, który najczęściej zjada czas: klient przewija setki plików, zapisuje numery, myli się, a Ty przepisujesz listę do Lightrooma i dopytujesz, o które zdjęcie chodziło. Da się to zrobić prościej.",
          "“I picked these: 4821, 4823, 4830, 4902…” – every photographer knows these e-mails. Client photo proofing is the step that eats the most time: the client scrolls through hundreds of files, notes numbers, makes mistakes, and you retype the list into Lightroom and ask which photo they meant. It can be much simpler.",
        )}
      </p>

      {lang === "pl" && (
        <p>
          Zanim klient zobaczy galerię, Ty wybierasz z setek ujęć te, które w ogóle do niego trafią. Jak przyspieszyć ten krok przy weselu, opisujemy w poradniku{" "}
          <a href="https://pick.lenslie.com/program-do-selekcji-zdjec-slubnych">program do selekcji zdjęć ślubnych – jak szybciej wybrać zdjęcia z wesela</a>.
        </p>
      )}

      <h2>{t("Numery w mailu kontra wybór w galerii", "Numbers in an e-mail vs choosing in a gallery")}</h2>
      <div className="alt-table guide-table guide-table-2" role="table">
        <div className="alt-row alt-headrow" role="row">
          <span role="columnheader" />
          <b role="columnheader">{t("Numery w mailu", "Numbers in an e-mail")}</b>
          <b role="columnheader">{t("Galeria z wyborem zdjęć", "A proofing gallery")}</b>
        </div>
        {rows.map(([k, a, b]) => (
          <div className="alt-row" role="row" key={k}>
            <span role="rowheader">{k}</span>
            <span role="cell">{a}</span>
            <span role="cell" className="alt-us">{b}</span>
          </div>
        ))}
      </div>

      <h2>{t("Krok 1. Ustal zasady przed wyborem", "Step 1. Set the rules before the client chooses")}</h2>
      <p>
        {t(
          "Klient wybiera szybciej i chętniej, gdy wie, ile zdjęć może zaznaczyć i do czego (obróbka, album, odbitki). W Lenslie ustawiasz w galerii limit wyboru i jego opis, np. „60 zdjęć do albumu”. Galeria pokazuje klientowi, ile już wybrał, i nie pozwala przekroczyć limitu.",
          "Clients choose faster and more happily when they know how many photos they can mark and what for (editing, an album, prints). In Lenslie you set a selection limit and its label in the gallery, e.g. “60 photos for the album”. The gallery shows the client how many they've picked and won't let them exceed the limit.",
        )}
      </p>

      <h2>{t("Krok 2. Klient zaznacza serduszkiem", "Step 2. The client taps a heart")}</h2>
      <p>
        {t(
          "Klient ogląda galerię na telefonie albo komputerze i klika serduszko przy zdjęciach, które mu się podobają. Może wrócić do wyboru później – zaznaczenia się zapisują. Na koniec dopisuje notatkę (np. „zdjęcie z babcią w czerni i bieli”) i wysyła wybór. Ty dostajesz powiadomienie.",
          "The client browses the gallery on a phone or computer and taps a heart on the photos they like. They can come back to it later – the hearts are saved. Finally they add a note (e.g. “the one with grandma in black and white”) and send the selection. You get a notification.",
        )}
      </p>

      <h2>{t("Krok 3. Lista trafia do Ciebie", "Step 3. The list comes to you")}</h2>
      <p>
        {t(
          "W panelu widzisz wybrane zdjęcia z miniaturami i notatką klienta. Przyciskiem „Kopiuj nazwy plików” przenosisz wybór do Lightrooma bez przepisywania numerów albo pobierasz listę.",
          "In your dashboard you see the chosen photos with thumbnails and the client's note. The “Copy file names” button moves the selection into Lightroom without retyping numbers, or you can download the list.",
        )}
      </p>

      <h2>{t("Co dalej z wyborem?", "What next?")}</h2>
      <ul>
        <li>
          <strong>{t("Album: ", "Album: ")}</strong>
          {t("z wybranych zdjęć ", "from the chosen photos the ")}
          <Link href="/funkcje/projektor-albumow">{t("Projektor albumów", "Album designer")}</Link>
          {t(" od razu układa rozkładówki gotowe do drukarni.", " lays out print-ready spreads right away.")}
        </li>
        <li>
          <strong>{t("Dodatkowe zdjęcia: ", "Extra photos: ")}</strong>
          {t("jeśli klient chce więcej niż w pakiecie, ", "if the client wants more than the package, ")}
          <Link href="/funkcje/sprzedaz-zdjec">{t("sprzedaż zdjęć", "photo sales")}</Link>
          {t(" sama liczy dopłatę, a pieniądze trafiają do Ciebie.", " calculates the extra cost itself, and the money goes to you.")}
        </li>
        {!en && (
          <li>
            <strong>Odbitki: </strong>
            {"klient może też zamówić "}
            <Link href="/odbitki">odbitki 10×15</Link>
            {" prosto z galerii, jeśli je włączysz."}
          </li>
        )}
      </ul>

      <h2>{t("Podsumowanie", "Summary")}</h2>
      <p>
        {t(
          "Wybór zdjęć przez klienta nie musi oznaczać maili z numerami. Galeria z serduszkami i limitem sprawia, że klient wybiera wygodnie na telefonie, a Ty dostajesz gotową listę bez pomyłek. Zobacz też, ",
          "Client proofing doesn't have to mean e-mails full of numbers. A gallery with hearts and a limit lets the client choose comfortably on a phone, and gives you a ready list without mistakes. See also ",
        )}
        <Link href="/poradnik/galeria-slubna-online">{t("jak oddać parze zdjęcia z wesela", "how to deliver wedding photos to a couple")}</Link>
        {en ? (
          <>
            {" and "}
            <Link href="/alternatywa-pixieset">how Lenslie compares with Pixieset</Link>.
          </>
        ) : (
          <>
            {" i czym jest "}
            <Link href="/galeria-online-dla-fotografa">galeria online dla fotografa</Link>
            {" w Lenslie."}
          </>
        )}
      </p>

      <h2>{t("Najczęstsze pytania", "Frequently asked questions")}</h2>
      <div className="alt-faq guide-faq">
        {qa.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>

      <TutorialVideo pair={{ pl: "pl2", en: "en2" }} lang={lang} />

      <section className="fs-cta">
        <h2>{t("Włącz wybór zdjęć w swojej galerii", "Turn on proofing in your gallery")}</h2>
        <p>{t("Konto i panel są bezpłatne. Płacisz dopiero, gdy publikujesz galerię dla klienta.", "Your account and dashboard are free. You only pay when you publish a gallery.")}</p>
        <div className="fs-ctas center">
          <Link href="/rejestracja" className="btn btn-dark">
            {t("Załóż darmowe konto", "Create a free account")}
          </Link>
          <Link href="/galeria/demo" className="fs-link">
            {t("Zobacz przykładową galerię", "See a sample gallery")}
          </Link>
        </div>
      </section>
    </article>
  );
}

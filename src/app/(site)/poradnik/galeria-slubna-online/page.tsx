import Link from "@/components/SiteLink";
import { langAlternates } from "@/lib/en-paths";
import type { Metadata } from "next";
import { getLang } from "@/lib/lang-server";
import { ogImage } from "@/lib/og";
import { siteCur } from "@/lib/viewer-cur";
import { galleryPriceF, fmtCur } from "@/lib/foreign-prices";
import { tr } from "@/lib/lang";

const SLUG = "galeria-slubna-online";
const PUBLISHED = "2026-12-01";

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en ? "How to deliver wedding photos to a couple | Lenslie" : "Galeria ślubna online – jak oddać zdjęcia z wesela | Lenslie",
    description: en
      ? "A practical guide to delivering a wedding: sneak peek, the full gallery, sections, the couple's favourites, the film and guests' photos – all behind one link and password."
      : "Jak oddać parze zdjęcia z wesela: zajawka, pełna galeria, sekcje, wybór zdjęć do albumu, film i zdjęcia od gości – wszystko pod jednym linkiem i hasłem.",
    alternates: langAlternates(`/poradnik/${SLUG}`, en ? "en" : "pl"),
    openGraph: { type: "article", siteName: "Lenslie", locale: en ? "en_GB" : "pl_PL", images: [ogImage(en ? "en" : "pl")] },
  };
}

export default async function GaleriaSlubnaOnline() {
  const lang = await getLang();
  const en = lang === "en";
  const cur = await siteCur(lang);
  const t = (pl: string, e: string) => tr(lang, pl, e);

  const qa: [string, string][] = [
    [
      t("Ile zdjęć z wesela powinna dostać para?", "How many wedding photos should a couple get?"),
      t(
        "Nie ma jednej normy – zależy to od pakietu i długości reportażu. Częściej liczy się to, jak para je dostaje: uporządkowane w sekcje, z możliwością pobrania całości i z jasną informacją, do kiedy galeria działa.",
        "There's no single standard – it depends on the package and how long you cover the day. What matters more is how the couple receives them: organised into sections, easy to download in full, with a clear date until which the gallery is available.",
      ),
    ],
    [
      t("Jak długo galeria ślubna powinna być dostępna?", "How long should a wedding gallery stay online?"),
      t(
        "Para pokazuje zdjęcia rodzinie miesiącami, więc przy ślubie najczęściej wybiera się dostęp na 6 albo 12 miesięcy. W Lenslie klient może też sam przedłużyć galerię, a tydzień przed końcem dostaje przypomnienie o pobraniu zdjęć.",
        "Couples share the photos with family for months, so for weddings 6 or 12 months of access is most common. In Lenslie the client can also extend the gallery themselves and gets a download reminder a week before it ends.",
      ),
    ],
    [
      t("Czy goście wesela mogą obejrzeć galerię?", "Can wedding guests view the gallery?"),
      t(
        "Tak – para przekazuje im link i hasło. W Lenslie możesz też włączyć osobny link dla gości: z wybranymi sekcjami i z pobieraniem albo bez.",
        "Yes – the couple shares the link and password. In Lenslie you can also turn on a separate guest link: with chosen sections, and with or without downloads.",
      ),
    ],
    [
      t("Czy w jednej galerii mogą być zdjęcia i film?", "Can photos and the film be in one gallery?"),
      t(
        "W Lenslie tak. Film z wesela pojawia się na górze galerii, para ogląda go online i pobiera w oryginalnej jakości. Film liczy się tylko do miejsca w pakiecie galerii.",
        "In Lenslie, yes. The wedding film sits at the top of the gallery; the couple watches it online and downloads the original. The film only counts towards the gallery's storage.",
      ),
    ],
  ];

  const title = t("Galeria ślubna online – jak oddać parze zdjęcia z wesela", "How to deliver wedding photos to a couple");
  const url = `https://www.lenslie.com${en ? "/en/guides/how-to-deliver-wedding-photos" : `/poradnik/${SLUG}`}`;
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

  const priceLine = cur
    ? `In Lenslie a wedding gallery for a year costs ${fmtCur(galleryPriceF("duza", 12, cur), cur)}, with no subscription.`
    : t("W Lenslie galeria ślubna na rok kosztuje 25 zł, bez abonamentu.", "In Lenslie a wedding gallery for a year costs PLN 25, with no subscription.");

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
          "Zdjęcia z wesela to zwykle kilkaset plików, na które para czeka tygodniami – i które obejrzy z rodziną wiele razy. Dlatego sposób oddania ma znaczenie: para powinna łatwo znaleźć ulubione momenty, pokazać je bliskim i pobrać całość w pełnej jakości. Poniżej opisujemy, jak to zrobić krok po kroku w galerii ślubnej online.",
          "Wedding photos are usually several hundred files the couple waits weeks for – and will look through with family many times. So how you deliver them matters: the couple should easily find favourite moments, share them with loved ones and download everything in full quality. Here's how to do it step by step with an online wedding gallery.",
        )}
      </p>

      <h2>{t("1. Zajawka kilka dni po ślubie", "1. A sneak peek a few days after the wedding")}</h2>
      <p>
        {t(
          "Para jest najbardziej ciekawa zdjęć tuż po weselu. Kilkanaście najlepszych kadrów w osobnej, krótkiej galerii albo w pierwszej sekcji docelowej galerii daje jej radość od razu, a Tobie czas na spokojną obróbkę reszty. To też moment, w którym para najchętniej udostępnia zdjęcia znajomym – z Twoim podpisem.",
          "Couples are most curious right after the wedding. A dozen of the best frames in a short separate gallery, or in the first section of the final one, gives them joy straight away and gives you time to edit the rest calmly. It's also when couples are most eager to share photos with friends – with your name on them.",
        )}
      </p>

      <h2>{t("2. Pełna galeria podzielona na sekcje", "2. The full gallery, split into sections")}</h2>
      <p>
        {t(
          "Kilkaset zdjęć w jednym ciągu męczy. Sekcje zgodne z przebiegiem dnia – przygotowania, ceremonia, życzenia, sesja, wesele – pozwalają parze i rodzinie szybko trafić do ulubionej części. W galerii Lenslie każdą sekcję można też pobrać osobno, a całość jako jeden plik ZIP w pełnej rozdzielczości albo w wersji do internetu.",
          "Several hundred photos in one long scroll is tiring. Sections that follow the day – getting ready, ceremony, wishes, portraits, reception – let the couple and family jump to their favourite part. In a Lenslie gallery each section can be downloaded separately, and everything as one ZIP in full resolution or a web version.",
        )}
      </p>

      <h2>{t("3. Link, hasło i jasny termin", "3. A link, a password and a clear deadline")}</h2>
      <p>
        {t(
          "Galeria ślubna to prywatne zdjęcia, więc powinna mieć hasło. Parze wysyłasz link, hasło i informację, do kiedy galeria jest dostępna. W Lenslie przygotujesz gotową wiadomość z kodem QR albo wyślesz zaproszenie mailem prosto z panelu, a tydzień przed końcem dostępu para dostanie automatyczne przypomnienie o pobraniu zdjęć.",
          "A wedding gallery holds private photos, so it should have a password. You send the couple the link, the password and the date until which it's available. In Lenslie you get a ready message with a QR code or send an e-mail invite straight from the dashboard, and a week before access ends the couple gets an automatic download reminder.",
        )}
      </p>

      <h2>{t("4. Wybór zdjęć do albumu", "4. Picking photos for the album")}</h2>
      <p>
        {t(
          "Jeśli w pakiecie jest album, najprościej poprosić parę o zaznaczenie zdjęć w galerii. Para klika serduszka przy ulubionych zdjęciach, a Ty ustawiasz limit (np. 60 zdjęć do albumu) i dostajesz gotową listę – bez przepisywania numerów plików z maila. Więcej o tym piszemy w artykule ",
          "If the package includes an album, the simplest way is to ask the couple to mark photos in the gallery. They tap hearts on their favourites, you set a limit (e.g. 60 album photos) and receive a ready list – no copying file numbers from e-mails. We cover this in more detail in ",
        )}
        <Link href="/poradnik/jak-klient-wybiera-zdjecia">{t("jak klient wybiera zdjęcia do obróbki lub albumu", "how clients choose photos for editing or an album")}</Link>.
        {t(" Z wybranych zdjęć ", " From the chosen photos, the ")}
        <Link href="/funkcje/projektor-albumow">{t("Projektor albumów", "Album designer")}</Link>
        {t(" w kilka sekund układa gotowe rozkładówki do drukarni.", " lays out print-ready spreads in seconds.")}
      </p>

      <h2>{t("5. Film i zdjęcia w jednym miejscu", "5. The film and photos in one place")}</h2>
      <p>
        {t(
          "Jeśli robisz też film albo współpracujesz z kamerzystą, para nie musi szukać go na WeTransferze. ",
          "If you also film the wedding or work with a videographer, the couple doesn't have to hunt for it on WeTransfer. ",
        )}
        <Link href="/funkcje/filmy-w-galerii">{t("Film w galerii", "The film in the gallery")}</Link>
        {t(
          " pojawia się na samej górze – para ogląda go online i pobiera w oryginalnej jakości.",
          " appears right at the top – the couple watches it online and downloads the original.",
        )}
      </p>

      <h2>{t("6. Zdjęcia od gości i „znajdź siebie”", "6. Guests' photos and “find yourself”")}</h2>
      <p>
        {t("Dwa dodatki, które para docenia najbardziej: ", "Two extras couples love most: ")}
        <Link href="/funkcje/zdjecia-od-gosci">{t("zdjęcia od gości", "guest uploads")}</Link>
        {t(
          " – kartki z kodem QR na stołach, przez które goście wrzucają swoje zdjęcia i filmy do jednej galerii – oraz ",
          " – QR cards on the tables that let guests upload their photos and videos into one gallery – and ",
        )}
        <Link href="/znajdz-siebie">{t("„Znajdź siebie”", "“Find yourself”")}</Link>
        {t(
          ": gość robi selfie i widzi tylko zdjęcia z wesela, na których jest.",
          ": a guest takes a selfie and sees only the wedding photos they're in.",
        )}
      </p>

      <h2>{t("Ile to kosztuje?", "How much does it cost?")}</h2>
      <p>
        {priceLine}{" "}
        {t("Szczegóły i mniejsze pakiety znajdziesz w ", "Details and smaller packages are in the ")}
        <Link href="/cennik">{t("cenniku", "pricing")}</Link>.{" "}
        {en ? (
          <>
            {"If you're comparing tools, see "}
            <Link href="/alternatywa-pixieset">Lenslie vs Pixieset</Link>.
          </>
        ) : (
          <>
            {"Więcej o tym, jak działa "}
            <Link href="/galeria-online-dla-fotografa">galeria online dla fotografa</Link>
            {" w Lenslie, przeczytasz na osobnej stronie."}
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

      <section className="fs-cta">
        <h2>{t("Oddaj następny ślub w galerii Lenslie", "Deliver your next wedding in a Lenslie gallery")}</h2>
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

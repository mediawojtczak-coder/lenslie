import { STUDIO_EN_READY } from "@/lib/studio-kinds";
import Link from "@/components/SiteLink";
import { langAlternates } from "@/lib/en-paths";
import { unstable_cache } from "next/cache";
import type { Metadata } from "next";
import { siteCur } from "@/lib/viewer-cur";
import PricingPlans from "@/components/PricingPlans";
import DeviceShowcase from "@/components/DeviceShowcase";
import ClientViewMock from "@/components/ClientViewMock";
import FeatureCards from "@/components/FeatureCards";
import { getGalleryPhotos } from "@/lib/photos";
import { getMeta } from "@/lib/galleries";
import { getLang } from "@/lib/lang-server";
import { ogImage } from "@/lib/og";
import { tr } from "@/lib/lang";
import { seatsLeft, STUDIO_SEATS } from "@/lib/studio-seats";
import { GUIDES } from "@/lib/guides";

export const dynamic = "force-dynamic";

// Tytuł w Google z frazą, której szukają fotografowie („galeria online dla fotografa”)
export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  return {
    title: en ? "Online client galleries for photographers | Lenslie" : "Lenslie – galerie zdjęć online dla fotografów i klientów",
    // osobny adres wersji angielskiej (lenslie.com/en) – dla Google i podglądów linków w social media
    alternates: langAlternates("/", en ? "en" : "pl"),
    openGraph: { url: en ? "/en" : "/", siteName: "Lenslie", type: "website", locale: en ? "en_GB" : "pl_PL", images: [ogImage(en ? "en" : "pl")] },
  };
}

// Dane strukturalne dla Google: Lenslie jako aplikacja internetowa z ceną od 5 zł
// Organization + WebSite pomagają Google połączyć nazwę „Lenslie” z firmą (a nie z imieniem „Leslie”)
const ORG_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Lenslie",
    alternateName: "Lenslie – galerie zdjęć online dla fotografów",
    url: "https://www.lenslie.com",
    logo: "https://www.lenslie.com/icon-512.png",
    sameAs: ["https://www.facebook.com/profile.php?id=61595950988743", "https://www.instagram.com/lenslie_com/", "https://www.youtube.com/@platformalenslie", "https://www.youtube.com/@Lenslie-en"],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Lenslie",
    alternateName: ["Lenslie galerie", "lenslie.com"],
    url: "https://www.lenslie.com",
    inLanguage: ["pl", "en"],
  },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Lenslie",
  url: "https://www.lenslie.com",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: "Galerie zdjęć online dla fotografów: wybór ulubionych, pobieranie w pełnej jakości, sprzedaż zdjęć, wtyczka do Lightrooma i projektor albumów.",
  offers: { "@type": "AggregateOffer", priceCurrency: "PLN", lowPrice: "5", highPrice: "249" },
};

// Wersja angielska (lenslie.com/en): opis po angielsku, ceny w euro
const JSON_LD_EN = {
  ...JSON_LD,
  url: "https://www.lenslie.com/en",
  inLanguage: "en",
  description: "Online client galleries for photographers: favourites, full-quality downloads, photo sales, a Lightroom plugin and an album designer.",
  offers: { "@type": "AggregateOffer", priceCurrency: "EUR", lowPrice: "2", highPrice: "62" },
};

// Galeria pokazowa: utwórz w panelu galerię o nazwie „Pokaz” i wgraj do niej zdjęcia na stronę główną
const SHOWCASE_ID = "pokaz";

// Zdjęcia galerii pokazowej zapamiętane na 45 minut (linki są ważne 2 godziny) – strona główna nie przegląda
// magazynu przy każdym wejściu
const showcase = unstable_cache(
  async () => {
    const [photos, meta] = await Promise.all([getGalleryPhotos(SHOWCASE_ID).catch(() => []), getMeta(SHOWCASE_ID).catch(() => null)]);
    return { urls: photos.slice(0, 12).map((p) => p.webUrl), title: meta?.title ?? null };
  },
  ["home-showcase-v1"],
  { revalidate: 2700 },
);

export default async function Home() {
  const lang = await getLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const studioOn = lang === "pl" || STUDIO_EN_READY;
  const studioLeft = studioOn ? await seatsLeft().catch(() => STUDIO_SEATS) : STUDIO_SEATS;
  const { urls, title: metaTitle } = await showcase();
  const showcaseTitle = lang === "en" ? "Emma & James" : metaTitle && metaTitle.toLowerCase() !== "pokaz" ? metaTitle : "Anna & Marek";

  // Zdjęcia z banera, gdy galeria „Pokaz” jest jeszcze pusta
  const fallback = [2, 1, 4, 3, 6, 5, 7, 1, 2, 4].map((n) => `/home/foto-${n}.jpg`);
  const devicePhotos = urls.length >= 6 ? urls.slice(0, 12) : fallback;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            // wersja angielska: opis firmy po angielsku (Google czyta alternateName jako nazwę)
            lang === "en" ? { ...ORG_LD[0], alternateName: "Lenslie – online photo galleries for photographers" } : ORG_LD[0],
            ORG_LD[1],
            lang === "en" ? JSON_LD_EN : JSON_LD,
          ]),
        }}
      />
      {/* Wysokość widocznej części ekranu (100svh) zmierzona raz przy wejściu – w Chrome na iPhonie zmienia się przy przewijaniu i grafika rosła; + wymuszone przerysowanie grafiki na iPhonie */}
      <script
        dangerouslySetInnerHTML={{
          // + iPhone (Chrome/Safari): wymuszone przerysowanie grafiki po wczytaniu – WebKit czasem rysował ją dopiero po przewinięciu
          __html:
            "(function(){var d=document.documentElement,w=innerWidth;function s(){var m=document.createElement('div');m.style.cssText='position:fixed;top:0;height:100svh;width:1px;visibility:hidden;pointer-events:none';(document.body||d).appendChild(m);var h=m.offsetHeight||innerHeight;m.remove();d.style.setProperty('--vh0',h+'px')}s();addEventListener('resize',function(){if(innerWidth!==w){w=innerWidth;s()}});function p(){var v=document.querySelector('.lux-visual');if(!v)return;v.style.transform='translateZ(0)';requestAnimationFrame(function(){requestAnimationFrame(function(){v.style.transform='';if(scrollY===0&&/iP(hone|ad|od)/.test(navigator.userAgent)){scrollTo(0,1);scrollTo(0,0)}})})}if(document.readyState==='complete')p();else addEventListener('load',p);setTimeout(p,700)})()",
        }}
      />
      <section className="lux-hero">
        <p className="lux-eyebrow">{t("Galeria online dla fotografów", "Online galleries for photographers")}</p>
        <h1>
          {t("Twoje zdjęcia,", "Your photos,")}
          <br />
          <em>{t("pięknie oddane.", "beautifully delivered.")}</em>
        </h1>
        <p className="lux-sub">
          {t(
            "Prywatna galeria z hasłem – klient ogląda sesję, wybiera ulubione i pobiera wszystko w pełnej jakości.",
            "A private, password-protected gallery – your client views the session, picks favourites and downloads everything in full quality.",
          )}
        </p>
        <div className="lux-cta">
          <Link href="/rejestracja" className="lux-btn">
            {t("Załóż darmowe konto", "Create a free account")}
          </Link>
          <Link href="/galeria/demo" className="lux-link">
            {t("Zobacz przykładową galerię", "See a sample gallery")}
          </Link>
        </div>
        {lang !== "en" && (
          <p className="lux-more">
            <Link href="/galeria-online-dla-fotografa">Jak działa galeria online dla fotografa →</Link>
          </p>
        )}
        <p className="lux-note">{t("Bez abonamentu · od 5 zł za galerię", "No subscription · pay per gallery")}</p>
        <div className="lux-visual">
          <DeviceShowcase photos={devicePhotos} title={showcaseTitle} lang={lang} />
        </div>
      </section>

      <section className="features">
        <div>
          <h2>{t("Prywatnie", "Private")}</h2>
          <p>{t("Każda galeria ma własny link i hasło. Widzi ją tylko Twój klient.", "Every gallery has its own link and password. Only your client can see it.")}</p>
        </div>
        <div>
          <h2>{t("W pełnej jakości", "Full quality")}</h2>
          <p>{t("Klient pobiera pojedyncze zdjęcia albo całą sesję jednym kliknięciem.", "Clients download single photos or the whole session in one click.")}</p>
        </div>
        <div>
          <h2>{t("Pod Twoją marką", "Your brand")}</h2>
          <p>{t("Twoje logo, Twoja domena. Lenslie pozostaje w tle.", "Your logo, your domain. Lenslie stays in the background.")}</p>
        </div>
      </section>

      {studioOn && (
        <section className="home-studio">
          <div>
            <p className="sj-kicker">{t("Nowość · za darmo w becie", "New · free beta")}</p>
            <h2>Lenslie Studio</h2>
            <p>
              {t(
                "Umowy online, kalendarz, ankiety dla par, faktury z KSeF i bony – cała obsługa klienta w tym samym panelu co galerie.",
                "Online contracts, a calendar, client questionnaires and gift vouchers – everything for your clients in the same dashboard as your galleries.",
              )}
            </p>
            <div className="sj-seats home-studio-seats">
              <div className="sj-bar">
                <span style={{ width: `${Math.min(100, Math.max(4, Math.round(((STUDIO_SEATS - studioLeft) / STUDIO_SEATS) * 100)))}%` }} />
              </div>
              <p>
                {lang === "en" ? (
                  studioLeft > 0 ? (
                    <>
                      <b>{studioLeft}</b> of {STUDIO_SEATS} free seats left
                    </>
                  ) : (
                    <>All free seats are taken</>
                  )
                ) : studioLeft > 0 ? (
                  <>
                    Zostało <b>{studioLeft}</b> z {STUDIO_SEATS} darmowych miejsc
                  </>
                ) : (
                  <>Wszystkie darmowe miejsca zajęte</>
                )}
              </p>
            </div>
          </div>
          <Link href="/studio" className="lux-btn">
            {t("Zobacz Studio", "See Studio")}
          </Link>
        </section>
      )}

      <section className="showcase">
        <div className="showcase-text">
          <h2>{t("Tak zobaczy to Twój klient", "What your client will see")}</h2>
          <p>
            {t(
              "Zdjęcie z sesji na cały ekran, a pod nim cała galeria. Na komputerze i telefonie, bez instalowania czegokolwiek.",
              "A full-screen cover photo with the whole gallery below. On desktop and mobile, nothing to install.",
            )}
          </p>
        </div>
        <div className="hero-visual" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lang === "en" ? "/home/kolaz-en.jpg" : "/home/kolaz.jpg"} alt="" className="hero-collage" width={1672} height={570} loading="lazy" />
          <div className="hero-collage-mobile">
            <ClientViewMock lang={lang === "en" ? "en" : "pl"} />
          </div>
        </div>
      </section>

      <section className="home-pricing" id="cennik">
        <h2>{t("Prosty cennik", "Simple pricing")}</h2>
        <p>{t("Płacisz tylko za galerie, które oddajesz klientom. Bez abonamentu.", "Pay only for the galleries you deliver. No subscription.")}</p>
        <PricingPlans cur={await siteCur(lang)} />
        <p className="home-pricing-more">
          <Link href="/cennik">{t("Wszystko o pakietach i najczęstsze pytania", "All about plans and FAQ")}</Link>
        </p>
      </section>

      <FeatureCards lang={lang} cur={await siteCur(lang)} />

      {/* Poradnik na stronie głównej – linki do wszystkich artykułów (Google szybciej je znajduje i indeksuje) */}
      <section className="feat-more home-guides">
        <h2>{t("Poradnik dla fotografów", "Guides for photographers")}</h2>
        <ul>
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <Link href={`/poradnik/${g.slug}`}>
                <strong>{lang === "en" ? g.title[1] : g.title[0]}</strong>
                <small>{t("Przeczytaj artykuł →", "Read the guide →")}</small>
              </Link>
            </li>
          ))}
        </ul>
        <p className="home-guides-more">
          {lang === "en" ? (
            <Link href="/alternatywa-pixieset">Lenslie vs Pixieset – comparison</Link>
          ) : (
            <>
              Porównania: <Link href="/alternatywa-pixieset">Pixieset</Link> · <Link href="/alternatywa-zalamo">Zalamo</Link> ·{" "}
              <Link href="/alternatywa-photonesto">Photonesto</Link> · <Link href="/poradnik">wszystkie artykuły</Link>
            </>
          )}
        </p>
        <p className="home-guides-more">
          {lang === "en" ? (
            <>
              Culling a wedding? <a href="https://pick.lenslie.com/en">Lenslie Select – photo culling software for photographers on Mac and Windows</a>
            </>
          ) : (
            <>
              Robisz selekcję ślubu? <a href="https://pick.lenslie.com/">Lenslie Select – program do selekcji zdjęć dla fotografów na Maca i Windows</a> · <a href="https://pick.lenslie.com/program-do-selekcji-zdjec-slubnych">poradnik: jak szybciej zrobić selekcję zdjęć ślubnych</a>
            </>
          )}
        </p>
      </section>
    </>
  );
}

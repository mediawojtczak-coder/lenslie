import { fitTitle } from "@/lib/seo";
import Link from "@/components/SiteLink";
import { siteCur } from "@/lib/viewer-cur";
import { localizeEnPrice } from "@/lib/foreign-prices";
import { langAlternates } from "@/lib/en-paths";
import { usdify } from "@/lib/lang";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLang } from "@/lib/lang-server";
import { FEATURES, getFeature, FIND_ME_CARD, PL_ONLY_FEATURES, type L } from "@/lib/features";
import FeatureVisual from "@/components/FeatureVisual";
import TutorialVideo from "@/components/TutorialVideo";
import { FEATURE_VIDEOS } from "@/lib/tutorial-videos";

// Powiązane artykuły z poradnika (linki wewnętrzne funkcje → poradnik)
const GUIDES: Record<string, { pl: string; en: string }> = {
  "jak-przekazac-zdjecia-klientowi": { pl: "Jak przekazać zdjęcia klientowi", en: "How to deliver photos to clients" },
  "galeria-slubna-online": { pl: "Galeria ślubna online – jak oddać zdjęcia z wesela", en: "How to deliver wedding photos to couples" },
  "jak-klient-wybiera-zdjecia": { pl: "Jak klient wybiera zdjęcia do obróbki", en: "How clients choose photos" },
  "ile-kosztuje-galeria-online": { pl: "Ile kosztuje galeria online", en: "How much does an online gallery cost?" },
  "jak-sprzedawac-zdjecia-z-sesji": { pl: "Jak sprzedawać dodatkowe zdjęcia z sesji", en: "How to sell extra photos from a session" },
  "wybor-zdjec-do-albumu-slubnego": { pl: "Wybór zdjęć do albumu ślubnego", en: "Choosing photos for a wedding album" },
  "galeria-zdjec-z-haslem": { pl: "Galeria zdjęć z hasłem", en: "Password-protected photo gallery" },
};
const RELATED: Record<string, string[]> = {
  "projektor-albumow": ["wybor-zdjec-do-albumu-slubnego", "jak-klient-wybiera-zdjecia"],
  "druk-albumow": ["wybor-zdjec-do-albumu-slubnego", "galeria-slubna-online"],
  "wtyczka-lightroom": ["jak-przekazac-zdjecia-klientowi", "jak-klient-wybiera-zdjecia"],
  "aplikacja-na-komputer": ["jak-przekazac-zdjecia-klientowi", "galeria-slubna-online"],
  "zdjecia-od-gosci": ["galeria-slubna-online", "jak-przekazac-zdjecia-klientowi"],
  "sprzedaz-zdjec": ["jak-sprzedawac-zdjecia-z-sesji", "ile-kosztuje-galeria-online"],
  "strona-portfolio": ["jak-przekazac-zdjecia-klientowi", "ile-kosztuje-galeria-online"],
  "rezerwacje-sesji": ["jak-sprzedawac-zdjecia-z-sesji", "jak-przekazac-zdjecia-klientowi"],
  "filmy-w-galerii": ["galeria-slubna-online", "jak-przekazac-zdjecia-klientowi"],
  "motywy-galerii": ["galeria-zdjec-z-haslem", "galeria-slubna-online"],
  "wlasna-domena": ["galeria-zdjec-z-haslem", "ile-kosztuje-galeria-online"],
};

export function generateStaticParams() {
  return FEATURES.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const f = getFeature(slug);
  const lang = await getLang();
  if (!f) return {};
  const i = lang === "en" ? 1 : 0;
  // Druk albumów działa tylko w Polsce (polska drukarnia, InPost) – bez wersji angielskiej w Google
  const plOnly = PL_ONLY_FEATURES.includes(f.slug);
  return {
    title: fitTitle(f.card.title[i], i ? "online galleries for photographers" : "galerie online dla fotografów"),
    description: f.card.text[i],
    alternates: plOnly ? { canonical: `/funkcje/${f.slug}` } : langAlternates(`/funkcje/${f.slug}`, lang),
    ...(plOnly && lang === "en" ? { robots: { index: false, follow: true } } : {}),
  };
}

// Strona reklamowa jednej funkcji Lenslie
export default async function FeaturePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const f = getFeature(slug);
  if (!f) notFound();
  const lang = await getLang();
  const cur = await siteCur(lang);
  const t = (x: L) => (lang === "en" ? (cur ? localizeEnPrice(x[1], cur) : usdify(x[1])) : x[0]);
  const others = [
    ...FEATURES.filter((x) => x.slug !== f.slug && !(lang === "en" && x.slug === "druk-albumow")).map((x) => ({ href: `/funkcje/${x.slug}`, title: x.card.title, price: x.card.price })),
    { href: FIND_ME_CARD.href, title: FIND_ME_CARD.title, price: FIND_ME_CARD.price },
  ];

  return (
    <div className="fs feat">
      <section className="fs-hero">
        <div className="fs-copy">
          <p className="fs-kicker">{t(f.kicker)}</p>
          <h1>{t(f.title)}</h1>
          <p className="fs-lead">{t(f.lead)}</p>
          <div className="fs-ctas">
            {f.buy ? (
              <a href={t(f.buy.href)} className="btn btn-dark">
                {t(f.buy.label)}
              </a>
            ) : (
              <Link href="/rejestracja" className="btn btn-dark">
                {lang === "en" ? "Create a free account" : "Załóż darmowe konto"}
              </Link>
            )}
            <a href="#jak-to-dziala" className="fs-link">
              {lang === "en" ? "How it works ↓" : "Jak to działa ↓"}
            </a>
          </div>
          <p className="fs-price">{t(f.price)}</p>
        </div>
        <div className="feat-visual">
          <FeatureVisual visual={f.visual} lang={lang} />
        </div>
      </section>

      {FEATURE_VIDEOS[f.slug] && <TutorialVideo pair={FEATURE_VIDEOS[f.slug]} lang={lang} />}

      <section className="fs-steps" id="jak-to-dziala">
        <p className="fs-label">{lang === "en" ? "How it works" : "Jak to działa"}</p>
        <ol>
          {f.steps.map((s, i) => (
            <li key={i}>
              <span>{i + 1}</span>
              <h3>{t(s.title)}</h3>
              <p>{t(s.text)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="fs-split">
        <div>
          <p className="fs-label left">{lang === "en" ? "For photographers" : "Dla fotografa"}</p>
          <ul className="fs-list">
            {f.forPhotographer.map((x, i) => (
              <li key={i}>{t(x)}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="fs-label left">{t(f.forClient.title)}</p>
          <ul className="fs-list">
            {f.forClient.items.map((x, i) => (
              <li key={i}>{t(x)}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="fs-privacy">
        <h2>{t(f.band.title)}</h2>
        <div className="fs-privacy-grid">
          {f.band.points.map((p, i) => (
            <p key={i}>
              <strong>{t(p.title)}</strong> {t(p.text)}
            </p>
          ))}
        </div>
      </section>

      <section className="fs-cta">
        <h2>{t(f.cta.title)}</h2>
        <p>{t(f.cta.text)}</p>
        <div className="fs-ctas center">
          {f.buy ? (
            <a href={t(f.buy.href)} className="btn btn-dark">
              {t(f.buy.label)}
            </a>
          ) : (
            <>
              <Link href="/rejestracja" className="btn btn-dark">
                {lang === "en" ? "Sign up" : "Załóż konto"}
              </Link>
              <Link href="/cennik" className="fs-link">
                {lang === "en" ? "See pricing" : "Zobacz cennik"}
              </Link>
            </>
          )}
        </div>
      </section>

      {(RELATED[f.slug] ?? []).length > 0 && (
        <section className="feat-more">
          <p className="fs-label">{lang === "en" ? "From our guides" : "Z poradnika"}</p>
          <ul>
            {(RELATED[f.slug] ?? []).map((g) => (
              <li key={g}>
                <Link href={`/poradnik/${g}`}>
                  <strong>{lang === "en" ? GUIDES[g].en : GUIDES[g].pl}</strong>
                  <small>{lang === "en" ? "Read the guide →" : "Przeczytaj artykuł →"}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="feat-more">
        <p className="fs-label">{lang === "en" ? "More in Lenslie" : "Więcej w Lenslie"}</p>
        <ul>
          {others.map((o) => (
            <li key={o.href}>
              <Link href={o.href}>
                <strong>{t(o.title)}</strong>
                <small>{t(o.price)}</small>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

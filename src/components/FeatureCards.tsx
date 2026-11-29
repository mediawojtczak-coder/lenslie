import Link from "@/components/SiteLink";
import { usdify } from "@/lib/lang";
import { localizeEnPrice, type Cur } from "@/lib/foreign-prices";
import { FEATURES, FIND_ME_CARD, PRINTS_CARD, type L } from "@/lib/features";
import FeatureVisual from "@/components/FeatureVisual";

// Strona główna: „Więcej niż galeria” – karty funkcji z linkami do stron reklamowych
export default function FeatureCards({ lang, cur = null }: { lang: "pl" | "en"; cur?: Cur | null }) {
  // wersja angielska z kartą: ceny w walucie odwiedzającego; druk albumów (polska drukarnia) ukryty
  const t = (x: L) => (lang === "en" ? (cur ? localizeEnPrice(x[1], cur) : usdify(x[1])) : x[0]);
  const cards = [
    ...FEATURES.filter((f) => !(lang === "en" && f.slug === "druk-albumow")).flatMap((f) => {
      const card = { href: `/funkcje/${f.slug}`, visual: f.visual, ...f.card };
      // odbitki 10×15 (tylko PL) zaraz po sprzedaży zdjęć
      return lang === "pl" && f.slug === "sprzedaz-zdjec" ? [card, { href: PRINTS_CARD.href, visual: PRINTS_CARD.visual, title: PRINTS_CARD.title, text: PRINTS_CARD.text, price: PRINTS_CARD.price }] : [card];
    }),
    { href: FIND_ME_CARD.href, visual: FIND_ME_CARD.visual, title: FIND_ME_CARD.title, text: FIND_ME_CARD.text, price: FIND_ME_CARD.price },
  ];
  return (
    <section className="home-feats" id="funkcje">
      <p className="fs-label">{lang === "en" ? "More than a gallery" : "Więcej niż galeria"}</p>
      <h2>{lang === "en" ? "Everything a photographer needs, in one place" : "Wszystko, czego potrzebuje fotograf, w jednym miejscu"}</h2>
      <ul>
        {cards.map((c) => (
          <li key={c.href}>
            <Link href={c.href} className="home-feat">
              <span className="home-feat-vis">
                <FeatureVisual visual={c.visual} lang={lang} small />
              </span>
              <span className="home-feat-body">
                <strong>{t(c.title)}</strong>
                <span>{t(c.text)}</span>
                <em>
                  {t(c.price)} <b>›</b>
                </em>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { langAlternates, toEn } from "@/lib/en-paths";
import { fitTitle } from "@/lib/seo";
import { ogImage } from "@/lib/og";
import { usdify, type SiteLang as Lang } from "@/lib/lang";

// Wspólny szablon artykułu poradnika (PL/EN). Teksty jako pary [polski, angielski].
export type Bi = [string, string];
export type Inline = string | { href: string; text: Bi };
export type Block =
  | { h: Bi }
  | { p: Bi | Inline[][] } // akapit: para tekstów albo [fragmenty PL, fragmenty EN]
  | { ul: Inline[][][] } // lista: każdy punkt to [fragmenty PL, fragmenty EN]
  | { table: { head: [Bi, Bi]; rows: [Bi, Bi, Bi][] } };

export type GuideDef = {
  slug: string;
  published: string;
  publishedLabel: Bi;
  title: Bi;
  description: Bi;
  intro: Bi;
  body: Block[];
  qa: [Bi, Bi][];
  cta: { title: Bi; text: Bi };
};

const SITE = "https://www.lenslie.com";
// angielskie teksty: ceny w zł przeliczane na dolary (jak w całym serwisie)
const enMoney = (t: string) => usdify(t.replace(/(\d[\d,]*) zł/g, "PLN $1"));
const pick = (b: Bi, i: 0 | 1) => (i === 1 ? enMoney(b[1]) : b[0]);

export function guideMetadata(g: GuideDef, lang: Lang): Metadata {
  const en = lang === "en";
  const i = en ? 1 : 0;
  return {
    title: fitTitle(pick(g.title, i)),
    description: pick(g.description, i),
    alternates: langAlternates(`/poradnik/${g.slug}`, en ? "en" : "pl"),
    openGraph: { type: "article", siteName: "Lenslie", locale: en ? "en_GB" : "pl_PL", images: [ogImage(en ? "en" : "pl")] },
  };
}

function Frags({ parts, i }: { parts: Inline[]; i: 0 | 1 }) {
  return (
    <>
      {parts.map((x, k) =>
        typeof x === "string" ? (
          <span key={k}>{i === 1 ? enMoney(x) : x}</span>
        ) : (
          <Link key={k} href={x.href}>
            {x.text[i]}
          </Link>
        ),
      )}
    </>
  );
}

const isBi = (v: unknown): v is Bi => Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && typeof v[1] === "string";

export default function GuideArticle({ g, lang }: { g: GuideDef; lang: Lang }) {
  const en = lang === "en";
  const i: 0 | 1 = en ? 1 : 0;
  const url = `${SITE}${en ? toEn(`/poradnik/${g.slug}`) : `/poradnik/${g.slug}`}`;
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: pick(g.title, i),
      description: pick(g.description, i),
      datePublished: g.published,
      dateModified: g.published,
      inLanguage: en ? "en" : "pl",
      mainEntityOfPage: url,
      author: { "@type": "Organization", name: "Lenslie", url: `${SITE}/` },
      publisher: { "@type": "Organization", name: "Lenslie", logo: { "@type": "ImageObject", url: `${SITE}/icon-192.png` } },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Lenslie", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: en ? "Guides" : "Poradnik", item: `${SITE}${en ? "/en/guides" : "/poradnik"}` },
        { "@type": "ListItem", position: 3, name: pick(g.title, i), item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: g.qa.map(([q, a]) => ({ "@type": "Question", name: pick(q, i), acceptedAnswer: { "@type": "Answer", text: pick(a, i) } })),
    },
  ];

  return (
    <article className="legal guide">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav className="guide-crumbs" aria-label={en ? "Breadcrumb" : "Ścieżka"}>
        <Link href="/poradnik">{en ? "Guides" : "Poradnik"}</Link>
      </nav>
      <h1>{pick(g.title, i)}</h1>
      <p className="legal-meta">
        {pick(g.publishedLabel, i)} · Lenslie
      </p>
      <p>{pick(g.intro, i)}</p>

      {g.body.map((b, k) => {
        if ("h" in b) return <h2 key={k}>{pick(b.h, i)}</h2>;
        if ("p" in b)
          return <p key={k}>{isBi(b.p) ? pick(b.p, i) : <Frags parts={(b.p as Inline[][])[i]} i={i} />}</p>;
        if ("ul" in b)
          return (
            <ul key={k}>
              {b.ul.map((item, j) => (
                <li key={j}>
                  <Frags parts={item[i]} i={i} />
                </li>
              ))}
            </ul>
          );
        return (
          <div key={k} className="alt-table guide-table guide-table-2" role="table">
            <div className="alt-row alt-headrow" role="row">
              <span role="columnheader" />
              <b role="columnheader">{pick(b.table.head[0], i)}</b>
              <b role="columnheader">{pick(b.table.head[1], i)}</b>
            </div>
            {b.table.rows.map(([r, a, c]) => (
              <div className="alt-row" role="row" key={r[0]}>
                <span role="rowheader">{pick(r, i)}</span>
                <span role="cell">{pick(a, i)}</span>
                <span role="cell" className="alt-us">
                  {pick(c, i)}
                </span>
              </div>
            ))}
          </div>
        );
      })}

      <h2>{en ? "Frequently asked questions" : "Najczęstsze pytania"}</h2>
      <div className="alt-faq guide-faq">
        {g.qa.map(([q, a]) => (
          <details key={q[0]}>
            <summary>{pick(q, i)}</summary>
            <p>{pick(a, i)}</p>
          </details>
        ))}
      </div>

      <section className="fs-cta">
        <h2>{pick(g.cta.title, i)}</h2>
        <p>{pick(g.cta.text, i)}</p>
        <div className="fs-ctas center">
          <Link href="/rejestracja" className="btn btn-dark">
            {en ? "Create a free account" : "Załóż darmowe konto"}
          </Link>
          <Link href="/galeria/demo" className="fs-link">
            {en ? "See a sample gallery" : "Zobacz przykładową galerię"}
          </Link>
        </div>
      </section>
    </article>
  );
}

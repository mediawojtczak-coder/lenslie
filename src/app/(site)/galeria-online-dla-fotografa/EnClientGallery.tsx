import Link from "@/components/SiteLink";
import { PLANS, PERIODS } from "@/lib/plans";
import { PHOTO_TIERS } from "@/lib/pro-plans";
import { GUIDES } from "@/lib/guides";
import DeviceShowcase from "@/components/DeviceShowcase";
import FeatureVisual from "@/components/FeatureVisual";
import { siteCur } from "@/lib/viewer-cur";
import { fmtCur, galleryPriceF, proPriceF } from "@/lib/foreign-prices";

// Angielska wersja strony /galeria-online-dla-fotografa → /en/client-photo-gallery
// Ceny: przy płatności kartą w walucie odwiedzającego (€/£/US$), inaczej w złotych przez Przelewy24 – jak na /en/pricing.
// Bez BLIK-a w tekstach i bez druku albumów (tylko w Polsce).
export const EN_TITLE = "Client photo gallery for photographers – prices | Lenslie";
export const EN_DESC =
  "What a client photo gallery is, what your client gets and what you get: a private link and password, favourites, ZIP downloads and photo sales. Pay per gallery, no subscription.";
const URL = "https://www.lenslie.com/en/client-photo-gallery";

const periodEn = (p: number) => (p === 1 ? "1 month" : `${p} months`);

export default async function EnClientGallery() {
  const cur = await siteCur("en");
  // kwota galerii / Pro w walucie strony
  const gal = (planId: (typeof PLANS)[number]["id"], period: (typeof PERIODS)[number], pln: number) => (cur ? fmtCur(galleryPriceF(planId, period, cur), cur) : `PLN ${pln}`);
  const pro = cur ? fmtCur(proPriceF(PHOTO_TIERS[0].id, 1, cur), cur) : `PLN ${PHOTO_TIERS[0].monthly}`;
  const first = PLANS[0];
  const last = PLANS[PLANS.length - 1];
  const from = gal(first.id, 1, first.prices[1]);

  const forClient: [string, string][] = [
    ["One link and a password", "Your client doesn't create an account or install an app. They open the gallery on their phone or computer."],
    ["Download the whole session", "Every photo in one click as a ZIP – in full resolution or a lighter web version."],
    ["Favourites and photo selection", "Your client hearts photos for editing, an album or an extra purchase – you see their selection in your dashboard."],
    ["Slideshow and sections", "Split the session into e.g. “Getting ready”, “Ceremony” and “Reception”, viewable as a slideshow."],
    ["Video at the top of the gallery", "Add the wedding film to the same gallery – stream it online and download the original."],
  ];
  const forPhotographer: [string, string][] = [
    ["Your studio's look", "A gallery with your logo, a choice of themes and even your own domain, e.g. galleries.yourstudio.com."],
    ["Fast uploads", "From the browser, the desktop app or the Lightroom Classic plug-in – no manual exporting."],
    ["Sell extra photos", "Set how many photos are included in the session and the price of each extra one. The money goes to you – Lenslie takes no commission."],
    ["Reminder for your client", "A week before access ends, Lenslie emails your client – signed with your studio's name."],
    ["No compression, stored in the EU", "Originals aren't compressed, and photos are stored on servers in the European Union."],
  ];
  const qa: [string, string][] = [
    [
      "What is a client photo gallery?",
      "It's a private web page with a photo session that a photographer shares with a client via a link and password. The client views the photos, picks favourites and downloads the whole session – instead of getting a USB stick or a WeTransfer link that expires after a few days.",
    ],
    [
      "How much does a Lenslie gallery cost?",
      `Your account and dashboard are free. You pay for each published gallery: from ${from} (small gallery, 1 month of access) to ${gal(last.id, 12, last.prices[12])} (a large gallery for a whole wedding, 12 months). If you deliver many sessions, the Pro subscription starts at ${pro} a month.`,
    ],
    ["Does my client need an account?", "No. A link and a password are enough. The gallery works in the browser on phones, tablets and computers."],
    [
      "What happens when gallery access ends?",
      "You get a reminder 3 days before. You can extend the gallery in one click or let it expire – the client then loses access and the photos are deleted after 30 days.",
    ],
    [
      "Can I sell photos in the gallery?",
      "Yes. You set a package of photos included in the session and the price of each extra one. The client marks photos, the gallery adds up the extra cost and the money goes straight to you – Lenslie takes no commission.",
    ],
    [
      "How can I pay?",
      cur
        ? `By card, Apple Pay or Google Pay, in ${cur === "eur" ? "euros" : cur === "usd" ? "US dollars" : "pounds"} – per gallery when you publish it, or from your prepaid balance.`
        : "By bank transfer or card via Przelewy24 (in PLN) – per gallery or from your prepaid account balance.",
    ],
  ];

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Lenslie", item: "https://www.lenslie.com/en" },
        { "@type": "ListItem", position: 2, name: "Client photo gallery", item: URL },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];

  const steps: [string, string][] = [
    ["Upload your photos", "From the browser, the desktop app or straight from Lightroom. Split the session into sections and pick a theme."],
    ["Send the link and password", "A ready-made message with a QR code or an email invitation from your dashboard – signed with your studio's name."],
    ["Your client views and downloads", "On a phone or computer: slideshow, hearts on favourites and the whole session in one ZIP file."],
  ];
  const photos = [2, 1, 4, 3, 6, 5, 7, 1, 2, 4].map((n) => `/home/foto-${n}.jpg`);
  const guides = GUIDES.slice(0, 3);

  return (
    <div className="go">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />

      <section className="go-hero">
        <div className="go-hero-copy">
          <p className="go-kicker">Client photo gallery</p>
          <h1>Deliver every session the way it deserves</h1>
          <p className="go-lead">
            A client gallery is a private page with the session, shared with your client via a link and password. They view the photos on their phone, pick favourites and
            download everything in one click – and you get order, your own style and no more “where are the photos?” messages.
          </p>
          <div className="go-ctas">
            <Link href="/rejestracja" className="btn btn-dark">
              Create a free account
            </Link>
            <Link href="/galeria/demo" className="go-link">
              See a sample gallery →
            </Link>
          </div>
          <ul className="go-trust">
            <li>from {from} per gallery</li>
            <li>no subscription</li>
            <li>EU servers</li>
          </ul>
        </div>
        <div className="go-hero-visual">
          <DeviceShowcase photos={photos} title="Emma & James" lang="en" />
        </div>
      </section>

      <section className="go-steps">
        <p className="go-label">How it works</p>
        <h2>Three steps from upload to delight</h2>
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
          <p className="go-label">For your client</p>
          <h2>Photos they'll want to show off</h2>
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
          <p className="go-label">For you</p>
          <h2>Less work, more of your brand</h2>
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
        <p className="go-label">More than a gallery</p>
        <h2>Extras that make a difference</h2>
        <div className="go-extras-grid">
          {(
            [
              ["sale", "/funkcje/sprzedaz-zdjec", "Photo sales", "A package included in the session, and your client pays you for every extra photo."],
              ["album", "/funkcje/projektor-albumow", "Album designer", "Your client picks photos and the album designs itself."],
              ["qr", "/funkcje/zdjecia-od-gosci", "Guest uploads", "QR code cards on the tables – guests upload their photos from the wedding."],
            ] as const
          ).map(([v, href, h, p]) => (
            <Link href={href} className="go-extra" key={href}>
              <div className="go-extra-visual">
                <FeatureVisual visual={v} lang="en" small />
              </div>
              <h3>{h}</h3>
              <p>{p}</p>
              <span className="go-more">Learn more →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="go-pricing" id="prices">
        <p className="go-label">Pricing</p>
        <h2>How much a Lenslie gallery costs</h2>
        <p className="go-sub">You pay for the gallery you deliver to your client. Your account, dashboard and drafts are free.</p>
        <div className="go-plans">
          {PLANS.map((plan) => (
            <div className={plan.featured ? "go-plan featured" : "go-plan"} key={plan.id}>
              {plan.featured && <span className="go-badge">Most popular</span>}
              <h3>{plan.nameEn}</h3>
              <p className="go-plan-for">{plan.forWhomEn}</p>
              <p className="go-plan-price">
                <strong>{gal(plan.id, 12, plan.prices[12])}</strong> <span>/ 12 months</span>
              </p>
              <ul>
                <li>{plan.photosEn}</li>
                {PERIODS.filter((p) => p !== 12).map((p) => (
                  <li key={p}>
                    {periodEn(p)}: {gal(plan.id, p, plan.prices[p])}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="go-note">
          For many sessions: the Pro subscription from {pro} a month ({PHOTO_TIERS[0].gb} GB for all your galleries, extras included).{" "}
          <Link href="/cennik">Full pricing →</Link>
        </p>
      </section>

      <section className="go-faq">
        <h2>Frequently asked questions</h2>
        {qa.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <section className="go-read">
        <p className="go-label">Guides</p>
        <h2>Read next</h2>
        <div className="go-read-grid">
          {guides.map((g) => (
            <Link href={`/poradnik/${g.slug}`} className="go-read-card" key={g.slug}>
              <h3>{g.title[1]}</h3>
              <p>{g.excerpt[1]}</p>
              <span className="go-more">Read →</span>
            </Link>
          ))}
          <Link href="/alternatywa-pixieset" className="go-read-card">
            <h3>A Pixieset alternative</h3>
            <p>How Lenslie compares with Pixieset on features and prices.</p>
            <span className="go-more">Compare →</span>
          </Link>
        </div>
      </section>

      <section className="go-final">
        <h2>Deliver your next session in a client gallery</h2>
        <p>Create a free account, prepare a gallery and only pay when you publish it.</p>
        <div className="go-ctas center">
          <Link href="/rejestracja" className="btn btn-light">
            Create a free account
          </Link>
          <Link href="/cennik" className="go-link light">
            See pricing
          </Link>
        </div>
      </section>
    </div>
  );
}

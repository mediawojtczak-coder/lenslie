import PanelVideo from "@/components/PanelVideo";
import { viewerCur, addonLabel, proFromLabel } from "@/lib/viewer-cur";
import Link from "next/link";
import GalleryNudge from "./GalleryNudge";
import NewsAsk from "./NewsAsk";
import GiftNotice from "./GiftNotice";
import PushNudge from "./PushNudge";
import StudioPromo from "./StudioPromo";
import { studioAllowed, STUDIO_EN_READY } from "@/lib/studio";
import { seatsLeft } from "@/lib/studio-seats";
import { getPromo } from "@/lib/studio-promo";
import { getUserPush } from "@/lib/user-push";
import { readPanelNotices } from "@/lib/panel-notice";
import LeadsPromo from "@/components/LeadsPromo";
import { showLeadsPromo } from "@/lib/leads-promo";
import { listSaleOrders, type SaleOrder } from "@/lib/sales";
import InstallApp from "@/components/InstallApp";
import { getProSub, proActive } from "@/lib/pro";
import SideLogout from "@/components/SideLogout";
import { getUser } from "@/lib/supabase/server";
import { lrAllowed } from "@/lib/lr";
import { albumAllowed } from "@/lib/albums";
import { getGallerySummary } from "@/lib/photos";
import { getMeta, isExpired, draftDeleteDate } from "@/lib/galleries";
import { getPlan } from "@/lib/plans";
import CreateGallery from "./CreateGallery";
import { getLang } from "@/lib/lang-server";
import { tr, locale } from "@/lib/lang";
import { planName } from "@/lib/plans";

export const dynamic = "force-dynamic";

type GalleryRow = { id: string; title: string; created_at: string };

type Card = GalleryRow & {
  count: number;
  coverUrl: string | null;
  protected: boolean;
  planName: string | null;
  expiresAt: string | null;
  deleteOn: string | null;
  expired: boolean;
  views: number | null;
  note: string | null;
  clientEmail: string | null;
  reminderSent: boolean;
  pro: boolean;
  published: boolean;
  // wybory klientów: ile osób zaznaczyło zdjęcia, ile zdjęć, stan zamówień (sprzedaż)
  picks: { clients: number; photos: number; order: "new" | "paid" | "delivered" | null } | null;
};



function photosLabelPl(n: number) {
  if (n === 1) return "1 zdjęcie";
  const lastTwo = n % 100;
  const last = n % 10;
  if (last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return `${n} zdjęcia`;
  return `${n} zdjęć`;
}

export default async function Panel({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filtr?: string }>;
}) {
  const { q = "", filtr = "" } = await searchParams;
  const lang = await getLang();
  const cur = await viewerCur();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const dateFmt = new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", year: "numeric" });
  const viewsLabel = (n: number) => {
    if (lang === "en") return n === 1 ? "1 view" : `${n} views`;
    if (n === 1) return "1 wyświetlenie";
    const l = n % 10, l2 = n % 100;
    return `${n} ${l >= 2 && l <= 4 && !(l2 >= 12 && l2 <= 14) ? "wyświetlenia" : "wyświetleń"}`;
  };
  const photosLabel = (n: number) => (lang === "en" ? (n === 1 ? "1 photo" : `${n} photos`) : photosLabelPl(n));
  const FILTERS = [
    { key: "", label: t("Wszystkie", "All") },
    { key: "haslo", label: t("Z hasłem", "Password protected") },
    { key: "otwarte", label: t("Otwarte", "Open") },
    { key: "puste", label: t("Bez zdjęć", "Empty") },
  ] as const;
  const { supabase, user: me } = await getUser();
  const showLr = lrAllowed(me?.email);
  const showAlbum = albumAllowed(me?.email);
  const [proSub, { data }, leadsPromo] = await Promise.all([
    me ? getProSub(me.id).catch(() => null) : Promise.resolve(null),
    supabase.from("galleries").select("id, title, created_at").order("created_at", { ascending: false }),
    // baner „Nowość: Polecenia” – sprawdzany równolegle z listą galerii
    !q.trim() && me && lang !== "en" && studioAllowed(me) ? showLeadsPromo(me.id).catch(() => false) : Promise.resolve(false),
  ]);
  const proOn = proActive(proSub);
  const rows = (data ?? []) as GalleryRow[];

  const cards: Card[] = await Promise.all(
    rows.map(async (g) => {
      // opis galerii i liczba otwarć (klient i goście) – naraz; okładka po opisie (potrzebuje wybranej okładki)
      // zapytanie Supabase rusza dopiero przy „await” – uruchamiamy je od razu, równolegle z opisem
      const viewsQ = (async () =>
        await supabase.from("gallery_events").select("kind", { count: "exact", head: true }).eq("gallery_id", g.id).in("kind", ["view", "guest_view"]))();
      const selQ = (async () => await supabase.from("selections").select("id, photos").eq("gallery_id", g.id))();
      const meta = await getMeta(g.id).catch(() => null);
      const [summary, { count: views, error: viewsErr }, { data: sels }, orders] = await Promise.all([
        getGallerySummary(g.id, meta?.cover, meta?.coverFile).catch(() => ({ count: 0, coverUrl: null })),
        viewsQ,
        selQ,
        meta?.sale?.enabled ? listSaleOrders(g.id).catch(() => new Map<string, SaleOrder>()) : Promise.resolve(new Map<string, SaleOrder>()),
      ]);
      const chosen = ((sels ?? []) as { id: string; photos: string[] | null }[]).filter((s) => (s.photos ?? []).length > 0);
      const os = [...orders.values()];
      const picks =
        chosen.length || os.length
          ? {
              clients: chosen.length,
              photos: chosen.reduce((n, s) => n + (s.photos ?? []).length, 0),
              order: os.some((o) => o.status === "ordered") ? ("new" as const) : os.some((o) => o.status === "paid") ? ("paid" as const) : os.length ? ("delivered" as const) : null,
            }
          : null;
      return {
        ...g,
        ...summary,
        protected: Boolean(meta?.passwordHash),
        planName: meta?.plan === "pro" ? "Pro" : (() => { const p = getPlan(meta?.plan); return p ? planName(p, lang) : null; })(),
        expiresAt: meta?.expiresAt ?? null,
        expired: isExpired(meta),
        views: viewsErr ? null : (views ?? 0),
        note: meta?.note ?? null,
        clientEmail: meta?.clientEmail ?? null,
        reminderSent: Boolean(meta?.expiresAt && (meta.reminders ?? []).some((r) => r.by === "photographer" && r.sentFor === meta.expiresAt)),
        pro: meta?.plan === "pro",
        published: Boolean(meta?.plan),
        deleteOn: meta && !meta.plan ? draftDeleteDate(meta).toISOString() : null,
        picks,
      };
    }),
  );

  const counts: Record<string, number> = {
    "": cards.length,
    haslo: cards.filter((c) => c.protected).length,
    otwarte: cards.filter((c) => !c.protected).length,
    puste: cards.filter((c) => c.count === 0).length,
  };

  const query = q.trim().toLowerCase();
  // pasek „Nowość: Lenslie Studio” – dla kont bez Studio, póki są wolne miejsca i fotograf go nie zamknął
  // (wersja angielska dopiero, gdy angielskie Studio będzie gotowe – STUDIO_EN_READY)
  const studioPromoLeft =
    !query && me && !studioAllowed(me) && (lang !== "en" || STUDIO_EN_READY)
      ? await getPromo(me.id)
          .then(async (p) => (p.closed ? 0 : await seatsLeft()))
          .catch(() => 0)
      : 0;
  const visible = cards.filter((c) => {
    if (filtr === "haslo" && !c.protected) return false;
    if (filtr === "otwarte" && c.protected) return false;
    if (filtr === "puste" && c.count > 0) return false;
    if (query && !c.title.toLowerCase().includes(query) && !c.id.includes(query) && !(c.note ?? "").toLowerCase().includes(query)) return false;
    return true;
  });

  const linkFor = (key: string) => {
    const p = new URLSearchParams();
    if (key) p.set("filtr", key);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/panel?${s}` : "/panel";
  };

  return (
    <div className="app-body">
      <aside className="app-side">
        <CreateGallery label={t("Nowa galeria", "New gallery")} className="btn btn-wide" autoOpen />
        <nav aria-label={t("Filtry galerii", "Gallery filters")}>
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={linkFor(f.key)}
              className={filtr === f.key ? "side-link active" : "side-link"}
              aria-current={filtr === f.key ? "page" : undefined}
            >
              <span>{f.label}</span>
              <span className="side-count">{counts[f.key]}</span>
            </Link>
          ))}
        </nav>
        <nav aria-label={t("Narzędzia", "Tools")} className="side-tools">
          <Link href="/panel/pro" className="side-link">
            <span>Lenslie Pro</span>
            <span className="side-count">{proOn ? t("aktywny", "active") : cur ? `from ${proFromLabel(cur)}` : t("od 59 zł", "from PLN 59")}</span>
          </Link>
          <Link href="/panel/strona" className="side-link">
            <span>{t("Moja strona", "My website")}</span>
          </Link>
          <Link href="/panel/znajdz-siebie" className="side-link">
            <span>{t("Znajdź siebie", "Find me")}</span>
          </Link>
          <Link href="/panel/przypomnienia" className="side-link">
            <span>{t("Przypomnienie dla klienta", "Client reminder")}</span>
          </Link>
          {showAlbum && (
            <Link href="/panel/albumy" className="side-link">
              <span>{t("Projektor albumów", "Album designer")}</span>
            </Link>
          )}
          <Link href="/panel/goscie" className="side-link">
            <span>{t("Zdjęcia od gości", "Guest uploads")}</span>
          </Link>
          {showLr && (
            <Link href="/panel/lightroom" className="side-link">
              <span>{t("Wtyczka Lightroom", "Lightroom plug-in")}</span>
            </Link>
          )}
          <Link href="/panel/rezerwacje" className="side-link">
            <span>{t("Rezerwacje sesji", "Session bookings")}</span>
          </Link>
          <Link href="/panel/goscie/oferta" className="side-link">
            <span>{t("Kody QR na stoły", "QR codes for tables")}</span>
            <span className="side-count">{addonLabel("guests", 99, lang, cur)}</span>
          </Link>
          <InstallApp />
        </nav>
        <SideLogout />
      </aside>

      <main className="app-main">
        {!query && me && readPanelNotices(me.user_metadata).map((n) => (
          <GiftNotice key={n.at} id={n.at} title={n.title} text={n.text} lang={lang === "en" ? "en" : "pl"} />
        ))}
        {studioPromoLeft > 0 && <StudioPromo left={studioPromoLeft} lang={lang === "en" ? "en" : "pl"} />}
        {leadsPromo && <LeadsPromo />}
        {!query && me && !studioPromoLeft && (await getUserPush(me.id).then((p) => !p.nudged && p.subs.length === 0).catch(() => false)) && <PushNudge lang={lang === "en" ? "en" : "pl"} />}
        {!query && me && (me.user_metadata as { marketing?: unknown } | undefined)?.marketing === undefined && <NewsAsk lang={lang === "en" ? "en" : "pl"} />}
        {query && (
          <div className="app-head">
            <p className="search-note">{t("Wyniki dla", "Results for")} „{q.trim()}”</p>
            <Link href={linkFor(filtr)} className="link-quiet">{t("Wyczyść wyszukiwanie", "Clear search")}</Link>
          </div>
        )}

        {cards.length === 0 ? (
          <div className="empty-state">
            <p>{t("Nie masz jeszcze żadnej galerii.", "You don’t have any galleries yet.")}</p>
            <CreateGallery label={t("Utwórz pierwszą galerię", "Create your first gallery")} className="btn" />
            <div style={{ marginTop: 18 }}>
              <PanelVideo pair={{ pl: "pl1", en: "en1" }} lang={lang === "en" ? "en" : "pl"} />
            </div>
          </div>
        ) : visible.length === 0 ? (
          <p className="notice-left">{t("Brak galerii pasujących do wybranych filtrów.", "No galleries match the selected filters.")}</p>
        ) : (
          <ul className="card-grid">
            {visible.map((c) => (
              <li key={c.id} className={c.planName ? "g-card" : "g-card is-draft"}>
                <Link href={`/panel/galeria/${c.id}`} className="g-cover">
                  {c.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.coverUrl} alt="" loading="lazy" />
                  ) : (
                    <span className="g-cover-empty">{t("Brak zdjęć", "No photos")}</span>
                  )}
                  {!c.planName ? (
                    <span className="g-badge g-badge-draft">{t("Wersja robocza", "Draft")}</span>
                  ) : c.expired ? (
                    <span className="g-badge g-badge-exp">{t("Wygasła", "Expired")}</span>
                  ) : (
                    c.protected && <span className="g-badge">{t("Hasło", "Password")}</span>
                  )}
                  {c.picks && (
                    <span className={`g-pick-badge${c.picks.order === "new" || c.picks.order === "paid" ? " hot" : ""}`}>
                      {c.picks.order === "new" ? t("Zamówienie", "Order") : c.picks.order === "paid" ? t("Opłacone", "Paid") : c.picks.order === "delivered" ? t("Udostępnione", "Delivered") : t("Wybór klienta", "Client picks")}
                    </span>
                  )}
                </Link>
                <div className="g-info">
                  <Link href={`/panel/galeria/${c.id}`} className="g-title">
                    {c.title}
                  </Link>
                  <p className="g-meta">
                    {photosLabel(c.count)}
                    {c.planName ? ` · ${c.planName}` : ` · ${t("nieopublikowana", "unpublished")}`}
                    <br />
                    {c.planName && c.expiresAt
                      ? `${c.expired ? t("Wygasła", "Expired") : t("Dostęp do", "Available until")} ${dateFmt.format(new Date(c.expiresAt))}`
                      : `${t("Utworzona", "Created")} ${dateFmt.format(new Date(c.created_at))}`}
                  </p>
                  {!c.planName && c.deleteOn && (
                    <Link href={`/panel/galeria/${c.id}`} className="g-draft-del">
                      <span aria-hidden="true" />
                      {t(`Opublikuj do ${dateFmt.format(new Date(c.deleteOn))} – potem usuniemy galerię`, `Publish by ${dateFmt.format(new Date(c.deleteOn))} – after that we delete it`)}
                    </Link>
                  )}
                  {c.picks && (
                    <Link href={`/panel/galeria/${c.id}?tab=wybory`} className={`g-picks${c.picks.order === "new" || c.picks.order === "paid" ? " hot" : ""}`}>
                      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="currentColor" />
                      </svg>
                      <span>
                        {c.picks.order === "new"
                          ? t("Nowe zamówienie od klienta", "New client order")
                          : c.picks.order === "paid"
                            ? t("Zamówienie opłacone – udostępnij zdjęcia", "Order paid – deliver the photos")
                            : c.picks.order === "delivered"
                              ? t("Zdjęcia udostępnione klientowi", "Photos delivered")
                              : c.picks.clients === 1
                                ? t(`Klient wybrał ${photosLabel(c.picks.photos)}`, `Client picked ${photosLabel(c.picks.photos)}`)
                                : t(`${c.picks.clients} osoby wybrały zdjęcia`, `${c.picks.clients} people picked photos`)}
                      </span>
                      <b aria-hidden="true">›</b>
                    </Link>
                  )}
                  {c.note && (
                    <Link href={`/panel/galeria/${c.id}?tab=notatka`} className="g-note" title={c.note}>
                      <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                        <path d="M4 20h4L19 9l-4-4L4 16v4Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                      </svg>
                      <span>{c.note}</span>
                    </Link>
                  )}
                  <div className="g-foot">
                    <a href={`/galeria/${c.id}`} className="g-action" target="_blank" rel="noreferrer">
                      {t("Podgląd dla klienta", "Client preview")}
                    </a>
                    {c.views !== null && (
                      <Link href={`/panel/galeria/${c.id}?tab=statystyki`} className="g-views" title={t("Wyświetlenia galerii", "Gallery views")}>
                        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
                          <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
                        </svg>
                        {viewsLabel(c.views)}
                      </Link>
                    )}
                  </div>
                  {c.published && !c.expired && <GalleryNudge id={c.id} email={c.clientEmail} expiresAt={c.pro ? null : c.expiresAt} sent={c.reminderSent} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

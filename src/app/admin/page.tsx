import { adminClient, isAdminEmail } from "@/lib/supabase/admin";
import { listProSubs, proActive, proInGrace, proGraceEnd, proTier, proName } from "@/lib/pro";
import { getSignupSource, sourceDetail, type SignupSource } from "@/lib/signup-source";
import { speedKeys, speedFrom, grade, fmtMs } from "@/lib/speed";
import { visitCounts, sourceKind, emptyCounts, addTo, SEGMENTS, getFunnelStart, type Counts } from "@/lib/funnel";
import { listObjects, listPrefixes } from "@/lib/photos";
import { unstable_cache } from "next/cache";
import { getMeta, isExpired, type GalleryMeta } from "@/lib/galleries";
import { getPlan, formatBytes } from "@/lib/plans";
import { videoCost, galleryVideoBytes, USD_PLN, R2_GB_MONTH, STREAM_MIN_MONTH, STREAM_MIN_VIEW } from "@/lib/videos";
import { getStreamStats, minutesViewedSince } from "@/lib/stream-stats";
import { FIXED_COSTS, fixedCostFor } from "@/lib/platform-costs";

// Szacowany zysk na galerii (zł): cena pakietu minus prowizja płatności i koszty magazynu oraz podglądu filmów
// przez okres pakietu. Bez przedłużeń i dopłat za zmianę pakietu; koszt filmów zakłada ok. 30 pełnych obejrzeń.
const PAY_FEE = 0.02; // prowizja Przelewy24 (szacunek)
function galleryProfit(m: GalleryMeta | null, bytes: number, paid?: number) {
  const plan = getPlan(m?.plan);
  if (!m || !plan || !m.period) return null;
  // tylko faktycznie zapłacone (pakiet z przedłużeniami + dodatki); bez wpłaty zostają same koszty
  const revenue = paid ?? 0;
  const months = m.period;
  const vids = (m.videos ?? []).filter((v) => v.status !== "error");
  const photoBytes = Math.max(0, bytes - galleryVideoBytes(m.videos));
  const photos = (photoBytes / 1e9) * R2_GB_MONTH * months * USD_PLN;
  const videos = vids.reduce((s, v) => s + videoCost(v.size, v.duration, months), 0);
  const cost = revenue * PAY_FEE + photos + videos;
  return { revenue, cost, profit: revenue - cost };
}
const zlx = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;
import ConfirmButton from "./ConfirmButton";
import RowToggle from "./RowToggle";
import AdminPush from "./AdminPush";
import BroadcastForm from "./BroadcastForm";
import { pushDevices } from "@/lib/admin-push";
import { listOrders } from "@/lib/p24";
import { getWallet, type WalletEntry } from "@/lib/wallet";
import { getReminders } from "@/lib/reminders";
import { getAlbumSub, albumActive, ALBUM_PRICES } from "@/lib/albums";
import { listTokens } from "@/lib/lr";
import { listPrintOrders, zipDownloadUrl } from "@/lib/print";
import { listPhotoPrintOrders, PAPER_LABEL } from "@/lib/photo-prints";
import PhotoPrintZip from "./PhotoPrintZip";
import MailingForm from "./MailingForm";
import InvoiceCard from "./InvoiceCard";
import { getSeats, usedSeats, STUDIO_SEATS, lastSeen } from "@/lib/studio-seats";
import { listFeedback } from "@/lib/studio-feedback";
import { promoStats } from "@/lib/studio-promo";
import { listClientSummaries } from "@/lib/studio";
import { groupInvoices, orderAmount, nextInvoiceDay } from "@/lib/invoice-groups";

export const dynamic = "force-dynamic";

const dateFmt = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" });
const fmtDate = (d?: string | null) => (d ? dateFmt.format(new Date(d)) : "–");
const GB = 1e9;

type G = { id: string; title: string; owner_id: string | null; created_at: string };

const MAIL: Record<string, string> = {
  wyslany: "Testowy e-mail został wysłany. Sprawdź skrzynkę (także folder Spam).",
  "brak-klucza": "Brak zmiennej RESEND_API_KEY w Vercelu (albo nie zrobiono Redeploy).",
  blad: "Resend odrzucił wysyłkę. Sprawdź, czy klucz ma dostęp do domeny lenslie.com i czy domena jest zweryfikowana.",
};

// Zajęte miejsce galerii – liczone z magazynu najwyżej raz na 10 minut (przegląd wszystkich plików jest ciężki)
const storageUsage = unstable_cache(
  async (ids: string[]): Promise<[string, number][]> =>
    Promise.all(ids.map(async (id) => [id, (await listObjects(`galleries/${id}/`).catch(() => [])).reduce((a, o) => a + o.size, 0)] as [string, number])),
  ["admin-storage-usage-v1"],
  { revalidate: 600 },
);

export default async function Admin({ searchParams }: { searchParams: Promise<{ mail?: string; reset?: string; usuniete?: string; gratis?: string; faktura?: string; ogloszenie?: string; wiadomosc?: string }> }) {
  const { mail, reset, usuniete, gratis, faktura, ogloszenie, wiadomosc } = await searchParams;
  const FAKTURA: Record<string, string> = {
    wyslana: "Faktura wysłana mailem do fotografa i oznaczona jako wystawiona.",
    plik: "Wybierz plik PDF (maks. 5 MB).",
    blad: "Nie udało się wysłać maila – spróbuj ponownie za chwilę.",
    brak: "Nie znaleziono płatności.",
  };
  const db = adminClient();
  if (!db) {
    return (
      <main className="app-main admin">
        <p className="warn-inline">Dodaj w Vercelu zmienną SUPABASE_SECRET_KEY, aby zobaczyć dane.</p>
      </main>
    );
  }

  // Lejek: „licz od nowa” (data startu ustawiana przyciskiem w panelu)
  const [funnelStart, pushDevs] = await Promise.all([getFunnelStart().catch(() => null), pushDevices().catch(() => [])]);
  // Etap 1: wszystko, co niezależne – równolegle
  const [usersRes, galleriesRes, profilesRes, galleryDirs, videoObjects, allOrders, printOrders, proSubsRaw, funnelVisits, speedAll] = await Promise.all([
    db.auth.admin.listUsers({ perPage: 1000 }),
    db.from("galleries").select("id, title, owner_id, created_at").order("created_at", { ascending: false }),
    db.from("profiles").select("id, studio_name"),
    listPrefixes("galleries/").catch(() => [] as string[]),
    listObjects("videos/").catch(() => []),
    listOrders(5000).catch(() => []),
    listPrintOrders().catch(() => []),
    listProSubs().catch(() => []),
    visitCounts(30, funnelStart).catch(() => null),
    speedKeys().catch(() => [] as string[]),
  ]);
  // Szybkość stron: ostatnie 7 dni i tydzień wcześniej (do porównania)
  const speedNow = speedFrom(speedAll, 7, 0);
  const speedPrev = speedFrom(speedAll, 14, 7);
  const users = usersRes.data?.users ?? [];
  const galleries = (galleriesRes.data ?? []) as G[];

  // Etap 2: pliki każdej galerii, opisy galerii i dane fotografów – też równolegle
  // (pliki listujemy osobno dla każdej galerii naraz zamiast całego magazynu po kolei)
  const galleryIds = [...new Set([...galleries.map((g) => g.id), ...galleryDirs.map((d) => d.split("/")[1]).filter(Boolean)])];
  const ownerIds = [...new Set(galleries.map((g) => g.owner_id).filter((x): x is string => Boolean(x)))];
  const [objectLists, metaList, addons, sourceList, walletList] = await Promise.all([
    storageUsage(galleryIds),
    Promise.all(galleries.map(async (g) => [g.id, await getMeta(g.id).catch(() => null)] as const)),
    Promise.all(
      users.map(async (u) => {
        const [sub, tokens] = await Promise.all([getAlbumSub(u.id).catch(() => ({})), listTokens(u.id).catch(() => [])]);
        return { id: u.id, email: u.email ?? "", sub: sub as { paidUntil?: string; freeGallery?: string }, lr: tokens.length, lrLast: tokens[0]?.createdAt ?? null };
      }),
    ),
    Promise.all(users.map(async (u): Promise<[string, SignupSource | null]> => [u.id, await getSignupSource(u.id).catch(() => null)])),
    Promise.all(ownerIds.map(async (uid) => [uid, (await getWallet(uid).catch(() => ({ history: [] as WalletEntry[] }))).history] as const)),
  ]);

  const orders = allOrders.slice(0, 200);
  const paidOrders = orders.filter((o) => o.status === "paid").slice(0, 100);
  const invoiceTodo = allOrders.filter((o) => o.status === "paid" && o.invoice && !o.invoiceIssued);
  const pendingOrders = orders.filter((o) => o.status !== "paid" && Date.now() - new Date(o.createdAt).getTime() < 7 * 24 * 3600 * 1000);
  // Skąd przyszli fotografowie (zapisywane przy rejestracji od 29.10.2026)
  const sources = new Map<string, SignupSource | null>(sourceList);
  const recent = Date.now() - 30 * 24 * 3600 * 1000;
  const sourceStats = new Map<string, { all: number; month: number }>();
  for (const u of users) {
    const s = sources.get(u.id);
    if (!s) continue;
    const row = sourceStats.get(s.label) ?? { all: 0, month: 0 };
    row.all += 1;
    if (new Date(u.created_at).getTime() >= recent) row.month += 1;
    sourceStats.set(s.label, row);
  }
  const sourceRows = [...sourceStats.entries()].sort((a, b) => b[1].all - a[1].all);

  // Abonamenty Pro
  const proSubs = [...proSubsRaw].sort((a, b) => b.paidUntil.localeCompare(a.paidUntil));
  const proActiveSubs = proSubs.filter((s) => proActive(s));
  const proMrr = proActiveSubs.reduce((sum, s) => {
    const tier = proTier(s.tier);
    return sum + (tier ? (s.months === 12 ? tier.yearly / 12 : tier.monthly) : 0);
  }, 0);
  // zamówienia odbitek i linki do ZIP-ów albumów – równolegle
  const [photoPrints, printLinkList] = await Promise.all([
    listPhotoPrintOrders().catch(() => []),
    Promise.all(printOrders.map(async (o) => [o.id, await zipDownloadUrl(o.id).catch(() => "")] as const)),
  ]);
  const printLinks = new Map(printLinkList);
  const albumPaid = addons.filter((a) => albumActive(a.sub)).length;
  const albumFree = addons.filter((a) => a.sub.freeGallery).length;
  const lrUsers = addons.filter((a) => a.lr > 0).length;
  const studios = new Map(((profilesRes.data ?? []) as { id: string; studio_name: string | null }[]).map((p) => [p.id, p.studio_name]));
  const emails = new Map(users.map((u) => [u.id, u.email ?? ""]));

  // Zajęte miejsce każdej galerii w jednym przejściu po magazynie (zdjęcia + filmy)
  const usage = new Map<string, number>();
  for (const [gid, bytes] of objectLists) usage.set(gid, (usage.get(gid) ?? 0) + bytes);
  for (const o of videoObjects) {
    const gid = o.key.split("/")[1];
    usage.set(gid, (usage.get(gid) ?? 0) + o.size);
  }
  const totalBytes = [...usage.values()].reduce((a, b) => a + b, 0);
  const reminders = await getReminders(totalBytes).catch(() => []);
  const metas = new Map<string, GalleryMeta | null>(metaList);
  const orphans = [...usage.keys()].filter((gid) => !galleries.some((g) => g.id === gid));

  // ===== Lejek: od wejścia na stronę do pierwszej płatności (ostatnie 30 dni) =====
  const funnelFrom = Math.max(Date.now() - 30 * 24 * 3600 * 1000, funnelStart ? new Date(funnelStart).getTime() : 0);
  const newUsers = users.filter((u) => new Date(u.created_at).getTime() >= funnelFrom && !isAdminEmail(u.email));
  const ownGalleries = new Map<string, G[]>();
  for (const g of galleries) if (g.owner_id) ownGalleries.set(g.owner_id, [...(ownGalleries.get(g.owner_id) ?? []), g]);
  const payers = new Set(allOrders.filter((o) => o.status === "paid" && !o.byClient && o.amount > 0).map((o) => o.ownerId));
  const accStages: { label: string; test: (uid: string, confirmed: boolean) => boolean }[] = [
    { label: "Założyli konto", test: () => true },
    { label: "Potwierdzili e-mail", test: (_u, c) => c },
    { label: "Utworzyli galerię", test: (uid) => (ownGalleries.get(uid) ?? []).length > 0 },
    { label: "Wgrali zdjęcia lub film", test: (uid) => (ownGalleries.get(uid) ?? []).some((g) => (usage.get(g.id) ?? 0) > 0) },
    { label: "Opublikowali galerię", test: (uid) => (ownGalleries.get(uid) ?? []).some((g) => Boolean(metas.get(g.id)?.plan)) },
    { label: "Zapłacili (Przelewy24)", test: (uid) => payers.has(uid) },
  ];
  const accCounts: Counts[] = accStages.map(() => emptyCounts());
  for (const u of newUsers) {
    const s = sources.get(u.id);
    const src = sourceKind(s?.label, s ?? undefined);
    accStages.forEach((st, i) => {
      if (st.test(u.id, Boolean(u.email_confirmed_at))) addTo(accCounts[i], src, s?.d);
    });
  }
  const funnelRows: { label: string; c: Counts; note?: string }[] = [
    ...(funnelVisits
      ? [
          { label: "Weszli na stronę", c: funnelVisits.counts.visit },
          { label: "Obejrzeli cennik lub funkcje", c: funnelVisits.counts.pricing },
          { label: "Otworzyli rejestrację", c: funnelVisits.counts.signup },
        ]
      : []),
    ...accStages.map((st, i) => ({ label: st.label, c: accCounts[i] })),
  ];
  const funnelBase = funnelVisits?.counts.visit ?? emptyCounts();
  const pct = (n: number, base: number) => (base > 0 ? ` (${Math.round((n / base) * 100)}%)` : "");

  // Filmy: oglądanie (Cloudflare Stream) i koszty podglądu
  const allVideos = galleries.flatMap((g) => (metas.get(g.id)?.videos ?? []).map((v) => ({ g, v })));

  // ===== Koszty utrzymania platformy: bieżący tydzień, miesiąc i rok =====
  const nowD = new Date();
  const weekStart = new Date(Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), nowD.getUTCDate() - ((nowD.getUTCDay() + 6) % 7)));
  const monthStart = new Date(Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), 1));
  const firstGallery = galleries.reduce((min, g) => Math.min(min, new Date(g.created_at).getTime()), Date.now());
  // każdy okres liczony najwcześniej od startu Lenslie (dzień pierwszej galerii)
  const launch = new Date(new Date(firstGallery).toISOString().slice(0, 10)).getTime();
  const clip = (d: Date) => new Date(Math.max(d.getTime(), launch));
  const periods = [
    { key: "week", label: "Ten tydzień", start: clip(weekStart) },
    { key: "month", label: "Ten miesiąc", start: clip(monthStart) },
    { key: "year", label: `Rok ${nowD.getUTCFullYear()}`, start: clip(new Date(Date.UTC(nowD.getUTCFullYear(), 0, 1))) },
  ] as const;
  const daysOf = (start: Date) => Math.max(0, (nowD.getTime() - start.getTime()) / (24 * 3600 * 1000));
  const streamMinutesStored = allVideos.reduce((s, { v }) => s + (v.streamUid ? Math.max(1, Math.ceil(v.duration / 60)) : 0), 0);
  // statystyki Cloudflare Stream – wszystkie zapytania naraz
  const hasStream = allVideos.some(({ v }) => v.streamUid);
  const [streamStats, viewed] = hasStream
    ? await Promise.all([getStreamStats(), Promise.all(periods.map((p) => minutesViewedSince(p.start)))])
    : [null, periods.map(() => ({ ok: true as const, minutes: 0, from: new Date() }))];
  const paidIn = (start: Date) =>
    allOrders.filter((o) => o.status === "paid" && new Date(o.paidAt ?? o.createdAt).getTime() >= start.getTime()).reduce((s, o) => s + o.amount / 100, 0);
  const costRows: { name: string; note?: string; values: (number | null)[] }[] = [
    {
      name: "Magazyn plików (Cloudflare R2)",
      note: `${formatBytes(totalBytes)} · 0,015 USD za GB/mies. (pierwsze 10 GB gratis)`,
      values: periods.map((p) => (Math.max(0, totalBytes / 1e9 - 10) * R2_GB_MONTH * USD_PLN * daysOf(p.start)) / 30.44),
    },
    {
      name: "Podglądy filmów – przechowanie (Stream)",
      note: `${streamMinutesStored} min filmów · 5 USD za 1000 min/mies.`,
      values: periods.map((p) => (streamMinutesStored * STREAM_MIN_MONTH * USD_PLN * daysOf(p.start)) / 30.44),
    },
    {
      name: "Podglądy filmów – oglądanie (Stream)",
      note: "1 USD za 1000 obejrzanych minut (dane Cloudflare z max 90 dni)",
      values: viewed.map((v) => (v.ok ? v.minutes * STREAM_MIN_VIEW * USD_PLN : null)),
    },
    {
      name: "Prowizje płatności (Przelewy24)",
      note: "ok. 2% wpłat",
      values: periods.map((p) => paidIn(p.start) * PAY_FEE),
    },
    ...FIXED_COSTS.map((c) => ({ name: c.name, note: c.note, values: periods.map((p) => fixedCostFor(c, p.start, nowD, USD_PLN)) })),
  ];
  const costTotals = periods.map((_, i) => costRows.reduce((s, r) => s + (r.values[i] ?? 0), 0));
  const incomeTotals = periods.map((p) => paidIn(p.start));

  // Ile zapłacono za każdą galerię: płatności Przelewy24 (fotograf i klient przedłużający dostęp)
  // oraz zakupy z salda fotografa (opis kończy się nazwą galerii)
  // Podział: pakiet (publikacja, zmiana, przedłużenie), dodatki (motyw, Znajdź siebie, filmy…), wydruk albumu (osobno – ma własne koszty)
  type Paid = { total: number; plan: number; addons: number; print: number; byClient: number; wallet: number };
  const paidFor = new Map<string, Paid>();
  const addPaid = (gid: string, zl: number, cat: "plan" | "addons" | "print", how: "p24" | "client" | "wallet") => {
    const p = paidFor.get(gid) ?? { total: 0, plan: 0, addons: 0, print: 0, byClient: 0, wallet: 0 };
    p[cat] += zl;
    if (cat !== "print") p.total += zl;
    if (how === "client") p.byClient += zl;
    if (how === "wallet") p.wallet += zl;
    paidFor.set(gid, p);
  };
  for (const o of allOrders) {
    if (o.status !== "paid" || !o.galleryId) continue;
    const a = o.action as { action: string; product?: string };
    const cat = ["choose", "upgrade", "extend"].includes(a.action) ? "plan" : a.product === "print" || a.product === "photoprint" ? "print" : "addons";
    addPaid(o.galleryId, o.amount / 100, cat, o.byClient ? "client" : "p24");
  }
  const wallets = new Map<string, WalletEntry[]>(walletList);
  for (const g of galleries) {
    if (!g.owner_id) continue;
    for (const h of wallets.get(g.owner_id) ?? []) {
      if (h.type !== "spend" || !h.description.endsWith(` – ${g.title}`)) continue;
      const cat = (h.ref ?? "").startsWith("print-")
        ? "print"
        : /^(publikacja galerii|zmiana pakietu|przedłużenie dostępu)/.test(h.description)
          ? "plan"
          : "addons";
      addPaid(g.id, Math.abs(h.amount) / 100, cat, "wallet");
    }
  }

  const active = galleries.filter((g) => metas.get(g.id)?.plan && !isExpired(metas.get(g.id) ?? null)).length;
  const expired = galleries.filter((g) => isExpired(metas.get(g.id) ?? null)).length;
  const value = galleries.reduce((sum, g) => {
    const m = metas.get(g.id);
    const plan = getPlan(m?.plan);
    return sum + (plan && m?.period ? plan.prices[m.period] : 0);
  }, 0);
  const storageCostUsd = Math.max(0, totalBytes / GB - 10) * 0.015;

  // Statystyki sprzedaży: ostatnie 12 miesięcy
  const monthKey = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }).slice(0, 7);
  const months: { key: string; label: string; revenue: number; fee: number; count: number; topups: number; users: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    months.push({
      key: monthKey(d),
      label: d.toLocaleDateString("pl-PL", { month: "short", year: "2-digit" }),
      revenue: 0,
      fee: 0,
      count: 0,
      topups: 0,
      users: 0,
    });
  }
  const mIndex = new Map(months.map((m, i) => [m.key, i]));
  for (const o of allOrders) {
    if (o.status !== "paid" || !o.paidAt) continue;
    const i = mIndex.get(monthKey(new Date(o.paidAt)));
    if (i === undefined) continue;
    months[i].revenue += o.amount;
    months[i].fee += Math.round(o.amount * 0.0129 + 30);
    months[i].count += 1;
    if (o.action.action === "topup") months[i].topups += o.amount;
  }
  for (const u of users) {
    const i = mIndex.get(monthKey(new Date(u.created_at)));
    if (i !== undefined) months[i].users += 1;
  }
  const thisMonth = months[months.length - 1];
  // Limit zwolnienia z VAT (art. 113): przychód Lenslie od 1 stycznia
  const yearKey = monthKey(new Date()).slice(0, 4);
  const ytd = allOrders.reduce((s, o) => (o.status === "paid" && o.paidAt && monthKey(new Date(o.paidAt)).startsWith(yearKey) ? s + o.amount : s), 0);
  const VAT_LIMIT = 240_000_00;
  const ytdPct = Math.min(100, (ytd / VAT_LIMIT) * 100);
  const maxRev = Math.max(1, ...months.map((m) => m.revenue));
  const gr = (n: number) => `${(n / 100).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;

  const tiles = [
    { label: "Fotografowie", value: String(users.length) },
    { label: "Galerie (aktywne / wygasłe)", value: `${galleries.length} (${active} / ${expired})` },
    { label: "Zajęte miejsce", value: formatBytes(totalBytes) },
    { label: "Koszt R2 miesięcznie", value: `${storageCostUsd.toFixed(2)} USD` },
    { label: "Wartość pakietów (test)", value: `${value} zł` },
  ];

  const ordersTable = (list: typeof orders) => (
<div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Kwota</th>
                  <th>Za co</th>
                  <th>Konto</th>
                  <th>Faktura</th>
                </tr>
              </thead>
              <tbody>
                {list.map((o) => (
                  <tr key={o.sessionId}>
                    <td data-l="Data">{fmtDate(o.paidAt ?? o.createdAt)}</td>
                    <td data-l="Kwota">
                      {(o.amount / 100).toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł
                      {o.status !== "paid" && <span className="badge-soft">{o.status === "pending" ? "nieopłacona" : "błąd"}</span>}
                    </td>
                    <td data-l="Za co" className="wrap">{o.description.replace(/^Lenslie [–-] /, "")}</td>
                    <td data-l="Konto">{o.email}</td>
                    <td data-l="Faktura" className="wrap">
                      {o.status !== "paid" ? (
                        "–"
                      ) : o.invoice ? (
                        <div className="inv-cell">
                          <span>
                            {o.invoice.company}, {o.invoice.country ? `${o.invoice.country} VAT ${o.invoice.nip || "–"}` : `NIP ${o.invoice.nip}`}
                            <br />
                            {o.invoice.street}, {o.invoice.postcode} {o.invoice.city}
                          </span>
                          <form method="post" action="/api/admin/invoice">
                            <input type="hidden" name="sid" value={o.sessionId} />
                            <input type="hidden" name="issued" value={o.invoiceIssued ? "0" : "1"} />
                            <button type="submit" className={o.invoiceIssued ? "inv-btn done" : "inv-btn"}>
                              {o.invoiceIssued ? "✓ Wystawiona" : "Oznacz jako wystawioną"}
                            </button>
                          </form>
                        </div>
                      ) : (
                        <span className="hint-inline">nie chce</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
  );

  return (
    <main className="app-main admin">
      <div className="admin-head">
        <h1>Przegląd</h1>
        <div className="admin-actions">
          <form method="post" action="/api/admin/test-email">
            <button type="submit" className="btn btn-ghost btn-small">Wyślij testowy mail</button>
          </form>
          <form method="post" action="/api/admin/test-reset">
            <button type="submit" className="btn btn-ghost btn-small">Test maila resetu hasła</button>
          </form>
        </div>
      </div>
      {mail && MAIL[mail] && <p className={mail === "wyslany" ? "success-box" : "warn-inline"}>{MAIL[mail]}</p>}
      {usuniete && <p className="success-box">{usuniete}</p>}
      {faktura && FAKTURA[faktura] && <p className={faktura === "wyslana" ? "success-box" : "warn-inline"}>{FAKTURA[faktura]}</p>}
      {reset && <p className={reset.startsWith("OK") ? "success-box" : "warn-inline"}>Reset hasła: {reset}</p>}
      <div className="stat-tiles admin-tiles">
        {tiles.map((t) => (
          <div key={t.label} className="stat-tile">
            <p className="stat-value">{t.value}</p>
            <p className="stat-label">{t.label}</p>
          </div>
        ))}
      </div>

      <RowToggle />
      <details className="settings-card admin-sec" id="powiadomienia">
        <summary>
          <h2>Powiadomienia na telefonie</h2>
        </summary>
        <AdminPush devices={pushDevs.length} />
      </details>
      {reminders.length > 0 && (
        <details className="settings-card admin-sec reminders" open>
          <summary>
            <h2>Do zrobienia</h2>
          </summary>
          <ul>
            {reminders.map((r) => (
              <li key={r.id} className={`rem rem-${r.level}`}>
                <span className="rem-tag">{r.level}</span>
                <div>
                  <strong>{r.title}</strong>
                  <p>{r.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="hint-inline">Te same przypomnienia przychodzą raz w tygodniu mailem.</p>
        </details>
      )}

      <details className="settings-card admin-sec" id="faktury" open={invoiceTodo.length > 0}>
        <summary>
          <h2>Faktury do wystawienia ({invoiceTodo.length})</h2>
        </summary>
        {invoiceTodo.length === 0 ? (
          <p className="hint-inline">Wszystkie prośby o fakturę są oznaczone jako wystawione. Starsze znajdziesz w sekcji Płatności.</p>
        ) : (
          <>
            <p className="hint-inline">
              Wystaw fakturę w Taxxo (bez VAT, zwolnienie z art. 113 ust. 1) – dane skopiujesz przyciskami „kopiuj”. Potem pobierz PDF i wyślij go tutaj:
              fotograf dostanie elegancki mail od Lenslie z fakturą w załączniku.
            </p>
            <p className="hint-inline">
              Kilka płatności tego samego fotografa łączymy w jedną fakturę zbiorczą – wystawiasz je raz w miesiącu, 20. dnia (najbliżej:{" "}
              {nextInvoiceDay().toLocaleDateString("pl-PL", { day: "numeric", month: "long" })}). Tego dnia przyjdzie przypomnienie.
            </p>
            <div className="inv-cards">
              {groupInvoices(invoiceTodo).map((g) =>
                g.orders.length > 1 ? (
                  <InvoiceCard
                    key={g.key}
                    sid={g.orders.map((o) => o.sessionId).join(",")}
                    date={`${fmtDate(g.orders[0].paidAt ?? g.orders[0].createdAt)} – ${fmtDate(g.orders[g.orders.length - 1].paidAt ?? g.orders[g.orders.length - 1].createdAt)}`}
                    amount={g.total}
                    what={`Faktura zbiorcza · ${g.orders.length} płatności`}
                    items={g.orders.map((o) => ({ date: fmtDate(o.paidAt ?? o.createdAt), what: o.description.replace(/^Lenslie [–-] /, ""), amount: orderAmount(o) }))}
                    email={g.email}
                    company={g.company}
                    taxId={g.taxId}
                    address={g.address}
                  />
                ) : (
                  <InvoiceCard
                    key={g.key}
                    sid={g.orders[0].sessionId}
                    date={fmtDate(g.orders[0].paidAt ?? g.orders[0].createdAt)}
                    amount={orderAmount(g.orders[0])}
                    what={g.orders[0].description.replace(/^Lenslie [–-] /, "")}
                    email={g.email}
                    company={g.company}
                    taxId={g.taxId}
                    address={g.address}
                    sentAt={g.orders[0].invoiceSentAt ? fmtDate(g.orders[0].invoiceSentAt) : undefined}
                  />
                ),
              )}
            </div>
          </>
        )}
      </details>

      {await (async () => {
        const st = await getSeats().catch(() => ({ seats: [], waitlist: [] }));
        const fbAll = await listFeedback().catch(() => []);
        const rows = (
          await Promise.all(
            [...st.seats].reverse().map(async (x) => {
              const list = await listClientSummaries(x.uid).catch(() => []);
              const last = list.reduce((m, c) => (c.updatedAt > m ? c.updatedAt : m), "");
              return { ...x, clients: list.length, signed: list.filter((c) => c.status === "signed").length, msgs: fbAll.filter((f) => f.uid === x.uid).length, last, seen: await lastSeen(x.uid).catch(() => "") };
            }),
          )
        ).sort((a, b) => b.msgs * 3 + b.clients - (a.msgs * 3 + a.clients));
        const active = rows.filter((r) => r.clients > 0).length;
        const ps = await promoStats().catch(() => null);
        return (
          <details className="settings-card admin-sec" id="studio-beta" open>
            <summary>
              <h2>
                Lenslie Studio – darmowe miejsca ({usedSeats(st)}/{STUDIO_SEATS})
              </h2>
            </summary>
            <p className="hint-inline">
              Zajęte: {usedSeats(st)} z {STUDIO_SEATS} (w tym {usedSeats(st) - st.seats.length} z urzędu: administrator i testerzy) · korzysta (min. 1 klient): {active} · lista oczekujących: {st.waitlist.length}.
            </p>
            {ps && (
              <p className="hint-inline">
                Pasek „Nowość” w panelu (od {fmtDate(ps.since)}): zobaczyło <b>{ps.views}</b> · kliknęło <b>{ps.clicks}</b>
                {ps.views ? ` (${Math.round((ps.clicks / ps.views) * 100)}%)` : ""} · zamknęło {ps.closes} · zajęło miejsce z paska <b>{ps.claimsBanner}</b>, inną drogą {ps.claimsOther}.
              </p>
            )}
            {rows.length > 0 && (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Fotograf (najbardziej aktywni na górze)</th>
                    <th>Od</th>
                    <th>Klienci</th>
                    <th>Podpisane umowy</th>
                    <th>Wiadomości „czego brakuje”</th>
                    <th>Ostatnie wejście</th>
                    <th>Ostatnia zmiana u klienta</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.uid}>
                      <td>
                        {r.email}
                        {r.warnedAt && !r.clients ? " · ostrzeżony (miejsce wróci do puli)" : ""}
                      </td>
                      <td>{fmtDate(r.at)}</td>
                      <td>{r.clients}</td>
                      <td>{r.signed}</td>
                      <td>{r.msgs}</td>
                      <td>{r.seen ? fmtDate(r.seen) : "–"}</td>
                      <td>{r.last ? fmtDate(r.last) : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {st.waitlist.length > 0 && <p className="hint-inline">Oczekujący: {st.waitlist.map((w) => w.email).join(", ")}</p>}
            {await Promise.resolve(fbAll)
              .then((fb) =>
                fb.length ? (
                  <div className="sfb-admin" id="studio-opinie">
                    <h3>Czego brakuje w Studio – wiadomości ({fb.length})</h3>
                    {fb.slice(0, 50).map((f) => (
                      <blockquote key={f.at + f.uid}>
                        <p>{f.text}</p>
                        <cite>
                          {f.email} · {fmtDate(f.at)}
                        </cite>
                      </blockquote>
                    ))}
                  </div>
                ) : null,
              )}
          </details>
        );
      })()}

      {await (async () => {
        const db = adminClient();
        const { studioAllowed } = await import("@/lib/studio");
        const users = db ? ((await db.auth.admin.listUsers({ perPage: 1000 })).data?.users ?? []).filter((u) => u.email && !isAdminEmail(u.email)) : [];
        const { GetObjectCommand } = await import("@aws-sdk/client-s3");
        const { r2, BUCKET } = await import("@/lib/r2");
        const log = (await r2
          .send(new GetObjectCommand({ Bucket: BUCKET, Key: "admin/broadcasts.json" }))
          .then(async (r) => JSON.parse((await r.Body?.transformToString()) ?? "[]"))
          .catch(() => [])) as { at: string; title: string; target: string; people: number; phones: number }[];
        const w = wiadomosc ?? "";
        const msg = w.startsWith("ok-") ? `✓ Wysłane: ${w.split("-")[1]} fotografów (na telefon: ${w.split("-")[2]}).` : w === "nikt" ? "Nie znaleziono żadnego fotografa o podanych adresach." : w ? "Uzupełnij tytuł i sprawdź link." : "";
        return (
          <details className="settings-card admin-sec" id="wiadomosc" open={Boolean(w)}>
            <summary>
              <h2>Wiadomość push do fotografów</h2>
            </summary>
            {msg && <p className="hint-inline"><b>{msg}</b></p>}
            <BroadcastForm all={users.length} studio={users.filter((u) => studioAllowed(u)).length} />
            {log.length > 0 && (
              <p className="hint-inline" style={{ marginTop: 14 }}>
                Ostatnie: {log.slice(0, 6).map((l) => `„${l.title}” → ${l.target}, ${l.people} os. (telefon: ${l.phones}), ${fmtDate(l.at)}`).join(" · ")}
              </p>
            )}
          </details>
        );
      })()}

      {await (async () => {
        const { getLedger, ledgerStats, listLeadIndex, listPros } = await import("@/lib/leads");
        const [g, idx, pros] = await Promise.all([getLedger(), listLeadIndex(), listPros()]);
        const s = ledgerStats(g);
        const zl0 = (gr: number) => `${Math.round(gr / 100).toLocaleString("pl-PL")} zł`;
        const req = g.payouts.filter((p) => p.status === "requested");
        return (
          <details className="settings-card admin-sec" id="polecenia" open>
            <summary>
              <h2>Polecenia – klienci na zajęte terminy {req.length > 0 ? `(wypłaty: ${req.length})` : ""}</h2>
            </summary>
            {await (async () => {
              const { announceRecipients, getAnnounce } = await import("@/lib/leads-promo");
              const [rcp, an] = await Promise.all([announceRecipients().catch(() => []), getAnnounce()]);
              return (
                <div className="settings-card" style={{ margin: "0 0 12px" }}>
                  <b>Ogłoszenie „Nowość: Polecenia” (push + mail, jednorazowo)</b>
                  {ogloszenie && <p className="hint-inline">✓ Wysłane: {ogloszenie.split("-")[0]} fotografów (maile: {ogloszenie.split("-")[1]}).</p>}
                  <p className="hint-inline">
                    {rcp.length ? (
                      <>
                        Nowi do wysłania: <b>{rcp.length}</b> (fotografowie ze Studio bez włączonych Poleceń, którzy jeszcze nie dostali ogłoszenia).
                      </>
                    ) : (
                      "Wszyscy fotografowie ze Studio dostali już ogłoszenie albo włączyli Polecenia. Nowi pojawią się tu sami."
                    )}
                    {an.sentAt ? ` Już wysłane: ${an.uids.length} os. (ostatnio ${fmtDate(an.sentAt)}).` : ""}
                  </p>
                  {rcp.length > 0 && (
                    <ul className="adm-rcp">
                      {rcp.map((r) => (
                        <li key={r.uid}>{r.email.replace("@", "\u200b@")}</li>
                      ))}
                    </ul>
                  )}
                  {rcp.length > 0 && (
                    <form method="post" action="/api/admin/leads-announce">
                      <ConfirmButton message={`Wysłać ogłoszenie Poleceń (push + mail) do ${rcp.length} nowych fotografów? Każdy dostanie je tylko raz.`}>Wyślij ogłoszenie do {rcp.length} fotografów</ConfirmButton>
                    </form>
                  )}
                </div>
              );
            })()}
            <p className="hint-inline">
              Fotografowie z włączonymi Poleceniami: <b>{pros.filter((p) => p.enabled).length}</b> · zgłoszenia klientów: <b>{idx.length}</b> (otwarte: {idx.filter((x) => !x.closed && !x.dealUid && x.date >= new Date().toISOString().slice(0, 10)).length}, z rozmową: {idx.filter((x) => x.takers.length).length}) · podpisane umowy: <b>{s.deals}</b>
            </p>
            <div className="adm-kpis">
              <div className="settings-card" style={{ margin: 0 }}>
                <b style={{ fontSize: 24 }}>{zl0(s.income)}</b>
                <p className="hint-inline">wpłaty od fotografów ({s.deals} × 250 zł)</p>
              </div>
              <div className="settings-card" style={{ margin: 0 }}>
                <b style={{ fontSize: 24 }}>{zl0(s.lenslie)}</b>
                <p className="hint-inline">zarobek Lenslie ({s.deals} × 50 zł)</p>
              </div>
              <div className="settings-card" style={{ margin: 0, borderColor: "#c9a06e" }}>
                <b style={{ fontSize: 24 }}>{zl0(s.owed)}</b>
                <p className="hint-inline">należy się fotografom – nie wydawaj (w tym prośby o wypłatę: {zl0(s.requested)})</p>
              </div>
              <div className="settings-card" style={{ margin: 0 }}>
                <b style={{ fontSize: 24 }}>{zl0(s.paidOut)}</b>
                <p className="hint-inline">wypłacone · przeniesione do salda: {zl0(s.moved)}</p>
              </div>
            </div>
            {req.length > 0 && (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Prośba o wypłatę</th>
                    <th>Kwota</th>
                    <th>Konto</th>
                    <th>Dane</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {req.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {p.email}
                        <br />
                        <small>{fmtDate(p.at)}</small>
                      </td>
                      <td>
                        <b>{zl0(p.amount)}</b>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{p.account}</td>
                      <td>
                        {p.company}
                        {p.kind === "firma" ? `, NIP ${p.nip} (faktura)` : " (rachunek, bez firmy)"}
                        <br />
                        <small>{p.address}</small>
                      </td>
                      <td>
                        <form method="post" action="/api/admin/leads">
                          <input type="hidden" name="payout" value={p.id} />
                          <button type="submit" className="btn btn-small">
                            ✓ Wypłacone
                          </button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {g.payouts.filter((p) => p.status === "paid").length > 0 && (
              <p className="hint-inline">
                Ostatnie wypłaty:{" "}
                {g.payouts
                  .filter((p) => p.status === "paid")
                  .slice(0, 8)
                  .map((p) => `${p.company} ${zl0(p.amount)} (${fmtDate(p.paidAt ?? p.at)})`)
                  .join(" · ")}
              </p>
            )}
          </details>
        );
      })()}

      <details className="settings-card admin-sec" id="lejek" open>
        <summary>
          <h2>Lejek sprzedaży (ostatnie 30 dni)</h2>
        </summary>
        <div className="table-wrap">
          <table className="admin-table keys">
            <thead>
              <tr>
                <th>Etap</th>
                <th>Wszyscy</th>
                <th>z reklamy Google</th>
                <th>z Facebooka</th>
                <th>z polecenia</th>
                <th>telefon</th>
                <th>komputer</th>
              </tr>
            </thead>
            <tbody>
              {funnelRows.map((r) => (
                <tr key={r.label}>
                  <td data-l="Etap">{r.label}</td>
                  {SEGMENTS.map((s) => (
                    <td key={s} className={s === "all" || s === "google" || s === "facebook" ? "key" : undefined} data-l={{ all: "Wszyscy", google: "Google", facebook: "Facebook", ref: "z polecenia", m: "telefon", d: "komputer" }[s]}>
                      {r.c[s]}
                      {pct(r.c[s], funnelBase[s])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint-inline">
          Wejścia, cennik i rejestracja: każdy etap liczony raz na wizytę, bez cookies i danych osobowych
          {funnelVisits?.since ? ` – liczone od ${fmtDate(funnelVisits.since)}` : " – liczenie zacznie się po pierwszej wizycie"}. Dalsze etapy: konta założone w
          ostatnich 30 dniach (bez kont administratora), źródło i urządzenie z chwili rejestracji – urządzenie zapisujemy od 4.11.2026. „Z polecenia” = wejście przez link polecający
          fotografa (?polecenie=…) albo konto założone z kodem polecenia. „Zapłacili” = co najmniej jedna płatność Przelewy24 (bez bonusu 20 zł). Procent = część osób, które weszły na stronę.
          {funnelStart ? ` Liczenie od nowa: od ${new Date(funnelStart).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", dateStyle: "short", timeStyle: "short" })} (starsze dane nie są pokazywane, ale nie zostały usunięte).` : ""}
        </p>
        <div className="slot-gen">
          <form method="post" action="/api/admin/funnel-reset">
            <ConfirmButton message="Zacząć liczyć lejek od nowa (od teraz)? Starsze dane nie zostaną usunięte, tylko przestaną być pokazywane.">
              Licz lejek od nowa (od teraz)
            </ConfirmButton>
          </form>
          {funnelStart && (
            <form method="post" action="/api/admin/funnel-reset">
              <button type="submit" name="clear" value="1" className="btn btn-small btn-ghost">Pokaż znowu wszystkie dane</button>
            </form>
          )}
        </div>
      </details>

      <details className="settings-card admin-sec" id="szybkosc">
        <summary>
          <h2>Szybkość stron (ostatnie 7 dni)</h2>
        </summary>
        {speedNow.length === 0 ? (
          <p className="hint-inline">Pomiary zbierają się od 4.11.2026 – pierwsze wyniki pojawią się po kilku wizytach.</p>
        ) : (
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Strona</th>
                  <th title="Pełne załadowanie przy pierwszym wejściu – 75% wizyt mieści się w tym czasie">Pierwsze wejście</th>
                  <th title="Kliknięcie linku lub zakładki do pokazania nowej strony">Przejście</th>
                  <th title="Czas odpowiedzi serwera (część pierwszego wejścia)">Serwer</th>
                  <th>Tydzień temu</th>
                  <th>Pomiary</th>
                </tr>
              </thead>
              <tbody>
                {speedNow.map((r) => {
                  const p = speedPrev.find((x) => x.group === r.group);
                  const cls = (g: string) => (g === "wolna" ? "is-expired" : undefined);
                  return (
                    <tr key={r.group}>
                      <td data-l="Strona">{r.label}</td>
                      <td data-l="Pierwsze wejście" className={cls(grade(r.load.p75, "load"))}>
                        {fmtMs(r.load.p75)} {r.load.n ? <small>· {grade(r.load.p75, "load")}</small> : null}
                      </td>
                      <td data-l="Przejście" className={cls(grade(r.nav.p75, "nav"))}>
                        {fmtMs(r.nav.p75)} {r.nav.n ? <small>· {grade(r.nav.p75, "nav")}</small> : null}
                      </td>
                      <td data-l="Serwer">{fmtMs(r.ttfb.p75)}</td>
                      <td data-l="Tydzień temu">
                        {p ? `${fmtMs(p.load.p75)} / ${fmtMs(p.nav.p75)}` : "–"}
                      </td>
                      <td data-l="Pomiary">{r.load.n + r.nav.n}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint-inline">
          Czasy u prawdziwych odwiedzających (fotografów i klientów), bez cookies i danych osobowych. Pokazujemy czas, w którym mieści się 75% wizyt.
          Ocena: pierwsze wejście dobre do 2,5 s, przejście do 1 s. Raport przychodzi też mailem raz w tygodniu.
        </p>
      </details>

      <details className="settings-card admin-sec" id="sprzedaz" open>
        <summary>
          <h2>Sprzedaż</h2>
        </summary>
        <div className="stat-tiles">
          <div className="stat-tile">
            <p className="stat-value">{gr(thisMonth.revenue)}</p>
            <p className="stat-label">Przychód w tym miesiącu (brutto)</p>
          </div>
          <div className="stat-tile">
            <p className="stat-value">{thisMonth.count}</p>
            <p className="stat-label">Płatności w tym miesiącu</p>
          </div>
          <div className="stat-tile">
            <p className="stat-value">{thisMonth.users}</p>
            <p className="stat-label">Nowi fotografowie w tym miesiącu</p>
          </div>
          <div className="stat-tile">
            <p className="stat-value">{gr(months.reduce((s, m) => s + m.revenue, 0))}</p>
            <p className="stat-label">Przychód z 12 miesięcy</p>
          </div>
        </div>
        <div className="vat-limit">
          <p>
            <strong>Limit zwolnienia z VAT {yearKey}:</strong> Lenslie {gr(ytd)} z 240 000 zł ({ytdPct.toLocaleString("pl-PL", { maximumFractionDigits: 1 })}%)
          </p>
          <div className="vat-bar"><span style={{ width: `${ytdPct}%` }} /></div>
          <p className="hint-inline">Liczy się sprzedaż całej firmy – dodaj zlecenia foto/wideo spoza Lenslie (sprawdź u księgowej).</p>
        </div>
        <div className="rev-chart" role="img" aria-label="Przychód miesiąc po miesiącu">
          {months.map((m) => (
            <div key={m.key} className="rev-col" title={`${m.label}: ${gr(m.revenue)}`}>
              <span className="rev-val">{m.revenue ? Math.round(m.revenue / 100) : ""}</span>
              <div className="rev-bar">
                <span style={{ height: `${(m.revenue / maxRev) * 100}%` }} />
              </div>
              <span className="rev-label">{m.label}</span>
            </div>
          ))}
        </div>
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Miesiąc</th>
                <th>Przychód brutto</th>
                <th>w tym doładowania</th>
                <th>Prowizja P24 (szac.)</th>
                <th>Płatności</th>
                <th>Nowi fotografowie</th>
              </tr>
            </thead>
            <tbody>
              {[...months].reverse().filter((m) => m.revenue || m.users).map((m) => (
                <tr key={m.key}>
                  <td data-l="Miesiąc">{m.label}</td>
                  <td data-l="Przychód brutto">{gr(m.revenue)}</td>
                  <td data-l="w tym doładowania">{gr(m.topups)}</td>
                  <td data-l="Prowizja P24 (szac.)">{gr(m.fee)}</td>
                  <td data-l="Płatności">{m.count}</td>
                  <td data-l="Nowi fotografowie">{m.users}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint-inline">
          Przychód to wpłaty przez Przelewy24 (publikacje, zmiany pakietu, doładowania). Zakupy z salda nie są liczone drugi raz.
        </p>
      </details>

      <details className="settings-card admin-sec" id="platnosci">
        <summary>
          <h2>Płatności</h2>
        </summary>
        {paidOrders.length === 0 ? <p className="hint-inline">Brak opłaconych płatności.</p> : ordersTable(paidOrders)}
        {pendingOrders.length > 0 && (
          <details className="pending-orders">
            <summary>Nieopłacone – przerwane płatności z ostatnich 7 dni ({pendingOrders.length})</summary>
            <p className="hint-inline">Ktoś zaczął płacić, ale nie dokończył albo bramka zwróciła błąd. Nic nie wpłynęło – to tylko podpowiedź, do kogo warto się odezwać.</p>
            {ordersTable(pendingOrders)}
          </details>
        )}
      </details>

      <details className="settings-card admin-sec" id="gratis">
        <summary>
          <h2>Gratis dla fotografa</h2>
        </summary>
        <p className="hint-inline">Dopisuje kwotę do salda konta – fotograf opłaca nią dowolny pakiet jednym kliknięciem („Zapłać z salda”).</p>
        {gratis && (
          <p className={gratis === "ok" ? "success-box" : "warn-inline"}>
            {gratis === "ok"
              ? "Gratis dopisany do salda."
              : gratis === "album"
                ? "Dostęp do albumów włączony – fotograf zobaczy w panelu powiadomienie o prezencie."
                : gratis === "notice"
                  ? "Powiadomienie zapisane – fotograf zobaczy je po wejściu do panelu."
              : gratis === "brak"
                ? "Nie ma konta z tym adresem e-mail."
                : "Sprawdź e-mail i kwotę."}
          </p>
        )}
        <form method="post" action="/api/admin/gift" className="slot-gen">
          <div>
            <label htmlFor="gift-email">E-mail fotografa</label>
            <input id="gift-email" name="email" type="email" required list="gift-users" />
            <datalist id="gift-users">
              {users.map((u) => (
                <option key={u.id} value={u.email ?? ""} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="gift-amount">Kwota</label>
            {/* dowolna kwota; podpowiedzi: 12 Mała, 18 Średnia, 25 Duża, 50 Mega na rok, 99 Zdjęcia od gości */}
            <input id="gift-amount" name="amount" type="text" inputMode="decimal" required placeholder="np. 25 albo 37,50" pattern="[0-9]+([.,][0-9]{1,2})?" list="gift-amounts" autoComplete="off" />
            <datalist id="gift-amounts">
              <option value="12">galeria Mała na rok</option>
              <option value="18">galeria Średnia na rok</option>
              <option value="25">galeria Duża na rok</option>
              <option value="50">galeria Mega na rok</option>
              <option value="99">Zdjęcia od gości</option>
            </datalist>
          </div>
          <div>
            <label htmlFor="gift-cur">Waluta salda</label>
            {/* konto w wersji angielskiej z kartą ma osobne saldo w €/US$/£ – złotówki tam nie widać */}
            <select id="gift-cur" name="cur" className="plain-select" defaultValue="">
              <option value="">zł (wersja polska)</option>
              <option value="usd">US$ (wersja angielska)</option>
              <option value="eur">€ (wersja angielska)</option>
              <option value="gbp">£ (wersja angielska)</option>
            </select>
          </div>
          <div>
            <label htmlFor="gift-note">Opis w historii salda</label>
            <input id="gift-note" name="note" defaultValue="Gratis od Lenslie" maxLength={80} />
          </div>
          <button type="submit" className="btn">Dodaj gratis</button>
        </form>
        <form method="post" action="/api/admin/gift" className="slot-gen" style={{ marginTop: 18 }}>
          <input type="hidden" name="kind" value="album" />
          <div>
            <label htmlFor="album-email">Dostęp do albumów – e-mail fotografa</label>
            <input id="album-email" name="email" type="email" required list="gift-users" />
          </div>
          <div>
            <label htmlFor="album-months">Na ile miesięcy</label>
            <input id="album-months" name="months" type="number" min={1} max={36} defaultValue={12} required />
          </div>
          <button type="submit" className="btn">Włącz albumy gratis</button>
        </form>
        <form method="post" action="/api/admin/gift" className="slot-gen" style={{ marginTop: 18 }}>
          <input type="hidden" name="kind" value="notice" />
          <div>
            <label htmlFor="notice-email">Powiadomienie w panelu – e-mail fotografa</label>
            <input id="notice-email" name="email" type="email" required list="gift-users" />
          </div>
          <div>
            <label htmlFor="notice-title">Tytuł</label>
            <input id="notice-title" name="title" required maxLength={80} defaultValue="Projektor albumów na rok – gratis" list="notice-titles" />
            <datalist id="notice-titles">
              <option value="Projektor albumów na rok – gratis" />
              <option value="Linki do Instagrama w galeriach – gratis" />
            </datalist>
          </div>
          <div style={{ flexBasis: "100%" }}>
            <label htmlFor="notice-text">Treść</label>
            <input id="notice-text" name="text" required maxLength={300} defaultValue="Dziękujemy, że jesteś z nami! Włączyliśmy Ci za darmo projektor albumów. Otwórz dowolną galerię i wejdź w zakładkę „Album”, żeby zaprojektować album dla klienta." />
          </div>
          <button type="submit" className="btn">Pokaż powiadomienie</button>
        </form>
      </details>

      <details className="settings-card admin-sec" id="albumy">
        <summary>
          <h2>Zamówienia wydruku albumów</h2>
        </summary>
        {printOrders.length === 0 ? (
          <p className="hint-inline">Brak zamówień. Fotografowie zamawiają druk w zakładce „Album” galerii (15×15, 20×20, 25×25 cm).</p>
        ) : (
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Album</th>
                  <th>Kwota</th>
                  <th>Wysyłka</th>
                  <th>Pliki</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {printOrders.map((o) => (
                  <tr key={o.id}>
                    <td data-l="Data">{fmtDate(o.paidAt ?? o.createdAt)}</td>
                    <td data-l="Album" className="wrap">
                      {o.format} cm · {o.pages} str.{o.copies > 1 ? ` × ${o.copies}` : ""} · „{o.title}”
                      <br />
                      <small>{o.email}</small>
                      {o.spreads * 2 < o.pages && (
                        <>
                          <br />
                          <small>projekt: {o.spreads * 2} str. – dopełnij pustymi</small>
                        </>
                      )}
                    </td>
                    <td data-l="Kwota">{o.price.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł</td>
                    <td data-l="Wysyłka" className="wrap">
                      Paczkomat {o.shipping.locker}
                      <br />
                      <small>
                        {o.shipping.name}, {o.shipping.phone}, {o.shipping.email}
                      </small>
                    </td>
                    <td data-l="Pliki">{printLinks.get(o.id) ? <a href={printLinks.get(o.id)}>Pobierz ZIP</a> : "–"}</td>
                    <td data-l="Status" className="wrap">
                      <form method="post" action="/api/admin/print" className="inv-cell">
                        <input type="hidden" name="id" value={o.id} />
                        <select name="status" defaultValue={o.status} className="plain-select" style={{ margin: 0 }}>
                          <option value="paid">Opłacone – do zamówienia</option>
                          <option value="ordered">Zamówione w drukarni</option>
                          <option value="sent">Wysłane</option>
                        </select>
                        <input name="tracking" defaultValue={o.tracking ?? ""} placeholder="Nr przesyłki InPost" style={{ margin: 0 }} />
                        <button type="submit" className="inv-btn">Zapisz</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint-inline">Przy zmianie na „Wysłane” fotograf dostaje maila z numerem przesyłki. Link do plików jest ważny 7 dni od otwarcia tej strony.</p>
      </details>

      <details className="settings-card admin-sec" id="mailing">
        <summary>
          <h2>Mailing do fotografów</h2>
        </summary>
        <MailingForm />
      </details>

      <details className="settings-card admin-sec" id="odbitki">
        <summary>
          <h2>Zamówienia odbitek 10×15</h2>
        </summary>
        {photoPrints.length === 0 ? (
          <p className="hint-inline">Brak zamówień. Odbitki zamawia fotograf (zakładka „Odbitki” galerii) albo klient w galerii, jeśli fotograf na to pozwolił. 1 zł/szt., min. 20, powyżej 500 szt. rabat 10%, wysyłka 15 zł.</p>
        ) : (
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Odbitki</th>
                  <th>Kwota</th>
                  <th>Wysyłka</th>
                  <th>Pliki</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {photoPrints.map((o) => (
                  <tr key={o.id}>
                    <td data-l="Data">{fmtDate(o.paidAt ?? o.createdAt)}</td>
                    <td data-l="Odbitki" className="wrap">
                      {o.count} szt. · {o.items.length} zdjęć · papier {PAPER_LABEL[o.paper]} · „{o.title}”
                      <br />
                      <small>
                        {o.by === "client" ? "klient galerii" : "fotograf"}: {o.email}
                      </small>
                    </td>
                    <td data-l="Kwota">
                      {o.price.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł
                      {o.discount > 0 && (
                        <>
                          <br />
                          <small>rabat −{o.discount.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł</small>
                        </>
                      )}
                      {o.commission ? (
                        <>
                          <br />
                          <small>prowizja fotografa {o.commission.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł</small>
                        </>
                      ) : null}
                    </td>
                    <td data-l="Wysyłka" className="wrap">
                      Paczkomat {o.shipping.locker}
                      <br />
                      <small>
                        {o.shipping.name}, {o.shipping.phone}, {o.shipping.email}
                      </small>
                    </td>
                    <td data-l="Pliki">
                      <PhotoPrintZip id={o.id} />
                    </td>
                    <td data-l="Status" className="wrap">
                      <form method="post" action="/api/admin/photo-prints" className="inv-cell">
                        <input type="hidden" name="id" value={o.id} />
                        <select name="status" defaultValue={o.status} className="plain-select" style={{ margin: 0 }}>
                          <option value="paid">Opłacone – do zamówienia</option>
                          <option value="ordered">Zamówione w drukarni</option>
                          <option value="sent">Wysłane</option>
                        </select>
                        <input name="tracking" defaultValue={o.tracking ?? ""} placeholder="Nr przesyłki InPost" style={{ margin: 0 }} />
                        <button type="submit" className="inv-btn">Zapisz</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint-inline">ZIP zawiera oryginały; nazwa pliku zaczyna się od liczby sztuk (np. „003_2szt_…” = 2 odbitki). Przy zmianie na „Wysłane” zamawiający dostaje maila z numerem przesyłki.</p>
      </details>

      <details className="settings-card admin-sec" id="pro">
        <summary>
          <h2>Abonamenty Pro</h2>
        </summary>
        <p className="hint-inline">
          Aktywne: {proActiveSubs.length} · miesięcznie ok. {proMrr.toLocaleString("pl-PL", { maximumFractionDigits: 0 })} zł brutto · w okresie łaski:{" "}
          {proSubs.filter((s) => proInGrace(s)).length}
        </p>
        {proSubs.length ? (
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Fotograf</th>
                  <th>Pakiet</th>
                  <th>Okres</th>
                  <th>Opłacony do</th>
                  <th>Od</th>
                </tr>
              </thead>
              <tbody>
                {proSubs.map((s) => {
                  const tier = proTier(s.tier);
                  return (
                    <tr key={s.uid}>
                      <td data-l="Fotograf">{emails.get(s.uid) ?? s.uid}</td>
                      <td data-l="Pakiet">{tier ? proName(tier) : s.tier}</td>
                      <td data-l="Okres">{s.months === 12 ? "rok" : "miesiąc"}</td>
                      <td data-l="Opłacony do" className={proActive(s) ? undefined : "is-expired"}>
                        {fmtDate(s.paidUntil)}
                        {proInGrace(s) && <span className="badge-soft">łaska do {fmtDate(proGraceEnd(s).toISOString())}</span>}
                      </td>
                      <td data-l="Od">{fmtDate(s.since)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="hint-inline">Nikt jeszcze nie kupił abonamentu Pro.</p>
        )}
      </details>

      <details className="settings-card admin-sec" id="dodatki">
        <summary>
          <h2>Projektor albumów i wtyczka Lightroom</h2>
        </summary>
        <div className="stat-tiles">
          <div className="stat-tile">
            <p className="stat-value">{albumPaid}</p>
            <p className="stat-label">Aktywne abonamenty projektora ({ALBUM_PRICES[1]} zł/mies., {ALBUM_PRICES[12]} zł/rok)</p>
          </div>
          <div className="stat-tile">
            <p className="stat-value">{albumFree}</p>
            <p className="stat-label">Wykorzystane darmowe albumy na próbę</p>
          </div>
          <div className="stat-tile">
            <p className="stat-value">{lrUsers}</p>
            <p className="stat-label">Fotografowie z wtyczką Lightroom</p>
          </div>
        </div>
        {addons.some((a) => a.sub.paidUntil || a.sub.freeGallery || a.lr) ? (
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Konto</th>
                  <th>Projektor albumów</th>
                  <th>Album na próbę</th>
                  <th>Lightroom</th>
                </tr>
              </thead>
              <tbody>
                {addons
                  .filter((a) => a.sub.paidUntil || a.sub.freeGallery || a.lr)
                  .map((a) => (
                    <tr key={a.id}>
                      <td data-l="Konto">{a.email}</td>
                      <td data-l="Projektor albumów" className={a.sub.paidUntil && !albumActive(a.sub) ? "is-expired" : undefined}>
                        {a.sub.paidUntil ? `${albumActive(a.sub) ? "do" : "wygasł"} ${fmtDate(a.sub.paidUntil)}` : "–"}
                      </td>
                      <td data-l="Album na próbę">
                        {a.sub.freeGallery ? (
                          <a href={`/galeria/${a.sub.freeGallery}`} target="_blank" rel="noreferrer">
                            {a.sub.freeGallery}
                          </a>
                        ) : (
                          "–"
                        )}
                      </td>
                      <td data-l="Lightroom">{a.lr ? `${a.lr} ${a.lr === 1 ? "komputer" : "komputery"} · od ${fmtDate(a.lrLast)}` : "–"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="hint-inline">Nikt jeszcze nie kupił abonamentu projektora, nie pobrał albumu na próbę ani nie połączył Lightrooma.</p>
        )}
        <p className="hint-inline">
          Zakupy abonamentu widać też w „Płatnościach” jako „projektor albumów”. Twoje konto admina pobiera albumy bez abonamentu, więc nie liczy się tutaj.
        </p>
      </details>

      <details className="settings-card admin-sec" id="zrodla">
        <summary>
          <h2>Skąd przychodzą fotografowie</h2>
        </summary>
        {sourceRows.length ? (
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Źródło</th>
                  <th>Ostatnie 30 dni</th>
                  <th>Razem</th>
                </tr>
              </thead>
              <tbody>
                {sourceRows.map(([label, n]) => (
                  <tr key={label}>
                    <td data-l="Źródło">{label}</td>
                    <td data-l="Ostatnie 30 dni">{n.month}</td>
                    <td data-l="Razem">{n.all}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="hint-inline">Źródła zapisujemy od 29 października 2026 – pojawią się tu przy kolejnych rejestracjach.</p>
        )}
      </details>

      <details className="settings-card admin-sec" id="fotografowie">
        <summary>
          <h2>Fotografowie</h2>
        </summary>
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>E-mail</th>
                <th>Studio</th>
                <th>Galerie</th>
                <th>Miejsce</th>
                <th>Źródło</th>
                <th>Konto od</th>
                <th>Ostatnie logowanie</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const own = galleries.filter((g) => g.owner_id === u.id);
                const bytes = own.reduce((s, g) => s + (usage.get(g.id) ?? 0), 0);
                return (
                  <tr key={u.id}>
                    <td data-l="E-mail">
                      {u.email}
                      {!u.email_confirmed_at && <span className="badge-soft">niepotwierdzony</span>}
                    </td>
                    <td data-l="Studio">{studios.get(u.id) ?? "–"}</td>
                    <td data-l="Galerie">{own.length}</td>
                    <td data-l="Miejsce">{formatBytes(bytes)}</td>
                    <td data-l="Źródło">
                      {sources.get(u.id)?.label ?? "–"}
                      {sourceDetail(sources.get(u.id) ?? null) && <small className="src-detail">{sourceDetail(sources.get(u.id) ?? null)}</small>}
                    </td>
                    <td data-l="Konto od">{fmtDate(u.created_at)}</td>
                    <td data-l="Ostatnie logowanie">{fmtDate(u.last_sign_in_at)}</td>
                    <td data-l="">
                      {!isAdminEmail(u.email) && (
                        <form action="/api/admin/delete-account" method="post">
                          <input type="hidden" name="uid" value={u.id} />
                          <ConfirmButton message={`Usunąć konto ${u.email} NA ZAWSZE razem z ${own.length} galeriami, zdjęciami, filmami, saldem i wszystkimi danymi? Tego nie da się cofnąć.`}>
                            Usuń konto
                          </ConfirmButton>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>

      <details className="settings-card admin-sec">
        <summary>
          <h2>Koszty utrzymania platformy</h2>
        </summary>
        <p className="hint-inline">
          Szacunek od początku tygodnia (poniedziałek), miesiąca i roku do dziś. Magazyn i podglądy liczone według obecnego stanu, proporcjonalnie do liczby dni.
          Koszty stałe ustawisz w pliku src/lib/platform-costs.ts. Wpłaty = płatności Przelewy24 (doładowania salda i zakupy), bez bonusów.
        </p>
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Koszt</th>
                {periods.map((p) => (
                  <th key={p.key}>
                    {p.label}
                    <small style={{ display: "block", color: "var(--taupe)", fontWeight: 400 }}>od {fmtDate(p.start.toISOString())}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {costRows.map((r) => (
                <tr key={r.name}>
                  <td data-l="Koszt">
                    {r.name}
                    {r.note && <small style={{ display: "block", color: "var(--taupe)" }}>{r.note}</small>}
                  </td>
                  {r.values.map((v, i) => (
                    <td key={periods[i].key} data-l={periods[i].label}>
                      {v === null ? "brak danych" : zlx(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Razem koszty</td>
                {costTotals.map((v, i) => (
                  <td key={periods[i].key}>{zlx(v)}</td>
                ))}
              </tr>
              <tr>
                <td>Wpłaty (Przelewy24)</td>
                {incomeTotals.map((v, i) => (
                  <td key={periods[i].key}>{zlx(v)}</td>
                ))}
              </tr>
              <tr>
                <td>Wynik</td>
                {incomeTotals.map((v, i) => (
                  <td key={periods[i].key} className={v - costTotals[i] < 0 ? "is-expired" : undefined}>
                    {zlx(v - costTotals[i])}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </details>

      {allVideos.length > 0 && (
        <details className="settings-card admin-sec">
          <summary>
            <h2>Filmy – oglądanie i koszty</h2>
          </summary>
          <p className="hint-inline">
            Minuty obejrzane z Cloudflare Stream (dane próbkowane, mogą różnić się od faktury). Koszt oglądania: 1 USD za 1000 minut, przechowanie
            podglądu: 5 USD za 1000 minut filmu miesięcznie (kurs {USD_PLN} zł). „Pełne obejrzenia” = minuty obejrzane ÷ długość filmu.
          </p>
          {streamStats && !streamStats.ok && (
            <p className="warn-inline">
              Nie udało się pobrać statystyk z Cloudflare: {streamStats.error}. Utwórz w Cloudflare token z uprawnieniem „Account Analytics: Read” i dodaj go w
              Vercelu jako zmienną CLOUDFLARE_ANALYTICS_TOKEN.
            </p>
          )}
          <div className="table-wrap">
            <table className="admin-table keys">
              <thead>
                <tr>
                  <th>Film</th>
                  <th>Galeria</th>
                  <th>Długość</th>
                  <th>Obejrzane 30 dni</th>
                  <th>Obejrzane 90 dni</th>
                  <th>≈ pełne obejrzenia (90 dni)</th>
                  <th>Koszt oglądania (90 dni)</th>
                  <th>Podgląd / mies.</th>
                </tr>
              </thead>
              <tbody>
                {allVideos.map(({ g, v }) => {
                  const min = Math.max(1, Math.ceil(v.duration / 60));
                  const m30 = streamStats?.ok && v.streamUid ? (streamStats.d30.get(v.streamUid) ?? 0) : null;
                  const m90 = streamStats?.ok && v.streamUid ? (streamStats.d90.get(v.streamUid) ?? 0) : null;
                  const fmtMin = (x: number | null) => (x === null ? "–" : `${Math.round(x).toLocaleString("pl-PL")} min`);
                  return (
                    <tr key={`${g.id}-${v.id}`}>
                      <td data-l="Film">{v.name}</td>
                      <td data-l="Galeria" className="key">
                        <a href={`/galeria/${g.id}`} target="_blank" rel="noreferrer">
                          {g.title}
                        </a>
                      </td>
                      <td data-l="Długość">{min} min</td>
                      <td data-l="Obejrzane 30 dni">{fmtMin(m30)}</td>
                      <td data-l="Obejrzane 90 dni">{fmtMin(m90)}</td>
                      <td data-l="Pełne obejrzenia">{m90 === null ? "–" : (m90 / min).toLocaleString("pl-PL", { maximumFractionDigits: 1 })}</td>
                      <td data-l="Koszt oglądania" className="key">{m90 === null ? "–" : zlx(m90 * STREAM_MIN_VIEW * USD_PLN)}</td>
                      <td data-l="Podgląd / mies.">{v.streamUid ? zlx(min * STREAM_MIN_MONTH * USD_PLN) : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
              {streamStats?.ok && (
                <tfoot>
                  <tr>
                    <td colSpan={6}>Razem</td>
                    <td>
                      {zlx(allVideos.reduce((s, { v }) => s + (v.streamUid ? (streamStats.d90.get(v.streamUid) ?? 0) : 0), 0) * STREAM_MIN_VIEW * USD_PLN)}
                    </td>
                    <td>
                      {zlx(allVideos.reduce((s, { v }) => s + (v.streamUid ? Math.max(1, Math.ceil(v.duration / 60)) : 0), 0) * STREAM_MIN_MONTH * USD_PLN)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </details>
      )}

      <details className="settings-card admin-sec" id="galerie">
        <summary>
          <h2>Galerie</h2>
        </summary>
        <div className="table-wrap">
          <table className="admin-table keys">
            <thead>
              <tr>
                <th>Galeria</th>
                <th>Fotograf</th>
                <th>Pakiet</th>
                <th>Dostęp do</th>
                <th>Miejsce</th>
                <th title="Suma płatności za galerię: Przelewy24 (fotograf i klient) oraz zakupy z salda">Zapłacono</th>
                <th title="Zapłacona kwota (albo cena pakietu) minus prowizja płatności (2%) i koszt magazynu oraz podglądu filmów przez okres pakietu">Szac. zysk</th>
              </tr>
            </thead>
            <tbody>
              {galleries.map((g) => {
                const m = metas.get(g.id) ?? null;
                const plan = getPlan(m?.plan);
                const paid = paidFor.get(g.id);
                const pr = galleryProfit(m, usage.get(g.id) ?? 0, paid?.total);
                return (
                  <tr key={g.id}>
                    <td data-l="Galeria">
                      <a href={`/galeria/${g.id}`} target="_blank" rel="noreferrer">
                        {g.title}
                      </a>
                    </td>
                    <td data-l="Fotograf">{g.owner_id ? (emails.get(g.owner_id) ?? "–") : "brak właściciela"}</td>
                    <td data-l="Pakiet">{m?.plan === "pro" ? "Abonament Pro" : plan ? `${plan.name} · ${m?.period} mies.` : "–"}</td>
                    <td data-l="Dostęp do" className={isExpired(m) ? "is-expired" : undefined}>{fmtDate(m?.expiresAt)}</td>
                    <td data-l="Miejsce">{formatBytes(usage.get(g.id) ?? 0)}</td>
                    <td
                      className="key"
                      data-l="Zapłacono"
                      title={
                        paid
                          ? `Pakiet: ${zlx(paid.plan)} · dodatki: ${zlx(paid.addons)}${paid.print ? ` · wydruk albumu (poza sumą): ${zlx(paid.print)}` : ""} · z salda: ${zlx(paid.wallet)} · klient: ${zlx(paid.byClient)}`
                          : undefined
                      }
                    >
                      {paid && paid.total > 0 ? zlx(paid.total) : "–"}
                      {paid && paid.addons > 0 && (
                        <small style={{ display: "block", color: "var(--taupe)" }}>
                          pakiet {zlx(paid.plan)} + dodatki {zlx(paid.addons)}
                        </small>
                      )}
                      {paid && paid.byClient > 0 && <small style={{ display: "block", color: "var(--taupe)" }}>w tym klient {zlx(paid.byClient)}</small>}
                    </td>
                    <td data-l="Szac. zysk" title={pr ? `Przychód ${zlx(pr.revenue)} · koszty ${zlx(pr.cost)}` : undefined} className={pr && pr.profit < 0 ? "key is-expired" : "key"}>
                      {m?.plan === "pro" ? "w abonamencie" : pr ? zlx(pr.profit) : "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5}>Razem</td>
                <td>{zlx(galleries.reduce((s, g) => s + (paidFor.get(g.id)?.total ?? 0), 0))}</td>
                <td>
                  {zlx(galleries.reduce((s, g) => s + (galleryProfit(metas.get(g.id) ?? null, usage.get(g.id) ?? 0, paidFor.get(g.id)?.total)?.profit ?? 0), 0))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        {orphans.length > 0 && (
          <div className="orphans">
            <p className="hint-inline">Pliki w magazynie bez galerii w bazie (pozostałości po testach):</p>
            <ul>
              {orphans.map((o) => (
                <li key={o}>
                  <span>
                    {o} · {formatBytes(usage.get(o) ?? 0)}
                  </span>
                  <form method="post" action="/api/admin/orphan" data-confirm={o}>
                    <input type="hidden" name="id" value={o} />
                    <ConfirmButton message={`Usunąć na stałe wszystkie pliki „${o}” z magazynu?`}>Usuń pliki</ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        )}
      </details>
    </main>
  );
}

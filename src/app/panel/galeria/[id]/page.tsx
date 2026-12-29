import type { VideoPair } from "@/lib/tutorial-videos";
import PanelVideo from "@/components/PanelVideo";
import Link from "next/link";
import SideLogout from "@/components/SideLogout";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { isValidGalleryId, galleryPrefix } from "@/lib/r2";
import { getGalleryPhotosAndUsage, pickCover, applyOrder, customCoverUrl, type Photo } from "@/lib/photos";
import CoverCard from "./CoverCard";
import WelcomeCard from "./WelcomeCard";
import { getMeta, watermarkOn, wmSpec, draftDeleteDate } from "@/lib/galleries";
import ShareBar from "./ShareBar";
import PublishBar from "./PublishBar";
import PaymentNotice from "./PaymentNotice";
import { getBilling } from "@/lib/billing";
import { getWallet } from "@/lib/wallet";
import { getDomainByUser, domainActive, vercelDomainStatus, saveDomain } from "@/lib/domains";
import { getLang } from "@/lib/lang-server";
import { tr, locale } from "@/lib/lang";
import PlanBar from "./PlanBar";
import PhotoManager from "./PhotoManager";
import SettingsForm from "./SettingsForm";
import ProtectionCard from "./ProtectionCard";
import GuestCard from "./GuestCard";
import SelectionsTab from "./SelectionsTab";
import { GuestWall } from "@/app/galeria/[id]/GuestUploads";
import { galGuestId } from "@/lib/gallery-guests";
import { getGuestPhotos, getGuestVideos } from "@/lib/guest-events";
import StatsTab from "./StatsTab";
import WmAutoFix from "./WmAutoFix";
import SaleCard from "./SaleCard";
import VideoManager from "./VideoManager";
import { refreshVideos, startVideos, planVideoBytes, videosPaid } from "@/lib/videos";
import { saveMeta } from "@/lib/galleries";
import PickLimitCard from "./PickLimitCard";
import ClientExtendCard from "./ClientExtendCard";
import ThemeCard from "./ThemeCard";
import FacesCard from "./FacesCard";
import { FACES_PRICE } from "@/lib/faces";
import { THEMES, getOwnedThemes, themesFreeFor, type ThemeId } from "@/lib/themes";
import { getPayout } from "@/lib/sales";
import { stripeAllowed, cardMode } from "@/lib/stripe";
import { firstFreeAvailable, freeGalleries } from "@/lib/first-free";
import { getConnect } from "@/lib/stripe-connect";
import AlbumTab from "./AlbumTab";
import CollageTab from "./CollageTab";
import { getAlbumProject, getAlbumSub, albumActive, albumAllowed, freeAlbumFor } from "@/lib/albums";
import { freeAddons } from "@/lib/perks";
import { isAdminEmail } from "@/lib/supabase/admin";
import ProGalleryBar from "./ProGalleryBar";
import YouTubeCard from "./YouTubeCard";
import { ytAllowed } from "@/lib/youtube";
import { getProSub, proActive, proTier, proName, proBytes, proUsedBytes } from "@/lib/pro";
import type { PlanId } from "@/lib/plans";
import PhotoPrintsTab from "./PhotoPrintsTab";
import EmailsTab from "./EmailsTab";
import { listVisitors } from "@/lib/visitors";
import { listOwnOrders } from "@/lib/photo-prints";

export const dynamic = "force-dynamic";


export default async function ZarzadzanieGalerii({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; platnosc?: string }>;
}) {
  const { id } = await params;
  const { tab = "zdjecia", platnosc } = await searchParams;
  const lang = await getLang();
  const L = (pl: string, en: string) => tr(lang, pl, en);
  const dateFmt = new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", year: "numeric" });
  if (!isValidGalleryId(id)) notFound();

  const { supabase, user } = await getUser();
  // Wszystko, co niezależne, pobieramy równolegle – strona otwiera się szybciej
  const [billing, wallet, domainRec, proSub, ownedThemesRaw, payout, galleryRow, meta0, listing, selCount, perksOn, firstFreeOk, freeCredits] = await Promise.all([
    user ? getBilling(user.id) : Promise.resolve(null),
    user ? getWallet(user.id) : Promise.resolve(null),
    user ? getDomainByUser(user.id).catch(() => null) : Promise.resolve(null),
    user ? getProSub(user.id).catch(() => null) : Promise.resolve(null),
    user ? getOwnedThemes(user.id).catch(() => [] as ThemeId[]) : Promise.resolve([] as ThemeId[]),
    user ? getPayout(user.id).catch(() => null) : Promise.resolve(null),
    supabase.from("galleries").select("id, title, created_at").eq("id", id).maybeSingle(),
    getMeta(id).catch(() => null),
    getGalleryPhotosAndUsage(id).catch(() => ({ photos: [] as Photo[], usage: 0, wmKeys: new Set<string>() })),
    supabase.from("selections").select("id", { count: "exact", head: true }).eq("gallery_id", id),
    // konto z wykupioną galerią: albumy, zdjęcia od gości, „Znajdź siebie” i motywy premium za darmo
    user ? freeAddons(user.id).catch(() => false) : Promise.resolve(false),
    user && cardMode(user.email, lang) ? firstFreeAvailable(user.id).catch(() => false) : Promise.resolve(false),
    user && cardMode(user.email, lang) ? freeGalleries(user.id).catch(() => 0) : Promise.resolve(0),
  ]);
  const balance = wallet?.balance ?? 0;
  // Własna domena w linkach dopiero, gdy DNS już działa – inaczej klient dostałby niedziałający link
  let domain = domainActive(domainRec) && domainRec!.verified ? domainRec!.host : null;
  if (domainActive(domainRec) && !domainRec!.verified) {
    const st = await vercelDomainStatus(domainRec!.host).catch(() => null);
    if (st?.configured) {
      await saveDomain({ ...domainRec!, verified: true }).catch(() => undefined);
      domain = domainRec!.host;
    }
  }
  // Abonament Pro: galerie bez opłat, wspólna pula miejsca, dodatki w cenie
  const proOn = proActive(proSub);
  const proT = proSub ? proTier(proSub.tier) : undefined;
  const ownedThemes = proOn || perksOn || themesFreeFor(user?.email) ? THEMES.map((th) => th.id) : ownedThemesRaw;
  const hasPayout = Boolean(payout);
  // Galeria angielska: sprzedaż zdjęć w €/$/£ z płatnością kartą (Stripe Connect) – na razie tylko dla administratora
  const cardSale = meta0?.lang === "en" && stripeAllowed(user?.email);
  const cardReady = cardSale && user ? Boolean((await getConnect(user.id).catch(() => null))?.ready) : false;
  const data = galleryRow.data;
  if (!data) notFound();
  const gallery = data as { id: string; title: string; created_at: string };

  const meta = meta0;
  const usedBytes = listing.usage;
  const photos = applyOrder(listing.photos, meta?.order);
  // Stan przygotowania podglądu filmów (Cloudflare Stream)
  if (meta?.videos?.length && (await refreshVideos(meta.videos).catch(() => false))) await saveMeta(id, meta).catch(() => undefined);
  // Stare galerie (film w cenie): nieopłacone z dawnych zasad uruchamiamy bez opłaty. Nowe galerie – filmy płatne osobno.
  const waiting = (meta?.videos ?? []).filter((v) => v.status === "unpaid");
  if (meta?.plan && !videosPaid(meta) && waiting.length && !(meta.expiresAt && new Date(meta.expiresAt).getTime() < Date.now())) {
    for (const v of waiting) v.price = 0;
    await startVideos(meta.videos!, waiting.map((v) => v.id)).catch(() => undefined);
    await saveMeta(id, meta).catch(() => undefined);
  }
  // Miejsce galerii: zdjęcia (+ filmy w starych galeriach)
  const galleryBytes = usedBytes + planVideoBytes(meta);

  // Zdjęcia, na które znak wodny nie został jeszcze nałożony
  let wmMissing: string[] = [];
  if (watermarkOn(meta)) {
    const wm = listing.wmKeys;
    wmMissing = photos.filter((p) => !wm.has(`${galleryPrefix(id)}wm/${p.name}.jpg`)).map((p) => p.name);
  }

  // Pula miejsca Pro: wynik zapamiętany na 10 minut (pełne liczenie przegląda pliki wszystkich galerii fotografa)
  const [poolBytes, customCover] = await Promise.all([
    proT && user && (proOn || meta?.plan === "pro") ? proUsedBytes(user.id).catch(() => null) : Promise.resolve(null),
    meta?.coverFile ? customCoverUrl(id).catch(() => null) : Promise.resolve(null),
  ]);
  const pool = poolBytes === null ? null : { bytes: poolBytes };
  const metaExpired = Boolean(meta?.expiresAt && new Date(meta.expiresAt).getTime() < Date.now());

  const cover = pickCover(photos, meta?.cover);

  const selectionCount = selCount.count;
  // Zdjęcia i filmy od gości (przycisk obok Instagrama w galerii)
  const [gPhotos, gVideos] = await Promise.all([getGuestPhotos(galGuestId(id)).catch(() => []), getGuestVideos(galGuestId(id)).catch(() => [])]);
  const guestCount = gPhotos.length + gVideos.length;

  const tabs = [
    { key: "zdjecia", label: L("Zdjęcia", "Photos"), count: photos.length },
    { key: "wybory", label: meta?.sale?.enabled ? L("Zamówienia klientów", "Client orders") : L("Wybory klientów", "Client selections"), count: selectionCount ?? 0 },
    ...(meta?.instagram || guestCount > 0 ? [{ key: "od-gosci", label: L("Od gości", "From guests"), count: guestCount }] : []),
    ...(albumAllowed(user?.email) ? [{ key: "album", label: L("Album", "Album"), count: null }] : []),
    { key: "kolaze", label: L("Kolaże na Instagram", "Instagram collages"), count: null },
    { key: "sprzedaz", label: L("Sprzedaż zdjęć", "Photo sales"), count: null },
    // odbitki 10×15 – tylko w polskiej wersji
    ...(lang === "pl" ? [{ key: "odbitki", label: "Odbitki 10×15", count: null }] : []),
    { key: "emaile", label: L("E-maile gości", "Visitor emails"), count: null },
    { key: "powitanie", label: L("Wiadomość powitalna", "Welcome message"), count: null },
    { key: "notatka", label: L("Notatka", "Note"), count: null },
    { key: "statystyki", label: L("Statystyki", "Statistics"), count: null },
    { key: "ustawienia", label: L("Ustawienia", "Settings"), count: null },
  ];

  return (
    <div className="app-body">
      <aside className="app-side g-side">
        <Link href="/panel" className="link-quiet back-link">← {L("Wszystkie galerie", "All galleries")}</Link>
        <div className="g-side-head">
          <p className="g-side-kicker">{L("Galeria", "Gallery")}</p>
          <h1 className="g-side-title">{gallery.title}</h1>
          <p className="g-side-meta">{L("Utworzona", "Created")} {dateFmt.format(new Date(gallery.created_at))}</p>
        </div>
        <CoverCard
          id={id}
          src={customCover ?? cover?.webUrl ?? null}
          custom={Boolean(customCover)}
          pos={meta?.coverPos}
          title={gallery.title}
          subtitle={meta?.eventDate ? new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${meta.eventDate}T00:00:00Z`)) : undefined}
        />
        <nav aria-label={L("Sekcje galerii", "Gallery sections")}>
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/panel/galeria/${id}?tab=${t.key}`}
              className={tab === t.key ? "side-link active" : "side-link"}
              aria-current={tab === t.key ? "page" : undefined}
            >
              <span>{t.label}</span>
              {t.count !== null && <span className="side-count">{t.count}</span>}
            </Link>
          ))}
        </nav>
        <SideLogout />
      </aside>

      <main className="app-main">
        {platnosc && <PaymentNotice sessionId={platnosc} galleryId={id} />}
        {tab !== "ustawienia" && wmMissing.length > 0 && wmSpec(meta) && <WmAutoFix id={id} names={wmMissing} text={wmSpec(meta)!} />}
        {meta?.plan ? (
          <>
            <ShareBar
              id={id}
              title={gallery.title}
              protectedByPassword={Boolean(meta?.passwordHash)}
              password={meta?.password ?? null}
              photoCount={photos.length + (meta?.videos?.length ?? 0)}
              domain={domain}
              galleryLang={meta?.lang ?? "pl"}
            />
            {meta.plan === "pro" ? (
              <ProGalleryBar
                id={id}
                mode="pro"
                name={proT ? proName(proT) : "Pro"}
                usedBytes={pool?.bytes ?? usedBytes}
                limitBytes={proT ? proBytes(proT) : 0}
                active={proOn}
                paidUntil={proSub?.paidUntil ?? null}
                expiresAt={meta.expiresAt ?? null}
                proLimit={meta.proLimit ?? null}
              />
            ) : (
              <>
                <PlanBar
                  id={id}
                  planId={meta.plan as PlanId}
                  period={meta?.period ?? null}
                  expiresAt={meta?.expiresAt ?? null}
                  usedBytes={galleryBytes}
                  billing={billing ?? { want: false, company: "", nip: "", street: "", postcode: "", city: "" }}
                  balance={balance}
                />
                {proOn && proT && (
                  <ProGalleryBar
                    id={id}
                    mode="move"
                    name={proName(proT)}
                    usedBytes={pool?.bytes ?? 0}
                    limitBytes={proBytes(proT)}
                    active
                    paidUntil={proSub!.paidUntil}
                    expiresAt={meta.expiresAt ?? null}
                  />
                )}
              </>
            )}
          </>
        ) : (
          <PublishBar
            id={id}
            title={gallery.title}
            photoCount={photos.length}
            usedBytes={usedBytes}
            deleteOn={meta ? draftDeleteDate(meta).toISOString() : null}
            billing={billing ?? { want: false, company: "", nip: "", street: "", postcode: "", city: "" }}
              balance={balance}
            pro={proOn && proT ? { name: proName(proT), usedBytes: pool?.bytes ?? usedBytes, limitBytes: proBytes(proT) } : null}
            firstFree={firstFreeOk}
            credits={freeCredits}
          />
        )}

        {(() => {
          const pair = ({ zdjecia: { pl: "pl1", en: "en1" }, wybory: { pl: "pl2", en: "en2" }, album: { pl: "pl9", en: "en9" }, sprzedaz: { pl: "pl3", en: "en3" }, odbitki: { pl: "pl9" } } as Record<string, VideoPair>)[tab];
          return pair ? <PanelVideo pair={pair} lang={lang === "en" ? "en" : "pl"} /> : null;
        })()}
        {tab === "wybory" ? (
          <SelectionsTab id={id} selling={Boolean(meta?.sale?.enabled)} sale={meta?.sale && (meta.sale.enabled || meta.sale.extraPrice > 0 || (meta.sale.packagePrice ?? 0) > 0) ? { included: meta.sale.included, extraPrice: meta.sale.extraPrice, cur: meta.sale.cur, packagePrice: meta.sale.packagePrice, prepaid: meta.sale.prepaid } : null} edited={meta?.edited ?? []} photos={photos.map((p) => ({ name: p.name, fileName: p.fileName, url: p.webUrl, dl: p.downloadUrl }))} />
        ) : tab === "album" && albumAllowed(user?.email) ? (
          await (async () => {
            const perks = perksOn;
            const [project, sub, sels] = await Promise.all([
              getAlbumProject(id).catch(() => null),
              user ? getAlbumSub(user.id).catch(() => ({})) : Promise.resolve({}),
              supabase.from("selections").select("id, client_name, photos, updated_at").eq("gallery_id", id).order("updated_at", { ascending: false }),
            ]);
            const selections = ((sels.data ?? []) as { id: string; client_name: string | null; photos: string[] | null }[])
              .filter((s) => (s.photos ?? []).length > 0)
              .map((s) => ({ id: s.id, name: s.client_name ?? "", photos: s.photos ?? [] }));
            const ev = meta?.eventDate ? new Date(`${meta.eventDate}T00:00:00Z`) : null;
            const subtitle = ev ? new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(ev) : "";
            const paidUntil = (sub as { paidUntil?: string }).paidUntil ?? null;
            return (
              <AlbumTab
                id={id}
                galleryTitle={gallery.title}
                subtitle={subtitle}
                photos={photos.map((p) => ({ name: p.name, url: p.webUrl }))}
                selections={selections}
                initial={project}
                active={isAdminEmail(user?.email) || proOn || albumActive(sub) || perks || freeAlbumFor(sub, id)}
                labCovers={isAdminEmail(user?.email)}
                freeTrial={!isAdminEmail(user?.email) && !proOn && !albumActive(sub) && !perks && freeAlbumFor(sub, id)}
                paidUntil={proOn ? proSub!.paidUntil : albumActive(sub) ? paidUntil : null}
                balance={balance}
                billing={billing ?? { want: false, company: "", nip: "", street: "", postcode: "", city: "" }}
                clientEmail={meta?.clientEmail ?? ""}
              />
            );
          })()
        ) : tab === "kolaze" ? (
          await (async () => {
            // zdjęcia zaznaczone serduszkiem w galerii – do szybkiego wyboru w kolażach
            const sels = await supabase.from("selections").select("id, client_name, photos, updated_at").eq("gallery_id", id).order("updated_at", { ascending: false });
            const selections = ((sels.data ?? []) as { id: string; client_name: string | null; photos: string[] | null }[])
              .filter((s) => (s.photos ?? []).length > 0)
              .map((s) => ({ id: s.id, name: s.client_name ?? "", photos: s.photos ?? [] }));
            return <CollageTab id={id} title={gallery.title} photos={photos.map((p) => ({ name: p.name, url: p.webUrl }))} selections={selections} />;
          })()
        ) : tab === "sprzedaz" ? (
          <>
            <SaleCard id={id} sale={meta?.sale ?? null} watermark={watermarkOn(meta)} hasPayout={hasPayout} card={cardSale ? { ready: cardReady } : null} />
            {/* znak wodny i pobieranie – tu, żeby zabezpieczyć zdjęcia przed zapłatą (to samo jest w Ustawieniach) */}
            <ProtectionCard
              id={id}
              downloads={meta?.downloads ?? "all"}
              watermark={meta?.watermark ?? { enabled: false, text: "" }}
              wmMissing={wmMissing}
              photoCount={photos.length}
              sample={photos[0]?.webUrl ?? null}
            />
          </>
        ) : tab === "emaile" ? (
          <EmailsTab id={id} settings={meta?.emails ?? { mode: "off", client: true, guests: true }} visitors={await listVisitors(id)} guestLink={Boolean(meta?.guest?.enabled)} />
        ) : tab === "odbitki" && lang === "pl" ? (
          await (async () => {
            const [sels, ownList] = await Promise.all([
              supabase.from("selections").select("id, client_name, photos, updated_at").eq("gallery_id", id).order("updated_at", { ascending: false }),
              listOwnOrders(id).catch(() => []),
            ]);
            const selections = ((sels.data ?? []) as { id: string; client_name: string | null; photos: string[] | null }[])
              .filter((s) => (s.photos ?? []).length > 0)
              .map((s) => ({ id: s.id, name: s.client_name ?? "", photos: s.photos ?? [] }));
            const blocked =
              meta?.lang === "en"
                ? "Galeria jest po angielsku – odbitki może zamówić tylko klient polskiej galerii."
                : meta?.sale?.enabled
                  ? "W tej galerii działa sprzedaż zdjęć, więc klient nie może zamawiać odbitek (dostałby czyste zdjęcia przed zapłatą). Ty możesz zamówić odbitki poniżej."
                  : null;
            const ownOrders = ownList.map((o) => ({
              id: o.id,
              createdAt: o.createdAt,
              count: o.count,
              price: o.price,
              fee: o.fee ?? 0,
              feePaid: Boolean(o.feePaid),
              status: o.status,
              // szczegóły dopiero po opłaceniu prowizji
              ...(o.feePaid
                ? {
                    paper: o.paper,
                    items: o.items,
                    client: { name: o.shipping.name, phone: o.shipping.phone, email: o.email },
                    method: o.method?.name ?? "",
                    address: o.address,
                  }
                : {}),
            }));
            return (
              <PhotoPrintsTab
                id={id}
                photos={photos.map((p) => ({ name: p.name, url: p.webUrl, fileName: p.fileName }))}
                selections={selections}
                clientOn={Boolean(meta?.prints?.client)}
                mode={meta?.prints?.mode === "own" ? "own" : "lenslie"}
                own={meta?.prints?.own ?? null}
                orders={ownOrders}
                watermark={Boolean(meta?.watermark?.enabled)}
                blocked={blocked}
                balance={balance}
                billing={billing ?? { want: false, company: "", nip: "", street: "", postcode: "", city: "" }}
              />
            );
          })()
        ) : tab === "od-gosci" ? (
          <div className="card">
            <h2>{L("Od gości", "From guests")}</h2>
            <p className="hint">
              {L(
                "Zdjęcia i filmy, które goście dodali przyciskiem „Dodaj swoje zdjęcia i filmy” w galerii. Klient widzi je na dole galerii. Kliknij, żeby powiększyć lub pobrać; × usuwa plik.",
                "Photos and videos guests added with the “Add your photos & videos” button. Your client sees them at the bottom of the gallery. Click to enlarge or download; × removes a file.",
              )}
            </p>
            {guestCount === 0 ? (
              <p className="muted">{L("Goście nie dodali jeszcze żadnych plików.", "Guests haven't added any files yet.")}</p>
            ) : (
              <GuestWall
                galleryId={id}
                lang={lang === "en" ? "en" : "pl"}
                owner
                photos={gPhotos.map((p) => ({ name: p.name, url: p.webUrl, downloadUrl: p.downloadUrl, webDownloadUrl: p.webDownloadUrl, fileName: p.fileName }))}
                videos={gVideos.map((v) => ({ name: v.name, src: v.src, iframe: v.iframe, poster: v.poster, downloadUrl: v.downloadUrl, processing: v.processing }))}
              />
            )}
          </div>
        ) : tab === "notatka" ? (
          <WelcomeCard id={id} welcome={meta?.note ?? ""} field="note" />
        ) : tab === "powitanie" ? (
          <WelcomeCard id={id} welcome={meta?.welcome ?? ""} />
        ) : tab === "statystyki" ? (
          <StatsTab id={id} />
        ) : tab === "ustawienia" ? (
          <SettingsForm
            id={id}
            title={gallery.title}
            hasPassword={Boolean(meta?.passwordHash)}
            layout={meta?.layout ?? "mozaika"}
            eventDate={meta?.eventDate ?? ""}
            welcome={meta?.welcome ?? ""}
            hasMusic={Boolean(meta?.music)}
            lang={meta?.lang ?? "pl"}
            instagram={meta?.instagram ?? ""}
          >
            <ThemeCard
              id={id}
              themes={THEMES}
              current={meta?.theme ?? "classic"}
              owned={ownedThemes}
              balance={balance}
              billing={billing ?? { want: false, company: "", nip: "", street: "", postcode: "", city: "" }}
            />
            <ProtectionCard
              id={id}
              downloads={meta?.downloads ?? "all"}
              watermark={meta?.watermark ?? { enabled: false, text: "" }}
              wmMissing={wmMissing}
              photoCount={photos.length}
              sample={photos[0]?.webUrl ?? null}
            />
            <FacesCard
              id={id}
              faces={meta?.faces ?? null}
              photos={photos.map((p) => ({ name: p.name, url: p.webUrl }))}
              price={proOn || perksOn ? 0 : FACES_PRICE}
              balance={balance}
              billing={billing ?? { want: false, company: "", nip: "", street: "", postcode: "", city: "" }}
            />
            <PickLimitCard id={id} limit={meta?.pickLimit ?? null} selling={Boolean(meta?.sale?.enabled)} />
            {ytAllowed(user?.email) && (
              <YouTubeCard id={id} enabled={Boolean(meta?.youtube?.enabled)} links={(meta?.youtube?.links ?? []).map((l) => l.url)} />
            )}
            {(meta?.plan !== "pro" || meta.proLimit) && <ClientExtendCard id={id} on={meta?.clientExtend !== false} />}
            <GuestCard id={id} guest={meta?.guest ?? null} sections={meta?.sections ?? []} />
          </SettingsForm>
        ) : (
          <>
          <VideoManager
            id={id}
            videos={(meta?.videos ?? []).map((v) => ({ id: v.id, name: v.name, size: v.size, duration: v.duration, status: v.status, price: v.price, months: v.months, thumbnail: v.thumbnail }))}
            published={Boolean(meta?.plan) && !metaExpired}
            pro={meta?.plan === "pro"}
            paid={!meta?.plan || videosPaid(meta)}
            balance={balance}
            billing={billing ?? { want: false, company: "", nip: "", street: "", postcode: "", city: "" }}
          />
          <PhotoManager
            id={id}
            title={gallery.title}
            layout={meta?.layout ?? "mozaika"}
            cover={cover?.name ?? null}
            sections={meta?.sections ?? []}
            photos={photos.map((p) => ({
              section: meta?.photoSection?.[p.name] ?? null,
              name: p.name,
              fileName: p.fileName,
              url: p.webUrl,
              dl: p.downloadUrl,
              size: p.size,
              uploadedAt: p.uploadedAt,
            }))}
          />
          </>
        )}
      </main>
    </div>
  );
}

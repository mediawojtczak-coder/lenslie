import Link from "next/link";
import StudioLinksBar from "./StudioLinksBar";
import { instagramHandle } from "@/lib/studio-links";
import { getGalleryPhotosWithClean, pickCover, applyOrder, getMusicUrl, customCoverUrl, type Photo } from "@/lib/photos";
import { watermarkOn, type GalleryMeta, type Downloads } from "@/lib/galleries";
import { getGalleryBrandOnce } from "@/lib/gallery-cache";
import { adminClient } from "@/lib/supabase/admin";
import { getSelection, selectionCookie } from "@/lib/selections";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import DownloadAll from "./DownloadAll";
import Hero from "./Hero";
import PhotoGrid, { type Group, type GridItem } from "./PhotoGrid";
import SlideshowButton from "./SlideshowButton";
import FavsButton from "./FavsButton";
import Track from "./Track";
import { T } from "@/lib/i18n";
import { Great_Vibes } from "next/font/google";
import { isThemeId, type ThemeId } from "@/lib/themes";

// Odręczne pismo dla motywu rustykalnego
const scriptFont = Great_Vibes({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-script", display: "swap", preload: false });
import { unlockedPhotos, bonusUnlocked, allUnlocked, saleOn, getSaleOrder, listSaleOrders, getPayoutForGallery, type SaleOrder, saleCur, orderPaid } from "@/lib/sales";
import { cardSales, ownerCardCur } from "@/lib/stripe-connect";
import type { SaleInfo } from "./PhotoGrid";
import VideoSection, { type ClientVideo } from "./VideoSection";
import FaceSearch from "./FaceSearch";
import PrintsButton from "./PrintsButton";
import { DEFAULT_OWN } from "@/lib/photo-prints-prices";
import ExtendAccess from "./ExtendAccess";
import { clientExtendOffer } from "@/lib/client-extend";
import { refreshVideos, signedVideoUrl, iframeUrl } from "@/lib/videos";
import { ytEmbed, igLink } from "@/lib/youtube";
import { saveMeta } from "@/lib/galleries";
import EmailGate from "./EmailGate";
import ViewToggle from "./ViewToggle";
import { GuestUploadButton, GuestWall } from "./GuestUploads";
import { galGuestId, galGuestsOn, galOwner } from "@/lib/gallery-guests";
import { getGuestPhotos, getGuestVideos } from "@/lib/guest-events";

const dateFmt = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function formatEventDate(d?: string, lang: "pl" | "en" = "pl") {
  if (!d) return undefined;
  const fmt = lang === "en" ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : dateFmt;
  return fmt.format(new Date(`${d}T00:00:00Z`));
}


const rank: Record<Downloads, number> = { none: 0, web: 1, all: 2 };

// Galeria widziana przez klienta albo przez gości (osobny link)
export default async function GalleryView({
  id,
  meta,
  title,
  mode,
  preview = false,
  themeOverride,
  noAuto = false,
}: {
  // Po wejściu osobistym linkiem (?m=1) nie przekierowujemy drugi raz (gdy przeglądarka blokuje ciasteczka)
  noAuto?: boolean;
  // Podgląd motywu przez fotografa (?motyw=…)
  themeOverride?: ThemeId;
  id: string;
  meta: GalleryMeta | null;
  title: string;
  mode: "client" | "guest";
  // Fotograf ogląda wersję roboczą przed publikacją
  preview?: boolean;
}) {
  const lang = meta?.lang ?? "pl";
  const t = T[lang];
  const theme: ThemeId = themeOverride ?? (isThemeId(meta?.theme) ? meta!.theme! : "classic");
  const watermark = watermarkOn(meta) ? meta!.watermark!.text.trim() || "©" : null;

  // Studio fotografa, zdjęcia i ulubione klienta pobieramy równolegle (wcześniej po kolei)
  const selling = saleOn(meta);
  const store = await cookies();
  const clientDb = mode === "client" && !preview && Boolean(adminClient());
  // Galeria ze sprzedażą: klient, który wchodzi zwykłym linkiem na innym telefonie lub w innej przeglądarce
  // (albo zaczął tam wybór od nowa), od razu widzi swoje zamówienie zamiast wyboru od nowa
  if (selling && clientDb && !noAuto) {
    const cookieSel = store.get(selectionCookie(id))?.value;
    const mine = cookieSel ? await getSelection(id, cookieSel).catch(() => null) : null;
    const mineHasOrder = mine ? Boolean(await getSaleOrder(id, mine.id).catch(() => null)) : false;
    if (!mineHasOrder) {
      const orders = [...((await listSaleOrders(id).catch(() => null))?.values() ?? [])];
      if (orders.length > 0 && orders.length <= 5) {
        const { data } = await adminClient()!.from("selections").select("id, client_email").eq("gallery_id", id);
        const mailOf = (sel: string) => ((data ?? []).find((r) => r.id === sel)?.client_email ?? "").trim().toLowerCase();
        const mails = new Set(orders.map((o) => mailOf(o.selection)));
        const myMail = (mine?.client_email ?? "").trim().toLowerCase();
        // bez ciasteczka: jedno zamówienie albo wszystkie zamówienia tej samej osoby;
        // z wyborem bez zamówienia: tylko zamówienia osoby z tym samym e-mailem
        const ok = mine ? myMail !== "" && mails.size === 1 && mails.has(myMail) : orders.length === 1 || (mails.size === 1 && !mails.has(""));
        if (ok) {
          const rank = (o: SaleOrder) => `${o.status === "delivered" ? 1 : 0}${o.deliveredAt ?? ""}${o.createdAt}`;
          const pick = [...orders].sort((x, y) => rank(y).localeCompare(rank(x)))[0];
          redirect(`/galeria/${id}/moje/${pick.selection}`);
        }
      }
    }
  }
  const selP = clientDb ? getSelection(id, store.get(selectionCookie(id))?.value).catch(() => null) : Promise.resolve(null);
  // Sprzedaż: zamówienie klienta czytamy zaraz po jego wyborze, a dane do wpłaty od razu – równolegle ze zdjęciami
  // (wcześniej zamówienie, druga lista zdjęć i dane do wpłaty szły po kolei, już po wczytaniu galerii)
  const orderP: Promise<SaleOrder | null> = selling
    ? selP.then((s) => (s ? getSaleOrder(id, s.id).catch(() => null) : null))
    : Promise.resolve(null);
  const payoutP = selling && clientDb ? getPayoutForGallery(id).catch(() => null) : Promise.resolve(null);
  // Galeria angielska ze sprzedażą w €/$/£: płatność kartą u fotografa (Stripe)
  const cur = selling ? saleCur(meta) : null;
  const cardP = cur && clientDb ? cardSales(id, meta).catch(() => null) : Promise.resolve(null);
  const [brand, photosRes, sel, order] = await Promise.all([
    getGalleryBrandOnce(id).catch(() => ({ studioName: null, logoUrl: null })),
    getGalleryPhotosWithClean(id, { watermark: Boolean(watermark), clean: orderP.then(allUnlocked) }).then(
      (r) => ({ ok: true as const, list: r.photos, clean: r.clean }),
      () => ({ ok: false as const, list: [] as Photo[], clean: [] as Photo[] }),
    ),
    selP,
    orderP,
  ]);

  const accountLinks = "links" in brand ? brand.links : null;
  const studioLinks = meta?.instagram
    ? { ...(accountLinks ?? {}), instagram: meta.instagram, igHandle: instagramHandle(meta.instagram) }
    : accountLinks;
  const error = !photosRes.ok;
  // Zdjęcia i filmy od gości (przycisk obok Instagrama)
  const guestsOn = galGuestsOn(meta) && !themeOverride;
  const [gPhotos, gVideos, gOwner] = guestsOn
    ? await Promise.all([getGuestPhotos(galGuestId(id)).catch(() => []), getGuestVideos(galGuestId(id)).catch(() => []), galOwner(id).catch(() => false)])
    : [[], [], false];
  let photos: Photo[] = applyOrder(photosRes.list, meta?.order);
  // Zdjęcie bez nałożonego znaku wodnego (np. świeżo z Lightrooma) czeka, aż panel je zabezpieczy
  if (watermark && !preview) photos = photos.filter((p) => p.watermarked !== false);

  // Sprzedaż zdjęć: klient pobiera tylko zdjęcia z dostarczonego zamówienia (czyste wersje z tego samego przeglądu magazynu)
  const clean = new Map<string, Photo>(photosRes.clean.map((p) => [p.name, p]));

  // Goście nigdy nie dostają więcej niż klient
  const clientDownloads: Downloads = selling ? "none" : (meta?.downloads ?? "all");
  const guest = meta?.guest;
  const downloads: Downloads =
    mode === "guest" && guest
      ? rank[guest.downloads] < rank[clientDownloads]
        ? guest.downloads
        : clientDownloads
      : clientDownloads;

  const toItem = (p: Photo): GridItem => {
    const c = clean.get(p.name);
    if (c) {
      return {
        name: p.name,
        fileName: c.fileName,
        webUrl: c.webUrl,
        downloadUrl: c.downloadUrl,
        webDownloadUrl: c.webDownloadUrl,
        webFileName: c.webFileName,
        size: c.size,
        unlocked: true,
      };
    }
    return toLocked(p);
  };
  const toLocked = (p: Photo): GridItem => ({
    name: p.name,
    fileName: p.fileName,
    webUrl: p.webUrl,
    downloadUrl: downloads === "all" ? p.downloadUrl : undefined,
    webDownloadUrl: downloads !== "none" ? p.webDownloadUrl : undefined,
    webFileName: p.webFileName,
    size: p.size,
    wmPending: Boolean(watermark) && p.watermarked === false,
  });

  // Sekcje w kolejności ustawionej przez fotografa; goście widzą tylko wybrane sekcje
  const sections = meta?.sections ?? [];
  const assigned = meta?.photoSection ?? {};
  const known = new Set(sections.map((x) => x.id));
  const guestOnly = mode === "guest" && guest && guest.sections.length > 0 ? new Set(guest.sections) : null;
  let groups: Group[] = [
    ...sections.map((sec) => ({
      id: sec.id,
      name: sec.name,
      photos: photos.filter((p) => assigned[p.name] === sec.id).map(toItem),
    })),
    {
      id: "pozostale",
      name: null,
      photos: photos.filter((p) => !known.has(assigned[p.name] ?? "")).map(toItem),
    },
  ];
  if (guestOnly) groups = groups.filter((g) => guestOnly.has(g.id));
  const visible = groups.flatMap((g) => g.photos);
  const visibleNames = new Set(visible.map((p) => p.name));
  const shown = photos.filter((p) => visibleNames.has(p.name));

  const subtitle =
    [formatEventDate(meta?.eventDate, lang), shown.length > 0 ? t.photos(shown.length) : null].filter(Boolean).join(" · ") ||
    undefined;
  // Filmy: gotowe (opłacone) – na samej górze galerii
  if (meta?.videos?.some((v) => v.status === "processing") && (await refreshVideos(meta.videos).catch(() => false))) {
    await saveMeta(id, meta).catch(() => undefined);
  }
  const videoDownload = mode === "client" && !selling && clientDownloads === "all" && !preview;
  const clientVideos: ClientVideo[] = await Promise.all(
    (meta?.videos ?? [])
      .filter((v) => v.status === "ready" || (preview && v.status === "processing"))
      .map(async (v) => ({
        id: v.id,
        name: v.name,
        iframe: iframeUrl(v.preview),
        src: v.preview ? "" : await signedVideoUrl(v.key),
        poster: v.thumbnail,
        size: v.size,
        download: videoDownload ? await signedVideoUrl(v.key, v.name) : undefined,
      })),
  );
  // Filmy z YouTube (linki dodane przez fotografa) – po filmach wgranych
  if (meta?.youtube?.enabled) {
    for (const l of meta.youtube.links ?? [])
      clientVideos.push(
        l.kind === "ig"
          ? { id: `ig-${l.id}`, name: "Instagram", src: igLink(l.id), size: 0, instagram: true }
          : { id: `yt-${l.id}`, name: "YouTube", iframe: ytEmbed(l.id), src: "", size: 0, youtube: true },
      );
  }
  const musicUrl = meta?.music ? await getMusicUrl(id).catch(() => null) : null;
  const cover = pickCover(shown, meta?.cover) ?? pickCover(photos, meta?.cover);
  // własna okładka wgrana przez fotografa ma pierwszeństwo
  const customCover = meta?.coverFile ? await customCoverUrl(id).catch(() => null) : null;
  // film z Instagrama pokazujemy jako elegancką kartę z okładką galerii (osadzony odtwarzacz Instagrama często nie gra na telefonach)
  for (const v of clientVideos) if (v.instagram) v.poster = customCover ?? cover?.webUrl;

  // Ulubione są dostępne dla klienta (nie dla gości), gdy działa baza wyborów
  let favorites: { name: string | null; photos: string[] } | null = null;
  if (mode === "client" && !preview && adminClient()) {
    favorites = { name: sel?.client_name ?? null, photos: order?.photos ?? sel?.photos ?? [] };
  }

  // Odbitki 10×15 zamawiane przez klienta (tylko PL; fotograf musi je włączyć; nie przy sprzedaży ani znaku wodnym)
  const printsOn = !preview && mode === "client" && lang === "pl" && meta?.lang !== "en" && Boolean(meta?.prints?.client) && !meta?.sale?.enabled && (!meta?.watermark?.enabled || meta?.prints?.mode === "own") && visible.length > 0;
  const printsOwn = printsOn && meta?.prints?.mode === "own" ? (meta.prints.own ?? DEFAULT_OWN) : undefined;

  // Galeria ze sprzedażą: pakiet, stan zamówienia i dane do wpłaty
  let sale: SaleInfo | null = null;
  if (selling && favorites) {
    sale = {
      included: meta!.sale!.included,
      extraPrice: meta!.sale!.extraPrice,
      packagePrice: meta!.sale!.packagePrice ?? 0,
      prepaid: meta!.sale!.prepaid ?? 0,
      title,
      payout: await payoutP,
      cur,
      card: Boolean(await cardP),
      order: order ? { status: order.status, total: order.total, extra: order.extra, count: order.photos.length, ref: order.ref, ...orderPaid(order) } : null,
      done: unlockedPhotos(order),
      bonus: bonusUnlocked(order),
      delivered: [...clean.values()].map((c) => ({ url: c.downloadUrl, fileName: c.fileName, webUrl: c.webDownloadUrl, webFileName: c.webFileName })),
    };
  }

  // Klient widzi, ile dni zostało, i może sam przedłużyć dostęp
  // Pasek pojawia się dopiero na 14 dni przed końcem dostępu
  const offerAll = mode === "client" && !preview ? await clientExtendOffer(id, meta).catch(() => null) : null;
  const extendOffer = offerAll && offerAll.daysLeft <= 14 ? offerAll : null;

  return (
    <div className={`gtheme gtheme-${theme} ${scriptFont.variable}`}>
      {!preview && meta?.emails && meta.emails.mode !== "off" && (mode === "guest" ? meta.emails.guests : meta.emails.client) && (
        <EmailGate id={id} via={mode} required={meta.emails.mode === "require"} studio={brand.studioName} lang={lang} />
      )}
      {preview && (
        <p className="preview-banner">
          {lang === "en" ? "Draft preview. Clients will see the gallery once it's published." : "Podgląd wersji roboczej. Klienci zobaczą galerię dopiero po opublikowaniu."}{" "}
          <Link href={`/panel/galeria/${id}`}>{lang === "en" ? "Back to dashboard" : "Wróć do panelu"}</Link>
        </p>
      )}
      <Hero
        id={id}
        pos={meta?.coverPos}
        title={title}
        subtitle={subtitle}
        studio={brand.studioName}
        coverUrl={customCover ?? cover?.webUrl ?? null}
        locked={false}
        error={false}
        lang={lang}
      />

      <div className="g-bar" id="zdjecia">
        {brand.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logoUrl} alt={brand.studioName ?? "Logo fotografa"} className="g-bar-logo" />
        ) : brand.studioName ? (
          <p className="wordmark g-bar-mark g-bar-studio">{brand.studioName}</p>
        ) : (
          <Link href="/" className="wordmark g-bar-mark">
            Lenslie
          </Link>
        )}
        <p className="g-bar-title">{title}</p>
        <div className="g-bar-actions">
          {!preview && meta?.faces?.enabled && meta.faces.paid && (meta.faces.indexed ?? 0) > 0 && visible.length > 0 && (
            <FaceSearch galleryId={id} guestToken={mode === "guest" ? meta.guest?.token : undefined} lang={lang} />
          )}
          {printsOn && (
            <PrintsButton galleryId={id} favorites={favorites?.photos ?? []} own={printsOwn} />
          )}
          {favorites && visible.length > 0 && (
            <FavsButton initial={favorites.photos.length} label={selling ? t.picked : t.favorites} showAll={t.showAll} />
          )}
          {visible.length > 3 && <ViewToggle lang={lang} />}
          {visible.length > 1 && <SlideshowButton lang={lang} />}
          {visible.length > 0 && downloads !== "none" && (
            <DownloadAll
              zipName={`${id}.zip`}
              allowFull={downloads === "all"}
              lang={lang}
              items={visible.map((p) => ({
                url: p.downloadUrl ?? "",
                fileName: p.fileName,
                webUrl: p.webDownloadUrl ?? "",
                webFileName: p.webFileName,
                size: p.size,
              }))}
            />
          )}
          {mode === "client" && meta?.passwordHash && (
            <form method="post" action={`/api/galleries/${id}/lock`}>
              <button type="submit" className="g-logout" aria-label={t.logout} title={t.logout}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="m16 17 5-5-5-5" />
                  <path d="M21 12H9" />
                </svg>
                <span>{t.logout}</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {studioLinks && (
        <StudioLinksBar
          links={studioLinks}
          en={lang === "en"}
          extra={guestsOn ? <GuestUploadButton galleryId={id} lang={lang} token={mode === "guest" ? meta?.guest?.token : undefined} /> : null}
        />
      )}

      <main className="g-photos">
        {clientVideos.length > 0 && <VideoSection videos={clientVideos} lang={lang} />}
        {meta?.welcome && <p className="g-welcome">{meta.welcome}</p>}
        {error && <p className="notice">{t.loadError}</p>}
        {!error && visible.length === 0 && <p className="notice">{t.empty}</p>}
        {visible.length > 0 && (
          <PhotoGrid
            layout={meta?.layout ?? "mozaika"}
            groups={groups}
            zipBase={id}
            musicUrl={musicUrl}
            downloads={downloads}
            watermark={watermark}
            galleryId={id}
            favorites={favorites}
            sale={sale}
            edited={meta?.edited ?? []}
            limit={meta?.pickLimit ?? null}
            prints={printsOn}
            lang={lang}
          />
        )}
        {guestsOn && (
          <GuestWall
            galleryId={id}
            lang={lang}
            owner={gOwner}
            photos={gPhotos.map((p) => ({ name: p.name, url: p.webUrl, downloadUrl: p.downloadUrl, webDownloadUrl: p.webDownloadUrl, fileName: p.fileName }))}
            videos={gVideos.map((v) => ({ name: v.name, src: v.src, iframe: v.iframe, poster: v.poster, downloadUrl: v.downloadUrl, processing: v.processing }))}
          />
        )}
      </main>
      {extendOffer && <ExtendAccess id={id} offer={extendOffer} lang={lang} cur={await ownerCardCur(id, meta).catch(() => null)} />}
      {!preview && !themeOverride && <Track galleryId={id} mode={mode} />}
      <footer className="g-footer">
        {brand.studioName && <span>{brand.studioName} · </span>}
        <a href="https://www.lenslie.com">{t.footer}</a>
      </footer>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Lightbox from "@/components/Lightbox";
import DownloadMenu from "@/components/DownloadMenu";
import DownloadAll from "./DownloadAll";
import { T, type Lang } from "@/lib/i18n";
import { money } from "@/lib/lang";
import { fmtCur, type Cur } from "@/lib/foreign-prices";
import type { Payout, OrderStatus } from "@/lib/sales";
import type { ZipItem } from "@/lib/zip-client";
import { readView } from "./ViewToggle";

export type GridItem = {
  name: string;
  fileName: string;
  webUrl: string;
  // Brak linku = to pobieranie jest wyłączone przez fotografa
  downloadUrl?: string;
  webDownloadUrl?: string;
  webFileName: string;
  // rozmiar oryginału w bajtach (do dzielenia dużych paczek ZIP)
  size?: number;
  // Znak wodny jeszcze się nakłada – pokazujemy nakładkę z napisem
  wmPending?: boolean;
  // Zdjęcie z dostarczonego zamówienia – bez znaku wodnego, do pobrania
  unlocked?: boolean;
};

// Galeria ze sprzedażą zdjęć: pakiet, zamówienie klienta i dane do wpłaty
export type SaleInfo = {
  included: number;
  extraPrice: number;
  packagePrice?: number; // cena pakietu (pierwsze zamówienie)
  prepaid?: number; // ile klient już wpłacił fotografowi (zadatek)
  title: string;
  payout: Payout | null;
  // galeria angielska: ceny w €/$/£ i płatność kartą (Stripe)
  cur?: Cur | null;
  card?: boolean;
  order: { status: OrderStatus; total: number; extra: number; count: number; ref: string; paid?: number; left?: number } | null;
  delivered: ZipItem[];
  // zdjęcia już udostępnione klientowi (przy domówieniu zostają zaznaczone na stałe)
  done?: string[];
  // zdjęcia gratis od fotografa (do pobrania, poza zamówieniem)
  bonus?: string[];
};

function Check({ on, size = 20 }: { on: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" />
      <path d="M8.3 12.3l2.5 2.5 4.9-5.2" fill="none" stroke={on ? "var(--check-ink, #fff)" : "currentColor"} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export type Group = { id: string; name: string | null; photos: GridItem[] };

export type Favorites = { name: string | null; photos: string[] };

function Heart({ on, size = 20 }: { on: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"
        fill={on ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Zdjęcia galerii u klienta: sekcje z menu, pobieranie sekcji, podgląd i pokaz slajdów
export default function PhotoGrid({
  groups,
  layout,
  zipBase,
  musicUrl,
  downloads = "all",
  watermark,
  galleryId,
  favorites,
  sale = null,
  edited = [],
  limit = null,
  lang = "pl",
  prints = false,
}: {
  // odbitki 10×15: klient może zaznaczać zdjęcia do odbitek (przełącznik „do albumu / do odbitek”)
  prints?: boolean;
  groups: Group[];
  layout: "mozaika" | "siatka";
  zipBase: string;
  musicUrl?: string | null;
  downloads?: "all" | "web" | "none";
  watermark?: string | null;
  galleryId?: string;
  // Ulubione: null = funkcja wyłączona (np. link dla gości)
  favorites?: Favorites | null;
  sale?: SaleInfo | null;
  // Zdjęcia podmienione przez fotografa na obrobione (meta.edited)
  edited?: string[];
  // Limit wyboru ulubionych, np. 60 zdjęć do albumu
  limit?: { max: number; label: string } | null;
  lang?: Lang;
}) {
  const [toast, setToast] = useState("");
  const limitMax = !sale && limit && limit.max > 0 ? limit.max : 0;
  const t = T[lang];
  const [order, setOrder] = useState(sale?.order ?? null);
  // domówienie: po udostępnieniu zdjęć klient może zaznaczyć kolejne
  const [adding, setAdding] = useState(false);
  const done = new Set(sale?.done ?? []);
  const bonus = new Set(sale?.bonus ?? []);
  const locked = Boolean(order) && !(adding && order?.status === "delivered");
  const Mark = sale ? Check : Heart;
  const L = sale
    ? { add: t.pick, remove: t.unpick, name: t.picked, showOnly: t.showPicked, none: t.noPicked }
    : { add: t.addFav, remove: t.removeFav, name: t.favorites, showOnly: t.showFavs, none: t.noFavs };
  const cash = (n: number) => (sale?.cur ? fmtCur(n, sale.cur) : money(n, lang, n % 1 !== 0));
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState("");
  // Płatność kartą za dodatkowe zdjęcia – przejście do Stripe
  async function payByCard() {
    setPayBusy(true);
    setPayError("");
    try {
      const res = await fetch(`/api/galleries/${galleryId}/sale-pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ back: window.location.href }),
      });
      const data = await res.json();
      if (!res.ok || !data.redirect) throw new Error(data.error ?? "Could not start the payment.");
      window.location.href = data.redirect;
    } catch (e) {
      setPayError(e instanceof Error ? e.message : "Could not start the payment.");
      setPayBusy(false);
    }
  }
  const orderRef = useRef<HTMLDialogElement>(null);
  const payRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [favs, setFavs] = useState<Set<string>>(new Set(favorites?.photos ?? []));
  // Odbitki: tryb zaznaczania i koszyk (prowadzi go przycisk „Odbitki” na pasku)
  const [pickMode, setPickMode] = useState<"album" | "prints">("album");
  const [printCart, setPrintCart] = useState<Record<string, number>>({});
  useEffect(() => {
    const on = (e: Event) => setPrintCart({ ...((e as CustomEvent<Record<string, number>>).detail ?? {}) });
    window.addEventListener("lenslie:print-cart", on);
    return () => window.removeEventListener("lenslie:print-cart", on);
  }, []);
  // okno „Zamów odbitki” prosi siatkę o listę zdjęć
  useEffect(() => {
    if (!prints) return;
    const on = (e: Event) => (e as CustomEvent<(l: { name: string; url: string; fileName: string }[]) => void>).detail?.(groups.flatMap((g) => g.photos).map((p) => ({ name: p.name, url: p.webUrl, fileName: p.fileName })));
    window.addEventListener("lenslie:print-photos", on);
    return () => window.removeEventListener("lenslie:print-photos", on);
  }, [prints, groups]);
  const printMode = prints && !sale && (pickMode === "prints" || !favorites);
  const printCount = Object.values(printCart).reduce((a, b) => a + b, 0);
  const togglePrint = (name: string) => window.dispatchEvent(new CustomEvent("lenslie:print-set", { detail: { name, qty: printCart[name] ? 0 : 1 } }));
  const PrintIcon = ({ size = 22 }: { size?: number }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="3" y="5" width="14" height="11" rx="1.5" />
      <path d="M7 19h12a2 2 0 0 0 2-2V9" />
      <path d="m6 13 3-3 3 3 2-2 3 3" />
    </svg>
  );
  // aktualne ulubione dla okna „Zamów odbitki”
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("lenslie:favs", { detail: [...favs] }));
  }, [favs]);
  const [who, setWho] = useState<string | null>(favorites?.name ?? null);
  const [onlyFavs, setOnlyFavs] = useState(false);
  // Gotowe zdjęcia klienta (udostępnione + gratisy) – osobna zakładka, żeby nie szukać ich w całej sesji
  const inGallery = useMemo(() => new Set(groups.flatMap((g) => g.photos.map((p) => p.name))), [groups]);
  const doneCount = (sale?.done?.length ?? 0) + (sale?.bonus?.length ?? 0);
  const ready = useMemo(
    () => new Set([...(sale?.done ?? []), ...(sale?.bonus ?? []), ...edited].filter((n) => inGallery.has(n))),
    [sale?.done, sale?.bonus, edited, inGallery],
  );
  // Po oddaniu zamówienia startujemy od gotowych zdjęć; same obrobione (bez zamówienia) – od wszystkich, żeby klient mógł wybierać
  const [view, setView] = useState<"ready" | "all">(doneCount > 0 ? "ready" : "all");
  const readyView = view === "ready" && ready.size > 0 && !adding;
  const totalPhotos = useMemo(() => groups.reduce((n, g) => n + g.photos.length, 0), [groups]);
  // Pasek ulubionych pokazujemy dopiero przy zdjęciach, nie na okładce
  // Pasek ulubionych chowamy na okładce samą klasą na <html> – bez przerysowywania całej siatki w trakcie przewijania
  const pastCover = true;
  useEffect(() => {
    const root = document.documentElement;
    const bar = document.getElementById("zdjecia");
    if (!bar || typeof IntersectionObserver === "undefined") {
      root.classList.add("past-cover");
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => root.classList.toggle("past-cover", e.boundingClientRect.top < window.innerHeight * 0.5),
      { rootMargin: "0px 0px -50% 0px", threshold: [0, 1] }
    );
    io.observe(bar);
    return () => {
      io.disconnect();
      root.classList.remove("past-cover");
    };
  }, []);
  const [pending, setPending] = useState<string | null>(null);
  const [favError, setFavError] = useState("");
  const startRef = useRef<HTMLDialogElement>(null);
  const sendRef = useRef<HTMLDialogElement>(null);

  // Wynik „Znajdź siebie” – pokazujemy tylko zdjęcia z tą osobą
  const [faceSet, setFaceSet] = useState<Set<string> | null>(null);
  useEffect(() => {
    const on = (e: Event) => setFaceSet(new Set((e as CustomEvent<string[]>).detail));
    window.addEventListener("lenslie:faces", on);
    return () => window.removeEventListener("lenslie:faces", on);
  }, []);
  const shownGroups = useMemo(
    () =>
      groups.map((g) => ({
        ...g,
        photos: g.photos.filter((p) => (!onlyFavs || favs.has(p.name)) && (!readyView || ready.has(p.name)) && (!faceSet || faceSet.has(p.name))),
      })),
    [groups, onlyFavs, favs, faceSet, readyView, ready],
  );
  const all = useMemo(() => shownGroups.flatMap((g) => g.photos), [shownGroups]);
  const [open, setOpen] = useState<number | null>(null);
  const [autoplay, setAutoplay] = useState(false);
  const named = shownGroups.filter((g) => g.name && g.photos.length > 0);

  async function favApi(body: Record<string, unknown>) {
    const res = await fetch(`/api/galleries/${galleryId}/selection`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error ?? t.saveError) as Error & { code?: string };
      err.code = data.code;
      throw err;
    }
    return data;
  }

  async function toggleFav(name: string) {
    if (!favorites || locked || done.has(name)) return;
    if (!who) {
      setPending(name);
      setFavError("");
      startRef.current?.showModal();
      return;
    }
    if (limitMax && !favs.has(name) && favs.size >= limitMax) {
      setToast(t.limitReached(limitMax));
      setTimeout(() => setToast(""), 3500);
      return;
    }
    // Od razu zmieniamy serduszko, a serwer potwierdza w tle
    setFavs((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
    try {
      const data = await favApi({ action: "toggle", photo: name });
      setFavs(new Set(data.photos));
    } catch (err) {
      if ((err as { code?: string }).code === "LIMIT") {
        setFavs((prev) => {
          const next = new Set(prev);
          next.delete(name);
          return next;
        });
        setToast(t.limitReached(limitMax));
        setTimeout(() => setToast(""), 3500);
      }
      if ((err as { code?: string }).code === "NO_SELECTION") {
        setWho(null);
        setFavs(new Set());
      }
    }
  }

  async function startSelection(form: HTMLFormElement) {
    const fd = new FormData(form);
    setFavError("");
    try {
      const data = await favApi({ action: "start", name: fd.get("name"), email: fd.get("email") });
      setWho(data.name);
      startRef.current?.close();
      if (pending) {
        const p = pending;
        setPending(null);
        setFavs(new Set([p]));
        const res = await favApi({ action: "toggle", photo: p });
        setFavs(new Set(res.photos));
      }
    } catch (err) {
      setFavError(err instanceof Error ? err.message : t.saveError);
    }
  }

  // przy domówieniu liczą się tylko nowe zdjęcia (pakiet został wykorzystany w pierwszym zamówieniu)
  const over = (n: number) => (sale ? Math.max(0, n - sale.included) : 0);
  const extra = over(favs.size) - over(done.size);
  const extraSum = sale ? Math.round(extra * sale.extraPrice * 100) / 100 : 0;
  // pierwsze zamówienie: pakiet + dodatkowe − wpłacone wcześniej
  const firstOrder = done.size === 0;
  const pkgPrice = sale && firstOrder ? sale.packagePrice ?? 0 : 0;
  const prePaid = sale && firstOrder ? Math.min(sale.prepaid ?? 0, pkgPrice + extraSum) : 0;
  const dueSum = Math.max(0, Math.round((pkgPrice + extraSum - prePaid) * 100) / 100);
  const fresh = [...favs].filter((n) => !done.has(n)).length;

  async function placeOrder(form: HTMLFormElement) {
    const fd = new FormData(form);
    setFavError("");
    setBusy(true);
    try {
      const data = await favApi({ action: "order", note: fd.get("note") });
      setOrder(data.order);
      setAdding(false);
      orderRef.current?.close();
      if (data.order.total > 0) payRef.current?.showModal();
    } catch (err) {
      setFavError(err instanceof Error ? err.message : t.orderError);
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      /* zaznaczenie ręczne */
    }
  }

  const [sent, setSent] = useState("");
  const sending = useRef(false);
  async function sendSelection(form: HTMLFormElement) {
    if (sending.current) return; // podwójne kliknięcie nie wysyła dwa razy
    sending.current = true;
    const fd = new FormData(form);
    setFavError("");
    try {
      await favApi({ action: "note", note: fd.get("note"), notify: true });
      setSent(t.sentThanks);
    } catch (err) {
      setFavError(err instanceof Error ? err.message : t.sendError);
    } finally {
      sending.current = false;
    }
  }

  // Nowy, osobny wybór (np. do albumu) – wysłany zostaje u fotografa bez zmian
  async function newSelection() {
    setFavError("");
    try {
      await favApi({ action: "new" });
      setWho(null);
      setFavs(new Set());
      setSent("");
      sendRef.current?.close();
      startRef.current?.showModal();
    } catch (err) {
      setFavError(err instanceof Error ? err.message : t.saveError);
    }
  }

  // Serduszko na górnym pasku: przełącza „tylko wybrane” i pokazuje liczbę
  useEffect(() => {
    const toggle = () => setOnlyFavs((v) => !v);
    window.addEventListener("lenslie:favs-toggle", toggle);
    return () => window.removeEventListener("lenslie:favs-toggle", toggle);
  }, []);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("lenslie:favs-state", { detail: { count: favs.size, only: onlyFavs } }));
  }, [favs, onlyFavs]);

  // Przycisk „Pokaz slajdów” na górnym pasku galerii
  useEffect(() => {
    const start = () => {
      setAutoplay(true);
      setOpen(0);
    };
    window.addEventListener("lenslie:slideshow", start);
    return () => window.removeEventListener("lenslie:slideshow", start);
  }, []);

  const openAt = (photo: GridItem) => {
    setAutoplay(false);
    setOpen(all.indexOf(photo));
  };

  // Liczba kolumn mozaiki zależnie od szerokości ekranu (jak w CSS: 4 / 3 / 2)
  // Widok „pojedynczo” (przełącznik na pasku): jedna kolumna, zdjęcia jedno pod drugim
  const [single, setSingle] = useState(false);
  useEffect(() => {
    setSingle(readView() === "single");
    const on = (e: Event) => setSingle((e as CustomEvent).detail === "single");
    window.addEventListener("lenslie:view", on);
    return () => window.removeEventListener("lenslie:view", on);
  }, []);
  const [cols, setCols] = useState<number | null>(null);
  useEffect(() => {
    const calc = () => setCols(single ? 1 : window.innerWidth <= 760 ? 2 : window.innerWidth <= 1100 ? 3 : 4);
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, [single]);

  // Proporcje zdjęć – zdjęcie trafia do najkrótszej kolumny, więc kolumny kończą się równo
  const [dims, setDims] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    if (layout === "siatka" || !galleryId) return;
    let stop = false;
    const load = (n = 0) =>
      fetch(`/api/galleries/${galleryId}/dims`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (stop || !d?.dims) return;
          setDims(d.dims);
          if (d.more && n < 4) load(n + 1);
        })
        .catch(() => undefined);
    load();
    return () => {
      stop = true;
    };
  }, [galleryId, layout]);
  const columnsOf = <P extends { name: string }>(photos: P[], n: number): P[][] => {
    const out: P[][] = Array.from({ length: n }, () => []);
    if (!dims) {
      photos.forEach((p, i) => out[i % n].push(p));
      return out;
    }
    const known = Object.values(dims);
    const typical = known.length ? known.sort((a, b) => a - b)[Math.floor(known.length / 2)] : 1.5;
    const h = new Array(n).fill(0);
    for (const p of photos) {
      let c = 0;
      for (let k = 1; k < n; k++) if (h[k] < h[c] - 0.01) c = k;
      out[c].push(p);
      h[c] += 1 / (dims[p.name] || typical) + 0.03;
    }
    return out;
  };

  const renderPhoto = (p: (typeof shownGroups)[number]["photos"][number]) => (
    <figure key={p.name} className="photo">
      <button type="button" className="photo-open" onClick={() => openAt(p)} aria-label={`${t.openPhoto} ${p.fileName}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={p.webUrl}
          alt={p.name}
          loading="lazy"
          decoding="async"
          // Zanim zdjęcie się wczyta, zajmuje miejsce (CSS) – inaczej wszystkie puste miniatury „są w ekranie”
          // i telefon ściąga oraz rozpakowuje dziesiątki dużych zdjęć naraz, co szarpie przewijanie
          ref={(el) => {
            if (el && el.complete) el.dataset.ok = "1";
          }}
          onLoad={(e) => (e.currentTarget.dataset.ok = "1")}
          onError={(e) => (e.currentTarget.dataset.ok = "1")}
          // znana proporcja: miejsce ma od razu właściwy kształt, więc kolumny nie skaczą przy wczytywaniu
          style={layout !== "siatka" && dims?.[p.name] ? { aspectRatio: String(dims[p.name]) } : undefined}
          draggable={downloads !== "none" || p.unlocked}
          onContextMenu={downloads === "none" && !p.unlocked ? (e) => e.preventDefault() : undefined}
        />
      </button>
      {p.wmPending && watermark && (
        <span className="wm-overlay" aria-hidden="true">
          {Array.from({ length: 24 }, () => watermark).join("   ·   ")}
        </span>
      )}
      {!printMode && bonus.has(p.name) && <span className="bonus-tag">{t.bonusTag}</span>}
      {printMode && printCart[p.name] ? (
        <button type="button" className="fav-mark print" onClick={() => togglePrint(p.name)} aria-label={`Usuń z odbitek: ${p.fileName}`}>
          {printCart[p.name]}×
        </button>
      ) : null}
      {!printMode && favorites && favs.has(p.name) &&
        (locked || done.has(p.name) ? (
          <span className={sale ? "fav-mark pick" : "fav-mark"} aria-label={L.name}>
            <Mark on size={18} />
          </span>
        ) : (
          <button type="button" className={sale ? "fav-mark pick" : "fav-mark"} onClick={() => toggleFav(p.name)} aria-label={`${L.remove}: ${p.fileName}`}>
            <Mark on size={18} />
          </button>
        ))}
      <div className="photo-actions">
        {printMode && (
          <button
            type="button"
            className={printCart[p.name] ? "pa-btn fav on" : "pa-btn fav"}
            onClick={() => togglePrint(p.name)}
            aria-pressed={Boolean(printCart[p.name])}
            aria-label={`${printCart[p.name] ? "Usuń z odbitek" : "Dodaj do odbitek"}: ${p.fileName}`}
          >
            <PrintIcon />
            <span>{printCart[p.name] ? "W odbitkach" : "Odbitka"}</span>
          </button>
        )}
        {!printMode && favorites && !locked && !done.has(p.name) && !bonus.has(p.name) && (
          <button
            type="button"
            className={favs.has(p.name) ? "pa-btn fav on" : "pa-btn fav"}
            onClick={() => toggleFav(p.name)}
            aria-pressed={favs.has(p.name)}
            aria-label={`${favs.has(p.name) ? L.remove : L.add}: ${p.fileName}`}
          >
            <Mark on={favs.has(p.name)} size={22} />
            <span>{sale ? (favs.has(p.name) ? t.picked : t.pick) : t.favorites}</span>
          </button>
        )}
        {(downloads !== "none" || p.unlocked) && p.webDownloadUrl && (
          <DownloadMenu
            lang={lang}
            fullUrl={downloads === "all" || p.unlocked ? p.downloadUrl : undefined}
            webUrl={p.webDownloadUrl}
            fileName={p.fileName}
          />
        )}
        <button type="button" className="pa-btn" onClick={() => openAt(p)} aria-label={`${t.enlarge} ${p.fileName}`}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8.5 11h5M11 8.5v5M20 20l-4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span>{t.enlarge}</span>
        </button>
      </div>
    </figure>
  );

  return (
    <>
      {prints && favorites && !sale && (
        <div className="pick-mode" role="radiogroup" aria-label="Zaznaczam zdjęcia">
          <span>Zaznaczam zdjęcia:</span>
          <button type="button" role="radio" aria-checked={pickMode === "album"} className={pickMode === "album" ? "on" : ""} onClick={() => setPickMode("album")}>
            <Heart on={pickMode === "album"} size={15} /> {limit?.label ? limit.label : "do albumu / ulubione"}
          </button>
          <button type="button" role="radio" aria-checked={pickMode === "prints"} className={pickMode === "prints" ? "on" : ""} onClick={() => setPickMode("prints")}>
            <PrintIcon size={15} /> do odbitek{printCount ? ` (${printCount})` : ""}
          </button>
        </div>
      )}
      {named.length > 1 && (
        <nav className="section-nav" aria-label={t.sections}>
          {shownGroups
            .filter((g) => g.photos.length > 0)
            .map((g) => (
              <a key={g.id} href={`#sekcja-${g.id}`}>
                {g.name ?? t.other}
              </a>
            ))}
        </nav>
      )}

      {faceSet && (
        <div className="face-result" role="status">
          <span>{t.faceFound(all.length)}</span>
          <button type="button" className="as-link" onClick={() => setFaceSet(null)}>
            {t.showAllPhotos}
          </button>
        </div>
      )}

      {sale && (
        <section className="sale-card" aria-live="polite">
          {adding ? (
            <>
              <div>
                <h2>{t.addTitle}</h2>
                <p>{t.addLead(cash(sale.extraPrice), sale.extraPrice === 0)}</p>
              </div>
              <div className="sale-card-actions">
                <button type="button" className="as-link" onClick={() => setAdding(false)}>
                  {t.addCancel}
                </button>
              </div>
            </>
          ) : order?.status === "delivered" ? (
            <>
              <div>
                <h2>{t.readyTitle}</h2>
                <p>{t.readyLead(sale.delivered.length)}</p>
              </div>
              <div className="sale-card-actions">
                <DownloadAll items={sale.delivered} zipName={`${zipBase}-moje-zdjecia.zip`} label={t.downloadMine} lang={lang} />
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setOnlyFavs(false);
                    setView("all");
                    setAdding(true);
                  }}
                >
                  {t.addMore}
                </button>
              </div>
            </>
          ) : order ? (
            <>
              <div>
                <h2>{t.orderPlaced}</h2>
                <p>
                  {order.status === "paid"
                    ? t.statusPaid
                    : order.total > 0
                      ? sale.card
                        ? `To pay: ${cash(order.total)}. Pay by card and download your photos without the watermark right away.`
                        : order.paid
                          ? `${t.statusOrdered(cash(order.left ?? order.total))} ${lang === "en" ? `(paid so far: ${cash(order.paid)} of ${cash(order.total)})` : `(wpłacono już ${cash(order.paid)} z ${cash(order.total)})`}`
                          : t.statusOrdered(cash(order.total))
                      : t.statusOrderedFree}
                </p>
              </div>
              {((order.status === "ordered" && order.total > 0) || sale.delivered.length > 0) && (
                <div className="sale-card-actions">
                  {sale.delivered.length > 0 && (
                    <DownloadAll items={sale.delivered} zipName={`${zipBase}-moje-zdjecia.zip`} label={t.downloadEarlier} lang={lang} />
                  )}
                  {order.status === "ordered" && order.total > 0 && (
                    <button type="button" className="btn" onClick={() => payRef.current?.showModal()}>
                      {sale.card ? `Pay ${cash(order?.total ?? 0)} by card` : t.howToPay}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div>
              <h2>{t.saleTitle}</h2>
              <p>{t.saleLead(sale.included, cash(sale.extraPrice), sale.extraPrice === 0)}</p>
              <p className="sale-pkg-note">
                {lang === "en"
                  ? "Once your photographer delivers your order, you will download all your photos at once with one button."
                  : "Gdy fotograf udostępni zamówienie, pobierzesz wszystkie swoje zdjęcia naraz jednym przyciskiem."}
              </p>
              {(pkgPrice > 0 || prePaid > 0) && (
                <p className="sale-pkg-note">
                  {lang === "en"
                    ? `${pkgPrice > 0 ? `Package price: ${cash(pkgPrice)}.` : ""}${prePaid > 0 ? ` Already paid: ${cash(prePaid)}.` : ""}`
                    : `${pkgPrice > 0 ? `Cena pakietu: ${cash(pkgPrice)}.` : ""}${prePaid > 0 ? ` Wpłacono już: ${cash(prePaid)}.` : ""}`}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {ready.size > 0 && (doneCount > 0 || ready.size < totalPhotos) && !adding && !printMode && (
        <div className="ready-tabs" role="tablist" aria-label={lang === "en" ? "Photos" : "Zdjęcia"}>
          <button
            type="button"
            role="tab"
            aria-selected={readyView}
            className={readyView ? "on" : undefined}
            onClick={() => {
              setOnlyFavs(false);
              setView("ready");
            }}
          >
            {doneCount > 0 ? t.readyTab : lang === "en" ? "Edited" : "Obrobione"} <span>{ready.size}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!readyView}
            className={!readyView ? "on" : undefined}
            onClick={() => {
              setOnlyFavs(false);
              setView("all");
            }}
          >
            {doneCount > 0 ? t.allTab : lang === "en" ? "All photos" : "Wszystkie zdjęcia"} <span>{totalPhotos}</span>
          </button>
        </div>
      )}

      {onlyFavs && all.length === 0 && <p className="notice">{L.none}</p>}

      {shownGroups
        .filter((g) => g.photos.length > 0)
        .map((g) => (
          <section key={g.id} id={`sekcja-${g.id}`} className="client-section" aria-label={g.name ?? t.otherPhotos}>
            {named.length > 0 && (
              <div className="section-head">
                <h2>{g.name ?? t.otherPhotos}</h2>
                {downloads !== "none" && !sale && (
                  <DownloadAll
                    small
                    label={t.downloadSection}
                    lang={lang}
                    allowFull={downloads === "all"}
                    zipName={`${zipBase}-${slug(g.name ?? "pozostale")}.zip`}
                    items={g.photos.map((p) => ({
                      url: p.downloadUrl ?? "",
                      fileName: p.fileName,
                      webUrl: p.webDownloadUrl ?? "",
                      webFileName: p.webFileName,
                      size: p.size,
                    }))}
                  />
                )}
              </div>
            )}
            {layout !== "siatka" && cols ? (
              // mozaika: zdjęcia rozkładane wierszami (1 lewa, 2 prawa…) – kolejność jak w panelu
              <div className={single ? "client-grid cols single" : "client-grid cols"}>
                {columnsOf(g.photos, cols).map((col, c) => (
                  <div key={c} className="grid-col">
                    {col.map(renderPhoto)}
                  </div>
                ))}
              </div>
            ) : (
              <div className={`${layout === "siatka" ? "client-grid even" : "client-grid"}${single ? " single" : ""}`}>{g.photos.map(renderPhoto)}</div>
            )}
          </section>
        ))}

      {open !== null && all[open] && (
        <Lightbox
          items={all.map((p) => ({
            url: p.webUrl,
            name: p.fileName,
            downloadUrl: p.downloadUrl,
            webDownloadUrl: p.webDownloadUrl,
          }))}
          index={open}
          onIndex={setOpen}
          onClose={() => {
            setOpen(null);
            setAutoplay(false);
          }}
          autoplay={autoplay}
          musicUrl={musicUrl}
          allowDownload={downloads !== "none" || all.some((p) => p.unlocked)}
          lang={lang}
          tools={
            printMode
              ? (i) => {
                  const p = all[i];
                  if (!p) return null;
                  const on = Boolean(printCart[p.name]);
                  return (
                    <button
                      type="button"
                      className={on ? "lb-btn lb-fav on" : "lb-btn lb-fav"}
                      onClick={() => togglePrint(p.name)}
                      aria-pressed={on}
                      aria-label={on ? "Usuń z odbitek" : "Dodaj do odbitek"}
                      title={on ? "Usuń z odbitek" : "Dodaj do odbitek"}
                    >
                      <PrintIcon />
                    </button>
                  );
                }
              : favorites && !locked
              ? (i) => {
                  const p = all[i];
                  if (!p || done.has(p.name)) return null;
                  const on = favs.has(p.name);
                  return (
                    <button
                      type="button"
                      className={on ? "lb-btn lb-fav on" : "lb-btn lb-fav"}
                      onClick={() => toggleFav(p.name)}
                      aria-pressed={on}
                      aria-label={on ? L.remove : L.add}
                      title={on ? L.remove : L.add}
                    >
                      <Mark on={on} />
                    </button>
                  );
                }
              : undefined
          }
        />
      )}

      {sale && favorites && pastCover && (favs.size > 0 || onlyFavs || locked) && (
        <div className="fav-bar sale-bar" role="region" aria-label={t.picked}>
          <span className="fav-count">
            <Check on size={16} />{" "}
            {locked ? favs.size : done.size ? t.addCount(fresh) : t.saleCount(favs.size, sale.included)}
            {!locked && extra > 0 && sale.extraPrice > 0 && <em> {t.saleExtra(extra, cash(extraSum))}</em>}
            {!locked && (pkgPrice > 0 || prePaid > 0) && favs.size > 0 && (
              <em>
                {" "}
                · {lang === "en" ? "to pay" : "do zapłaty"} {cash(dueSum)}
              </em>
            )}
          </span>
          <button type="button" onClick={() => setOnlyFavs((v) => !v)}>
            {onlyFavs ? t.showAll : L.showOnly}
          </button>
          {!locked ? (
            <button
              type="button"
              className="fav-send"
              disabled={favs.size === 0 || (done.size > 0 && fresh === 0)}
              onClick={() => {
                setFavError("");
                orderRef.current?.showModal();
              }}
            >
              {t.order}
            </button>
          ) : order?.status === "ordered" && order.total > 0 ? (
            <button type="button" className="fav-send" onClick={() => payRef.current?.showModal()}>
              {sale.card ? `Pay ${cash(order?.total ?? 0)} by card` : t.howToPay}
            </button>
          ) : null}
        </div>
      )}

      {toast && (
        <p className="fav-toast" role="status">
          {toast}
        </p>
      )}

      {printMode && printCount > 0 && (
        <div className="fav-bar" role="region" aria-label="Odbitki">
          <span className="fav-count">
            <PrintIcon size={16} /> {printCount} {printCount === 1 ? "odbitka" : printCount % 10 >= 2 && printCount % 10 <= 4 && (printCount % 100 < 12 || printCount % 100 > 14) ? "odbitki" : "odbitek"}
          </span>
          <button type="button" className="fav-send" onClick={() => window.dispatchEvent(new Event("lenslie:print-open"))}>
            Zamów odbitki
          </button>
        </div>
      )}

      {!printMode && !sale && favorites && pastCover && (favs.size > 0 || onlyFavs) && (
        <div className="fav-bar" role="region" aria-label={t.favorites}>
          <span className={limitMax && favs.size >= limitMax ? "fav-count full" : "fav-count"}>
            <Heart on size={16} /> {limitMax ? `${favs.size} / ${limitMax}` : favs.size}
          </span>
          <button type="button" onClick={() => setOnlyFavs((v) => !v)}>
            {onlyFavs ? t.showAll : t.showFavs}
          </button>
          <button
            type="button"
            className="fav-send"
            onClick={() => {
              setSent("");
              setFavError("");
              sendRef.current?.showModal();
            }}
          >
            {t.sendToPhotographer}
          </button>
        </div>
      )}

      {favorites && (
        <>
          <dialog
            ref={startRef}
            className="modal"
            aria-labelledby="fav-start"
            onClick={(e) => {
              if (e.target === startRef.current) startRef.current?.close();
            }}
          >
            <form
              className="modal-body"
              onSubmit={(e) => {
                e.preventDefault();
                startSelection(e.currentTarget);
              }}
            >
              <h2 id="fav-start">{sale ? t.saleTitle : t.favTitle}</h2>
              <p className="modal-lead">
                {sale
                  ? t.saleLead(sale.included, cash(sale.extraPrice), sale.extraPrice === 0)
                  : limitMax
                    ? t.limitLead(limitMax, limit?.label ?? "")
                    : t.favLead}
              </p>
              <label htmlFor="fav-name">{t.name}</label>
              <input id="fav-name" name="name" required maxLength={80} autoComplete="given-name" autoFocus />
              <label htmlFor="fav-email">{sale ? t.emailNotify : t.emailOptional}</label>
              <input id="fav-email" name="email" type="email" maxLength={120} autoComplete="email" />
              {favError && (
                <p className="error" role="alert">
                  {favError}
                </p>
              )}
              <div className="modal-actions">
                <button type="button" className="as-link" onClick={() => startRef.current?.close()}>
                  {t.cancel}
                </button>
                <button type="submit" className="btn">
                  {t.startChoosing}
                </button>
              </div>
            </form>
          </dialog>

          <dialog
            ref={sendRef}
            className="modal"
            aria-labelledby="fav-send"
            onClick={(e) => {
              if (e.target === sendRef.current) sendRef.current?.close();
            }}
          >
            <form
              className="modal-body"
              onSubmit={(e) => {
                e.preventDefault();
                sendSelection(e.currentTarget);
              }}
            >
              <h2 id="fav-send">{t.sendTitle}</h2>
              {sent ? (
                <>
                  <p className="modal-lead">{sent}</p>
                  {!sale && <p className="hint-inline">{t.newSelHint}</p>}
                  <div className="modal-actions">
                    {!sale ? (
                      <button type="button" className="as-link" onClick={newSelection}>
                        {t.newSel}
                      </button>
                    ) : (
                      <span />
                    )}
                    <button type="button" className="btn" onClick={() => sendRef.current?.close()}>
                      {t.close}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="modal-lead">
                    {t.sendLead(favs.size)}
                  </p>
                  <label htmlFor="fav-note">{t.messageOptional}</label>
                  <textarea id="fav-note" name="note" rows={4} maxLength={2000} className="modal-textarea" />
                  {favError && (
                    <p className="error" role="alert">
                      {favError}
                    </p>
                  )}
                  <div className="modal-actions">
                    <button type="button" className="as-link" onClick={() => sendRef.current?.close()}>
                      {t.cancel}
                    </button>
                    <button type="submit" className="btn">
                      {t.send}
                    </button>
                  </div>
                </>
              )}
            </form>
          </dialog>
        </>
      )}

      {sale && (
        <>
          <dialog
            ref={orderRef}
            className="modal"
            aria-labelledby="sale-order"
            onClick={(e) => {
              if (e.target === orderRef.current) orderRef.current?.close();
            }}
          >
            <form
              className="modal-body"
              onSubmit={(e) => {
                e.preventDefault();
                placeOrder(e.currentTarget);
              }}
            >
              <h2 id="sale-order">{t.orderTitle}</h2>
              <dl className="sale-sum">
                <div>
                  <dt>{t.orderChosen}</dt>
                  <dd>{done.size ? fresh : favs.size}</dd>
                </div>
                {sale.included > 0 && done.size === 0 && (
                  <div>
                    <dt>{t.orderIncluded}</dt>
                    <dd>{Math.min(favs.size, sale.included)}</dd>
                  </div>
                )}
                {extra > 0 && sale.extraPrice > 0 && (
                  <div>
                    <dt>{t.orderExtra}</dt>
                    <dd>
                      {extra} × {cash(sale.extraPrice)}
                    </dd>
                  </div>
                )}
                {pkgPrice > 0 && (
                  <div>
                    <dt>{lang === "en" ? "Package" : "Pakiet"}</dt>
                    <dd>{cash(pkgPrice)}</dd>
                  </div>
                )}
                {prePaid > 0 && (
                  <div>
                    <dt>{lang === "en" ? "Already paid" : "Wpłacono wcześniej"}</dt>
                    <dd>−{cash(prePaid)}</dd>
                  </div>
                )}
                <div className="sale-total">
                  <dt>{t.orderTotal}</dt>
                  <dd>{cash(dueSum)}</dd>
                </div>
              </dl>
              <label htmlFor="sale-note">{t.messageOptional}</label>
              <textarea id="sale-note" name="note" rows={3} maxLength={2000} className="modal-textarea" />
              <p className="hint-inline">{t.orderWarn}</p>
              {favError && (
                <p className="error" role="alert">
                  {favError}
                </p>
              )}
              <div className="modal-actions">
                <button type="button" className="as-link" onClick={() => orderRef.current?.close()}>
                  {t.cancel}
                </button>
                <button type="submit" className="btn" disabled={busy || favs.size === 0}>
                  {busy ? t.ordering : t.placeOrder}
                </button>
              </div>
            </form>
          </dialog>

          <dialog
            ref={payRef}
            className="modal"
            aria-labelledby="sale-pay"
            onClick={(e) => {
              if (e.target === payRef.current) payRef.current?.close();
            }}
          >
            <div className="modal-body">
              <h2 id="sale-pay">{t.payTitle}</h2>
              <p className="modal-lead">
                {sale.card
                  ? "Pay securely by card, Apple Pay or Google Pay. Your photos unlock right after payment – in full resolution, without the watermark."
                  : t.payLead}
              </p>
              {order && (
                <dl className="sale-sum pay">
                  <div className="sale-total">
                    <dt>{t.amount}</dt>
                    <dd>{cash(!sale.card && order.paid ? (order.left ?? order.total) : order.total)}</dd>
                  </div>
                  {!sale.card && sale.payout?.account && (
                    <>
                      <div>
                        <dt>{t.recipient}</dt>
                        <dd>{sale.payout.holder}</dd>
                      </div>
                      <div>
                        <dt>{t.account}</dt>
                        <dd>
                          <span className="mono">{sale.payout.account}</span>
                          <button type="button" className="as-link" onClick={() => copy(sale.payout!.account.replace(/\s/g, ""), "acc")}>
                            {copied === "acc" ? t.copied : t.copy}
                          </button>
                        </dd>
                      </div>
                      {sale.payout.swift && (
                        <div>
                          <dt>SWIFT / BIC</dt>
                          <dd>
                            <span className="mono">{sale.payout.swift}</span>
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt>{t.transferTitle}</dt>
                        <dd>
                          <span>{`${sale.title.slice(0, 60)} ${order.ref}`}</span>
                          <button type="button" className="as-link" onClick={() => copy(`${sale.title.slice(0, 60)} ${order.ref}`, "title")}>
                            {copied === "title" ? t.copied : t.copy}
                          </button>
                        </dd>
                      </div>
                    </>
                  )}
                  {!sale.card && sale.payout?.paypal && (
                    <div>
                      <dt>PayPal</dt>
                      <dd>
                        {sale.payout.paypal.startsWith("https://") ? (
                          <a href={sale.payout.paypal} target="_blank" rel="noopener noreferrer">
                            {sale.payout.paypal.replace("https://", "")}
                          </a>
                        ) : (
                          <>
                            <span className="mono">{sale.payout.paypal}</span>
                            <button type="button" className="as-link" onClick={() => copy(sale.payout!.paypal!, "pp")}>
                              {copied === "pp" ? t.copied : t.copy}
                            </button>
                          </>
                        )}
                      </dd>
                    </div>
                  )}
                  {!sale.card && sale.payout?.blik && (
                    <div>
                      <dt>{t.blik}</dt>
                      <dd>
                        <span className="mono">{sale.payout.blik}</span>
                        <button type="button" className="as-link" onClick={() => copy(sale.payout!.blik.replace(/\s/g, ""), "blik")}>
                          {copied === "blik" ? t.copied : t.copy}
                        </button>
                      </dd>
                    </div>
                  )}
                </dl>
              )}
              {!sale.card && !sale.payout && <p className="hint-inline">{t.noPayout}</p>}
              {payError && (
                <p className="error" role="alert">
                  {payError}
                </p>
              )}
              <div className="modal-actions">
                {sale.card && order && order.status === "ordered" ? (
                  <button type="button" className="btn btn-dark" disabled={payBusy} onClick={payByCard}>
                    {payBusy ? "Redirecting to payment…" : `Pay ${cash(order.total)} by card`}
                  </button>
                ) : (
                  <span />
                )}
                <button type="button" className="btn" onClick={() => payRef.current?.close()}>
                  {t.close}
                </button>
              </div>
            </div>
          </dialog>
        </>
      )}
    </>
  );
}

function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

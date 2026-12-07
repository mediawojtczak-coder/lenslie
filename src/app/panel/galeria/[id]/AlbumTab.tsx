"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";
import {
  ALBUM_LINE_COLORS,
  LINE_HEX,
  type AlbumLineColor,
  ALBUM_FORMATS,
  albumFormat,
  pageRatio,
  ALBUM_STYLES,
  BG_COLORS,
  ALBUM_BGS,
  ALBUM_FRAMES,
  isBlurBg,
  backgroundPhoto,
  type AlbumFrame,
  emptyProject,
  pageRange,
  PAGE_OPTIONS,
  generateAlbum,
  layoutSpread,
  usedPhotos,
  type AlbumBg,
  type AlbumProject,
  type AlbumStyle,
  type Spread,
} from "@/lib/album-layout";
import AlbumSubCard from "@/app/panel/albumy/AlbumSubCard";
import AlbumSpreadView from "./AlbumSpreadView";
import SpreadEditor from "./SpreadEditor";
import CoverDesigner from "./CoverDesigner";
import { coupleTitle } from "@/lib/album-cover";
import PrintOrderCard from "./PrintOrderCard";
import AlbumProofCard from "./AlbumProofCard";
import AlbumProofBanner from "./AlbumProofBanner";
import type { Billing } from "@/lib/billing";

type Photo = { name: string; url: string };
type Selection = { id: string; name: string; photos: string[] };
type Pick = { spread: string; slot: number } | null;

const MAX_SLOTS = 8;

// Projektor albumów w galerii: projekt z wyboru klienta, prosta edycja i pliki do druku
// rozkładówka w px przy 300 dpi (z opcjonalnym spadem 3 mm) – punkt wyjścia do wpisania wymiarów z drukarni
function spreadPx(size: string, bleed: boolean) {
  const f = albumFormat(size);
  const b = bleed ? 0.3 : 0;
  return { w: Math.round(((f.w * 2 + 2 * b) * 300) / 2.54), h: Math.round(((f.h + 2 * b) * 300) / 2.54) };
}

export default function AlbumTab({
  id,
  galleryTitle,
  subtitle,
  photos,
  selections,
  initial,
  active,
  freeTrial = false,
  labCovers = false,
  paidUntil,
  balance,
  billing,
  clientEmail = "",
}: {
  id: string;
  galleryTitle: string;
  subtitle: string;
  photos: Photo[];
  selections: Selection[];
  initial: AlbumProject | null;
  active: boolean;
  freeTrial?: boolean;
  labCovers?: boolean; // okładka w proporcjach Uwolnij Kolory – na razie tylko konto administratora
  paidUntil: string | null;
  balance: number;
  billing: Billing;
  clientEmail?: string;
}) {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const byName = useMemo(() => new Map(photos.map((p) => [p.name, p])), [photos]);
  const allPicked = useMemo(() => {
    const seen = new Set<string>();
    const order = photos.map((p) => p.name);
    for (const s of selections) for (const n of s.photos) seen.add(n);
    return order.filter((n) => seen.has(n));
  }, [photos, selections]);

  const [project, setProject] = useState<AlbumProject>(
    () => {
      const p = initial ?? emptyProject(selections.length === 1 ? selections[0].id : "all", coupleTitle(galleryTitle), subtitle);
      return { ...p, size: albumFormat(p.size).id }; // starsze projekty: 20 -> "20x20"
    },
  );
  const fmt = albumFormat(project.size);
  const ratio = fmt.w / fmt.h;
  const [pick, setPick] = useState<Pick>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [addTo, setAddTo] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState<{ done: number; total: number } | null>(null);
  const [exporting, setExporting] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const firstSave = useRef(true);

  // Zdjęcia źródłowe: wybór jednego klienta albo wszystkie wybory razem (w kolejności galerii)
  const source = useMemo(() => {
    if (project.source === "all") return allPicked;
    const s = selections.find((x) => x.id === project.source);
    if (!s) return allPicked;
    const set = new Set(s.photos);
    return photos.map((p) => p.name).filter((n) => set.has(n));
  }, [project.source, selections, photos, allPicked]);

  const used = useMemo(() => usedPhotos(project.spreads), [project.spreads]);
  const unused = source.filter((n) => !used.has(n) && byName.has(n));
  const photoCount = used.size;

  // Zapis projektu (z opóźnieniem, żeby nie zapisywać przy każdym kliknięciu)
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    setSaved("saving");
    const h = setTimeout(async () => {
      const res = await fetch(`/api/galleries/${id}/album`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", project }),
      }).catch(() => null);
      setSaved(res?.ok ? "saved" : "idle");
    }, 900);
    return () => clearTimeout(h);
  }, [project, id]);

  const update = (patch: Partial<AlbumProject>) => setProject((p) => ({ ...p, ...patch }));

  // Proporcje zdjęć (wczytujemy podglądy tylko raz – zapisują się w projekcie)
  async function ensureAspects(names: string[]) {
    const missing = names.filter((n) => !project.aspects[n] && byName.has(n));
    if (!missing.length) return project.aspects;
    const found: Record<string, number> = {};
    let done = 0;
    setAnalyzing({ done: 0, total: missing.length });
    let next = 0;
    const worker = async () => {
      while (next < missing.length) {
        const n = missing[next++];
        found[n] = await new Promise<number>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img.naturalWidth / Math.max(1, img.naturalHeight));
          img.onerror = () => resolve(1.5);
          img.src = byName.get(n)!.url;
        });
        setAnalyzing({ done: ++done, total: missing.length });
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    setAnalyzing(null);
    return { ...project.aspects, ...found };
  }

  async function generate(newSeed: boolean, pagesOverride?: number | null) {
    const pagesWanted = pagesOverride === undefined ? (project.pages ?? null) : pagesOverride;
    setError("");
    if (!source.length) {
      setError(t("Klient nie wybrał jeszcze zdjęć do albumu.", "Your client hasn't picked any photos for the album yet."));
      return;
    }
    if (project.spreads.length && !window.confirm(t("Wygenerować projekt od nowa? Twoje zmiany zostaną zastąpione.", "Generate the design again? Your edits will be replaced."))) return;
    const aspects = await ensureAspects(source);
    const seed = newSeed || !project.spreads.length ? Math.floor(Math.random() * 1e9) : project.seed;
    setPick(null);
    setAddTo(null);
    setProject((p) => ({ ...p, aspects, seed, pages: pagesWanted, spreads: generateAlbum(source, aspects, p.style, seed, p.titlePage, pagesWanted, pageRatio(p.size)) }));
  }

  // ===== Edycja =====

  const relayout = (s: Spread, names: string[], variant = 0): Spread | null =>
    names.length ? { ...layoutSpread(names, project.aspects, project.style, variant, project.seed, ratio), id: s.id } : null;

  const setSpreads = (fn: (list: Spread[]) => Spread[]) => setProject((p) => ({ ...p, spreads: fn(p.spreads) }));

  function changeLayout(s: Spread) {
    const r = relayout(s, s.slots.map((x) => x.photo), s.variant + 1);
    if (r) setSpreads((list) => list.map((x) => (x.id === s.id ? r : x)));
  }

  function move(index: number, dir: -1 | 1) {
    setSpreads((list) => {
      const j = index + dir;
      if (j < 0 || j >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[j]] = [copy[j], copy[index]];
      return copy;
    });
  }

  function removeSpread(s: Spread) {
    setPick(null);
    setSpreads((list) => list.filter((x) => x.id !== s.id));
  }

  function removePhoto(sp: Spread, slot: number) {
    setPick(null);
    const names = sp.slots.map((x) => x.photo).filter((_, i) => i !== slot);
    const r = relayout(sp, names);
    setSpreads((list) => (r ? list.map((x) => (x.id === sp.id ? r : x)) : list.filter((x) => x.id !== sp.id)));
  }

  function clickPhoto(sp: Spread, slot: number) {
    if (!pick) return setPick({ spread: sp.id, slot });
    if (pick.spread === sp.id && pick.slot === slot) return setPick(null);
    // zamiana dwóch zdjęć (także między rozkładówkami); układ dopasowuje się do proporcji
    const a = project.spreads.find((x) => x.id === pick.spread)!;
    const pa = a.slots[pick.slot].photo;
    const pb = sp.slots[slot].photo;
    setSpreads((list) =>
      list.map((x) => {
        if (x.id !== a.id && x.id !== sp.id) return x;
        const names = x.slots.map((s, i) => {
          if (x.id === a.id && i === pick.slot) return pb;
          if (x.id === sp.id && i === slot) return pa;
          return s.photo;
        });
        if (x.id === a.id && x.id === sp.id) {
          // ta sama rozkładówka: zamieniamy miejscami w tych samych ramkach
          return { ...x, slots: x.slots.map((s, i) => ({ ...s, photo: names[i], fx: undefined, fy: undefined })) };
        }
        return relayout(x, names) ?? x;
      }),
    );
    setPick(null);
  }


  async function clickUnused(name: string) {
    const aspects = await ensureAspects([name]);
    if (aspects !== project.aspects) update({ aspects });
    const asp = { ...project.aspects, ...aspects };
    const lay = (names: string[], s: Spread) => ({ ...layoutSpread(names, asp, project.style, 0, project.seed, ratio), id: s.id });
    if (pick) {
      // zamiana wybranego zdjęcia na nieużyte
      setSpreads((list) => list.map((x) => (x.id !== pick.spread ? x : lay(x.slots.map((s, i) => (i === pick.slot ? name : s.photo)), x))));
      setPick(null);
      return;
    }
    if (addTo) {
      setSpreads((list) => list.map((x) => (x.id !== addTo || x.slots.length >= MAX_SLOTS ? x : lay([...x.slots.map((s) => s.photo), name], x))));
      return;
    }
    // bez zaznaczenia: nowa rozkładówka na końcu
    setSpreads((list) => [...list, layoutSpread([name], asp, project.style, 0, project.seed, ratio)]);
  }

  async function download(pages = false) {
    setError("");
    try {
      const names = [...used];
      const res = await fetch(`/api/galleries/${id}/album`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "export", names }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
      setExporting({ done: 0, total: project.spreads.length });
      const { exportAlbum } = await import("@/lib/album-render");
      const fallback = Object.fromEntries(photos.map((p) => [p.name, p.url]));
      const slug = (galleryTitle || "album").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "album";
      const zip = await exportAlbum(project, data.urls ?? {}, fallback, (done, total) => setExporting({ done, total }), slug, pages);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(zip);
      a.download = `${slug}-album-${fmt.id}${pages ? "-strony" : ""}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Nie udało się przygotować plików.", "Could not prepare the files."));
    } finally {
      setExporting(null);
    }
  }

  const styleName: Record<AlbumStyle, string> = {
    atelier: t("Atelier", "Atelier"),
    minimal: t("Minimal", "Minimal"),
    editorial: t("Magazyn", "Editorial"),
    classic: t("Klasyczny", "Classic"),
  };
  const bgName: Record<AlbumBg, string> = {
    white: t("Białe", "White"),
    ivory: t("Kremowe", "Ivory"),
    black: t("Czarne", "Black"),
    "blur-light": t("Rozmyte zdjęcie – jasne", "Blurred photo – light"),
    "blur-dark": t("Rozmyte zdjęcie – ciemne", "Blurred photo – dark"),
  };
  const frameName: Record<AlbumFrame, string> = {
    white: t("Biała ramka", "White border"),
    line: t("Cienka linia", "Fine line"),
    none: t("Bez ramki", "No border"),
  };
  const frameStyle = project.frame ?? "none";
  // wymiary pliku z drukarni: pola tekstowe (żeby dało się wpisywać) i podpowiedź, ile wyjdzie spadu
  const [labW, setLabW] = useState(String(project.printPx?.w ?? ""));
  const [labH, setLabH] = useState(String(project.printPx?.h ?? ""));
  const labNote = (() => {
    const px = project.printPx;
    if (!px) return "";
    const f = albumFormat(project.size);
    const mm = (v: number) => (v * 25.4) / 300;
    const s = Math.min(px.w / ((f.w * 2 * 300) / 2.54), px.h / ((f.h * 300) / 2.54));
    const bx = Math.max(0, (mm(px.w) - f.w * 20 * s) / 2);
    const by = Math.max(0, (mm(px.h) - f.h * 10 * s) / 2);
    const r = (v: number) => (Math.round(v * 10) / 10).toLocaleString(lang === "en" ? "en-GB" : "pl-PL");
    return t(
      `${r(mm(px.w))}×${r(mm(px.h))} mm przy 300 dpi · spad ${r(bx)} mm po bokach, ${r(by)} mm u góry i dołu`,
      `${r(mm(px.w))}×${r(mm(px.h))} mm at 300 dpi · bleed ${r(bx)} mm at the sides, ${r(by)} mm top and bottom`,
    );
  })();
  const lineName: Record<AlbumLineColor, string> = {
    auto: t("Stonowana", "Subtle"),
    white: t("Biała", "White"),
    gold: t("Złota", "Gold"),
    beige: t("Beżowa", "Beige"),
  };
  // nowy format: te same zdjęcia na tych samych rozkładówkach, układy dopasowane do proporcji strony
  function changeFormat(size: string) {
    const r = pageRatio(size);
    setProject((p) => ({
      ...p,
      size,
      spreads: p.spreads.map((sp) =>
        sp.kind === "title" ? sp : { ...layoutSpread(sp.slots.map((x) => x.photo), p.aspects, p.style, 0, p.seed, r), id: sp.id },
      ),
    }));
  }

  function cycleBg(sp: Spread) {
    const names = sp.slots.map((x) => x.photo);
    if (!names.length) return;
    const cur = backgroundPhoto(sp);
    const next = names[(names.indexOf(cur ?? "") + 1) % names.length];
    setSpreads((list) => list.map((x) => (x.id === sp.id ? { ...x, bgPhoto: next } : x)));
  }
  const pages = project.spreads.length * 2;

  return (
    <div className="alb">
      <AlbumProofBanner id={id} />
      <section className="settings-card alb-setup">
        <div className="alb-head">
          <div>
            <h2>{t("Projektor albumów", "Album designer")}</h2>
            <p className="hint-inline">
              {t(
                "Klient zaznacza w galerii zdjęcia do albumu (serduszko). Lenslie układa z nich gotowe rozkładówki – możesz je poprawić i pobrać pliki do drukarni.",
                "Your client marks album photos in the gallery (heart). Lenslie lays them out into finished spreads – adjust them and download print-ready files.",
              )}
            </p>
          </div>
          {saved !== "idle" && <span className="alb-saved">{saved === "saving" ? t("Zapisuję…", "Saving…") : t("Zapisano", "Saved")}</span>}
        </div>

        <div className="alb-controls">
          <label className="alb-field">
            <span>{t("Zdjęcia z wyboru", "Photos from")}</span>
            <select className="plain-select" value={project.source} onChange={(e) => update({ source: e.target.value })}>
              <option value="all">
                {t("Wszystkie wybory klientów", "All client selections")} ({allPicked.length})
              </option>
              {selections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name || t("Klient", "Client")} ({s.photos.length})
                </option>
              ))}
            </select>
          </label>

          <label className="alb-field">
            <span>{t("Format (strona)", "Size (page)")}</span>
            <select
              className="plain-select alb-format"
              value={fmt.id}
              onChange={(e) => changeFormat(e.target.value)}
            >
              {([
                [t("Kwadratowe", "Square"), (f: { w: number; h: number }) => f.w === f.h],
                [t("Poziome", "Landscape"), (f: { w: number; h: number }) => f.w > f.h],
                [t("Pionowe", "Portrait"), (f: { w: number; h: number }) => f.w < f.h],
              ] as const).map(([label, test]) => (
                <optgroup key={label} label={label}>
                  {ALBUM_FORMATS.filter(test).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.w}×{f.h} cm{/\((A\d)\)/.exec(f.labs)?.[1] ? ` (${/\((A\d)\)/.exec(f.labs)![1]})` : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <div className="alb-field">
            <span>{t("Styl", "Style")}</span>
            <div className="seg">
              {ALBUM_STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={project.style === s ? "on" : ""}
                  onClick={() =>
                    // nowy styl: te same zdjęcia na tych samych rozkładówkach, nowe układy
                    setProject((p) => ({
                      ...p,
                      style: s,
                      // „Atelier” wygląda najlepiej na rozmytym tle ze zdjęciami w białych ramkach
                      ...(s === "atelier" && !isBlurBg(p.bg) ? { bg: "blur-light" as AlbumBg, frame: "white" as AlbumFrame } : {}),
                      spreads: p.spreads.map((sp) =>
                        sp.kind === "title" ? sp : { ...layoutSpread(sp.slots.map((x) => x.photo), p.aspects, s, 0, p.seed, pageRatio(p.size)), id: sp.id },
                      ),
                    }))
                  }
                >
                  {styleName[s]}
                </button>
              ))}
            </div>
          </div>

          <label className="alb-field">
            <span>{t("Liczba stron", "Number of pages")}</span>
            <select
              className="plain-select alb-pages"
              value={project.pages ?? ""}
              onChange={(e) => {
                const v = e.target.value ? Number(e.target.value) : null;
                if (project.spreads.length) generate(false, v);
                else update({ pages: v });
              }}
            >
              <option value="">{t("Automatycznie", "Automatic")}</option>
              {PAGE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n} {t("stron", "pages")} ({n / 2} {t("rozkł.", "spreads")})
                </option>
              ))}
            </select>
          </label>

          <div className="alb-field">
            <span>{t("Tło stron", "Background")}</span>
            <div className="alb-swatches">
              {ALBUM_BGS.map((b) => (
                <button
                  key={b}
                  type="button"
                  title={bgName[b]}
                  aria-label={bgName[b]}
                  className={`${project.bg === b ? "on" : ""} ${isBlurBg(b) ? `sw-${b}` : ""}`}
                  style={isBlurBg(b) ? undefined : { background: BG_COLORS[b].bg }}
                  onClick={() => update({ bg: b })}
                />
              ))}
            </div>
          </div>

          {isBlurBg(project.bg) && (
            <label className="alb-field alb-blur">
              <span>
                {t("Rozmycie tła", "Background blur")} · {Math.round((project.blur ?? 0.5) * 100)}%
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={project.blur ?? 0.5}
                onChange={(e) => update({ blur: Number(e.target.value) })}
              />
            </label>
          )}

          <div className="alb-field">
            <span>{t("Wykończenie zdjęć", "Photo finish")}</span>
            <div className="seg">
              {ALBUM_FRAMES.map((f) => (
                <button key={f} type="button" className={frameStyle === f ? "on" : ""} onClick={() => update({ frame: f })}>
                  {frameName[f]}
                </button>
              ))}
            </div>
            {frameStyle === "line" && (
              <div className="alb-swatches alb-lines">
                {ALBUM_LINE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={lineName[c]}
                    aria-label={lineName[c]}
                    className={(project.lineColor ?? "auto") === c ? "on" : ""}
                    style={{ borderColor: c === "auto" ? BG_COLORS[project.bg].muted : LINE_HEX[c], background: c === "white" ? "#3a3532" : "#fff" }}
                    onClick={() => update({ lineColor: c })}
                  />
                ))}
                <span>{lineName[project.lineColor ?? "auto"]}</span>
              </div>
            )}
          </div>
        </div>

        <div className="alb-controls">
          <label className="check alb-check">
            <input
              type="checkbox"
              checked={project.titlePage}
              onChange={(e) => {
                const on = e.target.checked;
                setProject((p) => ({
                  ...p,
                  titlePage: on,
                  spreads: on
                    ? p.spreads.some((s) => s.kind === "title") || !p.spreads.length
                      ? p.spreads
                      : [{ id: `t${Date.now()}`, kind: "title", slots: [], variant: 0 }, ...p.spreads]
                    : p.spreads.filter((s) => s.kind !== "title"),
                }));
              }}
            />
            {t("Strona tytułowa", "Title page")}
          </label>
          {project.titlePage && (
            <>
              <input className="alb-text" value={project.title} maxLength={120} onChange={(e) => update({ title: e.target.value })} placeholder={t("np. Anna & Marek", "e.g. Anna & Mark")} />
              <input className="alb-text" value={project.subtitle} maxLength={120} onChange={(e) => update({ subtitle: e.target.value })} placeholder={t("np. 14 września 2026", "e.g. 14 September 2026")} />
            </>
          )}
          {!project.printPx && (
            <label className="check alb-check">
              <input type="checkbox" checked={project.bleed} onChange={(e) => update({ bleed: e.target.checked })} />
              {t("Spad 3 mm", "3 mm bleed")}
            </label>
          )}
          <label className="check alb-check" title={t("Wpisz wymiary pliku podane przez drukarnię, np. nPhoto 7086×3578 px", "Enter the file size required by your lab")}>
            <input
              type="checkbox"
              checked={Boolean(project.printPx)}
              onChange={(e) => {
                if (e.target.checked) {
                  const d = spreadPx(project.size, true);
                  update({ printPx: { w: d.w, h: d.h } });
                  setLabW(String(d.w));
                  setLabH(String(d.h));
                } else update({ printPx: null });
              }}
            />
            {t("Wymiary z drukarni", "Lab file size")}
          </label>
          {project.printPx && (
            <span className="alb-labpx">
              <input
                inputMode="numeric"
                value={labW || String(project.printPx.w)}
                aria-label={t("Szerokość pliku (px)", "File width (px)")}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 5);
                  setLabW(v);
                  if (Number(v) >= 500) update({ printPx: { w: Number(v), h: project.printPx!.h } });
                }}
              />
              ×
              <input
                inputMode="numeric"
                value={labH || String(project.printPx.h)}
                aria-label={t("Wysokość pliku (px)", "File height (px)")}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 5);
                  setLabH(v);
                  if (Number(v) >= 500) update({ printPx: { w: project.printPx!.w, h: Number(v) } });
                }}
              />
              px
              <small>{labNote}</small>
            </span>
          )}
        </div>

        <div className="alb-actions">
          <button type="button" className="btn btn-dark" disabled={Boolean(analyzing)} onClick={() => generate(true)}>
            {project.spreads.length ? t("Wygeneruj od nowa", "Generate again") : t("Wygeneruj projekt albumu", "Generate album design")}
          </button>
          {project.spreads.length > 0 && (
            <span className="alb-summary">
              {project.spreads.length} {t("rozkładówek", "spreads")} · {pages} {t("stron", "pages")} · {photoCount} {t("zdjęć", "photos")}
            </span>
          )}
          {analyzing && (
            <span className="alb-summary">
              {t("Analizuję zdjęcia", "Analysing photos")} {analyzing.done}/{analyzing.total}…
            </span>
          )}
        </div>
        {project.pages && source.length > 0 && (() => {
          const r = pageRange(source.length, project.titlePage);
          const per = (source.length / Math.max(1, project.pages / 2 - (project.titlePage ? 1 : 0))).toFixed(1).replace(".", ",");
          if (project.pages < r.min)
            return (
              <p className="warn-inline alb-tip">
                {t(
                  `${source.length} zdjęć nie zmieści się na ${project.pages} stronach (najwyżej 8 na rozkładówkę) – album będzie miał ${r.min} stron. Wybierz więcej stron albo mniej zdjęć.`,
                  `${source.length} photos won't fit on ${project.pages} pages (max 8 per spread) – the album will have ${r.min} pages. Choose more pages or fewer photos.`,
                )}
              </p>
            );
          if (project.pages > r.max)
            return (
              <p className="warn-inline alb-tip">
                {t(
                  `Za mało zdjęć na ${project.pages} stron – każde zdjęcie dostanie własną rozkładówkę, a album będzie miał ${r.max} stron. Poproś klienta o wybranie większej liczby zdjęć.`,
                  `Not enough photos for ${project.pages} pages – each photo gets its own spread and the album will have ${r.max} pages. Ask your client to pick more photos.`,
                )}
              </p>
            );
          return (
            <p className="hint-inline alb-tip">
              {t(`Średnio ${per} zdjęcia na rozkładówkę.`, `About ${per} photos per spread on average.`)}
            </p>
          );
        })()}
        {project.spreads.length > 0 && (
          <p className="hint-inline alb-tip">
            {t(
              "Kliknij zdjęcie, a potem drugie, aby je zamienić. „Zmień układ” proponuje inne ułożenie rozkładówki, a strzałki zmieniają kolejność.",
              "Click a photo, then another, to swap them. “Change layout” suggests another arrangement; the arrows change the order.",
            )}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!selections.length && (
          <p className="warn-inline">
            {t(
              "Nikt jeszcze nie wybrał zdjęć w tej galerii. Ustaw limit wyboru „do albumu” w Ustawieniach galerii i wyślij klientowi link.",
              "No one has picked photos in this gallery yet. Set a selection limit “for the album” in the gallery settings and send your client the link.",
            )}
          </p>
        )}
      </section>
      {project.spreads.length > 0 && (
        <CoverDesigner
          id={id}
          project={project}
          byName={byName}
          used={[...used]}
          slug={(galleryTitle || "album").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "album"}
          active={active}
          labCovers={labCovers}
          onChange={(cover) => update({ cover })}
        />
      )}

      {project.spreads.length > 0 && (
        <>
          {pick && (
            <div className="alb-pickbar" role="status">
              <span>{t("Kliknij inne zdjęcie, aby je zamienić, albo zdjęcie z listy poniżej.", "Click another photo to swap, or a photo from the list below.")}</span>
              <button
                type="button"
                className="as-link"
                onClick={() => {
                  const sp = project.spreads.find((x) => x.id === pick.spread);
                  if (sp) removePhoto(sp, pick.slot);
                }}
              >
                {t("Usuń z albumu", "Remove from album")}
              </button>
              <button type="button" className="as-link" onClick={() => setPick(null)}>
                {t("Anuluj", "Cancel")}
              </button>
            </div>
          )}

          <div className="alb-spreads">
            {project.spreads.map((s, i) => (
              <figure key={s.id} className={addTo === s.id ? "alb-spread adding" : "alb-spread"}>
                <AlbumSpreadView
                  spread={s}
                  project={project}
                  byName={byName}
                  ratio={ratio}
                  selected={pick?.spread === s.id ? pick.slot : null}
                  onSlotClick={(k) => clickPhoto(s, k)}
                />
                <figcaption>
                  <span className="alb-num">
                    {s.kind === "title" ? t("Strona tytułowa", "Title page") : `${t("Rozkładówka", "Spread")} ${i + 1}`} · {t("str.", "p.")} {i * 2 + 1}–{i * 2 + 2}
                  </span>
                  <span className="alb-tools">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("Przesuń wcześniej", "Move earlier")}>←</button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === project.spreads.length - 1} aria-label={t("Przesuń dalej", "Move later")}>→</button>
                    {s.kind === "photos" && (
                      <>
                        <button type="button" className="alb-edit" onClick={() => { setPick(null); setEditing(s.id); }}>{t("Edytuj swobodnie", "Free edit")}</button>
                        <button type="button" onClick={() => changeLayout(s)}>{t("Zmień układ", "Change layout")}</button>
                        {isBlurBg(project.bg) && s.slots.length > 1 && (
                          <button type="button" onClick={() => cycleBg(s)}>{t("Zmień tło", "Change background")}</button>
                        )}
                        <button type="button" className={addTo === s.id ? "on" : ""} disabled={s.slots.length >= MAX_SLOTS} onClick={() => setAddTo(addTo === s.id ? null : s.id)}>
                          {t("+ Zdjęcie", "+ Photo")}
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => removeSpread(s)}>{t("Usuń", "Delete")}</button>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>

          <section className="settings-card alb-unused">
            <h2>
              {t("Zdjęcia poza albumem", "Photos not in the album")} <span className="side-count">{unused.length}</span>
            </h2>
            <p className="hint-inline">
              {pick
                ? t("Kliknij zdjęcie, aby wstawić je w miejsce zaznaczonego.", "Click a photo to put it in place of the selected one.")
                : addTo
                  ? t("Kliknij zdjęcie, aby dodać je do wybranej rozkładówki.", "Click a photo to add it to the chosen spread.")
                  : t("Kliknij zdjęcie, aby dodać je na nowej rozkładówce na końcu albumu.", "Click a photo to add it on a new spread at the end.")}
            </p>
            {unused.length === 0 ? (
              <p className="hint-inline">{t("Wszystkie wybrane zdjęcia są w albumie.", "All selected photos are in the album.")}</p>
            ) : (
              <div className="alb-tray">
                {unused.map((n) => (
                  <button key={n} type="button" onClick={() => clickUnused(n)} title={n}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={byName.get(n)!.url} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </section>


          {project.spreads.length > 0 && <AlbumProofCard id={id} clientEmail={clientEmail} />}

          <section className="settings-card alb-download">
            <h2>{t("Pliki do drukarni", "Print files")}</h2>
            <p className="hint-inline">
              {t(
                `Każda rozkładówka jako osobny plik JPEG ${fmt.w * 2}×${fmt.h} cm, 300 dpi, sRGB${project.printPx ? `, ${project.printPx.w}×${project.printPx.h} px wg drukarni` : project.bleed ? ", ze spadem 3 mm" : ""} – z oryginałów zdjęć, w jednym pliku ZIP.`,
                `Each spread as a separate ${fmt.w * 2}×${fmt.h} cm JPEG, 300 dpi, sRGB${project.printPx ? `, ${project.printPx.w}×${project.printPx.h} px as required by the lab` : project.bleed ? ", with 3 mm bleed" : ""} – from the original photos, in one ZIP file.`,
              )}
            </p>
            {active ? (
              exporting ? (
                <div className="video-up" aria-live="polite">
                  <div className="video-up-line">
                    <span>{t("Przygotowuję rozkładówki z oryginałów…", "Rendering spreads from the originals…")}</span>
                    <span>
                      {exporting.done} / {exporting.total}
                    </span>
                  </div>
                  <div className="up-total">
                    <span style={{ width: `${Math.round((exporting.done / Math.max(1, exporting.total)) * 100)}%` }} />
                  </div>
                  <small className="hint-inline">{t("Nie zamykaj tej karty. Duże albumy mogą potrwać kilka minut.", "Keep this tab open. Large albums can take a few minutes.")}</small>
                </div>
              ) : (
                <>
                  <div className="alb-dl">
                    <button type="button" className="btn btn-dark" onClick={() => download(false)}>
                      {t("Pobierz rozkładówki (ZIP)", "Download spreads (ZIP)")}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => download(true)} title={t("Każda rozkładówka jako dwa pliki – lewa i prawa strona (np. do edytora Uwolnij Kolory)", "Each spread as two files – left and right page")}>
                      {t("Pobierz strony osobno (ZIP)", "Download single pages (ZIP)")}
                    </button>
                  </div>
                  {freeTrial && (
                    <p className="hint-inline">
                      {t(
                        "Pierwszy album na próbę jest za darmo – możesz pobierać pliki z tej galerii bez abonamentu. Kolejne albumy wymagają abonamentu.",
                        "Your first album is a free trial – download files from this gallery without a subscription. Further albums need a subscription.",
                      )}
                    </p>
                  )}
                  {paidUntil && (
                    <p className="hint-inline">
                      {t("Abonament aktywny do", "Subscription active until")} {new Date(paidUntil).toLocaleDateString(lang === "en" ? "en-GB" : "pl-PL")}
                    </p>
                  )}
                </>
              )
            ) : (
              <AlbumSubCard balance={balance} billing={billing} returnPath={`/panel/galeria/${id}`} compact />
            )}
          </section>

          {/* druk albumów – polska drukarnia i paczkomaty, tylko w wersji polskiej */}
          {lang !== "en" && (
          <PrintOrderCard
              galleryId={id}
              project={project}
              photos={photos}
              balance={balance}
              billing={billing}
              saving={saved === "saving"}
              onFormat={changeFormat}
            />
          )}
        </>
      )}
      {editing && (() => {
        const at = project.spreads.findIndex((x) => x.id === editing);
        const sp = project.spreads[at];
        if (!sp) return null;
        const prev = project.spreads[at - 1];
        const next = project.spreads[at + 1];
        return (
          <SpreadEditor
            key={sp.id}
            nav={{
              index: at,
              total: project.spreads.length,
              onPrev: prev ? () => setEditing(prev.id) : undefined,
              onNext: next ? () => setEditing(next.id) : undefined,
            }}
            spread={sp}
            project={project}
            byName={byName}
            ratio={ratio}
            onChange={(next) => setSpreads((list) => list.map((x) => (x.id === next.id ? next : x)))}
            onSetSpreads={(list) => setSpreads(() => list)}
            photos={source}
            onNeedAspect={(n) => {
              if (project.aspects[n]) return;
              ensureAspects([n]).then((a) => setProject((p) => ({ ...p, aspects: { ...a, ...p.aspects } })));
            }}
            onRemovePhoto={(k) => {
              // pozostałe zdjęcia same układają się na nowo na całej rozkładówce
              const names = sp.slots.map((x) => x.photo).filter((_, i) => i !== k);
              const r = relayout(sp, names);
              setSpreads((list) => list.map((x) => (x.id !== sp.id ? x : r ? { ...r, bgPhoto: x.bgPhoto && names.includes(x.bgPhoto) ? x.bgPhoto : undefined } : { ...x, slots: [] })));
            }}
            maxSlots={MAX_SLOTS}
            onAddPhoto={async (name) => {
              // nowe zdjęcie na rozkładówce – cały układ dopasowuje się od nowa
              const aspects = await ensureAspects([name]);
              const asp = { ...project.aspects, ...aspects };
              setProject((p) => ({
                ...p,
                aspects: { ...aspects, ...p.aspects },
                spreads: p.spreads.map((x) => {
                  if (x.id !== sp.id || x.slots.length >= MAX_SLOTS) return x;
                  const names = [...x.slots.map((s) => s.photo), name];
                  return { ...layoutSpread(names, asp, p.style, 0, p.seed, ratio), id: x.id, bgPhoto: x.bgPhoto };
                }),
              }));
            }}
            onShuffle={() => {
              const r = relayout(sp, sp.slots.map((x) => x.photo), sp.variant + 1);
              if (r) setSpreads((list) => list.map((x) => (x.id === sp.id ? { ...r, bgPhoto: x.bgPhoto } : x)));
            }}
            onClose={() => setEditing(null)}
          />
        );
      })()}
    </div>
  );
}

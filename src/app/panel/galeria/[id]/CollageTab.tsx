"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import CollageEditor from "./CollageEditor";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";
import { coverFont } from "@/lib/album-cover";
import { LAYOUTS, BG_COLORS, SLIDE_W, SLIDE_H, MAX_SLIDE_PHOTOS, bestLayout, freeCells, layoutById, slideLayout, drawSlide, cellAt, cellRect, coverSrc, autoBuild, initials, type Slide, type Opts } from "@/lib/collage";

type Photo = { name: string; url: string };
type Bmp = ImageBitmap;

const GAPS = [0, 12, 28];
const MARGINS = [0, 40, 90];

// Zdjęcia do płótna: pobieramy jako plik (bez „zabrudzenia” płótna – można potem zapisać JPG)
function useBitmaps(names: string[], byName: Map<string, Photo>) {
  const [bmps, setBmps] = useState<Map<string, Bmp>>(new Map());
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const loading = useRef(new Set<string>());
  const key = names.join("|");
  useEffect(() => {
    names.forEach((n) => {
      if (bmps.has(n) || loading.current.has(n) || !byName.get(n)) return;
      loading.current.add(n);
      // „no-store”: miniatury w siatce są już w pamięci przeglądarki bez nagłówków CORS –
      // ponowne użycie tej kopii blokuje pobranie do płótna
      const get = () => fetch(byName.get(n)!.url, { cache: "no-store", mode: "cors" }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))));
      get()
        .catch(() => new Promise((ok) => setTimeout(ok, 800)).then(get))
        .then((b) => createImageBitmap(b, { imageOrientation: "from-image" }))
        .then((bmp) => setBmps((m) => new Map(m).set(n, bmp)))
        .catch(() => setFailed((f) => new Set(f).add(n)))
        .finally(() => loading.current.delete(n));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { bmps, failed };
}

function SlideCanvas({
  slide,
  opts,
  bmps,
  font,
  active,
  onPick,
  onPan,
  onDropPhoto,
  label,
  index,
  hot = null,
  onSwapMove,
  onSwapEnd,
}: {
  slide: Slide;
  opts: Opts;
  bmps: Map<string, Bmp>;
  font: string;
  active: number | null;
  onPick: (cell: number) => void;
  onPan: (cell: number, dx: number, dy: number) => void;
  onDropPhoto?: (cell: number, name: string) => void;
  label: string;
  index?: number;
  hot?: number | null;
  onSwapMove?: (fromCell: number, x: number, y: number) => void;
  onSwapEnd?: (fromCell: number, x: number, y: number) => void;
}) {
  const [over, setOver] = useState<number | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const layout = slideLayout(slide);
  const wide = layout.wide ?? 1;
  const W = 300 * wide;
  const H = 375;
  useEffect(() => {
    if (!ref.current) return;
    drawSlide(ref.current, W * 2, H * 2, slide, opts, bmps as never, font);
    for (const [k, color] of [[active, "#c9a87c"], [over ?? hot, "#e0567a"]] as const) {
      if (k === null || !layout.cells[k]) continue;
      const ctx = ref.current.getContext("2d")!;
      const r = cellRect(layout, layout.cells[k], slide, opts, W * 2, H * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
    }
  }, [slide, opts, bmps, font, active, over, hot, layout, W]);

  // swap = zdjęcie wyciągnięte poza swoją ramkę – zamiana z ramką, na której się je upuści (też na innym slajdzie)
  const drag = useRef<{ cell: number; x: number; y: number; moved: boolean; swap: boolean } | null>(null);
  const pt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * W * 2, y: ((e.clientY - b.top) / b.height) * H * 2, k: (W * 2) / b.width };
  };
  return (
    <canvas
      ref={ref}
      className="ig-canvas"
      data-slide={index}
      style={{ aspectRatio: `${4 * wide} / 5` }}
      aria-label={label}
      onDragOver={(e) => {
        if (!onDropPhoto || !e.dataTransfer.types.includes("text/x-lenslie-photo")) return;
        e.preventDefault();
        const b = e.currentTarget.getBoundingClientRect();
        const c = cellAt(slide, opts, W * 2, H * 2, ((e.clientX - b.left) / b.width) * W * 2, ((e.clientY - b.top) / b.height) * H * 2);
        setOver(c >= 0 ? c : null);
      }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => {
        const name = e.dataTransfer.getData("text/x-lenslie-photo");
        setOver(null);
        if (!onDropPhoto || !name) return;
        e.preventDefault();
        const b = e.currentTarget.getBoundingClientRect();
        const c = cellAt(slide, opts, W * 2, H * 2, ((e.clientX - b.left) / b.width) * W * 2, ((e.clientY - b.top) / b.height) * H * 2);
        onDropPhoto(c, name);
      }}
      onPointerDown={(e) => {
        const p = pt(e);
        const c = cellAt(slide, opts, W * 2, H * 2, p.x, p.y);
        if (c < 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { cell: c, x: e.clientX, y: e.clientY, moved: false, swap: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 4) return;
        d.moved = true;
        if (onSwapMove && !d.swap) {
          // kursor nad inną ramką albo nad innym slajdem → tryb zamiany zdjęć
          const b = e.currentTarget.getBoundingClientRect();
          const inside = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
          const p = pt(e);
          if (!inside || cellAt(slide, opts, W * 2, H * 2, p.x, p.y) !== d.cell) d.swap = true;
        }
        if (d.swap) {
          onSwapMove?.(d.cell, e.clientX, e.clientY);
          return;
        }
        d.x = e.clientX;
        d.y = e.clientY;
        onPan(d.cell, dx * pt(e).k, dy * pt(e).k);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (d?.swap) onSwapEnd?.(d.cell, e.clientX, e.clientY);
        else if (d && !d.moved) onPick(d.cell);
      }}
      onPointerCancel={(e) => {
        const d = drag.current;
        drag.current = null;
        if (d?.swap) onSwapEnd?.(-1, e.clientX, e.clientY);
      }}
    />
  );
}

// Podgląd wszystkich układów, zanim fotograf wybierze zdjęcia
function Showcase({ opts, font, lang, onPick }: { opts: Opts; font: string; lang: string; onPick: (id: string) => void }) {
  return (
    <div className="ig-show">
      {LAYOUTS.map((l) => (
        <figure
          key={l.id}
          className={l.wide ? "wide ig-show-pick" : "ig-show-pick"}
          role="button"
          tabIndex={0}
          title={lang === "en" ? "Click to start a slide with this layout" : "Kliknij, żeby zacząć slajd w tym układzie"}
          onClick={() => onPick(l.id)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(l.id))}
        >
          <canvas
            ref={(c) => {
              if (c) drawSlide(c, 200 * (l.wide ?? 1), 250, { layout: l.id, photos: [], text: "J | M" }, opts, new Map(), font);
            }}
            style={{ aspectRatio: `${4 * (l.wide ?? 1)} / 5` }}
          />
          <figcaption>{lang === "en" ? l.en : l.pl}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default function CollageTab({ id, title, photos, selections = [] }: { id: string; title: string; photos: Photo[]; selections?: { id: string; name: string; photos: string[] }[] }) {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const byName = useMemo(() => new Map(photos.map((p) => [p.name, p])), [photos]);
  const storeKey = `lenslie-collage-${id}`;
  const [sel, setSel] = useState<string[]>([]);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [opts, setOpts] = useState<Opts>({ bg: "#ffffff", gap: 12, margin: 0 });
  const [seed, setSeed] = useState(0);
  const [act, setAct] = useState<{ s: number; c: number } | null>(null);
  const [hot, setHot] = useState<{ s: number; c: number } | null>(null);
  const [ghost, setGhost] = useState<{ url: string; x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [font, setFont] = useState("Georgia, serif");
  const [shown, setShown] = useState(60);
  const [peek, setPeek] = useState<{ url: string; left: number; top: number } | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  // które zdjęcia pokazać poniżej: wszystkie albo zaznaczone serduszkiem w galerii (wybór klienta)
  const [pool, setPool] = useState<string>(selections.length ? selections[0].id : "all");
  const poolSel = selections.find((x) => x.id === pool) ?? null;
  const poolPhotos = poolSel ? photos.filter((p) => poolSel.photos.includes(p.name)) : photos;
  // zapis dopiero po wczytaniu – inaczej pierwszy render nadpisałby zapis pustą karuzelą
  const [loaded, setLoaded] = useState(false);
  const defText = initials(title);

  // zapis roboczy w przeglądarce
  useEffect(() => {
    setFont(coverFont());
    try {
      const raw = localStorage.getItem(storeKey);
      if (raw) {
        const d = JSON.parse(raw) as { sel: string[]; slides: Slide[]; opts: Opts };
        const ok = (n: string) => byName.has(n);
        if (Array.isArray(d.sel)) setSel(d.sel.filter(ok));
        // pusta ramka ("") to nie błąd – slajd zostaje; zdjęcie usunięte z galerii zostawia pustą ramkę
        if (Array.isArray(d.slides)) setSlides(d.slides.map((s) => ({ ...s, photos: s.photos.map((n) => (n && ok(n) ? n : "")) })).filter((s) => s.photos.some(Boolean)));
        if (d.opts) setOpts(d.opts);
      }
    } catch {
      /* brak zapisu */
    }
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(storeKey, JSON.stringify({ sel, slides, opts }));
    } catch {
      /* pełna pamięć */
    }
  }, [sel, slides, opts, storeKey, loaded]);

  const { bmps, failed } = useBitmaps(sel, byName);
  const ratio = (n: string) => {
    const b = bmps.get(n);
    return b ? b.width / b.height : 0;
  };
  const ready = sel.every((n) => bmps.has(n) || failed.has(n));
  const loadedCount = sel.filter((n) => bmps.has(n)).length;

  // Po zmianie zaznaczenia: zostawiamy slajdy, które dalej pasują, resztę układamy od nowa
  useEffect(() => {
    // dopiero po wczytaniu zapisu – inaczej pusta lista zdjęć z pierwszego renderu kasowała zapisaną karuzelę
    if (!ready || !loaded) return;
    setSlides((old) => {
      const keep: Slide[] = [];
      let i = 0;
      for (const s of old) {
        const real = s.photos.filter(Boolean); // puste ramki nie zajmują miejsca w kolejności zdjęć
        const next = sel.slice(i, i + real.length);
        if (next.length !== real.length || !real.every((n) => next.includes(n))) break;
        keep.push(s);
        i += real.length;
      }
      if (i === sel.length && keep.length === old.length) return old;
      return autoBuild(sel, ratio, 0, keep);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel.join("|"), ready, loaded]);

  const rebuild = () => {
    const s = seed + 1;
    setSeed(s);
    setAct(null);
    setSlides(autoBuild(sel, ratio, s));
  };

  // slajd z nowym zestawem zdjęć – układ dobiera się sam (null = slajd do usunięcia)
  const relayout = (x: Slide, all: string[]): Slide | null => {
    const names = all.filter(Boolean);
    if (!names.length) return null;
    const l = bestLayout(names, ratio, x.layout);
    return l ? { layout: l.id, photos: names, text: x.text } : { ...x, photos: names };
  };
  const applySlides = (list: Slide[]) => {
    setSlides(list);
    setSel(list.flatMap((x) => x.photos.filter(Boolean)));
    setAct(null);
  };
  // dodaje zdjęcie na slajd (więcej zdjęć = inny układ); jeśli było na innym slajdzie – przenosi je
  const addToSlide = (si: number, name: string): string => {
    const target = slides[si];
    if (!target || target.photos.includes(name)) return "";
    // pusta ramka na slajdzie – zdjęcie trafia do niej, bez zmiany układu
    const empty = slideLayout(target).cells.findIndex((c) => !c.bg && !target.photos[c.p]);
    if (empty >= 0) {
      replace(si, empty, name);
      return "";
    }
    if (target.photos.filter(Boolean).length >= MAX_SLIDE_PHOTOS) return t(`Na slajdzie mieści się najwyżej ${MAX_SLIDE_PHOTOS} zdjęć – przeciągnij zdjęcie na ramkę, żeby je podmienić.`, `A slide holds at most ${MAX_SLIDE_PHOTOS} photos – drag a photo onto a frame to replace one.`);
    const next: Slide[] = [];
    for (const x of slides) {
      if (x === target) next.push(relayout(x, [...x.photos, name])!);
      else if (x.photos.includes(name)) {
        const r = relayout(x, x.photos.filter((p) => p !== name));
        if (r) next.push(r);
      } else next.push(x);
    }
    applySlides(next);
    return "";
  };


  // wstawia zdjęcie do ramki slajdu; jeśli było już w karuzeli – zamienia się miejscami z tym z ramki
  const replace = (si: number, c: number, n: string) => {
    const s = slides[si];
    const cell = s && slideLayout(s).cells[c];
    if (!cell) return;
    const pi = cell.p;
    const old = s.photos[pi];
    if (old === n) return;
    const next = slides.map((x, k) => ({
      ...x,
      photos: x.photos.map((p, j) => (k === si && j === pi ? n : p === n ? old : p)),
      crops: k === si ? { ...x.crops, [c]: { ox: 0, oy: 0, z: 1 } } : x.crops,
    }));
    setSlides(next);
    setSel(next.flatMap((x) => x.photos.filter(Boolean)));
  };
  // usuwa całą ramkę ze slajdu (razem ze zdjęciem); reszta zostaje na miejscu
  const dropCell = (si: number, c: number) => {
    const x = slides[si];
    if (!x) return;
    const cells = freeCells(x, opts);
    const cell = cells[c];
    if (!cell) return;
    const rest = cells.filter((_, k) => k !== c);
    const shift = <T,>(m?: Record<number, T>) => (m ? Object.fromEntries(Object.entries(m).flatMap(([k, v]) => (Number(k) === c ? [] : [[Number(k) > c ? Number(k) - 1 : Number(k), v]]))) : m);
    const photos = x.photos.map((p, j) => (j === cell.p ? "" : p));
    const keep = rest.some((y) => !y.bg);
    const next = slides.flatMap((y, k) => (k !== si ? [y] : keep ? [{ ...x, cells: rest, photos, pos: undefined, crops: shift(x.crops), bw: shift(x.bw), flip: shift(x.flip), alpha: shift(x.alpha), blur: shift(x.blur), frame: shift(x.frame) }] : []));
    setSlides(next);
    setSel(next.flatMap((y) => y.photos.filter(Boolean)));
    if (!keep) setEditing(null);
  };
  // usuwa zdjęcie z ramki – ramka zostaje pusta (można wstawić inne)
  const emptyCell = (si: number, c: number) => {
    const x = slides[si];
    const cell = x && slideLayout(x).cells[c];
    if (!cell || !x.photos[cell.p]) return;
    const next = slides.map((y, k) => (k === si ? { ...y, photos: y.photos.map((p, j) => (j === cell.p ? "" : p)), crops: { ...y.crops, [c]: { ox: 0, oy: 0, z: 1 } } } : y));
    setSlides(next);
    setSel(next.flatMap((y) => y.photos.filter(Boolean)));
  };

  // ramka pod kursorem (na dowolnym slajdzie karuzeli)
  const frameAt = (x: number, y: number): { s: number; c: number } | null => {
    const el = document.elementFromPoint(x, y)?.closest("canvas[data-slide]") as HTMLCanvasElement | null;
    if (!el) return null;
    const si = Number(el.dataset.slide);
    const sl = slides[si];
    if (!sl) return null;
    const full = { ...sl, text: sl.text ?? defText };
    const W = 600 * (slideLayout(full).wide ?? 1);
    const b = el.getBoundingClientRect();
    const c = cellAt(full, opts, W, 750, ((x - b.left) / b.width) * W, ((y - b.top) / b.height) * 750);
    const cell = c >= 0 ? slideLayout(full).cells[c] : null;
    return cell && !cell.bg ? { s: si, c } : null;
  };
  // zamienia zdjęcia między dwiema ramkami (także na różnych slajdach); pusta ramka – zdjęcie się przenosi
  const swapCells = (a: number, ca: number, b: number, cb: number) => {
    if (a === b && ca === cb) return;
    const A = slides[a];
    const B = slides[b];
    const cA = A && slideLayout(A).cells[ca];
    const cB = B && slideLayout(B).cells[cb];
    if (!cA || !cB || cA.bg || cB.bg) return;
    const pa = A.photos[cA.p];
    const pb = B.photos[cB.p] ?? "";
    if (!pa) return;
    const reset = { ox: 0, oy: 0, z: 1 };
    const next = slides.map((x, k) => {
      if (k !== a && k !== b) return x;
      const photos = [...x.photos];
      const crops = { ...x.crops };
      const put = (i: number, v: string) => {
        while (photos.length <= i) photos.push("");
        photos[i] = v;
      };
      if (k === a) (put(cA.p, pb), (crops[ca] = reset));
      if (k === b) (put(cB.p, pa), (crops[cb] = reset));
      return { ...x, photos, crops };
    });
    setSlides(next);
    setSel(next.flatMap((x) => x.photos.filter(Boolean)));
    setAct(null);
  };
  const photoIn = (si: number, c: number) => {
    const sl = slides[si];
    const cell = sl && slideLayout(sl).cells[c];
    return cell ? sl.photos[cell.p] : "";
  };

  const toggle = (n: string) => {
    if (act) {
      replace(act.s, act.c, n);
      return;
    }
    setSel((cur) => (cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n]));
  };

  const patch = (i: number, f: (s: Slide) => Slide) => setSlides((all) => all.map((s, k) => (k === i ? f(s) : s)));

  const pan = (si: number, c: number, dx: number, dy: number) => {
    const s = slides[si];
    const layout = slideLayout(s);
    const W = 600 * (layout.wide ?? 1);
    const H = 750;
    const r = cellRect(layout, layout.cells[c], s, opts, W, H);
    const b = bmps.get(s.photos[layout.cells[c].p]);
    if (!b) return;
    const cr = s.crops?.[c] ?? { ox: 0, oy: 0, z: 1 };
    const src = coverSrc(b, r, cr);
    const overX = (b.width - src.sw) * src.scale;
    const overY = (b.height - src.sh) * src.scale;
    patch(si, (x) => ({
      ...x,
      crops: {
        ...x.crops,
        [c]: { ...cr, ox: overX > 1 ? Math.max(-1, Math.min(1, cr.ox - (2 * dx) / overX)) : 0, oy: overY > 1 ? Math.max(-1, Math.min(1, cr.oy - (2 * dy) / overY)) : 0 },
      },
    }));
  };

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= slides.length) return;
    const next = [...slides];
    [next[i], next[j]] = [next[j], next[i]];
    setSlides(next);
    setSel(next.flatMap((s) => s.photos));
    setAct(null);
  };
  const remove = (i: number) => {
    const next = slides.filter((_, k) => k !== i);
    setSlides(next);
    setSel(next.flatMap((s) => s.photos));
    setAct(null);
  };

  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "kolaz";

  async function render(s: Slide) {
    const layout = layoutById(s.layout);
    const wide = layout.wide ?? 1;
    const big = document.createElement("canvas");
    drawSlide(big, SLIDE_W * wide, SLIDE_H, { ...s, text: s.text ?? defText }, opts, bmps as never, font, true);
    const parts: Blob[] = [];
    for (let k = 0; k < wide; k++) {
      const c = document.createElement("canvas");
      c.width = SLIDE_W;
      c.height = SLIDE_H;
      c.getContext("2d")!.drawImage(big, k * SLIDE_W, 0, SLIDE_W, SLIDE_H, 0, 0, SLIDE_W, SLIDE_H);
      parts.push(await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("jpg"))), "image/jpeg", 0.93)));
    }
    return parts;
  }
  const save = (blob: Blob, name: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  async function downloadAll() {
    setErr("");
    setBusy(true);
    try {
      const files: { name: string; input: Blob }[] = [];
      let k = 1;
      for (const s of slides) for (const b of await render(s)) files.push({ name: `${slug}-${String(k++).padStart(2, "0")}.jpg`, input: b });
      const { downloadZip } = await import("client-zip");
      save(await downloadZip(files).blob(), `${slug}-instagram.zip`);
    } catch {
      setErr(t("Nie udało się przygotować plików.", "Could not prepare the files."));
    } finally {
      setBusy(false);
    }
  }
  async function downloadOne(i: number) {
    const parts = await render(slides[i]).catch(() => []);
    let k = slides.slice(0, i).reduce((a, s) => a + (layoutById(s.layout).wide ?? 1), 0) + 1;
    for (const b of parts) save(b, `${slug}-${String(k++).padStart(2, "0")}.jpg`);
  }

  const files = slides.reduce((a, s) => a + (layoutById(s.layout).wide ?? 1), 0);
  const actSlide = act ? slides[act.s] : null;
  const actLayout = actSlide ? slideLayout(actSlide) : null;
  const actCell = act && actLayout ? actLayout.cells[act.c] : null;

  return (
    <div className="ig">
      <section className="settings-card ig-head">
        <div className="ig-head-txt">
          <h2>{t("Kolaże na Instagram", "Instagram collages")}</h2>
          <p className="hint-inline">
            {t(
              "Klikaj zdjęcia poniżej w kolejności, w jakiej mają się pojawić. Karuzela układa się sama (posty 4:5, 1080×1350). Kliknij ramkę, żeby podmienić zdjęcie, przeciągnij, żeby przesunąć kadr. Wyciągnij zdjęcie poza ramkę i upuść na inną (także na innym slajdzie), żeby zamienić je miejscami.",
              "Click the photos below in the order you want them. The carousel builds itself (4:5 posts, 1080×1350). Click a frame to swap the photo, drag to move the crop. Drag a photo out of its frame and drop it on another one (even on another slide) to swap them.",
            )}
          </p>
        </div>
        <div className="ig-opts">
          <div className="ig-opt">
            <span>{t("Tło", "Background")}</span>
            {BG_COLORS.map((b) => (
              <button key={b.id} type="button" className={opts.bg === b.id ? "ig-chip on" : "ig-chip"} onClick={() => setOpts({ ...opts, bg: b.id })}>
                <i style={{ background: b.id }} />
                {lang === "en" ? b.en : b.pl}
              </button>
            ))}
          </div>
          <div className="ig-opt">
            <span>{t("Odstępy", "Gaps")}</span>
            {GAPS.map((g, k) => (
              <button key={g} type="button" className={opts.gap === g ? "ig-chip on" : "ig-chip"} onClick={() => setOpts({ ...opts, gap: g })}>
                {[t("Brak", "None"), t("Cienkie", "Thin"), t("Szerokie", "Wide")][k]}
              </button>
            ))}
          </div>
          <div className="ig-opt">
            <span>{t("Margines", "Margin")}</span>
            {MARGINS.map((m, k) => (
              <button key={m} type="button" className={opts.margin === m ? "ig-chip on" : "ig-chip"} onClick={() => setOpts({ ...opts, margin: m })}>
                {[t("Brak", "None"), t("Mały", "Small"), t("Duży", "Large")][k]}
              </button>
            ))}
          </div>
        </div>
        <div className="ig-actions">
          <button type="button" className="btn btn-dark" disabled={busy || !slides.length} onClick={downloadAll}>
            {busy ? t("Przygotowuję…", "Preparing…") : t(`Pobierz karuzelę (${files} plików)`, `Download carousel (${files} files)`)}
          </button>
          <button type="button" className="btn btn-ghost btn-small" disabled={sel.length < 2} onClick={rebuild}>
            {t("Ułóż inaczej", "Shuffle layouts")}
          </button>
          {(sel.length > 0 || slides.length > 0) && (
            <button
              type="button"
              className="link-quiet st-text"
              onClick={() => {
                setSel([]);
                setSlides([]);
                setAct(null);
              }}
            >
              {t("Wyczyść", "Clear")}
            </button>
          )}
        </div>
        {err && <p className="st-err">{err}</p>}
      </section>


      {slides.length > 0 && (
        <section className="ig-strip" aria-label={t("Karuzela", "Carousel")}>
          {!ready && <p className="hint-inline">{t(`Wczytuję zdjęcia… ${loadedCount}/${sel.length}`, `Loading photos… ${loadedCount}/${sel.length}`)}</p>}
          {ready && failed.size > 0 && sel.some((n) => failed.has(n)) && <p className="st-err">{t("Części zdjęć nie udało się wczytać. Odśwież stronę.", "Some photos could not be loaded. Refresh the page.")}</p>}
          {ready &&
            slides.map((s, i) => {
              const layout = layoutById(s.layout);
              const same = LAYOUTS.filter((l) => l.n === s.photos.length);
              const first = slides.slice(0, i).reduce((a, x) => a + (layoutById(x.layout).wide ?? 1), 0) + 1;
              return (
                <div key={i} className={layout.wide ? "ig-slide wide" : "ig-slide"}>
                  <div className="ig-slide-top">
                    <b>{layout.wide ? `${first}–${first + 1}` : first}</b>
                    <select value={s.layout} onChange={(e) => (setAct(null), patch(i, (x) => ({ ...x, layout: e.target.value, crops: {}, bw: {}, flip: {}, alpha: {}, blur: {}, frame: {}, pos: undefined, cells: undefined })))} aria-label={t("Układ", "Layout")}>
                      {same.map((l) => (
                        <option key={l.id} value={l.id}>
                          {lang === "en" ? l.en : l.pl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <SlideCanvas
                    slide={{ ...s, text: s.text ?? defText }}
                    opts={opts}
                    bmps={bmps}
                    font={font}
                    active={act?.s === i ? act.c : null}
                    onPick={(c) => setAct(act?.s === i && act.c === c ? null : { s: i, c })}
                    onPan={(c, dx, dy) => pan(i, c, dx, dy)}
                    onDropPhoto={(c, name) => {
                      // na ramkę – podmiana; na wolne miejsce – dodanie zdjęcia na slajd (układ dobierze się sam)
                      if (c >= 0) replace(i, c, name);
                      else {
                        const msg = addToSlide(i, name);
                        if (msg) setErr(msg);
                      }
                    }}
                    label={`${t("Slajd", "Slide")} ${first}`}
                    index={i}
                    hot={hot?.s === i ? hot.c : null}
                    onSwapMove={(from, x, y) => {
                      const n = photoIn(i, from);
                      const u = n ? byName.get(n)?.url : undefined;
                      if (!u) return;
                      setAct(null);
                      setGhost({ url: u, x, y });
                      const f = frameAt(x, y);
                      setHot(f && !(f.s === i && f.c === from) ? f : null);
                    }}
                    onSwapEnd={(from, x, y) => {
                      setGhost(null);
                      setHot(null);
                      const f = from >= 0 ? frameAt(x, y) : null;
                      if (f) swapCells(i, from, f.s, f.c);
                    }}
                  />
                  <div className="ig-slide-bar">
                    <button type="button" aria-label={t("W lewo", "Move left")} disabled={i === 0} onClick={() => move(i, -1)}>
                      ←
                    </button>
                    <button type="button" aria-label={t("W prawo", "Move right")} disabled={i === slides.length - 1} onClick={() => move(i, 1)}>
                      →
                    </button>
                    <button type="button" className="ig-edit" onClick={() => (setAct(null), setEditing(i))}>
                      {t("Edytuj", "Edit")}
                    </button>
                    <button type="button" onClick={() => downloadOne(i)}>
                      {t("Pobierz", "Download")}
                    </button>
                    <button type="button" className="ig-del" onClick={() => remove(i)}>
                      {t("Usuń", "Remove")}
                    </button>
                  </div>
                  {layout.text !== undefined && (
                    <input className="ig-text" value={s.text ?? defText} maxLength={40} onChange={(e) => patch(i, (x) => ({ ...x, text: e.target.value }))} placeholder="K | R" aria-label={t("Inicjały", "Initials")} />
                  )}
                  {layout.cells.some((c) => c.inset) && (
                    <div className="ig-pos">
                      <span>{t("Ramka", "Frame")}</span>
                      {[
                        [-1, -1],
                        [0, -1],
                        [1, -1],
                        [-1, 0],
                        [0, 0],
                        [1, 0],
                        [-1, 1],
                        [0, 1],
                        [1, 1],
                      ].map(([x, y]) => (
                        <button
                          key={`${x}${y}`}
                          type="button"
                          className={(s.pos?.x ?? 0) === x && (s.pos?.y ?? 0) === y ? "on" : ""}
                          aria-label={t("Pozycja ramki", "Frame position")}
                          onClick={() => patch(i, (q) => ({ ...q, pos: { x, y } }))}
                        />
                      ))}
                      <label className="ig-check">
                        <input type="checkbox" checked={!s.bgColor} onChange={(e) => patch(i, (q) => ({ ...q, bgColor: !e.target.checked }))} />
                        {t("Tło czarno-białe", "B&W background")}
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
        </section>
      )}

      {(
        <section className="settings-card ig-empty">
          <h3>{slides.length ? t("Dodaj slajd w wybranym układzie", "Add a slide in a chosen layout") : t("22 układy – generator dobiera je sam", "22 layouts – picked for you automatically")}</h3>
          <p className="hint-inline">
            {t(
              "Zaznacz zdjęcia poniżej – pionowe i poziome trafią do pasujących ramek. Albo kliknij układ, a otworzy się pusty slajd: przeciągnij zdjęcia w ramki.",
              "Select photos below – portraits and landscapes go into matching frames. Or click a layout to open an empty slide and drag photos into its frames.",
            )}
          </p>
          <Showcase
            opts={opts}
            font={font}
            lang={lang}
            onPick={(lid) => {
              // nowy slajd w wybranym układzie – puste ramki do przeciągnięcia zdjęć, od razu w edytorze
              const l = layoutById(lid);
              const next = [...slides, { layout: l.id, photos: Array.from({ length: l.n }, () => "") }];
              setSlides(next);
              setAct(null);
              setEditing(next.length - 1);
            }}
          />
        </section>
      )}

      {act && actCell && actSlide && (
        <div className="ig-tools" role="status">
          <span>{actCell.bg ? t("Tło slajdu", "Slide background") : t("Wybrana ramka", "Selected frame")}</span>
          {!actCell.bg && (
            <label className="ig-check">
              <input type="checkbox" checked={Boolean(actSlide.bw?.[act.c])} onChange={(e) => patch(act.s, (x) => ({ ...x, bw: { ...x.bw, [act.c]: e.target.checked } }))} />
              {t("Czarno-białe", "Black & white")}
            </label>
          )}
          <label className="ig-zoom">
            {t("Powiększenie", "Zoom")}
            <input
              type="range"
              min={1}
              max={2.5}
              step={0.05}
              value={actSlide.crops?.[act.c]?.z ?? 1}
              onChange={(e) => patch(act.s, (x) => ({ ...x, crops: { ...x.crops, [act.c]: { ox: 0, oy: 0, ...x.crops?.[act.c], z: Number(e.target.value) } } }))}
            />
          </label>
          <span className="ig-tip">{t("Kliknij zdjęcie poniżej, żeby je tu wstawić.", "Click a photo below to put it here.")}</span>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setAct(null)}>
            {t("Gotowe", "Done")}
          </button>
        </div>
      )}

      {editing !== null && slides[editing] && (
        <CollageEditor
          slide={{ ...slides[editing], text: slides[editing].text ?? defText }}
          opts={opts}
          bmps={bmps}
          font={font}
          onChange={(next) => patch(editing, () => next)}
          onClose={() => setEditing(null)}
          pool={poolPhotos}
          used={sel}
          poolLabel={poolSel ? `♥ ${poolSel.name || t("Wybór klienta", "Client selection")}` : t("Wszystkie zdjęcia", "All photos")}
          onReplace={(c, name) => replace(editing, c, name)}
          onAdd={(name) => addToSlide(editing, name)}
          onRemove={(c) => dropCell(editing, c)}
          onEmpty={(c) => emptyCell(editing, c)}
          nav={{
            index: editing,
            total: slides.length,
            onPrev: editing > 0 ? () => setEditing(editing - 1) : undefined,
            onNext: editing < slides.length - 1 ? () => setEditing(editing + 1) : undefined,
          }}
        />
      )}

      <section className="settings-card ig-pick">
        <div className="ig-pick-head">
          <h3>{t("Zdjęcia z galerii", "Gallery photos")}</h3>
          <span>{sel.length ? t(`Wybrano ${sel.length}`, `${sel.length} selected`) : t("Kliknij, żeby dodać do karuzeli", "Click to add to the carousel")}</span>
        </div>
        {selections.length > 0 && (
          <div className="ig-pool">
            <button type="button" className={pool === "all" ? "ig-chip on" : "ig-chip"} onClick={() => setPool("all")}>
              {t("Wszystkie", "All")} ({photos.length})
            </button>
            {selections.map((x) => (
              <button key={x.id} type="button" className={pool === x.id ? "ig-chip on" : "ig-chip"} onClick={() => setPool(x.id)}>
                ♥ {x.name || t("Wybór klienta", "Client selection")} ({photos.filter((p) => x.photos.includes(p.name)).length})
              </button>
            ))}
            {poolSel && (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                disabled={poolPhotos.every((p) => sel.includes(p.name))}
                onClick={() => setSel((cur) => [...cur, ...poolPhotos.map((p) => p.name).filter((n) => !cur.includes(n))])}
              >
                {t("Dodaj wszystkie z serduszkiem do karuzeli", "Add all hearted photos to the carousel")}
              </button>
            )}
          </div>
        )}
        <div className="ig-grid">
          {poolPhotos.slice(0, shown).map((p) => {
            const k = sel.indexOf(p.name);
            return (
              <button
                key={p.name}
                type="button"
                className={k >= 0 ? "ig-ph on" : "ig-ph"}
                onClick={() => toggle(p.name)}
                aria-pressed={k >= 0}
                onMouseEnter={(e) => {
                  const rc = e.currentTarget.getBoundingClientRect();
                  const W = 420;
                  const left = rc.right + 14 + W <= window.innerWidth ? rc.right + 14 : Math.max(8, rc.left - 14 - W);
                  setPeek({ url: p.url, left, top: Math.max(12, Math.min(window.innerHeight - 432, rc.top + rc.height / 2 - 210)) });
                }}
                onMouseLeave={() => setPeek(null)}
                draggable
                onDragStart={(e) => {
                  setPeek(null);
                  e.dataTransfer.setData("text/x-lenslie-photo", p.name);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                title={t("Kliknij, żeby dodać – albo przeciągnij na ramkę slajdu, żeby podmienić", "Click to add – or drag onto a slide frame to replace")}
              >
                <img src={p.url} alt="" loading="lazy" draggable={false} />
                {k >= 0 && <span className="ig-num">{k + 1}</span>}
              </button>
            );
          })}
        </div>
        {ghost && (
          <div className="ig-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ghost.url} alt="" />
          </div>
        )}
        {peek && (
          <div className="ce-peek" style={{ left: peek.left, top: peek.top }} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={peek.url} alt="" />
          </div>
        )}
        {shown < poolPhotos.length && (
          <button type="button" className="btn btn-ghost ig-more" onClick={() => setShown((n) => n + 120)}>
            {t(`Pokaż więcej zdjęć (${poolPhotos.length - shown})`, `Show more photos (${poolPhotos.length - shown})`)}
          </button>
        )}
      </section>
    </div>
  );
}

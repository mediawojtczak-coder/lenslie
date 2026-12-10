"use client";

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";
import { LAYOUTS, SLIDE_W, SLIDE_H, layoutById, slideLayout, freeCells, drawSlide, coverSrc, type Cell, type Slide, type Opts } from "@/lib/collage";

type Bmp = ImageBitmap;
type Drag =
  | { kind: "move"; i: number; sx: number; sy: number; start: Cell }
  | { kind: "resize"; i: number; corner: "nw" | "ne" | "sw" | "se"; sx: number; sy: number; start: Cell }
  | { kind: "crop"; i: number; sx: number; sy: number };

const MIN = 0.06;
const SNAP = 0.012;

// Swobodna edycja slajdu karuzeli – jak w projektorze albumów: przesuwanie, rozmiar, kadr, zamiana zdjęć, pion/poziom, tasowanie
export default function CollageEditor({
  slide,
  opts,
  bmps,
  font,
  onChange,
  onClose,
  nav,
  pool,
  used,
  poolLabel,
  onReplace,
  onAdd,
  onRemove,
  onEmpty,
}: {
  slide: Slide;
  opts: Opts;
  bmps: Map<string, Bmp>;
  font: string;
  onChange: (s: Slide) => void;
  onClose: () => void;
  nav: { index: number; total: number; onPrev?: () => void; onNext?: () => void };
  // zdjęcia do podmiany (panel po lewej): kliknięcie wstawia do zaznaczonej ramki, przeciągnięcie – do dowolnej
  pool: { name: string; url: string }[];
  used: string[];
  poolLabel: string;
  onReplace: (cell: number, name: string) => void;
  // dodanie / usunięcie zdjęcia – układ slajdu dobiera się od nowa
  onAdd: (name: string) => string;
  onRemove: (cell: number) => void; // usuwa całą ramkę
  onEmpty: (cell: number) => void; // usuwa zdjęcie z ramki (ramka zostaje pusta)
}) {
  const [note, setNote] = useState("");
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const base = layoutById(slide.layout);
  const wide = base.wide ?? 1;
  const W = SLIDE_W * wide;
  const H = SLIDE_H;
  const [sel, setSel] = useState<number | null>(null);
  const [cropMode, setCropMode] = useState(false);
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const [dropOn, setDropOn] = useState<number | null>(null);
  const hist = useRef<{ undo: Slide[]; redo: Slide[] }>({ undo: [], redo: [] });
  const [, bump] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const before = useRef<Slide | null>(null);
  const swapTo = useRef<number | null>(null);
  const cur = useRef(slide);
  cur.current = slide;

  const layout = slideLayout(slide);
  const cells = layout.cells;

  // rysowanie podglądu
  useEffect(() => {
    if (!canvas.current) return;
    drawSlide(canvas.current, Math.round(W * 0.9), Math.round(H * 0.9), slide, opts, bmps as never, font);
  }, [slide, opts, bmps, font, W, H]);

  // przy przejściu na inny slajd: czysta historia i zaznaczenie
  useEffect(() => {
    hist.current = { undo: [], redo: [] };
    setSel(null);
  }, [nav.index]);

  function remember(prev: Slide = cur.current) {
    hist.current.undo.push(structuredClone(prev));
    if (hist.current.undo.length > 80) hist.current.undo.shift();
    hist.current.redo = [];
    bump((n) => n + 1);
  }
  function undo() {
    const p = hist.current.undo.pop();
    if (!p) return;
    hist.current.redo.push(structuredClone(cur.current));
    onChange(p);
    setSel(null);
  }
  function redo() {
    const n = hist.current.redo.pop();
    if (!n) return;
    hist.current.undo.push(structuredClone(cur.current));
    onChange(n);
    setSel(null);
  }
  const undoRef = useRef(undo);
  const redoRef = useRef(redo);
  undoRef.current = undo;
  redoRef.current = redo;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if ((e.metaKey || e.ctrlKey) && (e.key === "z" || e.key === "Z" || e.key === "y" || e.key === "Y")) {
        e.preventDefault();
        if (e.key === "y" || e.key === "Y" || e.shiftKey) redoRef.current();
        else undoRef.current();
        return;
      }
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select")) return;
      if ((e.key === "ArrowLeft" || e.key === "PageUp") && nav.onPrev) nav.onPrev();
      if ((e.key === "ArrowRight" || e.key === "PageDown") && nav.onNext) nav.onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, nav]);

  // pierwsza zmiana zamienia ramki układu na swobodne (z zachowaniem wyglądu)
  const editable = (s: Slide): Slide => (s.cells?.length ? s : { ...s, cells: freeCells(s, opts), pos: undefined });
  const setCell = (i: number, patch: Partial<Cell>) => {
    const s = editable(cur.current);
    onChange({ ...s, cells: s.cells!.map((c, k) => (k === i ? { ...c, ...patch } : c)) });
  };

  function snap(c: Cell, i: number) {
    const xs = [0, 0.5, 1, ...(wide === 2 ? [0.25, 0.75] : [])];
    const ys = [0, 0.5, 1];
    cells.forEach((o, k) => {
      if (k === i || o.bg) return;
      xs.push(o.x, o.x + o.w);
      ys.push(o.y, o.y + o.h);
    });
    const out = { ...c };
    const gx: number[] = [];
    const gy: number[] = [];
    const sx = SNAP / wide;
    for (const [edge, off] of [[out.x, 0], [out.x + out.w, out.w], [out.x + out.w / 2, out.w / 2]] as const) {
      const hit = xs.find((v) => Math.abs(v - edge) < sx);
      if (hit !== undefined) {
        out.x = hit - off;
        gx.push(hit);
        break;
      }
    }
    for (const [edge, off] of [[out.y, 0], [out.y + out.h, out.h], [out.y + out.h / 2, out.h / 2]] as const) {
      const hit = ys.find((v) => Math.abs(v - edge) < SNAP);
      if (hit !== undefined) {
        out.y = hit - off;
        gy.push(hit);
        break;
      }
    }
    return { c: out, gx, gy };
  }

  function swapAt(clientX: number, clientY: number, except: number): number | null {
    const el = box.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = (clientX - r.left) / r.width;
    const y = (clientY - r.top) / r.height;
    let best: number | null = null;
    cells.forEach((c, k) => {
      if (k === except || c.bg) return;
      if (x >= c.x + c.w * 0.2 && x <= c.x + c.w * 0.8 && y >= c.y + c.h * 0.2 && y <= c.y + c.h * 0.8) best = k;
    });
    return best;
  }

  // ramka pod kursorem (ta na wierzchu), do upuszczenia miniatury
  function cellUnder(clientX: number, clientY: number): number | null {
    const el = box.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = (clientX - r.left) / r.width;
    const y = (clientY - r.top) / r.height;
    let best: number | null = null;
    cells.forEach((c, k) => {
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) best = k;
    });
    return best;
  }
  function put(cell: number, name: string) {
    remember();
    onReplace(cell, name);
    setSel(cell);
  }
  const [shown, setShown] = useState(120);
  // nowa pusta ramka (pion 2:3) na środku slajdu
  function addEmpty() {
    remember();
    const ed = editable(cur.current);
    const h = 0.42;
    const w = (h * H * (2 / 3)) / W;
    const photos = [...ed.photos, ""];
    const cell: Cell = { x: 0.5 - w / 2, y: 0.5 - h / 2, w, h, p: photos.length - 1 };
    onChange({ ...ed, photos, cells: [...ed.cells!, cell] });
    setSel(ed.cells!.length);
  }
  function add(name: string) {
    if (slide.photos.includes(name)) return;
    remember();
    const msg = onAdd(name);
    setNote(msg);
    setSel(null);
  }

  function start(i: number, e: RPointerEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    setSel(i);
    before.current = structuredClone(cur.current);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = cropMode || e.altKey || cells[i]?.bg ? { kind: "crop", i, sx: e.clientX, sy: e.clientY } : { kind: "move", i, sx: e.clientX, sy: e.clientY, start: { ...cells[i] } };
  }
  function startResize(corner: "nw" | "ne" | "sw" | "se", e: RPointerEvent<HTMLElement>) {
    if (sel === null) return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    before.current = structuredClone(cur.current);
    drag.current = { kind: "resize", i: sel, corner, sx: e.clientX, sy: e.clientY, start: { ...cells[sel] } };
  }

  function onMove(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const el = box.current;
    if (!d || !el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - d.sx) / rect.width;
    const dy = (e.clientY - d.sy) / rect.height;
    if (d.kind === "move") {
      const tgt = swapAt(e.clientX, e.clientY, d.i);
      swapTo.current = tgt;
      setDropOn(tgt);
      const sn = snap({ ...d.start, x: d.start.x + dx, y: d.start.y + dy }, d.i);
      const c = sn.c;
      setGuides({ x: sn.gx, y: sn.gy });
      setCell(d.i, { x: Math.min(1 - c.w, Math.max(0, c.x)), y: Math.min(1 - c.h, Math.max(0, c.y)) });
    } else if (d.kind === "resize") {
      const s0 = d.start;
      let { x, y, w, h } = s0;
      const minW = (MIN * H) / W;
      if (d.corner.includes("e")) w = Math.min(1 - x, Math.max(minW, s0.w + dx));
      if (d.corner.includes("s")) h = Math.min(1 - y, Math.max(MIN, s0.h + dy));
      if (d.corner.includes("w")) {
        const nx = Math.min(s0.x + s0.w - minW, Math.max(0, s0.x + dx));
        w = s0.w + (s0.x - nx);
        x = nx;
      }
      if (d.corner.includes("n")) {
        const ny = Math.min(s0.y + s0.h - MIN, Math.max(0, s0.y + dy));
        h = s0.h + (s0.y - ny);
        y = ny;
      }
      if (e.shiftKey) {
        const ar = s0.w / s0.h;
        if (Math.abs(dx) > Math.abs(dy)) {
          const nh = w / ar;
          if (d.corner.includes("n")) y = s0.y + s0.h - nh;
          h = nh;
        } else {
          const nw = h * ar;
          if (d.corner.includes("w")) x = s0.x + s0.w - nw;
          w = nw;
        }
      }
      setCell(d.i, { x, y, w, h });
    } else {
      // przesuwanie kadru w ramce
      const c = cells[d.i];
      const img = bmps.get(cur.current.photos[c.p]);
      if (!img) return;
      const r = { x: 0, y: 0, w: c.w * W, h: c.h * H };
      const cr = cur.current.crops?.[d.i] ?? { ox: 0, oy: 0, z: 1 };
      const src = coverSrc(img, r, cr);
      const k = W / rect.width;
      const overX = (img.width - src.sw) * src.scale;
      const overY = (img.height - src.sh) * src.scale;
      const mx = (e.clientX - d.sx) * k;
      const my = (e.clientY - d.sy) * k;
      d.sx = e.clientX;
      d.sy = e.clientY;
      onChange({
        ...cur.current,
        crops: { ...cur.current.crops, [d.i]: { ...cr, ox: overX > 1 ? Math.max(-1, Math.min(1, cr.ox - (2 * mx) / overX)) : 0, oy: overY > 1 ? Math.max(-1, Math.min(1, cr.oy - (2 * my) / overY)) : 0 } },
      });
    }
  }

  function end() {
    const d = drag.current;
    const tgt = swapTo.current;
    swapTo.current = null;
    drag.current = null;
    setGuides({ x: [], y: [] });
    setDropOn(null);
    const prev = before.current;
    before.current = null;
    if (d && d.kind === "move" && tgt !== null) {
      // zamiana zdjęć: ramki wracają na miejsce, zamieniają się tylko zdjęcia
      const s = editable(cur.current);
      const a = s.cells![d.i];
      const b = s.cells![tgt];
      const photos = [...s.photos];
      [photos[a.p], photos[b.p]] = [photos[b.p], photos[a.p]];
      onChange({ ...s, photos, cells: s.cells!.map((c, k) => (k === d.i ? { ...d.start } : c)), crops: { ...s.crops, [d.i]: { ox: 0, oy: 0, z: 1 }, [tgt]: { ox: 0, oy: 0, z: 1 } } });
      setSel(tgt);
      if (prev) remember(prev);
      return;
    }
    if (prev && JSON.stringify(prev) !== JSON.stringify(cur.current)) remember(prev);
  }

  const s = sel !== null ? cells[sel] : null;
  const realAspect = (c: Cell) => (c.w * W) / (c.h * H);

  // ramka o podanych proporcjach (szer./wys.), podobna powierzchnia, w środku obecnej
  function shape(target?: number) {
    if (sel === null || !s) return;
    const img = bmps.get(slide.photos[s.p]);
    const a = target ?? (img ? img.width / img.height : 0.8);
    const area = s.w * W * s.h * H;
    let hp = Math.sqrt(area / a);
    let wp = hp * a;
    if (hp > H) (hp = H), (wp = hp * a);
    if (wp > W) (wp = W), (hp = wp / a);
    const w = wp / W;
    const h = hp / H;
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2;
    remember();
    const ed = editable(cur.current);
    onChange({
      ...ed,
      cells: ed.cells!.map((c, k) => (k === sel ? { ...c, x: Math.min(1 - w, Math.max(0, cx - w / 2)), y: Math.min(1 - h, Math.max(0, cy - h / 2)), w, h } : c)),
      crops: { ...ed.crops, [sel]: { ox: 0, oy: 0, z: 1 } },
    });
  }

  // kolejność rysowania (na wierzch / pod spód) – z przeniesieniem kadrów i czerni-bieli
  function reorder(toFront: boolean) {
    if (sel === null) return;
    const ed = editable(cur.current);
    const list = ed.cells!;
    const order = list.map((_, k) => k).filter((k) => k !== sel);
    const firstFg = list.findIndex((c) => !c.bg);
    if (toFront) order.push(sel);
    else order.splice(Math.max(0, firstFg), 0, sel);
    const map = <T,>(m?: Record<number, T>) => (m ? Object.fromEntries(order.flatMap((old, k) => (m[old] !== undefined ? [[k, m[old]]] : []))) : m);
    remember();
    onChange({ ...ed, cells: order.map((k) => list[k]), crops: map(ed.crops), bw: map(ed.bw), flip: map(ed.flip), alpha: map(ed.alpha), blur: map(ed.blur), frame: map(ed.frame) });
    setSel(order.indexOf(sel));
  }

  // „Tasuj układ”: kolejny gotowy układ z tą samą liczbą zdjęć
  function shuffle() {
    const same = LAYOUTS.filter((l) => l.n === base.n && (l.wide ?? 1) === wide);
    const i = same.findIndex((l) => l.id === slide.layout);
    const next = same[(i + 1) % same.length];
    remember();
    onChange({ ...cur.current, layout: next.id, cells: undefined, crops: {}, bw: {}, flip: {}, alpha: {}, blur: {}, frame: {}, pos: undefined });
    setSel(null);
  }

  // podgląd zdjęcia po najechaniu na miniaturę w panelu (obok panelu, na wysokości miniatury)
  const [peek, setPeek] = useState<{ url: string; left: number; top: number } | null>(null);
  const shownW = `min(92vw, calc((100vh - 230px) * ${(W / H).toFixed(4)}))`;
  return (
    <div className="spe-modal" role="dialog" aria-modal="true" aria-label={t("Edycja slajdu", "Edit slide")}>
      <div className="spe-bar">
        <div className="spe-tools">
          <button type="button" disabled={!hist.current.undo.length} onClick={undo}>
            ↶ {t("Cofnij", "Undo")}
          </button>
          <button type="button" disabled={!hist.current.redo.length} onClick={redo}>
            ↷ {t("Ponów", "Redo")}
          </button>
          <button type="button" onClick={shuffle} title={t("Te same zdjęcia w innym układzie", "Same photos, different layout")}>
            🔀 {t("Tasuj układ", "Shuffle layout")}
          </button>
          <button type="button" onClick={addEmpty} title={t("Nowa pusta ramka na slajdzie – przeciągnij do niej zdjęcie", "A new empty frame on the slide – drag a photo into it")}>
            + {t("Pusta ramka", "Empty frame")}
          </button>
        </div>
        <div className="spe-pager">
          <button type="button" aria-label={t("Poprzedni slajd", "Previous slide")} disabled={!nav.onPrev} onClick={nav.onPrev}>
            ‹
          </button>
          <span>
            {t("Slajd", "Slide")} {nav.index + 1} / {nav.total}
          </span>
          <button type="button" aria-label={t("Następny slajd", "Next slide")} disabled={!nav.onNext} onClick={nav.onNext}>
            ›
          </button>
        </div>
        <button type="button" className="btn btn-dark spe-done" onClick={onClose}>
          {t("Gotowe", "Done")}
        </button>
      </div>
      <div className="ce-main">
      <aside className="spe-photos">
        <p className="spe-photos-hint">
          <b>{poolLabel}</b>
          <br />
          {t(
            "Przeciągnij zdjęcie na ramkę, żeby je podmienić, albo na wolne miejsce, żeby je dodać (układ dopasuje się sam). Kliknięcie wstawia do zaznaczonej ramki, a bez zaznaczenia – dodaje.",
            "Drag a photo onto a frame to replace it, or onto empty space to add it (the layout adapts). A click puts it in the selected frame, or adds it if nothing is selected.",
          )}
        </p>
        <div className="spe-thumbs">
          {pool.slice(0, shown).map((p) => (
            <button
              key={p.name}
              type="button"
              className={slide.photos.includes(p.name) ? "spe-thumb here" : used.includes(p.name) ? "spe-thumb used" : "spe-thumb free"}
              draggable
              onMouseEnter={(e) => {
                const rc = e.currentTarget.getBoundingClientRect();
                setPeek({ url: p.url, left: rc.right + 14, top: Math.max(12, Math.min(window.innerHeight - 432, rc.top + rc.height / 2 - 210)) });
              }}
              onMouseLeave={() => setPeek(null)}
              onDragStart={(e) => {
                setPeek(null);
                e.dataTransfer.setData("text/x-lenslie-photo", p.name);
                e.dataTransfer.effectAllowed = "copy";
              }}
              onClick={() => {
                if (sel !== null) put(sel, p.name);
                else add(p.name);
              }}
              title={sel === null ? t("Kliknij, żeby dodać zdjęcie na slajd (układ dopasuje się sam)", "Click to add the photo to the slide (the layout adapts)") : t("Kliknij, żeby wstawić do zaznaczonej ramki", "Click to put it in the selected frame")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
          {shown < pool.length && (
            <button type="button" className="spe-more" onClick={() => setShown((n) => n + 200)}>
              {t("Więcej", "More")} ({pool.length - shown})
            </button>
          )}
        </div>
      </aside>
      <div className="ce-stage" onPointerDown={() => setSel(null)}>
        <div className="ce-wrap" style={{ width: shownW, aspectRatio: `${W} / ${H}` }}>
          <canvas ref={canvas} className="ce-canvas" />
          <div
            ref={box}
            className="ce-hits"
            onPointerMove={onMove}
            onPointerUp={end}
            onPointerCancel={end}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes("text/x-lenslie-photo")) return;
              e.preventDefault();
              const k = cellUnder(e.clientX, e.clientY);
              if (k !== dropOn) setDropOn(k);
            }}
            onDragLeave={() => setDropOn(null)}
            onDrop={(e) => {
              const name = e.dataTransfer.getData("text/x-lenslie-photo");
              const k = cellUnder(e.clientX, e.clientY);
              setDropOn(null);
              if (!name) return;
              e.preventDefault();
              // na ramkę – podmiana; na wolne miejsce – dodanie zdjęcia (nowy układ)
              if (k === null) add(name);
              else put(k, name);
            }}
          >
            {cells.map((c, i) => (
              // tło (zdjęcie na cały slajd) też da się zaznaczyć: kadr, powiększenie, rozmycie, krycie, czerń i biel
              <div
                key={i}
                className={sel === i ? (c.bg ? "ce-cell ce-cell-bg on" : "ce-cell on") : c.bg ? "ce-cell ce-cell-bg" : "ce-cell"}
                style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%`, cursor: cropMode || c.bg ? "grab" : "move" }}
                onPointerDown={(e) => start(i, e)}
              >
                {sel === i && !c.bg && (["nw", "ne", "sw", "se"] as const).map((k) => <span key={k} className={`spe-h ${k}`} onPointerDown={(e) => startResize(k, e)} />)}
              </div>
            ))}
            {dropOn !== null && cells[dropOn] && (
              <div className="spe-drop" style={{ left: `${cells[dropOn].x * 100}%`, top: `${cells[dropOn].y * 100}%`, width: `${cells[dropOn].w * 100}%`, height: `${cells[dropOn].h * 100}%` }} />
            )}
            {guides.x.map((x, i) => (
              <span key={`x${i}`} className="spe-guide v" style={{ left: `${x * 100}%` }} />
            ))}
            {guides.y.map((y, i) => (
              <span key={`y${i}`} className="spe-guide h" style={{ top: `${y * 100}%` }} />
            ))}
          </div>
        </div>
      </div>
      <aside className="ce-side" onPointerDown={(e) => e.stopPropagation()}>
        {sel === null ? (
          <p className="ce-side-empty">{t("Kliknij zdjęcie na slajdzie, żeby zmienić kadr, ramkę i efekty.", "Click a photo on the slide to change its crop, frame and effects.")}</p>
        ) : (
          <>
            <p className="ce-side-title">{s?.bg ? t("Zaznaczone tło", "Selected background") : t("Zaznaczone zdjęcie", "Selected photo")}</p>
            <div className="ce-group">
              <p className="ce-group-h">{t("Kadr", "Crop")}</p>
                <button type="button" className={cropMode ? "on" : ""} onClick={() => setCropMode(!cropMode)} title={t("Albo przeciągaj z wciśniętym Alt", "Or drag holding Alt")}>
                  {cropMode ? t("✓ Przesuwanie kadru", "✓ Moving the crop") : t("Przesuń kadr w ramce", "Move the crop")}
                </button>
                <label className="ce-slider">
                  {t("Powiększenie", "Zoom")}
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.02}
                    disabled={sel === null}
                    value={sel !== null ? (slide.crops?.[sel]?.z ?? 1) : 1}
                    onPointerDown={() => remember()}
                    onChange={(e) => sel !== null && onChange({ ...cur.current, crops: { ...cur.current.crops, [sel]: { ox: 0, oy: 0, ...cur.current.crops?.[sel], z: Number(e.target.value) } } })}
                  />
                </label>
            </div>
            <div className="ce-group">
              <p className="ce-group-h">{t("Ramka", "Frame")}</p>
              <div className="ce-row">
                      <button type="button" disabled={!s || s.bg} onClick={() => shape()}>
                        {t("Ramka jak zdjęcie", "Fit frame to photo")}
                      </button>
                      <span className="spe-orient" role="group" aria-label={t("Kształt ramki", "Frame shape")}>
                        <button type="button" disabled={!s || s.bg} className={s && !s.bg && realAspect(s) < 0.95 ? "on" : ""} onClick={() => shape(2 / 3)}>
                          ▯ {t("Pion", "Portrait")}
                        </button>
                        <button type="button" disabled={!s || s.bg} className={s && !s.bg && realAspect(s) > 1.05 ? "on" : ""} onClick={() => shape(3 / 2)}>
                          ▭ {t("Poziom", "Landscape")}
                        </button>
                      </span>
              </div>
                <label className="ce-slider" title={t("Biała ramka wokół zdjęcia", "White border around the photo")}>
                  {t("Biała ramka", "White border")}
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    disabled={sel === null || Boolean(s?.bg)}
                    value={sel !== null ? (slide.frame?.[sel] ?? 0) : 0}
                    onPointerDown={() => remember()}
                    onChange={(e) => sel !== null && onChange({ ...cur.current, frame: { ...cur.current.frame, [sel]: Number(e.target.value) } })}
                  />
                </label>
            </div>
            <div className="ce-group">
              <p className="ce-group-h">{t("Efekty", "Effects")}</p>
                <label className="ce-slider" title={t("Przezroczystość zdjęcia", "Photo transparency")}>
                  {t("Krycie", "Opacity")}
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={1}
                    disabled={sel === null}
                    value={sel !== null ? Math.round((slide.alpha?.[sel] ?? 1) * 100) : 100}
                    onPointerDown={() => remember()}
                    onChange={(e) => sel !== null && onChange({ ...cur.current, alpha: { ...cur.current.alpha, [sel]: Number(e.target.value) / 100 } })}
                  />
                  <small>{sel !== null ? Math.round((slide.alpha?.[sel] ?? 1) * 100) : 100}%</small>
                </label>
                <label className="ce-slider" title={t("Rozmycie zdjęcia", "Photo blur")}>
                  {t("Rozmycie", "Blur")}
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    disabled={sel === null}
                    value={sel !== null ? (slide.blur?.[sel] ?? 0) : 0}
                    onPointerDown={() => remember()}
                    onChange={(e) => sel !== null && onChange({ ...cur.current, blur: { ...cur.current.blur, [sel]: Number(e.target.value) } })}
                  />
                </label>
              <div className="ce-row">
                      <button
                        type="button"
                        className={sel !== null && slide.flip?.[sel] ? "on" : ""}
                        disabled={sel === null}
                        title={t("Odbij zdjęcie w poziomie (lustro)", "Flip the photo horizontally (mirror)")}
                        onClick={() => {
                          if (sel === null) return;
                          remember();
                          onChange({ ...cur.current, flip: { ...cur.current.flip, [sel]: !cur.current.flip?.[sel] } });
                        }}
                      >
                        ⇋ {t("Odbij w poziomie", "Flip horizontally")}
                      </button>
              </div>
                <label className="ce-check">
                  <input
                    type="checkbox"
                    disabled={sel === null}
                    checked={sel !== null && (s?.bg ? !slide.bgColor : Boolean(slide.bw?.[sel]))}
                    onChange={(e) => {
                      if (sel === null) return;
                      remember();
                      if (s?.bg) onChange({ ...cur.current, bgColor: !e.target.checked });
                      else onChange({ ...cur.current, bw: { ...cur.current.bw, [sel]: e.target.checked } });
                    }}
                  />
                  {t("Czarno-białe", "Black & white")}
                </label>
            </div>
            <div className="ce-group">
              <p className="ce-group-h">{t("Kolejność i usuwanie", "Order and removing")}</p>
              <div className="ce-row">
                      <button type="button" disabled={!s || s.bg} onClick={() => reorder(true)}>
                        {t("Na wierzch", "Bring to front")}
                      </button>
                      <button type="button" disabled={!s || s.bg} onClick={() => reorder(false)}>
                        {t("Pod spód", "Send to back")}
                      </button>
              </div>
              <div className="ce-row">
                      <button
                        type="button"
                        disabled={!s || s.bg || !slide.photos[s.p]}
                        onClick={() => {
                          if (sel === null) return;
                          remember();
                          onEmpty(sel);
                        }}
                        title={t("Zdjęcie znika, a ramka zostaje pusta", "The photo goes, the frame stays empty")}
                      >
                        {t("Usuń zdjęcie z ramki", "Remove photo from frame")}
                      </button>
                      <button
                        type="button"
                        disabled={!s || s.bg}
                        onClick={() => {
                          if (sel === null) return;
                          remember();
                          onRemove(sel);
                          setSel(null);
                        }}
                      >
                        {t("Usuń ramkę", "Delete frame")}
                      </button>
              </div>
            </div>
          </>
        )}
      </aside>
      </div>
      {peek && (
        <div className="ce-peek" style={{ left: peek.left, top: peek.top }} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={peek.url} alt="" />
        </div>
      )}
      {note && <p className="spe-help" style={{ color: "#e3b5a8" }}>{note}</p>}
      <p className="spe-help">
        {t(
          "Kliknij zdjęcie, żeby je zaznaczyć. Przeciągnij, aby je przesunąć (przyciąga się do krawędzi i środka), albo upuść na środek innego zdjęcia, żeby zamienić je miejscami. Narożniki zmieniają rozmiar – z Shift zachowują proporcje. Kadr przesuniesz przyciskiem „Przesuń kadr” albo z Alt. Cmd+Z cofa.",
          "Click a photo to select it. Drag to move it (it snaps to edges and the centre), or drop it on the middle of another photo to swap them. Corners resize – hold Shift to keep proportions. Move the crop with “Move the crop” or by holding Alt. Cmd+Z undoes.",
        )}
      </p>
    </div>
  );
}

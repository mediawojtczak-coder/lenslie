"use client";

import { useEffect, useRef, useState } from "react";
type RPointerEvent<T> = React.PointerEvent<T>;
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";
import { isBlurBg, type AlbumProject, type Frame, type Slot, type Spread } from "@/lib/album-layout";
import AlbumSpreadView from "./AlbumSpreadView";

type Photo = { name: string; url: string };
type Drag =
  | { kind: "move"; i: number; sx: number; sy: number; start: Frame }
  | { kind: "resize"; i: number; corner: "nw" | "ne" | "sw" | "se"; sx: number; sy: number; start: Frame }
  | { kind: "crop"; i: number; sx: number; sy: number; fx: number; fy: number };

const MIN = 0.06; // najmniejszy bok ramki (część wysokości strony)
const SNAP = 0.012;

// Historia zmian (Cmd/Ctrl+Z, Cmd+Shift+Z) osobno dla każdej rozkładówki – zostaje przy przechodzeniu między nimi
// (historia całego albumu – zamiana zdjęć między rozkładówkami też się cofa)
const HISTORY = new Map<number, { undo: Spread[][]; redo: Spread[][] }>();
const HISTORY_MAX = 100;
const same = (a: Spread[], b: Spread[]) => JSON.stringify(a) === JSON.stringify(b);

// Swobodna edycja rozkładówki: przesuwanie i zmiana rozmiaru ramek, przesuwanie i powiększanie kadru
export default function SpreadEditor({
  spread,
  project,
  byName,
  ratio,
  onChange,
  onClose,
  onRemovePhoto,
  onSetSpreads,
  onAddPhoto,
  onShuffle,
  maxSlots,
  photos,
  onNeedAspect,
  nav,
}: {
  spread: Spread;
  project: AlbumProject;
  byName: Map<string, Photo>;
  ratio: number;
  onChange: (s: Spread) => void;
  onClose: () => void;
  onRemovePhoto: (index: number) => void;
  // zastępuje wszystkie rozkładówki (cofanie, zamiana zdjęć między rozkładówkami)
  onSetSpreads: (list: Spread[]) => void;
  // dodaje zdjęcie do rozkładówki – układ dopasowuje się od nowa
  onAddPhoto: (name: string) => void;
  // „Tasuj układ”: te same zdjęcia w innym ułożeniu (kolejna propozycja)
  onShuffle: () => void;
  maxSlots: number;
  // zdjęcia do albumu (panel z miniaturami po lewej)
  photos: string[];
  onNeedAspect: (name: string) => void;
  // przejście do poprzedniej / następnej rozkładówki bez zamykania edytora
  nav?: { index: number; total: number; onPrev?: () => void; onNext?: () => void };
}) {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const [sel, setSel] = useState<number | null>(spread.slots.length ? 0 : null);
  const [cropMode, setCropMode] = useState(false);
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const cur = useRef(spread);
  cur.current = spread;
  const all = useRef(project.spreads);
  all.current = project.spreads;
  const [, bump] = useState(0);
  if (!HISTORY.has(project.seed)) HISTORY.set(project.seed, { undo: [], redo: [] });
  const hist = HISTORY.get(project.seed)!;
  const pending = useRef<Spread[] | null>(null);
  const [dropOn, setDropOn] = useState<number | null>(null);

  // zapamiętuje stan sprzed zmiany (jedna pozycja historii na jeden ruch)
  function remember(before: Spread[] = all.current) {
    hist.undo.push(structuredClone(before));
    if (hist.undo.length > HISTORY_MAX) hist.undo.shift();
    hist.redo = [];
    bump((n) => n + 1);
  }
  // przy przeciąganiu: zapisz stan z początku, a do historii dodaj dopiero, gdy coś się zmieniło
  const begin = () => (pending.current = structuredClone(all.current));
  function commit() {
    const before = pending.current;
    pending.current = null;
    if (before && !same(before, all.current)) remember(before);
  }
  function restore(list: Spread[]) {
    onSetSpreads(list);
    const n = list.find((x) => x.id === cur.current.id)?.slots.length ?? 0;
    setSel((k) => (k !== null && k < n ? k : null));
    bump((x) => x + 1);
  }
  function undo() {
    const prev = hist.undo.pop();
    if (!prev) return;
    hist.redo.push(structuredClone(all.current));
    restore(prev);
  }
  function redo() {
    const next = hist.redo.pop();
    if (!next) return;
    hist.undo.push(structuredClone(all.current));
    restore(next);
  }

  // gdzie w albumie jest dane zdjęcie
  const where = new Map<string, { spread: number; slot: number }>();
  const uses = new Map<string, number[]>(); // na których rozkładówkach jest zdjęcie (więcej niż jedna = powtórzone)
  project.spreads.forEach((sp, si) =>
    sp.slots.forEach((sl, k) => {
      if (!where.has(sl.photo)) where.set(sl.photo, { spread: si, slot: k });
      uses.set(sl.photo, [...(uses.get(sl.photo) ?? []), si + 1]);
    }),
  );
  const dupes = [...uses.values()].filter((v) => v.length > 1).length;
  const here = project.spreads.findIndex((x) => x.id === spread.id);

  // wstawia zdjęcie do ramki; jeśli jest już w albumie – zamienia je miejscami z tym z ramki
  function placePhoto(name: string, i: number) {
    const target = cur.current.slots[i];
    if (!target || target.photo === name) return;
    onNeedAspect(name);
    const reset = { fx: 0.5, fy: 0.45, zoom: 1 };
    const old = target.photo;
    const at = where.get(name);
    remember();
    const list = all.current.map((sp, si) => {
      if (si === here) {
        return {
          ...sp,
          slots: sp.slots.map((sl, k) => (k === i ? { ...sl, photo: name, ...reset } : at && at.spread === si && k === at.slot ? { ...sl, photo: old, ...reset } : sl)),
          bgPhoto: sp.bgPhoto === old ? name : sp.bgPhoto === name && at?.spread === si ? old : sp.bgPhoto,
        };
      }
      if (at && at.spread === si) {
        return {
          ...sp,
          slots: sp.slots.map((sl, k) => (k === at.slot ? { ...sl, photo: old, ...reset } : sl)),
          bgPhoto: sp.bgPhoto === name ? old : sp.bgPhoto,
        };
      }
      return sp;
    });
    onSetSpreads(list);
    setSel(i);
  }

  const [note, setNote] = useState("");
  function addPhoto(name: string) {
    if (cur.current.slots.some((sl) => sl.photo === name)) return;
    if (cur.current.slots.length >= maxSlots) {
      setNote(t(`Na rozkładówce mieści się najwyżej ${maxSlots} zdjęć – przeciągnij zdjęcie na ramkę, żeby je zamienić.`, `A spread holds at most ${maxSlots} photos – drag a photo onto a frame to swap it.`));
      return;
    }
    setNote("");
    remember();
    onAddPhoto(name);
    setSel(null);
  }

  // przeciąganie miniatury na ramkę
  const dragPhoto = useRef<string | null>(null);
  function slotAt(clientX: number, clientY: number): number | null {
    const el = box.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * 2;
    const y = (clientY - r.top) / r.height;
    let best: number | null = null;
    let layer = -Infinity;
    cur.current.slots.forEach((sl, k) => {
      const f = sl.frame;
      if (x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h && (sl.layer ?? 0) >= layer) {
        best = k;
        layer = sl.layer ?? 0;
      }
    });
    return best;
  }
  // ramka (inna niż przeciągana), nad której środkiem jest kursor – upuszczenie tam zamienia zdjęcia miejscami
  const swapTarget = useRef<number | null>(null);
  function swapAt(clientX: number, clientY: number, except: number): number | null {
    const el = box.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * 2;
    const y = (clientY - r.top) / r.height;
    let best: number | null = null;
    cur.current.slots.forEach((sl, k) => {
      if (k === except) return;
      const f = sl.frame;
      const mx = f.w * 0.2;
      const my = f.h * 0.2;
      if (x >= f.x + mx && x <= f.x + f.w - mx && y >= f.y + my && y <= f.y + f.h - my) best = k;
    });
    return best;
  }

  const undoRef = useRef(undo);
  const redoRef = useRef(redo);
  undoRef.current = undo;
  redoRef.current = redo;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      const tg = e.target as HTMLElement | null;
      const typing = tg?.closest?.("textarea, select, input:not([type=range])");
      if ((e.metaKey || e.ctrlKey) && !typing && (e.key === "z" || e.key === "Z" || e.key === "y" || e.key === "Y")) {
        e.preventDefault();
        if (e.key === "y" || e.key === "Y" || e.shiftKey) redoRef.current();
        else undoRef.current();
        return;
      }
      if (tg?.closest?.("input, textarea, select")) return;
      if ((e.key === "ArrowLeft" || e.key === "PageUp") && nav?.onPrev) nav.onPrev();
      if ((e.key === "ArrowRight" || e.key === "PageDown") && nav?.onNext) nav.onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, nav]);

  const setSlot = (i: number, patch: Partial<Slot>) =>
    onChange({ ...cur.current, slots: cur.current.slots.map((s, k) => (k === i ? { ...s, ...patch } : s)) });

  // Przyciąganie do krawędzi stron, środka, grzbietu i innych zdjęć
  function snapFrame(f: Frame, i: number, moving: boolean): { f: Frame; gx: number[]; gy: number[] } {
    const xs = [0, 0.5, 1, 1.5, 2];
    const ys = [0, 0.5, 1];
    cur.current.slots.forEach((s, k) => {
      if (k === i) return;
      xs.push(s.frame.x, s.frame.x + s.frame.w);
      ys.push(s.frame.y, s.frame.y + s.frame.h);
    });
    const gx: number[] = [];
    const gy: number[] = [];
    const out = { ...f };
    const sx = SNAP / ratio; // w poziomie jednostka to szerokość strony
    if (moving) {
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
    }
    return { f: out, gx, gy };
  }

  function start(i: number, e: RPointerEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    setSel(i);
    begin();
    const s = cur.current.slots[i];
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    if (cropMode || e.altKey) drag.current = { kind: "crop", i, sx: e.clientX, sy: e.clientY, fx: s.fx ?? 0.5, fy: s.fy ?? 0.45 };
    else drag.current = { kind: "move", i, sx: e.clientX, sy: e.clientY, start: { ...s.frame } };
  }

  function startResize(corner: "nw" | "ne" | "sw" | "se", e: RPointerEvent<HTMLElement>) {
    if (sel === null) return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    begin();
    drag.current = { kind: "resize", i: sel, corner, sx: e.clientX, sy: e.clientY, start: { ...cur.current.slots[sel].frame } };
  }

  function onMove(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const el = box.current;
    if (!d || !el) return;
    const rect = el.getBoundingClientRect();
    const dx = ((e.clientX - d.sx) / rect.width) * 2; // jednostki rozkładówki (0–2)
    const dy = (e.clientY - d.sy) / rect.height; // 0–1

    if (d.kind === "move") {
      // kursor nad środkiem innego zdjęcia: po puszczeniu zdjęcia zamienią się miejscami
      const tgt = swapAt(e.clientX, e.clientY, d.i);
      swapTarget.current = tgt;
      setDropOn(tgt);
      let f = { ...d.start, x: d.start.x + dx, y: d.start.y + dy };
      const sn = snapFrame(f, d.i, true);
      f = sn.f;
      f.x = Math.min(2 - f.w, Math.max(0, f.x));
      f.y = Math.min(1 - f.h, Math.max(0, f.y));
      setGuides({ x: sn.gx, y: sn.gy });
      setSlot(d.i, { frame: f });
    } else if (d.kind === "resize") {
      const s0 = d.start;
      let { x, y, w, h } = s0;
      const minW = MIN / ratio;
      if (d.corner.includes("e")) w = Math.min(2 - x, Math.max(minW, s0.w + dx));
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
      // Shift: zachowaj proporcje ramki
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
      // przyciąganie krawędzi, które się przesuwają
      const xs = [0, 0.5, 1, 1.5, 2, ...cur.current.slots.filter((_, k) => k !== d.i).flatMap((s) => [s.frame.x, s.frame.x + s.frame.w])];
      const ys = [0, 0.5, 1, ...cur.current.slots.filter((_, k) => k !== d.i).flatMap((s) => [s.frame.y, s.frame.y + s.frame.h])];
      const gx: number[] = [];
      const gy: number[] = [];
      const sx = SNAP / ratio;
      if (!e.shiftKey) {
        if (d.corner.includes("e")) {
          const hit = xs.find((v) => Math.abs(v - (x + w)) < sx);
          if (hit !== undefined) (w = hit - x), gx.push(hit);
        } else {
          const hit = xs.find((v) => Math.abs(v - x) < sx);
          if (hit !== undefined) (w = w + (x - hit)), (x = hit), gx.push(hit);
        }
        if (d.corner.includes("s")) {
          const hit = ys.find((v) => Math.abs(v - (y + h)) < SNAP);
          if (hit !== undefined) (h = hit - y), gy.push(hit);
        } else {
          const hit = ys.find((v) => Math.abs(v - y) < SNAP);
          if (hit !== undefined) (h = h + (y - hit)), (y = hit), gy.push(hit);
        }
      }
      setGuides({ x: gx, y: gy });
      setSlot(d.i, { frame: { x, y, w: Math.max(minW, w), h: Math.max(MIN, h) } });
    } else {
      // przesuwanie kadru: o ile zdjęcie wystaje poza ramkę
      const s = cur.current.slots[d.i];
      const fw = (s.frame.w / 2) * rect.width;
      const fh = s.frame.h * rect.height;
      const a = project.aspects[s.photo] ?? 1.5;
      const zoom = Math.max(1, s.zoom ?? 1);
      const fa = fw / fh;
      const iw = (a > fa ? fh * a : fw) * zoom;
      const ih = (a > fa ? fh : fw / a) * zoom;
      const ox = iw - fw;
      const oy = ih - fh;
      setSlot(d.i, {
        fx: ox > 1 ? Math.min(1, Math.max(0, d.fx - (e.clientX - d.sx) / ox)) : 0.5,
        fy: oy > 1 ? Math.min(1, Math.max(0, d.fy - (e.clientY - d.sy) / oy)) : 0.5,
      });
    }
  }

  function end() {
    const d = drag.current;
    const tgt = swapTarget.current;
    swapTarget.current = null;
    if (d && d.kind === "move" && tgt !== null && cur.current.slots[tgt]) {
      // zamiana zdjęć w ramkach: ramki zostają na miejscu, zamieniają się tylko zdjęcia (z kadrem od nowa)
      const a = cur.current.slots[d.i];
      const b = cur.current.slots[tgt];
      const reset = { fx: 0.5, fy: 0.45, zoom: 1 };
      onChange({
        ...cur.current,
        slots: cur.current.slots.map((sl, k) => (k === d.i ? { ...sl, frame: d.start, photo: b.photo, ...reset } : k === tgt ? { ...sl, photo: a.photo, ...reset } : sl)),
      });
      setSel(tgt);
      setDropOn(null);
      commit();
      drag.current = null;
      setGuides({ x: [], y: [] });
      return;
    }
    setDropOn(null);
    if (d) commit();
    drag.current = null;
    setGuides({ x: [], y: [] });
  }

  const s = sel !== null ? spread.slots[sel] : null;
  // proporcje ramki na stronie (szerokość / wysokość w prawdziwych wymiarach)
  const frameAspect = (sl: Slot) => (sl.frame.w * ratio) / sl.frame.h;
  const maxLayer = Math.max(0, ...spread.slots.map((x) => x.layer ?? 0));
  const minLayer = Math.min(0, ...spread.slots.map((x) => x.layer ?? 0));

  // ramka o podanych proporcjach (szerokość / wysokość), o podobnej powierzchni, w środku obecnej ramki
  function fitToPhoto(target?: number) {
    if (!s || sel === null) return;
    const a = target ?? project.aspects[s.photo] ?? 1.5;
    const area = s.frame.w * ratio * s.frame.h;
    let h = Math.sqrt(area / a);
    let w = (h * a) / ratio;
    if (h > 1) (h = 1), (w = (a * h) / ratio);
    if (w > 2) (w = 2), (h = (w * ratio) / a);
    const cx = s.frame.x + s.frame.w / 2;
    const cy = s.frame.y + s.frame.h / 2;
    remember();
    setSlot(sel, {
      frame: { x: Math.min(2 - w, Math.max(0, cx - w / 2)), y: Math.min(1 - h, Math.max(0, cy - h / 2)), w, h },
      fx: 0.5,
      fy: 0.5,
      zoom: 1,
    });
  }

  return (
    <div className="spe-modal" role="dialog" aria-modal="true" aria-label={t("Edycja rozkładówki", "Edit spread")}>
      <div className="spe-bar">
        <div className="spe-tools">
          <button type="button" disabled={!hist.undo.length} onClick={undo} title={t("Cofnij (⌘Z / Ctrl+Z)", "Undo (⌘Z / Ctrl+Z)")} aria-label={t("Cofnij", "Undo")}>
            ↶ {t("Cofnij", "Undo")}
          </button>
          <button type="button" disabled={!hist.redo.length} onClick={redo} title={t("Ponów (⇧⌘Z / Ctrl+Y)", "Redo (⇧⌘Z / Ctrl+Y)")} aria-label={t("Ponów", "Redo")}>
            ↷ {t("Ponów", "Redo")}
          </button>
          <button type="button" className={cropMode ? "on" : ""} onClick={() => setCropMode(!cropMode)} title={t("Albo przeciągaj z wciśniętym Alt", "Or drag holding Alt")}>
            {cropMode ? t("✓ Przesuwanie kadru", "✓ Moving the crop") : t("Przesuń kadr w ramce", "Move the crop")}
          </button>
          <label className="spe-zoom">
            {t("Powiększenie", "Zoom")}
            <input
              type="range"
              min={1}
              max={3}
              step={0.02}
              disabled={!s}
              value={s?.zoom ?? 1}
              onPointerDown={begin}
              onPointerUp={commit}
              onKeyDown={() => remember()}
              onChange={(e) => sel !== null && setSlot(sel, { zoom: Number(e.target.value) })}
            />
          </label>
          <button type="button" disabled={!spread.slots.length} onClick={() => {
            remember();
            onShuffle();
            setSel(null);
          }} title={t("Te same zdjęcia w innym ułożeniu – klikaj, aż trafisz na układ, który Ci pasuje", "Same photos, different arrangement – keep clicking until you like it")}>🔀 {t("Tasuj układ", "Shuffle layout")}</button>
          <button type="button" disabled={!s} onClick={() => fitToPhoto()}>{t("Ramka jak zdjęcie", "Fit frame to photo")}</button>
          <span className="spe-orient" role="group" aria-label={t("Kształt ramki", "Frame shape")}>
            <button type="button" disabled={!s} className={s && frameAspect(s) < 0.95 ? "on" : ""} onClick={() => fitToPhoto(2 / 3)} title={t("Pionowa ramka (2:3)", "Portrait frame (2:3)")}>▯ {t("Pion", "Portrait")}</button>
            <button type="button" disabled={!s} className={s && frameAspect(s) > 1.05 ? "on" : ""} onClick={() => fitToPhoto(3 / 2)} title={t("Pozioma ramka (3:2)", "Landscape frame (3:2)")}>▭ {t("Poziom", "Landscape")}</button>
          </span>
          <button type="button" disabled={!s} onClick={() => {
            if (sel === null) return;
            remember();
            setSlot(sel, { layer: maxLayer + 1 });
          }}>{t("Na wierzch", "Bring to front")}</button>
          <button type="button" disabled={!s} onClick={() => {
            if (sel === null) return;
            remember();
            setSlot(sel, { layer: minLayer - 1 < 0 ? 0 : minLayer - 1 });
          }}>{t("Pod spód", "Send to back")}</button>
          {isBlurBg(project.bg) && (
            <button type="button" disabled={!s} onClick={() => {
              if (!s) return;
              remember();
              onChange({ ...spread, bgPhoto: s.photo });
            }}>{t("To zdjęcie w tle", "Use as background")}</button>
          )}
          <button
            type="button"
            disabled={!s}
            onClick={() => {
              if (sel === null) return;
              remember();
              onRemovePhoto(sel);
              setSel(null);
            }}
          >
            {t("Usuń zdjęcie", "Remove photo")}
          </button>
        </div>
        {nav && (
          <div className="spe-pager">
            <button type="button" onClick={nav.onPrev} disabled={!nav.onPrev} aria-label={t("Poprzednia rozkładówka", "Previous spread")} title={t("Poprzednia (←)", "Previous (←)")}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <span>
              {t("Rozkładówka", "Spread")} {nav.index + 1} / {nav.total}
            </span>
            <button type="button" onClick={nav.onNext} disabled={!nav.onNext} aria-label={t("Następna rozkładówka", "Next spread")} title={t("Następna (→)", "Next (→)")}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
        )}
        <button type="button" className="btn btn-dark spe-done" onClick={onClose}>
          {t("Gotowe", "Done")}
        </button>
      </div>

      <div className="spe-main">
      <aside className="spe-photos" aria-label={t("Zdjęcia do albumu", "Album photos")}>
        <p className="spe-photos-hint">
          {sel !== null
            ? t("Kliknij zdjęcie, aby wstawić je do zaznaczonej ramki – albo przeciągnij na dowolną ramkę.", "Click a photo to put it in the selected frame – or drag it onto any frame.")
            : t("Kliknij zdjęcie albo przeciągnij je na wolne miejsce, aby dodać je do rozkładówki (układ dopasuje się sam). Przeciągnięte na ramkę – zamieni zdjęcie.", "Click a photo or drag it onto empty space to add it to the spread (the layout adjusts itself). Dropped on a frame, it replaces that photo.")}
        </p>
        <p className="spe-legend">
          <span><b style={{ background: "#4caf7a" }} />{t("nieużyte", "unused")}</span>
          <span><b style={{ background: "#c9a87c" }} />{t("na tej rozkładówce", "on this spread")}</span>
          <span><b style={{ background: "#e0475b" }} />{t("użyte 2× lub więcej", "used 2+ times")}</span>
        </p>
        {note && <p className="spe-dupes">{note}</p>}
        {dupes > 0 && (
          <p className="spe-dupes">
            {t(`${dupes} ${dupes === 1 ? "zdjęcie jest" : "zdjęcia są"} w albumie więcej niż raz (czerwona ramka).`, `${dupes} photo${dupes === 1 ? " is" : "s are"} in the album more than once (red frame).`)}
          </p>
        )}
        <div className="spe-thumbs">
          {photos.map((n) => {
            const p = byName.get(n);
            if (!p) return null;
            const w = where.get(n);
            const onThis = w?.spread === here;
            const twice = (uses.get(n)?.length ?? 0) > 1;
            return (
              <button
                key={n}
                type="button"
                className={`spe-thumb${onThis ? " here" : w ? " used" : " free"}${twice ? " twice" : ""}${s?.photo === n ? " sel" : ""}`}
                title={twice ? t(`Użyte ${uses.get(n)!.length} razy – rozkładówki ${uses.get(n)!.join(", ")}`, `Used ${uses.get(n)!.length} times – spreads ${uses.get(n)!.join(", ")}`) : w ? (onThis ? t("Na tej rozkładówce – zamieni się miejscami", "On this spread – will swap places") : t(`Na rozkładówce ${w.spread + 1} – zamieni się miejscami`, `On spread ${w.spread + 1} – will swap places`)) : t("Jeszcze nie w albumie", "Not in the album yet")}
                draggable
                onDragStart={(e) => {
                  dragPhoto.current = n;
                  e.dataTransfer.effectAllowed = "copy";
                  e.dataTransfer.setData("text/plain", n);
                }}
                onDragEnd={() => {
                  dragPhoto.current = null;
                  setDropOn(null);
                }}
                onClick={() => (sel !== null ? placePhoto(n, sel) : addPhoto(n))}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" loading="lazy" draggable={false} />
                {w && <span className="spe-thumb-tag">{twice ? `${uses.get(n)!.length}×` : onThis ? "●" : w.spread + 1}</span>}
              </button>
            );
          })}
        </div>
      </aside>
      <div className="spe-stage" onPointerDown={() => setSel(null)}>
        {nav?.onPrev && (
          <button type="button" className="spe-side prev" onPointerDown={(e) => e.stopPropagation()} onClick={nav.onPrev} aria-label={t("Poprzednia rozkładówka", "Previous spread")}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
        {nav?.onNext && (
          <button type="button" className="spe-side next" onPointerDown={(e) => e.stopPropagation()} onClick={nav.onNext} aria-label={t("Następna rozkładówka", "Next spread")}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
        <div
          ref={box}
          className={`spe-box${cropMode ? " crop" : ""}`}
          style={{ aspectRatio: `${2 * ratio}` }}
          onPointerMove={onMove}
          onPointerUp={end}
          onPointerCancel={end}
          onDragOver={(e) => {
            if (!dragPhoto.current) return;
            e.preventDefault();
            const k = slotAt(e.clientX, e.clientY);
            if (k !== dropOn) setDropOn(k);
          }}
          onDragLeave={() => setDropOn(null)}
          onDrop={(e) => {
            e.preventDefault();
            const n = dragPhoto.current ?? e.dataTransfer.getData("text/plain");
            const k = slotAt(e.clientX, e.clientY);
            setDropOn(null);
            dragPhoto.current = null;
            if (n && k !== null) placePhoto(n, k);
            else if (n) addPhoto(n);
          }}
        >
          <AlbumSpreadView spread={spread} project={project} byName={byName} ratio={ratio} selected={sel} className="spe-canvas" onSlotPointerDown={start}>
            {s && sel !== null && (
              <div
                className="spe-sel"
                style={{
                  zIndex: 100,
                  left: `${(s.frame.x / 2) * 100}%`,
                  top: `${s.frame.y * 100}%`,
                  width: `${(s.frame.w / 2) * 100}%`,
                  height: `${s.frame.h * 100}%`,
                }}
              >
                {(["nw", "ne", "sw", "se"] as const).map((c) => (
                  <span key={c} className={`spe-h ${c}`} onPointerDown={(e) => startResize(c, e)} />
                ))}
              </div>
            )}
            {dropOn !== null && spread.slots[dropOn] && (
              <div
                className="spe-drop"
                style={{
                  left: `${(spread.slots[dropOn].frame.x / 2) * 100}%`,
                  top: `${spread.slots[dropOn].frame.y * 100}%`,
                  width: `${(spread.slots[dropOn].frame.w / 2) * 100}%`,
                  height: `${spread.slots[dropOn].frame.h * 100}%`,
                }}
              />
            )}
            {guides.x.map((x, i) => (
              <span key={`x${i}`} className="spe-guide v" style={{ left: `${(x / 2) * 100}%` }} />
            ))}
            {guides.y.map((y, i) => (
              <span key={`y${i}`} className="spe-guide h" style={{ top: `${y * 100}%` }} />
            ))}
          </AlbumSpreadView>
        </div>
      </div>

      </div>

      <p className="spe-help">
        {t(
          "Przeciągnij zdjęcie, aby je przesunąć (przyciąga się do krawędzi, środka i grzbietu), albo upuść je na środek innego zdjęcia, żeby zamienić je miejscami. Narożniki zmieniają rozmiar – z Shift zachowują proporcje. Kadr w ramce przesuniesz przyciskiem „Przesuń kadr” albo z wciśniętym Alt, a suwakiem go powiększysz. Cmd+Z (Ctrl+Z) cofa ruch, Cmd+Shift+Z ponawia.",
          "Drag a photo to move it (it snaps to edges, centre and the spine), or drop it on the middle of another photo to swap them. Corners resize – hold Shift to keep proportions. Move the crop with “Move the crop” or by holding Alt, and zoom it with the slider. Cmd+Z (Ctrl+Z) undoes, Cmd+Shift+Z redoes.",
        )}
      </p>
    </div>
  );
}

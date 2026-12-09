// Generator kolaży na Instagram (posty 4:5, 1080×1350). Czyste funkcje – działają w przeglądarce.

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

// Ramka w układzie: współrzędne jako ułamki slajdu (przy panoramie – ułamki podwójnej szerokości)
export type Cell = {
  x: number;
  y: number;
  w: number;
  h: number;
  p: number; // które zdjęcie slajdu (0, 1, 2…)
  bg?: boolean; // tło na cały slajd (przyciemnione, zwykle czarno-białe)
  frame?: number; // biała ramka jak odbitka (px przy 1080)
  inset?: boolean; // ramkę można przesuwać (pozycja na tle)
};

export type Layout = {
  id: string;
  pl: string;
  en: string;
  n: number; // ile zdjęć zużywa
  cells: Cell[];
  grid?: boolean; // działają odstępy i margines
  wide?: 2; // panorama na dwa slajdy
  text?: number; // miejsce na inicjały (y)
  weight?: number;
};

const full = (p = 0): Cell => ({ x: 0, y: 0, w: 1, h: 1, p });

export const LAYOUTS: Layout[] = [
  // 1 zdjęcie
  { id: "single", pl: "Jedno zdjęcie", en: "Single photo", n: 1, cells: [full()], weight: 0.9 },
  { id: "print", pl: "Odbitka z marginesem", en: "Print with margin", n: 1, cells: [{ x: 0.17, y: 0.13, w: 0.66, h: 0.74, p: 0 }] },
  { id: "tall", pl: "Pion na całą wysokość", en: "Full-height portrait", n: 1, cells: [{ x: 0.1, y: 0, w: 0.8, h: 1, p: 0 }] },
  { id: "landscape", pl: "Poziome na środku", en: "Centred landscape", n: 1, cells: [{ x: 0.05, y: 0.29, w: 0.9, h: 0.42, p: 0 }] },
  { id: "same-bg", pl: "Ramka na tle tego samego zdjęcia", en: "Frame on the same photo", n: 1, cells: [{ ...full(), bg: true }, { x: 0.2, y: 0.2, w: 0.6, h: 0.6, p: 0, inset: true }] },
  // 2 zdjęcia
  { id: "frame-bg", pl: "Ramka na tle", en: "Frame on background", n: 2, cells: [{ ...full(0), bg: true }, { x: 0.24, y: 0.2, w: 0.52, h: 0.58, p: 1, inset: true }] },
  { id: "square-bg", pl: "Kwadrat na tle", en: "Square on background", n: 2, cells: [{ ...full(0), bg: true }, { x: 0.15, y: 0.23, w: 0.7, h: 0.56, p: 1, inset: true }] },
  { id: "two-stack", pl: "Dwa poziome jedno pod drugim", en: "Two landscapes stacked", n: 2, grid: true, cells: [{ x: 0, y: 0, w: 1, h: 0.5, p: 0 }, { x: 0, y: 0.5, w: 1, h: 0.5, p: 1 }] },
  { id: "top-print", pl: "U góry na całość, niżej odbitka", en: "Full top, print below", n: 2, cells: [{ x: 0, y: 0, w: 1, h: 0.5, p: 0 }, { x: 0.05, y: 0.535, w: 0.9, h: 0.43, p: 1 }] },
  { id: "two-portraits", pl: "Dwa pionowe obok siebie", en: "Two portraits side by side", n: 2, cells: [{ x: 0.04, y: 0.2, w: 0.45, h: 0.6, p: 0 }, { x: 0.51, y: 0.2, w: 0.45, h: 0.6, p: 1 }] },
  { id: "overlap", pl: "Odbitki na sobie", en: "Overlapping prints", n: 2, cells: [{ x: 0.07, y: 0.07, w: 0.56, h: 0.52, p: 0, frame: 16 }, { x: 0.37, y: 0.41, w: 0.56, h: 0.52, p: 1, frame: 16 }] },
  // 3 zdjęcia
  { id: "two-in-frame", pl: "Dwa poziome w ramce na tle", en: "Two landscapes on background", n: 3, cells: [{ ...full(0), bg: true }, { x: 0.15, y: 0.09, w: 0.7, h: 0.41, p: 1, inset: true }, { x: 0.15, y: 0.5, w: 0.7, h: 0.41, p: 2, inset: true }] },
  { id: "names", pl: "Zdjęcie u góry, dwa pionowe i inicjały", en: "Top photo, two portraits and initials", n: 3, text: 0.955, cells: [{ x: 0, y: 0, w: 1, h: 0.56, p: 0 }, { x: 0.16, y: 0.45, w: 0.33, h: 0.43, p: 1 }, { x: 0.51, y: 0.45, w: 0.33, h: 0.43, p: 2 }] },
  { id: "three-stack", pl: "Trzy poziome jedno pod drugim", en: "Three landscapes stacked", n: 3, grid: true, cells: [{ x: 0, y: 0, w: 1, h: 1 / 3, p: 0 }, { x: 0, y: 1 / 3, w: 1, h: 1 / 3, p: 1 }, { x: 0, y: 2 / 3, w: 1, h: 1 / 3, p: 2 }] },
  { id: "top-two", pl: "Poziome u góry, dwa pionowe niżej", en: "Landscape top, two portraits below", n: 3, grid: true, cells: [{ x: 0, y: 0, w: 1, h: 0.5, p: 0 }, { x: 0, y: 0.5, w: 0.5, h: 0.5, p: 1 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5, p: 2 }] },
  { id: "stairs", pl: "Schodki", en: "Steps", n: 3, cells: [{ x: 0.055, y: 0.06, w: 0.27, h: 0.66, p: 0 }, { x: 0.365, y: 0.17, w: 0.27, h: 0.66, p: 1 }, { x: 0.675, y: 0.28, w: 0.27, h: 0.66, p: 2 }] },
  { id: "panorama", pl: "Panorama na 2 slajdy", en: "Panorama over 2 slides", n: 3, wide: 2, weight: 1.2, cells: [{ x: 0, y: 0, w: 1, h: 0.58, p: 0 }, { x: 0.4, y: 0.4, w: 0.2, h: 0.52, p: 1, frame: 16 }, { x: 0.65, y: 0.65, w: 0.3, h: 0.29, p: 2 }] },
  // 4 zdjęcia
  { id: "hero-strip", pl: "Duże zdjęcie i trzy małe", en: "Hero and three small", n: 4, cells: [full(0), { x: 0, y: 0.75, w: 0.32, h: 0.19, p: 1 }, { x: 0.34, y: 0.75, w: 0.32, h: 0.19, p: 2 }, { x: 0.68, y: 0.75, w: 0.32, h: 0.19, p: 3 }] },
  { id: "grid4", pl: "Siatka 2×2", en: "2×2 grid", n: 4, grid: true, cells: [{ x: 0, y: 0, w: 0.5, h: 0.5, p: 0 }, { x: 0.5, y: 0, w: 0.5, h: 0.5, p: 1 }, { x: 0, y: 0.5, w: 0.5, h: 0.5, p: 2 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5, p: 3 }] },
  // 6 zdjęć
  { id: "mosaic6", pl: "Mozaika 6 zdjęć", en: "Mosaic of 6", n: 6, grid: true, cells: [{ x: 0, y: 0, w: 0.54, h: 1 / 3, p: 0 }, { x: 0.54, y: 0, w: 0.46, h: 1 / 3, p: 1 }, { x: 0, y: 1 / 3, w: 0.46, h: 1 / 3, p: 2 }, { x: 0.46, y: 1 / 3, w: 0.54, h: 1 / 3, p: 3 }, { x: 0, y: 2 / 3, w: 0.33, h: 1 / 3, p: 4 }, { x: 0.33, y: 2 / 3, w: 0.67, h: 1 / 3, p: 5 }] },
  { id: "grid6", pl: "Sześć pionowych", en: "Six portraits", n: 6, cells: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 0.035 + (i % 3) * 0.32, y: 0.11 + Math.floor(i / 3) * 0.4, w: 0.29, h: 0.38, p: i })) },
  // 8 zdjęć
  { id: "mosaic8", pl: "Mozaika 8 zdjęć", en: "Mosaic of 8", n: 8, grid: true, cells: [{ x: 0, y: 0, w: 2 / 3, h: 1 / 3, p: 0 }, { x: 2 / 3, y: 0, w: 1 / 3, h: 1 / 3, p: 1 }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: (i % 3) / 3, y: (1 + Math.floor(i / 3)) / 3, w: 1 / 3, h: 1 / 3, p: 2 + i }))] },
  // nowoczesne układy (9.12.2026)
  { id: "offset-duo", pl: "Dwa pionowe przesunięte", en: "Offset portraits", n: 2, cells: [{ x: 0.06, y: 0.06, w: 0.42, h: 0.6, p: 0 }, { x: 0.52, y: 0.34, w: 0.42, h: 0.6, p: 1 }] },
  { id: "big-small", pl: "Duże zdjęcie i odbitka na krawędzi", en: "Big photo with a print on the edge", n: 2, cells: [{ x: 0, y: 0, w: 1, h: 0.72, p: 0 }, { x: 0.32, y: 0.6, w: 0.36, h: 0.34, p: 1, frame: 14 }] },
  { id: "triptych", pl: "Tryptyk – trzy pionowe pasy", en: "Triptych – three vertical strips", n: 3, grid: true, cells: [0, 1, 2].map((i) => ({ x: i / 3, y: 0, w: 1 / 3, h: 1, p: i })) },
  { id: "l-shape", pl: "Duże zdjęcie, kolumna i pas", en: "Big photo, column and strip", n: 3, grid: true, cells: [{ x: 0, y: 0, w: 0.66, h: 0.66, p: 0 }, { x: 0.66, y: 0, w: 0.34, h: 0.66, p: 1 }, { x: 0, y: 0.66, w: 1, h: 0.34, p: 2 }] },
  { id: "gallery-wall", pl: "Ściana galerii", en: "Gallery wall", n: 4, cells: [{ x: 0.06, y: 0.06, w: 0.5, h: 0.42, p: 0 }, { x: 0.6, y: 0.06, w: 0.34, h: 0.2, p: 1 }, { x: 0.6, y: 0.3, w: 0.34, h: 0.18, p: 2 }, { x: 0.06, y: 0.52, w: 0.88, h: 0.42, p: 3 }] },
];

export const layoutById = (id: string) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];

// Układ slajdu z uwzględnieniem własnego ułożenia ramek z edytora (wtedy bez odstępów i marginesu – ramki są już na swoich miejscach)
export function slideLayout(slide: { layout: string; cells?: Cell[] }): Layout {
  const base = layoutById(slide.layout);
  return slide.cells?.length ? { ...base, cells: slide.cells, grid: false } : base;
}

// Zamienia ramki układu (z odstępami, marginesem i przesunięciem) na swobodne ramki do edycji
export function freeCells(slide: Slide, opts: Opts): Cell[] {
  const l = slideLayout(slide);
  if (slide.cells?.length) return slide.cells.map((c) => ({ ...c }));
  const W = SLIDE_W * (l.wide ?? 1);
  const H = SLIDE_H;
  return l.cells.map((c) => {
    const r = cellRect(l, c, slide, opts, W, H);
    return { x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H, p: c.p, bg: c.bg, frame: c.frame };
  });
}

export type Crop = { ox: number; oy: number; z: number };
export type Slide = {
  layout: string;
  photos: string[];
  crops?: Record<number, Crop>;
  bw?: Record<number, boolean>;
  flip?: Record<number, boolean>; // odbicie zdjęcia w poziomie (lustro)
  alpha?: Record<number, number>; // krycie zdjęcia 0.1–1 (domyślnie 1)
  blur?: Record<number, number>; // rozmycie 0–30 (px przy szerokości 1080)
  frame?: Record<number, number>; // biała ramka wokół zdjęcia, grubość 0–30 (px przy szerokości 1080)
  pos?: { x: number; y: number }; // przesunięcie ramek na tle (-1…1)
  bgColor?: boolean; // tło w kolorze zamiast czarno-białego
  text?: string;
  cells?: Cell[]; // własne ułożenie ramek (edytor) – zastępuje ramki układu
};
export type Opts = { bg: string; gap: number; margin: number };

export const BG_COLORS = [
  { id: "#ffffff", pl: "Białe", en: "White" },
  { id: "#efe9e1", pl: "Beżowe", en: "Beige" },
  { id: "#111111", pl: "Czarne", en: "Black" },
];

type Img = { width: number; height: number } & CanvasImageSource;
export type Rect = { x: number; y: number; w: number; h: number };

// Prostokąt ramki w pikselach (z marginesem, odstępami i przesunięciem)
export function cellRect(layout: Layout, cell: Cell, slide: Slide, opts: Opts, W: number, H: number): Rect {
  const s = W / (SLIDE_W * (layout.wide ?? 1));
  if (cell.bg) return { x: 0, y: 0, w: W, h: H };
  let { x, y } = cell;
  const { w, h } = cell;
  if (cell.inset && slide.pos) {
    // ramki na tle przesuwamy razem – w granicach wolnego miejsca
    const ins = layout.cells.filter((c) => c.inset);
    const minX = Math.min(...ins.map((c) => c.x));
    const maxX = Math.max(...ins.map((c) => c.x + c.w));
    const minY = Math.min(...ins.map((c) => c.y));
    const maxY = Math.max(...ins.map((c) => c.y + c.h));
    const room = 0.06;
    x += slide.pos.x * (slide.pos.x < 0 ? Math.max(0, minX - room) : Math.max(0, 1 - maxX - room));
    y += slide.pos.y * (slide.pos.y < 0 ? Math.max(0, minY - room) : Math.max(0, 1 - maxY - room));
  }
  let r = { x: x * W, y: y * H, w: w * W, h: h * H };
  if (layout.grid) {
    const m = opts.margin * s;
    const g = (opts.gap * s) / 2;
    r = { x: m + (r.x * (W - 2 * m)) / W, y: m + (r.y * (H - 2 * m)) / H, w: (r.w * (W - 2 * m)) / W, h: (r.h * (H - 2 * m)) / H };
    const e = 0.001;
    const l = x > e ? g : 0;
    const t = y > e ? g : 0;
    const rr = x + w < 1 - e ? g : 0;
    const b = y + h < 1 - e ? g : 0;
    r = { x: r.x + l, y: r.y + t, w: r.w - l - rr, h: r.h - t - b };
  }
  return r;
}

// Kadr „cover” z przesunięciem i powiększeniem
// Rozmycie: filtr przeglądarki, a gdy go brak (starsze Safari) – zmniejszenie i powiększenie obrazu
function drawBlurred(
  tc: CanvasRenderingContext2D,
  img: CanvasImageSource,
  c: { sx: number; sy: number; sw: number; sh: number },
  w: number,
  h: number,
  px: number,
) {
  const pad = px * 2; // rysujemy szerzej, żeby brzegi nie prześwitywały
  if (typeof tc.filter === "string") {
    tc.filter = `blur(${px}px)`;
    const kx = c.sw / w;
    const ky = c.sh / h;
    tc.drawImage(img, c.sx - pad * kx, c.sy - pad * ky, c.sw + 2 * pad * kx, c.sh + 2 * pad * ky, -pad, -pad, w + 2 * pad, h + 2 * pad);
    tc.filter = "none";
    return;
  }
  const k = Math.max(1, px / 2);
  const sm = document.createElement("canvas");
  sm.width = Math.max(1, Math.round(w / k));
  sm.height = Math.max(1, Math.round(h / k));
  const sc = sm.getContext("2d")!;
  sc.imageSmoothingQuality = "high";
  sc.drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, sm.width, sm.height);
  tc.imageSmoothingQuality = "high";
  tc.drawImage(sm, 0, 0, w, h);
}

export function coverSrc(img: { width: number; height: number }, r: Rect, crop?: Crop) {
  const z = Math.max(1, crop?.z ?? 1);
  const scale = Math.max(r.w / img.width, r.h / img.height) * z;
  const sw = r.w / scale;
  const sh = r.h / scale;
  const ox = Math.max(-1, Math.min(1, crop?.ox ?? 0));
  const oy = Math.max(-1, Math.min(1, crop?.oy ?? 0));
  const sx = ((img.width - sw) / 2) * (1 + ox);
  const sy = ((img.height - sh) / 2) * (1 + oy);
  return { sx, sy, sw, sh, scale };
}

function gray(ctx: CanvasRenderingContext2D, r: Rect) {
  const x = Math.max(0, Math.floor(r.x));
  const y = Math.max(0, Math.floor(r.y));
  const w = Math.min(ctx.canvas.width - x, Math.ceil(r.w));
  const h = Math.min(ctx.canvas.height - y, Math.ceil(r.h));
  if (w <= 0 || h <= 0) return;
  const d = ctx.getImageData(x, y, w, h);
  const a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const v = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
    a[i] = a[i + 1] = a[i + 2] = v;
  }
  ctx.putImageData(d, x, y);
}

export function initials(title: string) {
  const parts = title.split(/\s*(?:&|\+|\bi\b|\band\b|,)\s*/i).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]} | ${parts[1][0]}`.toUpperCase();
  return title.trim().slice(0, 1).toUpperCase();
}

// Rysuje cały slajd (przy panoramie – podwójną szerokość)
// skipEmpty: przy pobieraniu puste ramki (bez zdjęcia) nie są rysowane
export function drawSlide(canvas: HTMLCanvasElement, W: number, H: number, slide: Slide, opts: Opts, imgs: Map<string, Img>, font: string, skipEmpty = false) {
  const layout = slideLayout(slide);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = opts.bg;
  ctx.fillRect(0, 0, W, H);
  const s = W / (SLIDE_W * (layout.wide ?? 1));
  layout.cells.forEach((cell, i) => {
    const name = slide.photos[cell.p];
    const img = name ? imgs.get(name) : undefined;
    if (skipEmpty && !name) return;
    const r = cellRect(layout, cell, slide, opts, W, H);
    if (cell.frame) {
      const f = cell.frame * s;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(r.x - f, r.y - f, r.w + 2 * f, r.h + 2 * f);
    }
    if (!img && slide.photos.length && !name && !cell.bg) {
      // pusta ramka (zdjęcie usunięte) – jasne pole z krzyżykiem do podmiany
      ctx.fillStyle = opts.bg === "#111111" ? "#2a2623" : "#e8e1d8";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = opts.bg === "#111111" ? "#5a514a" : "#b9ab9b";
      ctx.lineWidth = Math.max(2, 3 * s);
      const c = Math.min(r.w, r.h) * 0.12;
      ctx.beginPath();
      ctx.moveTo(r.x + r.w / 2 - c, r.y + r.h / 2);
      ctx.lineTo(r.x + r.w / 2 + c, r.y + r.h / 2);
      ctx.moveTo(r.x + r.w / 2, r.y + r.h / 2 - c);
      ctx.lineTo(r.x + r.w / 2, r.y + r.h / 2 + c);
      ctx.stroke();
      return;
    }
    if (!img) {
      // podgląd bez zdjęć: odcienie Lenslie
      const tones = ["#c9a87c", "#b4847a", "#d9c7b4", "#8f7f72", "#e6d8c6", "#a08a78", "#cdb49a", "#7a6a60"];
      ctx.fillStyle = cell.bg ? "#3b3330" : tones[(i * 3) % tones.length];
      ctx.fillRect(r.x, r.y, r.w, r.h);
      if (!cell.bg) {
        // delikatny „błysk” jak na odbitce
        const gr = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
        gr.addColorStop(0, "rgba(255,255,255,0.22)");
        gr.addColorStop(0.55, "rgba(255,255,255,0)");
        ctx.fillStyle = gr;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      return;
    }
    const c = coverSrc(img, r, slide.crops?.[i]);
    const alpha = Math.min(1, Math.max(0.05, slide.alpha?.[i] ?? 1));
    const blur = Math.max(0, slide.blur?.[i] ?? 0) * s;
    const flip = Boolean(slide.flip?.[i] && !cell.bg);
    const bw = cell.bg ? !slide.bgColor : slide.bw?.[i];
    // zdjęcie rysujemy osobno (odbicie, rozmycie, czerń i biel), a na slajd nakładamy z ustawionym kryciem
    if (alpha < 1 || blur > 0 || flip || bw) {
      const tmp = document.createElement("canvas");
      tmp.width = Math.max(1, Math.round(r.w));
      tmp.height = Math.max(1, Math.round(r.h));
      const tc = tmp.getContext("2d")!;
      if (flip) {
        tc.translate(tmp.width, 0);
        tc.scale(-1, 1);
      }
      if (blur > 0) drawBlurred(tc, img, c, tmp.width, tmp.height, blur);
      else tc.drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, tmp.width, tmp.height);
      tc.setTransform(1, 0, 0, 1, 0, 0);
      if (bw) gray(tc, { x: 0, y: 0, w: tmp.width, h: tmp.height });
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(tmp, r.x, r.y, r.w, r.h);
      ctx.restore();
    } else ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, r.x, r.y, r.w, r.h);
    const fw = Math.max(0, slide.frame?.[i] ?? 0) * s;
    if (fw > 0 && !cell.bg) {
      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = fw;
      ctx.strokeRect(r.x + fw / 2, r.y + fw / 2, r.w - fw, r.h - fw);
      ctx.restore();
    }
    if (cell.bg) {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(0, 0, W, H);
    }
  });
  if (layout.text !== undefined) {
    const t = slide.text ?? "";
    if (t) {
      ctx.fillStyle = opts.bg === "#111111" ? "#ede6dd" : "#5b524b";
      ctx.font = `${Math.round(54 * s)}px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(t, W / 2, layout.text * H);
    }
  }
}

// Ramka pod wskazanym punktem (od góry – ostatnia rysowana wygrywa)
export function cellAt(slide: Slide, opts: Opts, W: number, H: number, px: number, py: number) {
  const layout = slideLayout(slide);
  for (let i = layout.cells.length - 1; i >= 0; i--) {
    const r = cellRect(layout, layout.cells[i], slide, opts, W, H);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
  }
  return -1;
}

// Najlepszy gotowy układ dla dokładnie tych zdjęć (dodanie / usunięcie zdjęcia na slajdzie)
export const MAX_SLIDE_PHOTOS = Math.max(...LAYOUTS.map((l) => l.n));
export function bestLayout(names: string[], ratio: (n: string) => number, avoid?: string): Layout | null {
  let best: { l: Layout; score: number } | null = null;
  for (const l of LAYOUTS) {
    if (l.n !== names.length || l.wide) continue;
    const cells = l.cells.filter((c) => !c.bg);
    const fits = cells.map((c) => {
      const ca = (c.w * SLIDE_W) / (c.h * SLIDE_H);
      const pa = ratio(names[c.p]) || 0.8;
      return Math.min(ca, pa) / Math.max(ca, pa);
    });
    const fit = fits.reduce((a, b) => a + b, 0) / (fits.length || 1);
    let score = Math.pow(fit, 3) * Math.pow(Math.min(...fits, 1), 1.5) * (l.weight ?? 1);
    if (l.text !== undefined) score -= 0.3;
    if (l.id === avoid) score -= 0.05;
    if (!best || score > best.score) best = { l, score };
  }
  return best?.l ?? null;
}

// Automatyczne układanie: dobiera układy do kolejnych zdjęć (pion/poziom) i dba o różnorodność
export function autoBuild(names: string[], ratio: (n: string) => number, seed = 0, start: Slide[] = []): Slide[] {
  let rnd = seed * 9301 + 49297;
  const rand = () => {
    rnd = (rnd * 9301 + 49297) % 233280;
    return rnd / 233280;
  };
  const used = new Map<string, number>();
  for (const s of start) used.set(s.layout, (used.get(s.layout) ?? 0) + 1);
  const out: Slide[] = [...start];
  let i = start.reduce((a, s) => a + s.photos.length, 0);
  while (i < names.length) {
    const left = names.length - i;
    const prev = out[out.length - 1]?.layout;
    let best: { l: Layout; score: number } | null = null;
    for (const l of LAYOUTS) {
      if (l.n > left) continue;
      const ps = names.slice(i, i + l.n);
      const cells = l.cells.filter((c) => !c.bg);
      const fits = cells.map((c) => {
        const ca = (c.w * SLIDE_W * (l.wide ?? 1)) / (c.h * SLIDE_H);
        const pa = ratio(ps[c.p]) || 0.8;
        return Math.min(ca, pa) / Math.max(ca, pa);
      });
      const fit = fits.reduce((a, b) => a + b, 0) / fits.length;
      const worst = Math.min(...fits);
      let score = Math.pow(fit, 3) * Math.pow(worst, 1.5) * (1 + 0.2 * (l.n - 1)) * (l.weight ?? 1) - (out.length > 0 && l.n === 1 ? 0.15 : 0);
      score -= (used.get(l.id) ?? 0) * 0.35;
      if (prev === l.id) score -= 1;
      // inicjały tylko raz w karuzeli
      if (l.text !== undefined && [...used.keys()].some((k) => layoutById(k).text !== undefined)) score -= 5;
      // tło ze zdjęcia nie dwa razy pod rząd
      if (prev && layoutById(prev).cells.some((c) => c.bg) && l.cells.some((c) => c.bg)) score -= 0.6;
      // pierwszy slajd: jedno mocne zdjęcie na cały kadr
      if (out.length === 0) score += l.id === "single" ? 0.7 : l.n === 1 ? 0.3 : 0;
      // końcówka: nie zostawiaj pojedynczych resztek, jeśli da się inaczej
      score += rand() * (seed ? 0.35 : 0.08);
      if (!best || score > best.score) best = { l, score };
    }
    const l = best!.l;
    out.push({ layout: l.id, photos: names.slice(i, i + l.n) });
    used.set(l.id, (used.get(l.id) ?? 0) + 1);
    i += l.n;
  }
  return out;
}

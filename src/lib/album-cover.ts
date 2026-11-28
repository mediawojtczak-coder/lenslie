// Okładka albumu: gotowe propozycje w kilku kolorach (przód i tył), rysowane w przeglądarce – podgląd i plik do druku 300 dpi
export type CoverTheme = { id: string; pl: string; en: string; bg: string; ink: string; sub: string; line: string };

export const COVER_THEMES: CoverTheme[] = [
  { id: "ivory", pl: "Krem", en: "Ivory", bg: "#f6f1ea", ink: "#342c26", sub: "#7a6e63", line: "#b09262" },
  { id: "graphite", pl: "Grafit", en: "Graphite", bg: "#262421", ink: "#f0e8dc", sub: "#b9ad9e", line: "#b09262" },
  { id: "forest", pl: "Butelkowa zieleń", en: "Forest green", bg: "#1f3a31", ink: "#f3ece0", sub: "#c4bba9", line: "#c9a87c" },
  { id: "navy", pl: "Granat", en: "Navy", bg: "#1d2738", ink: "#f2ece2", sub: "#b8b4ad", line: "#c9a87c" },
  { id: "blush", pl: "Pudrowy róż", en: "Blush", bg: "#ecdcd6", ink: "#4a3833", sub: "#86706a", line: "#b08a73" },
  { id: "white", pl: "Biel", en: "White", bg: "#ffffff", ink: "#2b2725", sub: "#7d7570", line: "#c9b28c" },
];

export type CoverLayout = "frame" | "full" | "band" | "large";
export type AlbumCover = {
  theme: string;
  layout: CoverLayout;
  photo?: string; // zdjęcie na przodzie
  backPhoto?: string; // zdjęcie na tyle (puste = sam monogram)
  title: string;
  subtitle: string;
  backText: string;
};

// Imiona pary: zawsze najpierw kobieta, potem mężczyzna („Marcelina & Mateusz”).
// Rozpoznaje „Album Mateusz i Marcelina”, „Mateusz & Marcelina”, „Ślub Ani i Tomka” itp.
const MALE_A = new Set(["kuba", "barnaba", "bonawentura", "kosma", "jarema", "dyzma", "boryna", "luca", "nikola"]);
const FEMALE_OTHER = new Set(["beatrycze", "nikol", "miriam", "noemi", "abigail", "karmen", "ines", "rut", "ingrid", "nel", "dagmar", "lili", "sophie", "chloe", "zoe", "megan", "kim", "carmen"]);
const female = (n: string) => {
  const w = n.toLowerCase();
  return FEMALE_OTHER.has(w) || (w.endsWith("a") && !MALE_A.has(w));
};
export function coupleTitle(raw: string) {
  const clean = raw.replace(/^(album|ślub|slub|wesele|sesja|plener|galeria)\s+/i, "").trim();
  const m = clean.match(/^(\p{L}[\p{L}-]*)\s*(?:&|\+|i|and|oraz)\s*(\p{L}[\p{L}-]*)$/iu);
  if (!m) return clean;
  let [a, b] = [m[1], m[2]];
  if (!female(a) && female(b)) [a, b] = [b, a];
  const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  return `${cap(a)} & ${cap(b)}`;
}

export const coverTheme = (id: string) => COVER_THEMES.find((x) => x.id === id) ?? COVER_THEMES[0];

type Img = CanvasImageSource & { width: number; height: number };

function cover(ctx: CanvasRenderingContext2D, img: Img, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, Math.max(0, (img.height - sh) * 0.3), sw, sh, x, y, w, h);
}

export function coverFont() {
  if (typeof document === "undefined") return "Georgia, serif";
  const probe = document.createElement("span");
  probe.style.fontFamily = "var(--font-display), Georgia, serif";
  document.body.appendChild(probe);
  const fam = getComputedStyle(probe).fontFamily || "Georgia, serif";
  probe.remove();
  return fam;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, size: number, maxW: number) {
  let s = size;
  ctx.font = font(s);
  while (s > 8 && ctx.measureText(text).width > maxW) {
    s *= 0.94;
    ctx.font = font(s);
  }
  return s;
}

const monogram = (title: string) => {
  const w = title.split(/[\s&+,-]+/).filter((x) => /\p{L}/u.test(x));
  return w.slice(0, 2).map((x) => x[0]!.toUpperCase()).join(w.length > 1 ? " & " : "");
};

// Rysuje jedną stronę okładki (kwadrat lub prostokąt). Wszystko mieści się w środkowej części –
// margines ok. 18% od każdej krawędzi, żeby zawinięcie okładki niczego nie ucięło.
export function drawCoverPage(
  canvas: HTMLCanvasElement,
  W: number,
  H: number,
  c: AlbumCover,
  side: "front" | "back",
  img: Img | null,
  font = coverFont(),
) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const th = coverTheme(c.theme);
  const u = Math.min(W, H);
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const safeW = W * 0.64;
  const it = (px: number) => `italic 400 ${px}px ${font}`;
  const reg = (px: number) => `400 ${px}px ${font}`;

  const title = (side === "front" ? c.title : c.backText).trim();

  if (side === "back") {
    // tył: rozmyte zdjęcie pary na całą stronę, delikatnie (15%) na kolorze motywu; opcjonalny napis na środku
    if (img) {
      const t = document.createElement("canvas"); // rozmycie przez zmniejszenie i powiększenie – działa w każdej przeglądarce
      t.width = 48;
      t.height = Math.max(1, Math.round((48 * H) / W));
      const tc = t.getContext("2d")!;
      tc.imageSmoothingQuality = "high";
      cover(tc, img, 0, 0, t.width, t.height);
      ctx.save();
      ctx.globalAlpha = 0.15;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(t, 0, 0, W, H);
      ctx.restore();
    }
    if (title) {
      ctx.fillStyle = th.ink;
      fitText(ctx, title, it, u * 0.034, safeW);
      ctx.fillText(title, W / 2, H * 0.46);
      ctx.strokeStyle = th.line;
      ctx.lineWidth = Math.max(1, u * 0.0014);
      ctx.beginPath();
      ctx.moveTo(W / 2 - u * 0.05, H * 0.46 + u * 0.03);
      ctx.lineTo(W / 2 + u * 0.05, H * 0.46 + u * 0.03);
      ctx.stroke();
    }
    return;
  }
  const sub = side === "front" ? c.subtitle.trim() : "";

  if (side === "front" && c.layout === "full" && img) {
    // pełne zdjęcie, napis na ciemnym przejściu u dołu (w bezpiecznym obszarze)
    cover(ctx, img, 0, 0, W, H);
    const g = ctx.createLinearGradient(0, H * 0.5, 0, H);
    g.addColorStop(0, "rgba(15,12,10,0)");
    g.addColorStop(1, "rgba(15,12,10,.72)");
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.5, W, H * 0.5);
    ctx.fillStyle = "#f6f0e6";
    const s = fitText(ctx, title, it, u * 0.06, safeW);
    ctx.fillText(title, W / 2, H * 0.76);
    if (sub) {
      ctx.font = reg(s * 0.42);
      ctx.fillStyle = "rgba(246,240,230,.85)";
      ctx.fillText(sub, W / 2, H * 0.76 + s * 0.85);
    }
    return;
  }

  if (side === "front" && c.layout === "band" && img) {
    // zdjęcie na większości okładki + pionowy pas w kolorze motywu z imionami czytanymi od dołu do góry
    const bw = W * 0.3;
    cover(ctx, img, 0, 0, W - bw, H);
    ctx.fillStyle = th.bg;
    ctx.fillRect(W - bw, 0, bw, H);
    ctx.save();
    ctx.translate(W - bw * 0.56, H / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = th.ink;
    const s = fitText(ctx, title, it, u * 0.075, H * 0.6); // tylko środkowe 60% wysokości
    ctx.fillText(title, 0, s * 0.3);
    if (sub) {
      ctx.font = reg(s * 0.36);
      ctx.fillStyle = th.sub;
      ctx.fillText(sub, 0, s * 0.3 + s * 0.72);
    }
    ctx.restore();
    return;
  }

  if (side === "front" && c.layout === "large" && img) {
    // duże zdjęcie u góry, pod nim napis i data – jak album „Nasz dzień”
    const pw = W * 0.6;
    const ph = Math.min(H * 0.52, pw / Math.max(0.6, img.width / img.height));
    const x = (W - pw) / 2;
    const y = H * 0.17;
    cover(ctx, img, x, y, pw, ph);
    const s = fitText(ctx, title, it, u * 0.05, safeW);
    ctx.fillStyle = th.ink;
    ctx.fillText(title, W / 2, y + ph + u * 0.085);
    if (sub) {
      ctx.font = it(s * 0.8);
      ctx.fillText(sub, W / 2, y + ph + u * 0.085 + s * 1.05);
    }
    return;
  }

  if (!img) {
    // monogram (bez zdjęcia)
    const mono = monogram(side === "front" ? c.title : c.title) || "♡";
    ctx.fillStyle = th.ink;
    const ms = fitText(ctx, mono, it, u * 0.12, safeW);
    ctx.fillText(mono, W / 2, H * 0.47);
    ctx.strokeStyle = th.line;
    ctx.lineWidth = Math.max(1, u * 0.0014);
    ctx.beginPath();
    ctx.moveTo(W / 2 - u * 0.07, H * 0.47 + ms * 0.45);
    ctx.lineTo(W / 2 + u * 0.07, H * 0.47 + ms * 0.45);
    ctx.stroke();
    const line = side === "front" ? c.title : c.backText || c.title;
    if (line) {
      ctx.fillStyle = th.sub;
      fitText(ctx, line, reg, u * 0.032, safeW);
      ctx.fillText(line, W / 2, H * 0.47 + ms * 0.45 + u * 0.065);
    }
    return;
  }

  // zdjęcie w cienkiej ramce + napis pod spodem, całość wyśrodkowana w pionie
  const a = img.width / img.height;
  const maxW = side === "front" ? W * 0.42 : W * 0.3;
  const maxH = side === "front" ? H * 0.47 : H * 0.36;
  let pw = maxW;
  let ph = pw / a;
  if (ph > maxH) (ph = maxH), (pw = Math.min(maxW, ph * a));
  ctx.font = it(u * (side === "front" ? 0.04 : 0.028));
  const ts = title ? fitText(ctx, title, it, u * (side === "front" ? 0.04 : 0.028), safeW) : 0;
  const gap = u * 0.045;
  const total = ph + (title ? gap + ts : 0) + (sub ? ts * 0.9 : 0);
  const y = (H - total) / 2;
  const x = (W - pw) / 2;
  cover(ctx, img, x, y, pw, ph);
  ctx.strokeStyle = th.line;
  ctx.lineWidth = Math.max(1, u * 0.0014);
  const g = u * 0.008;
  ctx.strokeRect(x - g, y - g, pw + 2 * g, ph + 2 * g);
  if (title) {
    ctx.fillStyle = th.ink;
    ctx.font = it(ts);
    ctx.fillText(title, W / 2, y + ph + gap + ts * 0.72);
  }
  if (sub) {
    ctx.fillStyle = th.sub;
    ctx.font = reg(ts * 0.42);
    ctx.fillText(sub, W / 2, y + ph + gap + ts * 0.72 + ts * 0.75);
  }
}

"use client";

import { useMemo } from "react";
import QRCode from "qrcode";

// Elegancki kod QR: okrągłe kropki i zaokrąglone „oczka” zamiast surowych kwadratów.
// Wysoka korekcja błędów (H), więc mimo ozdobnego kształtu skanuje się bez problemu.
export function qrSvg(text: string, color = "#3b3633", accent = "#8c6c48") {
  const qr = QRCode.create(text, { errorCorrectionLevel: "H" });
  const n: number = qr.modules.size;
  const data: Uint8Array = qr.modules.data;
  const at = (x: number, y: number) => data[y * n + x] === 1;
  const inEye = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const dots: string[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (at(x, y) && !inEye(x, y)) dots.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.43"/>`);
    }
  }
  const eye = (x: number, y: number) =>
    `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.9" fill="none" stroke="${color}" stroke-width="1"/>` +
    `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.9" fill="${accent}"/>`;
  const pad = 1.5;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${n + pad * 2} ${n + pad * 2}" shape-rendering="geometricPrecision">` +
    `<rect x="${-pad}" y="${-pad}" width="${n + pad * 2}" height="${n + pad * 2}" fill="#fff"/>` +
    `<g fill="${color}">${dots.join("")}</g>${eye(0, 0)}${eye(n - 7, 0)}${eye(0, n - 7)}</svg>`
  );
}

export default function FancyQr({ text, className, label }: { text: string; className?: string; label?: string }) {
  const svg = useMemo(() => qrSvg(text), [text]);
  return <span className={className} role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;
}

// PNG do pobrania (np. do zaproszeń lub prezentacji)
export async function qrPng(text: string, size = 1600): Promise<string> {
  const svg = qrSvg(text);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d")!.drawImage(img, 0, 0, size, size);
  return c.toDataURL("image/png");
}

// Ślubna karta z kodem QR do druku 10×15 cm (1200×1800 px ≈ 300 dpi): kremowe tło, złota ramka,
// imiona pary, ozdobny kod QR i (jeśli jest) hasło do galerii.
export async function qrWeddingCard(opts: { url: string; title: string; password?: string | null; lang?: "pl" | "en" }): Promise<string> {
  const en = opts.lang === "en";
  const W = 1200, H = 1800;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const fam = (getComputedStyle(document.body).getPropertyValue("--font-display") || getComputedStyle(document.documentElement).getPropertyValue("--font-display")).trim();
  const serif = (fam ? fam + ", " : "") + "Georgia, 'Times New Roman', serif";
  try { await document.fonts.ready; } catch {}
  const ink = "#3b3633", gold = "#a8874f", soft = "#8a7f74";
  // tło i ramki
  g.fillStyle = "#f8f4ee"; g.fillRect(0, 0, W, H);
  g.strokeStyle = gold; g.lineWidth = 3; g.strokeRect(60, 60, W - 120, H - 120);
  g.lineWidth = 1.2; g.strokeRect(80, 80, W - 160, H - 160);
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  // treść wyśrodkowana w pionie (bez hasła jest jej mniej)
  g.translate(0, opts.password ? 90 : 130);
  const fit = (txt: string, max: number, size: number, style = "") => {
    let s = size;
    do { g.font = `${style} ${s}px ${serif}`; s -= 4; } while (g.measureText(txt).width > max && s > 30);
  };
  // nagłówek
  g.fillStyle = soft; g.font = `500 34px ${serif}`;
  const head = en ? "YOUR FIRST PHOTOS" : "WASZE PIERWSZE ZDJĘCIA";
  // rozstrzelone litery
  const sp = 7; let w = 0; for (const ch of head) w += g.measureText(ch).width + sp; w -= sp;
  let x = W / 2 - w / 2; g.textAlign = "left";
  for (const ch of head) { g.fillText(ch, x, 250); x += g.measureText(ch).width + sp; }
  g.textAlign = "center";
  // imiona
  g.fillStyle = ink; fit(opts.title, W - 260, 118, "italic");
  g.fillText(opts.title, W / 2, 400);
  // ozdobnik
  g.strokeStyle = gold; g.lineWidth = 2;
  g.beginPath(); g.moveTo(W / 2 - 170, 470); g.lineTo(W / 2 - 30, 470); g.moveTo(W / 2 + 30, 470); g.lineTo(W / 2 + 170, 470); g.stroke();
  g.fillStyle = gold; g.beginPath(); g.moveTo(W / 2, 456); g.lineTo(W / 2 + 13, 470); g.lineTo(W / 2, 484); g.lineTo(W / 2 - 13, 470); g.closePath(); g.fill();
  // kod QR na białej karcie
  const box = 720, bx = (W - box) / 2, by = 560;
  g.fillStyle = "#ffffff";
  const rr = (g as unknown as { roundRect?: (x: number, y: number, w: number, h: number, r: number) => void }).roundRect;
  g.beginPath();
  if (rr) rr.call(g, bx, by, box, box, 36); else g.rect(bx, by, box, box);
  g.fill();
  g.strokeStyle = "#e7ddd0"; g.lineWidth = 2; g.stroke();
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg(opts.url, ink, gold))}`;
  await img.decode();
  g.drawImage(img, bx + 40, by + 40, box - 80, box - 80);
  // podpis
  g.fillStyle = ink; g.font = `italic 50px ${serif}`;
  g.fillText(en ? "Scan with your phone camera" : "Zeskanujcie aparatem w telefonie", W / 2, by + box + 110);
  g.fillStyle = soft; g.font = `38px ${serif}`;
  g.fillText(en ? "and see the photos from your wedding day" : "i obejrzyjcie zdjęcia z Waszego dnia", W / 2, by + box + 170);
  if (opts.password) {
    g.fillStyle = ink; g.font = `40px ${serif}`;
    g.fillText(`${en ? "Password" : "Hasło"}: ${opts.password}`, W / 2, by + box + 270);
  }
  return c.toDataURL("image/jpeg", 0.95);
}

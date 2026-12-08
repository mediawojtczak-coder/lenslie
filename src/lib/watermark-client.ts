// Znak wodny rysowany w przeglądarce fotografa: powtarzany, ukośny, półprzezroczysty napis i/lub paski ochronne.
// spec: „napis” (sam napis), „stripes|napis” (same paski) albo „both|napis” (paski i napis)

export function parseWmSpec(spec: string): { style: "text" | "stripes" | "both"; text: string } {
  const m = /^(stripes|both)\|([\s\S]*)$/.exec(spec);
  return m ? { style: m[1] as "stripes" | "both", text: m[2] } : { style: "text", text: spec };
}

// Paski ochronne: ukośne, półprzezroczyste pasy przez całe zdjęcie (białe z cienkim ciemnym brzegiem – widać je na jasnym i ciemnym tle)
export function drawStripes(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const short = Math.min(w, h);
  const band = Math.max(6, Math.round(short / 34));
  const gap = band * 5.5;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 4);
  const diag = Math.hypot(w, h);
  for (let x = -diag / 2; x <= diag / 2; x += gap) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.30)";
    ctx.fillRect(x, -diag / 2, band, diag);
    ctx.fillStyle = "rgba(0, 0, 0, 0.10)";
    ctx.fillRect(x - 1, -diag / 2, 1, diag);
    ctx.fillRect(x + band, -diag / 2, 1, diag);
  }
  ctx.restore();
}

export function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number, spec: string) {
  const { style, text } = parseWmSpec(spec);
  if (style !== "text") drawStripes(ctx, w, h);
  if (style !== "stripes" && text.trim()) drawText(ctx, w, h, text.trim());
}

function drawText(ctx: CanvasRenderingContext2D, w: number, h: number, text: string) {
  const size = Math.max(16, Math.round(Math.min(w, h) / 14));
  ctx.save();
  ctx.font = `${size}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.14)";
  ctx.lineWidth = Math.max(1, size / 22);
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 6);
  const diag = Math.hypot(w, h);
  const stepX = ctx.measureText(text).width + size * 3;
  const stepY = size * 4.5;
  let row = 0;
  for (let y = -diag / 2; y <= diag / 2; y += stepY, row++) {
    const offset = row % 2 ? stepX / 2 : 0;
    for (let x = -diag / 2 - stepX + offset; x <= diag / 2 + stepX; x += stepX) {
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
  }
  ctx.restore();
}

export function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Nie udało się przetworzyć zdjęcia."))), "image/jpeg", 0.85),
  );
}

// Tworzy wersję ze znakiem wodnym z gotowej wersji do oglądania (pobranej z R2)
export async function watermarkFromUrl(src: string, text: string): Promise<Blob> {
  const res = await fetch(src);
  if (!res.ok) throw new Error("Nie udało się pobrać zdjęcia.");
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Przeglądarka nie obsługuje przetwarzania zdjęć.");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  drawWatermark(ctx, canvas.width, canvas.height, text);
  return canvasToJpeg(canvas);
}

// Nakłada znak wodny na zdjęcia galerii, które go jeszcze nie mają (np. wysłane z Lightrooma)
export async function applyWatermarkTo(galleryId: string, names: string[], text: string, onProgress: (done: number) => void) {
  let done = 0;
  for (let start = 0; start < names.length; start += 30) {
    const res = await fetch(`/api/galleries/${galleryId}/protection`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "wm-urls", names: names.slice(start, start + 30) }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "wm");
    const items: { name: string; src: string; put: string }[] = data.items;
    let next = 0;
    const worker = async () => {
      while (next < items.length) {
        const it = items[next++];
        const blob = await watermarkFromUrl(it.src, text);
        const put = await fetch(it.put, { method: "PUT", body: blob, headers: { "Content-Type": "image/jpeg" } });
        if (!put.ok) throw new Error("wm-put");
        onProgress(++done);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }
}

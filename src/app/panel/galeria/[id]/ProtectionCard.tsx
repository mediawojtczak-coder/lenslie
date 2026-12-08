"use client";

import { useTr } from "@/components/LangProvider";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { watermarkFromUrl, drawWatermark } from "@/lib/watermark-client";

type Downloads = "all" | "web" | "none";
type WmStyle = "text" | "stripes" | "both";
const specOf = (style: WmStyle, text: string) => (style === "text" ? text.trim() : `${style}|${text.trim()}`);


// Ochrona zdjęć: co klient może pobrać i znak wodny
export default function ProtectionCard({
  id,
  downloads: initialDownloads,
  watermark: initialWm,
  wmMissing,
  photoCount,
  sample = null,
}: {
  id: string;
  downloads: Downloads;
  watermark: { enabled: boolean; text: string; style?: WmStyle };
  wmMissing: string[];
  photoCount: number;
  sample?: string | null;
}) {
  const router = useRouter();
  const t = useTr();
  const OPTIONS: { value: Downloads; title: string; desc: string }[] = [
    { value: "all", title: t("Wszystko", "Everything"), desc: t("Pełna rozdzielczość i wersje do internetu", "Full resolution and web versions") },
    { value: "web", title: t("Tylko do internetu", "Web only"), desc: t("Mniejsze pliki, bez oryginałów do druku", "Smaller files, no print originals") },
    { value: "none", title: t("Bez pobierania", "No downloads"), desc: t("Klient tylko ogląda, np. do czasu zapłaty", "Client can only view, e.g. until payment") },
  ];
  const [downloads, setDownloads] = useState(initialDownloads);
  const [enabled, setEnabled] = useState(initialWm.enabled);
  const [text, setText] = useState(initialWm.text);
  const [style, setStyle] = useState<WmStyle>(initialWm.style ?? "text");
  const STYLES: { value: WmStyle; title: string }[] = [
    { value: "text", title: t("Napis", "Text") },
    { value: "stripes", title: t("Paski ochronne", "Protective stripes") },
    { value: "both", title: t("Paski i napis", "Stripes and text") },
  ];
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Nakłada znak wodny na wskazane zdjęcia – robi to ta przeglądarka, po kilka naraz
  async function applyWatermark(names: string[], wmText: string) {
    setProgress({ done: 0, total: names.length });
    let done = 0;
    for (let start = 0; start < names.length; start += 30) {
      const res = await fetch(`/api/galleries/${id}/protection`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "wm-urls", names: names.slice(start, start + 30) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t("Nie udało się nałożyć znaku wodnego.", "Could not apply the watermark."));
      const items: { name: string; src: string; put: string }[] = data.items;
      let next = 0;
      const worker = async () => {
        while (next < items.length) {
          const it = items[next++];
          const blob = await watermarkFromUrl(it.src, wmText);
          const put = await fetch(it.put, { method: "PUT", body: blob, headers: { "Content-Type": "image/jpeg" } });
          if (!put.ok) throw new Error(t("Nie udało się zapisać zdjęcia ze znakiem wodnym.", "Could not save the watermarked photo."));
          done += 1;
          setProgress({ done, total: names.length });
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    }
    setProgress(null);
  }

  async function save() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (enabled && style !== "stripes" && !text.trim()) throw new Error(t("Wpisz tekst znaku wodnego, np. nazwę studia.", "Enter the watermark text, e.g. your studio name."));
      const res = await fetch(`/api/galleries/${id}/protection`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", downloads, watermark: { enabled, text, style } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t("Nie udało się zapisać.", "Could not save."));
      if (data.regenerate?.length) await applyWatermark(data.regenerate, specOf(style, text));
      setMessage(t("Zapisano.", "Saved."));
      router.refresh();
    } catch (err) {
      setProgress(null);
      setError(err instanceof Error ? err.message : t("Nie udało się zapisać.", "Could not save."));
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    setBusy(true);
    setError("");
    try {
      await applyWatermark(wmMissing, specOf(initialWm.style ?? "text", initialWm.text));
      setMessage(t("Znak wodny jest na wszystkich zdjęciach.", "The watermark is on all photos."));
      router.refresh();
    } catch (err) {
      setProgress(null);
      setError(err instanceof Error ? err.message : t("Nie udało się nałożyć znaku wodnego.", "Could not apply the watermark."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings-card">
      <h2>{t("Ochrona zdjęć", "Photo protection")}</h2>

      <p className="field-title">{t("Co klient może pobrać", "What your client can download")}</p>
      <div className="option-list">
        {OPTIONS.map((o) => (
          <label key={o.value} className={downloads === o.value ? "option active" : "option"}>
            <input type="radio" name="downloads" checked={downloads === o.value} onChange={() => setDownloads(o.value)} />
            <span>
              <strong>{o.title}</strong>
              <small>{o.desc}</small>
            </span>
          </label>
        ))}
      </div>

      <label className="check">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        {t("Znak wodny na zdjęciach w galerii klienta", "Watermark on photos in the client gallery")}
      </label>
      {enabled && (
        <div className="wm-setup">
          <div className="wm-form">
            <p className="field-title">{t("Rodzaj ochrony", "Protection type")}</p>
            <div className="wm-styles" role="radiogroup">
              {STYLES.map((o) => (
                <button key={o.value} type="button" role="radio" aria-checked={style === o.value} className={style === o.value ? "on" : ""} onClick={() => setStyle(o.value)}>
                  {o.title}
                </button>
              ))}
            </div>
            {style === "stripes" ? (
              <p className="hint-inline">{t("Ukośne, półprzezroczyste paski przez całe zdjęcie – trudno je usunąć ze zrzutu ekranu.", "Diagonal, semi-transparent stripes across the whole photo – hard to remove from a screenshot.")}</p>
            ) : (
              <>
                <label htmlFor="wm-text">{t("Tekst znaku wodnego", "Watermark text")}</label>
                <input
                  id="wm-text"
                  value={text}
                  maxLength={60}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t("np. © Anna Nowak Fotografia", "e.g. © Anna Smith Photography")}
                />
              </>
            )}
          </div>
          <WmPreview sample={sample} spec={specOf(style, text || t("© Twoje studio", "© Your studio"))} label={t("Podgląd na zdjęciu z galerii", "Preview on a photo from this gallery")} />
        </div>
      )}
      <p className="hint">
        {t("Znak wodny trafia na podgląd i wersje do internetu. Oryginały w pełnej rozdzielczości zostają czyste, dlatego przy znaku wodnym zwykle wybiera się „Tylko do internetu” albo „Bez pobierania”.", "The watermark goes on previews and web versions. Full-resolution originals stay clean, so with a watermark you usually pick “Web only” or “No downloads”.")}
      </p>

      {initialWm.enabled && wmMissing.length > 0 && !progress && (
        <p className="warn-inline">
          {t("Znak wodny nie jest jeszcze nałożony na", "The watermark is not yet applied to")} {wmMissing.length} {t("z", "of")} {photoCount} {t("zdjęć", "photos")}.{" "}
          <button type="button" className="as-link" onClick={finish} disabled={busy}>
            {t("Dokończ teraz", "Finish now")}
          </button>
        </p>
      )}

      {progress && (
        <div className="wm-progress" aria-live="polite">
          <p>
            {t("Nakładam znak wodny", "Applying watermark")}: {progress.done} {t("z", "of")} {progress.total}. {t("Nie zamykaj tej strony.", "Do not close this page.")}
          </p>
          <div className="progress">
            <div className="bar" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
          </div>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && <p className="success">{message}</p>}

      <button type="button" className="btn" onClick={save} disabled={busy}>
        {busy ? t("Zapisuję…", "Saving…") : t("Zapisz ochronę zdjęć", "Save photo protection")}
      </button>
    </div>
  );
}

// Podgląd ochrony na pierwszym zdjęciu galerii (albo na neutralnym tle, gdy galeria jest pusta)
function WmPreview({ sample, spec, label }: { sample: string | null; spec: string; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);

  useEffect(() => {
    if (!sample) return;
    let alive = true;
    fetch(sample)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
      .then((bm) => (alive ? setBitmap(bm) : bm.close()))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [sample]);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const max = 900;
    const w0 = bitmap?.width ?? 1200;
    const h0 = bitmap?.height ?? 800;
    const k = Math.min(1, max / Math.max(w0, h0));
    c.width = Math.round(w0 * k);
    c.height = Math.round(h0 * k);
    if (bitmap) ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    else {
      const g = ctx.createLinearGradient(0, 0, c.width, c.height);
      g.addColorStop(0, "#c9b8a6");
      g.addColorStop(1, "#6e5d50");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    drawWatermark(ctx, c.width, c.height, spec);
  }, [bitmap, spec]);

  return (
    <figure className="wm-preview">
      <canvas ref={canvas} />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";
import { albumFormat, type AlbumProject } from "@/lib/album-layout";
import { COVER_THEMES, coupleTitle, coverFont, drawCoverPage, type AlbumCover } from "@/lib/album-cover";

type Photo = { name: string; url: string };

// Domyślne zdjęcia: przód – zdjęcie z rozkładówki z 1–2 zdjęciami ze środka albumu, tył – z ostatniej rozkładówki
function defaults(p: AlbumProject): Pick<AlbumCover, "photo" | "backPhoto"> {
  const sp = p.spreads.filter((s) => s.kind === "photos" && s.slots.length);
  const mid = sp.slice(Math.floor(sp.length * 0.4)).concat(sp);
  const big = mid.find((s) => s.slots.length <= 2) ?? sp[0];
  const front = big ? [...big.slots].sort((a, b) => b.frame.w * b.frame.h - a.frame.w * a.frame.h)[0]?.photo : undefined;
  // tył: rozmyte zdjęcie pary – domyślnie to samo zdjęcie pary co na przodzie
  return { photo: front, backPhoto: front };
}

export function initialCover(p: AlbumProject): AlbumCover {
  return { theme: "ivory", layout: "frame", title: coupleTitle(p.title || ""), subtitle: p.subtitle || "", backText: "", ...defaults(p) };
}

function useImages(names: (string | undefined)[], byName: Map<string, Photo>) {
  const [imgs, setImgs] = useState<Record<string, HTMLImageElement>>({});
  const key = names.filter(Boolean).join("|");
  useEffect(() => {
    let off = false;
    names.forEach((n) => {
      if (!n || imgs[n] || !byName.get(n)) return;
      const im = new Image();
      im.onload = () => !off && setImgs((m) => ({ ...m, [n]: im }));
      im.src = byName.get(n)!.url;
    });
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return imgs;
}

function Preview({ cover, side, img, size, className, onClick, label }: { cover: AlbumCover; side: "front" | "back"; img: HTMLImageElement | null; size: number; className?: string; onClick?: () => void; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawCoverPage(ref.current, size, size, cover, side, img, coverFont());
  }, [cover, side, img, size]);
  const c = <canvas ref={ref} className="cov-canvas" aria-label={label} />;
  return onClick ? (
    <button type="button" className={className} onClick={onClick} title={label}>
      {c}
      {label && <span>{label}</span>}
    </button>
  ) : (
    <div className={className}>{c}</div>
  );
}

export default function CoverDesigner({
  id,
  project,
  byName,
  used,
  slug,
  active,
  labCovers = false,
  onChange,
}: {
  id: string;
  project: AlbumProject & { cover?: AlbumCover };
  byName: Map<string, Photo>;
  used: string[];
  slug: string;
  active: boolean;
  labCovers?: boolean;
  onChange: (c: AlbumCover) => void;
}) {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const c = useMemo(() => {
    const base = project.cover ?? initialCover(project);
    return { ...base, title: base.title || coupleTitle(project.title || "") };
  }, [project]);
  const set = (patch: Partial<AlbumCover>) => onChange({ ...c, ...patch });
  const [pickFor, setPickFor] = useState<"front" | "back" | null>(null);
  const [busy, setBusy] = useState(false);
  // format pliku: kwadrat (strona albumu) albo pół okładki Uwolnij Kolory (z połową grzbietu i zawinięciem)
  const [labFmt, setLabFmt] = useState<"page" | "uk">(labCovers ? "uk" : "page");
  const [error, setError] = useState("");
  const imgs = useImages([c.photo, c.backPhoto], byName);
  const front = c.photo ? imgs[c.photo] ?? null : null;
  const back = c.backPhoto ? imgs[c.backPhoto] ?? null : null;

  async function download() {
    setError("");
    setBusy(true);
    try {
      const names = [c.photo, c.backPhoto].filter(Boolean) as string[];
      const res = await fetch(`/api/galleries/${id}/album`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "export", names }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");
      const load = async (n?: string) => {
        if (!n) return null;
        const url = data.urls?.[n] ?? byName.get(n)?.url;
        if (!url) return null;
        const r = await fetch(url);
        return createImageBitmap(await r.blob(), { imageOrientation: "from-image" });
      };
      const [fi, bi] = await Promise.all([load(c.photo), load(c.backPhoto)]);
      const f = albumFormat(project.size);
      const px = (cm: number) => Math.round((cm / 2.54) * 300);
      const bleed = project.bleed ? 0.3 : 0;
      const W = px(f.w + 2 * bleed);
      const H = px(f.h + 2 * bleed);
      const font = coverFont();
      const files: { name: string; input: Blob }[] = [];
      for (const [side, img] of [["front", fi], ["back", bi]] as const) {
        let canvas = document.createElement("canvas");
        drawCoverPage(canvas, W, H, c, side, img, font);
        if (labFmt === "uk") {
          // Uwolnij Kolory 25×25 twarda: pole przodu/tyłu okładki w edytorze ma 308,64 × 286,37 mm
          // (strona 250 mm + zawinięcie ok. 18 mm dookoła + ok. 40 mm od strony grzbietu).
          // Projekt 250×250 mm wstawiamy w środek strony, a zawinięcie i grzbiet mają kolor tła.
          const mm = (v: number) => Math.round((v / 25.4) * 300);
          const out = document.createElement("canvas");
          out.width = mm(308.64);
          out.height = mm(286.37);
          const o = out.getContext("2d")!;
          o.fillStyle = COVER_THEMES.find((x) => x.id === c.theme)?.bg ?? "#ffffff";
          o.fillRect(0, 0, out.width, out.height);
          const face = mm(250);
          const page = document.createElement("canvas");
          drawCoverPage(page, face, face, c, side, img, font);
          o.drawImage(page, side === "front" ? mm(308.64 - 250 - 18.2) : mm(18.2), mm(18.2), face, face);
          canvas = out;
        }
        const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("jpeg"))), "image/jpeg", 0.94));
        files.push({ name: `${slug}-okladka-${side === "front" ? "przod" : "tyl"}-${f.id}.jpg`, input: blob });
      }
      fi?.close();
      bi?.close();
      const { downloadZip } = await import("client-zip");
      const zip = await downloadZip(files).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(zip);
      a.download = `${slug}-okladka-${f.id}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Nie udało się przygotować okładki.", "Could not prepare the cover."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="settings-card cov">
      <h2>{t("Okładka", "Cover")}</h2>
      <p className="hint-inline">
        {t(
          "Gotowe propozycje okładki w kolorach – wybierz kolor, zdjęcie i napis. Wszystko trzyma się z dala od krawędzi, więc zawinięcie okładki niczego nie utnie.",
          "Ready-made cover ideas in several colours – pick a colour, a photo and the text. Everything stays clear of the edges, so the cover wrap won't cut anything off.",
        )}
      </p>

      <div className="cov-themes">
        {COVER_THEMES.map((th) => (
          <Preview
            key={th.id}
            cover={{ ...c, theme: th.id }}
            side="front"
            img={front}
            size={220}
            className={`cov-theme${c.theme === th.id ? " on" : ""}`}
            onClick={() => set({ theme: th.id })}
            label={lang === "en" ? th.en : th.pl}
          />
        ))}
      </div>

      <div className="cov-main">
        <div className="cov-pair">
          <figure>
            <Preview cover={c} side="back" img={back} size={520} className="cov-big" />
            <figcaption>{t("Tył", "Back")}</figcaption>
          </figure>
          <figure>
            <Preview cover={c} side="front" img={front} size={520} className="cov-big" />
            <figcaption>{t("Przód", "Front")}</figcaption>
          </figure>
        </div>

        <div className="cov-form">
          <label>
            {t("Napis na przodzie", "Front text")}
            <input className="alb-text" value={c.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} placeholder={t("np. Marcelina & Mateusz", "e.g. Anna & Mark")} />
          </label>
          <label>
            {t("Druga linia (np. data)", "Second line (e.g. date)")}
            <input className="alb-text" value={c.subtitle} maxLength={80} onChange={(e) => set({ subtitle: e.target.value })} placeholder={t("np. 14.06.2026", "e.g. 14 June 2026")} />
          </label>
          <label>
            {t("Napis na tyle", "Back text")}
            <input className="alb-text" value={c.backText} maxLength={80} onChange={(e) => set({ backText: e.target.value })} placeholder={t("np. …i tak zaczęła się nasza historia", "e.g. …and so our story began")} />
          </label>
          <div className="cov-row">
            <span>{t("Przód:", "Front:")}</span>
            <button type="button" className={c.layout === "frame" ? "on" : ""} onClick={() => set({ layout: "frame" })}>{t("Zdjęcie w ramce", "Framed photo")}</button>
            <button type="button" className={c.layout === "full" ? "on" : ""} onClick={() => set({ layout: "full" })}>{t("Pełne zdjęcie", "Full photo")}</button>
            <button type="button" className={c.layout === "band" ? "on" : ""} onClick={() => set({ layout: "band" })}>{t("Zdjęcie z pasem", "Photo with band")}</button>
            <button type="button" className={c.layout === "large" ? "on" : ""} onClick={() => set({ layout: "large" })}>{t("Duże zdjęcie z datą", "Large photo with date")}</button>
          </div>
          <div className="cov-row">
            <button type="button" className={pickFor === "front" ? "on" : ""} onClick={() => setPickFor(pickFor === "front" ? null : "front")}>{t("Zmień zdjęcie na przodzie", "Change front photo")}</button>
            <button type="button" className={pickFor === "back" ? "on" : ""} onClick={() => setPickFor(pickFor === "back" ? null : "back")}>{t("Zmień zdjęcie w tle tyłu", "Change back background photo")}</button>
            {c.backPhoto && <button type="button" onClick={() => set({ backPhoto: undefined })}>{t("Tył bez zdjęcia", "Back without photo")}</button>}
          </div>
          {pickFor && (
            <div className="cov-tray">
              {used.filter((n) => byName.has(n)).map((n) => (
                <button key={n} type="button" className={(pickFor === "front" ? c.photo : c.backPhoto) === n ? "on" : ""} onClick={() => { set(pickFor === "front" ? { photo: n } : { backPhoto: n }); setPickFor(null); }} title={n}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={byName.get(n)!.url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          {labCovers && <div className="cov-row">
            <span>{t("Plik:", "File:")}</span>
            <button type="button" className={labFmt === "uk" ? "on" : ""} onClick={() => setLabFmt("uk")}>{t("Uwolnij Kolory (okładka z grzbietem)", "Uwolnij Kolory (cover with spine)")}</button>
            <button type="button" className={labFmt === "page" ? "on" : ""} onClick={() => setLabFmt("page")}>{t("Kwadrat – strona albumu", "Square – album page")}</button>
          </div>}
          {active ? (
            <button type="button" className="btn btn-dark" disabled={busy} onClick={download}>
              {busy ? t("Przygotowuję okładkę z oryginałów…", "Rendering the cover from originals…") : t("Pobierz okładkę – przód i tył (ZIP)", "Download cover – front and back (ZIP)")}
            </button>
          ) : (
            <p className="hint-inline">{t("Pobieranie okładki działa tak jak pobieranie rozkładówek – z abonamentem Projektora albumów.", "Downloading the cover works like downloading spreads – with the album designer subscription.")}</p>
          )}
          {error && <p className="form-error">{error}</p>}
          <p className="hint-inline">
            {t(
              "Pliki mają wymiar jednej strony albumu, 300 dpi. W edytorze drukarni wstaw je na przód i tył okładki, dopasuj do ramki i nie powiększaj. Grzbiet ustaw w kolorze tła okładki.",
              "Files are one album page in size, 300 dpi. In your lab's editor place them on the front and back cover, fit to frame and don't zoom in. Colour the spine to match.",
            )}
          </p>
        </div>
      </div>
    </section>
  );
}

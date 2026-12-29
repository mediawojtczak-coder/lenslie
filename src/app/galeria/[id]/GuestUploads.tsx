"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Lightbox from "@/components/Lightbox";
import { uploadPhotos, type FileState } from "@/lib/upload-client";
import { needsBridge, bridgePut } from "@/lib/upload-bridge";

export type GPhoto = { name: string; url: string; downloadUrl: string; webDownloadUrl: string; fileName: string };
export type GVideo = { name: string; src: string; iframe?: string; poster?: string; downloadUrl: string; processing: boolean };

function putFile(url: string, file: File, type: string, onProgress: (loaded: number) => void) {
  if (needsBridge()) return bridgePut(url, file, type, onProgress);
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", type);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(String(xhr.status))));
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(file);
  });
}

// 1 zdjęcie, 2–4 zdjęcia, 5–21 zdjęć, 22–24 zdjęcia…
const plPlural = (n: number, one: string, few: string, many: string) =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;

const GoldIcon = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <defs>
      <linearGradient id="g-up-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#d9bd84" />
        <stop offset=".5" stopColor="#a8833f" />
        <stop offset="1" stopColor="#c9a663" />
      </linearGradient>
    </defs>
    {children}
  </svg>
);

// Złoty przycisk obok Instagrama: goście dodają swoje zdjęcia i filmy (widoczne od razu)
export function GuestUploadButton({ galleryId, lang, token }: { galleryId: string; lang: "pl" | "en"; token?: string }) {
  const t = (pl: string, en: string) => (lang === "en" ? en : pl);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; part: number } | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const api = `/api/galleries/${galleryId}/od-gosci${token ? `?t=${encodeURIComponent(token)}` : ""}`;
  // Pływający przycisk na dole ekranu – widoczny, gdy główny przycisk zniknie z ekranu podczas przewijania
  const wrap = useRef<HTMLSpanElement>(null);
  const [floating, setFloating] = useState(false);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setFloating(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  async function upload(list: FileList | null) {
    const all = [...(list ?? [])];
    if (input.current) input.current.value = "";
    const isVideo = (f: File) => f.type.startsWith("video/") || /\.(mov|mp4|m4v|3gp|webm)$/i.test(f.name);
    const images = all.filter((f) => !isVideo(f) && (f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name)));
    const vids = all.filter(isVideo);
    const files = [...images, ...vids];
    if (!files.length) return;
    setError("");
    setNote("");
    const states: FileState[] = files.map(() => ({ status: "queued", progress: 0 }));
    const update = () => {
      const done = states.filter((s) => s.status === "done").length;
      const part = states.reduce((s, x) => s + (x.status === "done" ? 1 : x.progress), 0) / files.length;
      setProgress({ done, total: files.length, part });
    };
    update();
    try {
      if (images.length) {
        const job = uploadPhotos(galleryId, images, (i, s) => { states[i] = s; update(); }, api);
        await job.done;
      }
      for (let k = 0; k < vids.length; k++) {
        const i = images.length + k;
        const f = vids[k];
        try {
          const res = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "video", name: f.name, size: f.size, type: f.type }) });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          await putFile(data.url, f, data.type, (l) => { states[i] = { status: "uploading", progress: Math.min(0.99, l / f.size) }; update(); });
          await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "video-done", fileName: data.fileName }) });
          states[i] = { status: "done", progress: 1 };
        } catch (err) {
          states[i] = { status: "error", progress: 0 };
          setError(err instanceof Error && err.message.length > 4 && !/^(network|bridge|HTTP \d+)$/.test(err.message) ? err.message : t("Nie udało się wysłać filmu. Sprawdź internet i spróbuj jeszcze raz.", "Could not send the video. Check your connection and try again."));
        }
        update();
      }
      const ok = states.filter((s) => s.status === "done").length;
      const okPhotos = states.slice(0, images.length).filter((s) => s.status === "done").length;
      if (ok > 0)
        fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "notify", photos: okPhotos, videos: ok - okPhotos }) }).catch(() => undefined);
      setNote(ok === files.length ? t(`Gotowe! Dodano ${ok} ${plPlural(ok, "plik", "pliki", "plików")} – zobaczysz ${ok === 1 ? "go" : "je"} na dole galerii w „Od gości”.`, `Done! Added ${ok} ${ok === 1 ? "file" : "files"} – see ${ok === 1 ? "it" : "them"} at the bottom of the gallery under “From guests”.`) : t(`Dodano ${ok} z ${files.length}. Resztę spróbuj wysłać jeszcze raz.`, `Added ${ok} of ${files.length}. Please try the rest again.`));
      router.refresh();
      setTimeout(() => document.getElementById("od-gosci")?.scrollIntoView({ behavior: "smooth" }), 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Nie udało się wysłać zdjęć.", "Could not send the photos."));
    } finally {
      setProgress(null);
    }
  }

  return (
    <span className="g-up-wrap" ref={wrap}>
      <button type="button" className="g-ig-cta g-up-cta" onClick={() => input.current?.click()} disabled={Boolean(progress)}>
        <GoldIcon>
          <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5" fill="none" stroke="url(#g-up-gold)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="url(#g-up-gold)" strokeWidth="1.4" strokeLinecap="round" />
        </GoldIcon>
        <span className="g-ig-gold">
          {progress
            ? t(`Wysyłanie… ${Math.round(progress.part * 100)}%`, `Uploading… ${Math.round(progress.part * 100)}%`)
            : t("Dodaj swoje zdjęcia i filmy", "Add your photos & videos")}
        </span>
      </button>
      <input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => upload(e.target.files)} />
      <button
        type="button"
        className={floating ? "g-up-float show" : "g-up-float"}
        onClick={() => input.current?.click()}
        disabled={Boolean(progress)}
        tabIndex={floating ? 0 : -1}
        aria-hidden={!floating}
      >
        {progress && <span className="g-up-float-bar" style={{ width: `${Math.max(3, Math.round(progress.part * 100))}%` }} />}
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
          <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span>
          {progress
            ? t(`Wysyłanie… ${Math.round(progress.part * 100)}%`, `Uploading… ${Math.round(progress.part * 100)}%`)
            : t("Dodaj zdjęcie lub film", "Add a photo or video")}
        </span>
      </button>
      {progress && (
        <span className="g-up-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.part * 100)}>
          <span className="g-up-track">
            <span className="g-up-fill" style={{ width: `${Math.max(3, Math.round(progress.part * 100))}%` }} />
          </span>
          <span className="g-up-label">
            {progress.total > 1
              ? t(`Wysyłanie ${Math.min(progress.done + 1, progress.total)} z ${progress.total} · ${Math.round(progress.part * 100)}%`, `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total} · ${Math.round(progress.part * 100)}%`)
              : t(`Wysyłanie · ${Math.round(progress.part * 100)}%`, `Uploading · ${Math.round(progress.part * 100)}%`)}
            {" – "}
            {t("nie zamykaj strony", "keep this page open")}
          </span>
        </span>
      )}
      {(note || error) && !progress && (
        <span className={error ? "g-up-msg err" : "g-up-msg ok"} role="status">
          {!error && (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {error || note}
        </span>
      )}
    </span>
  );
}

// Sekcja „Od gości” pod zdjęciami fotografa; fotograf (zalogowany) może usuwać
export function GuestWall({ galleryId, lang, photos, videos, owner }: { galleryId: string; lang: "pl" | "en"; photos: GPhoto[]; videos: GVideo[]; owner: boolean }) {
  const t = (pl: string, en: string) => (lang === "en" ? en : pl);
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);
  const [playing, setPlaying] = useState<GVideo | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());
  if (photos.length + videos.length === 0) return null;
  const ph = photos.filter((p) => !gone.has(p.name));
  const vi = videos.filter((v) => !gone.has(v.name));

  async function remove(kind: "photo" | "video", name: string) {
    if (!confirm(t("Usunąć to z galerii? Tego nie da się cofnąć.", "Remove this from the gallery? This cannot be undone."))) return;
    const res = await fetch(`/api/galleries/${galleryId}/od-gosci`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", kind, name }) });
    if (res.ok) {
      setGone((g) => new Set(g).add(name));
      router.refresh();
    } else alert(t("Nie udało się usunąć.", "Could not remove."));
  }

  const Del = ({ kind, name }: { kind: "photo" | "video"; name: string }) =>
    owner ? (
      <button type="button" className="g-guest-del" onClick={(e) => { e.stopPropagation(); remove(kind, name); }} aria-label={t("Usuń", "Remove")} title={t("Usuń", "Remove")}>
        ×
      </button>
    ) : null;

  return (
    <section className="gu-wall g-guest-wall" id="od-gosci" aria-label={t("Od gości", "From guests")}>
      <div className="gu-wall-head">
        <h2 className="g-guest-title">{t("Od gości", "From guests")}</h2>
        <p>
          {ph.length > 0 && `${ph.length} ${t(plPlural(ph.length, "zdjęcie", "zdjęcia", "zdjęć"), ph.length === 1 ? "photo" : "photos")}`}
          {ph.length > 0 && vi.length > 0 && " · "}
          {vi.length > 0 && `${vi.length} ${t(plPlural(vi.length, "film", "filmy", "filmów"), vi.length === 1 ? "video" : "videos")}`}
        </p>
      </div>
      {vi.length > 0 && (
        <div className="gu-videos">
          {vi.map((v) => (
            <div key={v.name} className="g-guest-item">
              <button type="button" className="gu-vtile" onClick={() => setPlaying(v)} aria-label={t("Odtwórz film", "Play video")}>
                {v.poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={v.poster} alt="" loading="lazy" />
                ) : (
                  <video src={`${v.src}#t=0.5`} preload="metadata" muted playsInline />
                )}
                <span className="gu-play" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 7v10l8-5z" fill="currentColor" /></svg>
                </span>
              </button>
              <Del kind="video" name={v.name} />
            </div>
          ))}
        </div>
      )}
      <div className="gu-masonry">
        {ph.map((p, i) => (
          <div key={p.name} className="g-guest-item gu-tile-wrap">
            <button type="button" className="gu-tile" onClick={() => setOpen(i)} aria-label={t("Powiększ zdjęcie", "Enlarge photo")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" loading="lazy" />
            </button>
            <Del kind="photo" name={p.name} />
          </div>
        ))}
      </div>
      {open !== null && ph[open] && (
        <Lightbox
          items={ph.map((p) => ({ url: p.url, name: p.fileName, downloadUrl: p.downloadUrl, webDownloadUrl: p.webDownloadUrl }))}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          allowDownload
          lang={lang}
        />
      )}
      {playing && (
        <div className="gu-player" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setPlaying(null)}>
          <div className="gu-player-in">
            <div className="g-video-frame">
              {playing.iframe ? (
                <iframe src={`${playing.iframe}?autoplay=true`} title={t("Film", "Video")} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
              ) : (
                <video src={playing.src} controls autoPlay playsInline />
              )}
            </div>
            <div className="gu-player-bar">
              <a href={playing.downloadUrl} className="g-video-dl">{t("Pobierz film", "Download video")}</a>
              <button type="button" className="g-video-dl" onClick={() => setPlaying(null)}>{t("Zamknij", "Close")}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

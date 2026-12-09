import { DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2, BUCKET } from "@/lib/r2";
import { listObjects } from "@/lib/photos";
import { presignGet } from "@/lib/presign";

// Filmy w galeriach: oryginał w pełnej jakości w R2 (videos/<galeria>/…), podgląd do oglądania z Cloudflare Stream.
// Cena liczona po wgraniu pliku: koszt Lenslie × 2 (marża 100%), za okres do końca dostępu do galerii.

export type VideoStatus = "uploading" | "unpaid" | "processing" | "ready" | "error";
export type Video = {
  id: string;
  name: string; // nazwa pliku od fotografa
  key: string; // klucz oryginału w R2
  size: number; // bajty
  duration: number; // sekundy (z przeglądarki)
  status: VideoStatus;
  price?: number; // zł
  months?: number;
  streamUid?: string;
  preview?: string; // adres podglądu Stream (…/watch)
  thumbnail?: string;
  createdAt: string;
  paidAt?: string;
  uploadId?: string; // wieloczęściowe wgrywanie w toku
  partSize?: number; // rozmiar części przy wgrywaniu (do wznawiania)
};

export const videoPrefix = (galleryId: string) => `videos/${galleryId}/`;

export const galleryVideoBytes = (videos?: Video[]) => (videos ?? []).reduce((s, v) => s + (v.size || 0), 0);

// Zasady od 9.12.2026 (decyzja Adama): w galeriach z pakietem (nie Pro) utworzonych od tej chwili filmy są płatne osobno –
// 1,50 zł za każdy GB filmu na rok (proporcjonalnie do liczby miesięcy) – i NIE liczą się do miejsca pakietu
// (pakiet to limit na same zdjęcia). Starsze galerie zostają na starych zasadach: film w cenie galerii, liczony do jej GB.
export const PAID_VIDEOS_FROM = Date.parse("2026-12-09T10:35:00+01:00");
export const VIDEO_GB_YEAR = 1.5; // zł za 1 GB filmu na 12 miesięcy

// Cena filmu (zł, w górę do pełnych złotych, co najmniej MIN_PRICE): GB × 1,50 zł × miesiące / 12
export function videoPriceGb(size: number, months: number) {
  return Math.max(MIN_PRICE, Math.ceil(((size / 1e9) * VIDEO_GB_YEAR * months) / 12));
}
export function videosPaid(meta: { plan?: string; createdAt?: string } | null | undefined) {
  if (!meta || meta.plan === "pro") return false;
  return (Date.parse(meta.createdAt ?? "") || 0) >= PAID_VIDEOS_FROM;
}
// Ile miejsca pakietu zajmują filmy (0 przy nowych zasadach)
export function planVideoBytes(meta: { plan?: string; createdAt?: string; videos?: Video[] } | null | undefined) {
  return videosPaid(meta) ? 0 : galleryVideoBytes(meta?.videos);
}
// Dopłata za przechowanie opłaconych filmów przy przedłużeniu galerii (nowe zasady), zł
export function videosExtendCost(meta: { plan?: string; createdAt?: string; videos?: Video[] } | null | undefined, months: number) {
  if (!videosPaid(meta)) return 0;
  const kept = (meta?.videos ?? []).filter((v) => v.status === "ready" || v.status === "processing");
  return kept.reduce((s, v) => s + videoPriceGb(v.size, months), 0);
}

// ===== Koszty i cena =====
export const USD_PLN = Number(process.env.USD_PLN || 4.0);
export const R2_GB_MONTH = 0.015; // USD
export const STREAM_MIN_MONTH = 0.005; // USD (5 USD / 1000 minut miesięcznie)
export const STREAM_MIN_VIEW = 0.001; // USD (1 USD / 1000 minut obejrzanych)
const EST_VIEWS = 30; // ile razy (średnio) ktoś obejrzy cały film
export const MARKUP = 2; // marża 100%
export const MIN_PRICE = 2; // zł – poniżej prowizja płatności zjadłaby całość

export function streamEnabled() {
  return Boolean(process.env.CLOUDFLARE_STREAM_TOKEN && accountId());
}

export function accountId() {
  if (process.env.CLOUDFLARE_ACCOUNT_ID) return process.env.CLOUDFLARE_ACCOUNT_ID;
  // Konto Cloudflare jest w adresie R2: https://<konto>.r2.cloudflarestorage.com
  const m = /^https:\/\/([a-f0-9]{32})\./.exec(process.env.R2_ENDPOINT ?? "");
  return m?.[1] ?? "";
}

// Koszt Lenslie (zł) za przechowanie filmu przez `months` miesięcy (+ szacowane odtworzenia przy pierwszym zakupie)
export function videoCost(size: number, duration: number, months: number, withViews = true) {
  const gb = size / 1024 ** 3;
  const minutes = Math.max(1, Math.ceil(duration / 60));
  let usd = gb * R2_GB_MONTH * months;
  if (streamEnabled()) {
    usd += minutes * STREAM_MIN_MONTH * months;
    if (withViews) usd += minutes * EST_VIEWS * STREAM_MIN_VIEW;
  }
  return usd * USD_PLN;
}

export function videoPrice(size: number, duration: number, months: number, withViews = true) {
  return Math.max(MIN_PRICE, Math.ceil(videoCost(size, duration, months, withViews) * MARKUP));
}

// Ile pełnych miesięcy zostało do końca dostępu do galerii (co najmniej 1)
export function monthsLeft(expiresAt?: string) {
  if (!expiresAt) return 1;
  const ms = new Date(expiresAt).getTime() - Date.now();
  return Math.max(1, Math.ceil(ms / (30.44 * 24 * 3600 * 1000)));
}

// ===== Cloudflare Stream =====
async function streamApi(path: string, init?: RequestInit) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId()}/stream${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_STREAM_TOKEN}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(`Stream ${res.status}: ${JSON.stringify(data.errors ?? data).slice(0, 300)}`);
  return data.result;
}

// Przekazuje oryginał z R2 do Stream – Stream sam pobiera plik i przygotowuje podgląd (do 1080p)
export async function streamCopy(key: string, name: string): Promise<string> {
  const url = await getSignedUrl(r2, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 6 * 3600 });
  const result = await streamApi("/copy", { method: "POST", body: JSON.stringify({ url, meta: { name } }) });
  return result.uid as string;
}

export async function streamStatus(uid: string): Promise<{ ready: boolean; error: boolean; preview?: string; thumbnail?: string; duration?: number }> {
  const r = await streamApi(`/${uid}`);
  return {
    ready: Boolean(r.readyToStream),
    error: r.status?.state === "error",
    preview: r.preview,
    thumbnail: r.thumbnail,
    duration: r.duration,
  };
}

export async function streamDelete(uid: string) {
  await streamApi(`/${uid}`, { method: "DELETE" }).catch(() => undefined);
}

// Adres odtwarzacza Stream z adresu podglądu (…/watch → …/iframe)
export const iframeUrl = (preview?: string) => (preview ? preview.replace(/\/watch$/, "/iframe") : undefined);

// Uzupełnia stan filmów w trakcie przetwarzania. Zwraca true, gdy coś się zmieniło.
export async function refreshVideos(videos: Video[]): Promise<boolean> {
  let changed = false;
  for (const v of videos) {
    if (v.status !== "processing" || !v.streamUid || !streamEnabled()) continue;
    const s = await streamStatus(v.streamUid).catch(() => null);
    if (!s) continue;
    if (s.ready) {
      v.status = "ready";
      v.preview = s.preview;
      v.thumbnail = s.thumbnail;
      changed = true;
    } else if (s.error) {
      v.status = "error";
      changed = true;
    }
  }
  return changed;
}

// Po opłaceniu: wysyła filmy do Stream (albo, bez Stream, od razu udostępnia oryginał)
export async function startVideos(videos: Video[], ids: string[]) {
  for (const v of videos) {
    if (!ids.includes(v.id) || v.status !== "unpaid") continue;
    v.paidAt = new Date().toISOString();
    if (streamEnabled()) {
      try {
        v.streamUid = await streamCopy(v.key, v.name);
        v.status = "processing";
      } catch (err) {
        console.error("Stream:", err);
        v.status = "ready"; // awaryjnie odtwarzamy oryginał
      }
    } else {
      v.status = "ready";
    }
  }
}

// szybki podpis (bez AWS SDK), jak przy zdjęciach – src/lib/presign.ts
export async function signedVideoUrl(key: string, download?: string) {
  return presignGet(key, { expiresIn: 6 * 3600, ...(download ? { disposition: `attachment; filename="${download}"` } : {}) });
}

export async function deleteVideo(v: Video) {
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: v.key })).catch(() => undefined);
  if (v.streamUid) await streamDelete(v.streamUid);
}

// Usuwa wszystkie filmy galerii (przy usuwaniu galerii)
export async function deleteGalleryVideos(galleryId: string, videos: Video[] = []) {
  for (const v of videos) if (v.streamUid) await streamDelete(v.streamUid);
  for (const o of await listObjects(videoPrefix(galleryId)).catch(() => [])) {
    await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: o.key })).catch(() => undefined);
  }
}

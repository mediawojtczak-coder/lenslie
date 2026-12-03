import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";

// Pasek „Nowość: Lenslie Studio” w panelu galerii i jego skuteczność.
// Stan dla fotografa: studio/promo/<uid>.json; zbiorcze liczby (każda osoba liczona raz): studio/promo-stats.json
export type PromoState = { seen?: string; clicked?: string; closed?: string; claimed?: string; src?: string };
export type PromoStats = { views: number; clicks: number; closes: number; claimsBanner: number; claimsOther: number; since: string };
export type PromoEvent = "view" | "click" | "close" | "claim";

const stateKey = (uid: string) => `studio/promo/${uid}.json`;
const STATS = "studio/promo-stats.json";

async function get<T>(key: string, fallback: T): Promise<T> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    return { ...fallback, ...(JSON.parse((await r.Body?.transformToString()) ?? "{}") as T) };
  } catch {
    return fallback;
  }
}
const put = (key: string, v: unknown) => r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: JSON.stringify(v), ContentType: "application/json" }));

export const getPromo = (uid: string) => get<PromoState>(stateKey(uid), {});
export const promoStats = () => get<PromoStats>(STATS, { views: 0, clicks: 0, closes: 0, claimsBanner: 0, claimsOther: 0, since: new Date().toISOString() });

// Zapis zdarzenia – każde liczone raz na fotografa
export async function promoEvent(uid: string, ev: PromoEvent) {
  const st = await getPromo(uid);
  const now = new Date().toISOString();
  const field = ev === "view" ? "seen" : ev === "click" ? "clicked" : ev === "close" ? "closed" : "claimed";
  if (st[field]) return st;
  st[field] = now;
  if (ev === "claim") st.src = st.clicked ? "baner" : "inne";
  await put(stateKey(uid), st);
  const s = await promoStats();
  if (ev === "view") s.views++;
  else if (ev === "click") s.clicks++;
  else if (ev === "close") s.closes++;
  else if (st.src === "baner") s.claimsBanner++;
  else s.claimsOther++;
  await put(STATS, s);
  return st;
}

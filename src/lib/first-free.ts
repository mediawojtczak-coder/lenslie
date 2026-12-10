import { GetObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { claimOnce } from "@/lib/r2-light";

// Pierwsza galeria gratis (wersja angielska z płatnościami kartą): jedna publikacja do 3 miesięcy, dowolny pakiet
export const FIRST_FREE_MAX_MONTHS = 3;
const key = (uid: string) => `profiles/${uid}/first-free`;

export async function firstFreeAvailable(uid: string) {
  try {
    await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key(uid) }));
    return false;
  } catch {
    return true;
  }
}

export const claimFirstFree = (uid: string) => claimOnce(key(uid));

// Darmowe galerie z programu poleceń (wersja angielska, bez salda w zł): każda to jedna publikacja
// pakietu Mała albo Średnia na najwyżej 12 miesięcy. Przyznawane obu stronom po pierwszej płatności poleconego.
export const FREE_CREDIT_PLANS = ["mala", "srednia"] as const;
export const FREE_CREDIT_MAX_MONTHS = 12;
const creditKey = (uid: string) => `profiles/${uid}/free-galleries.json`;

export async function freeGalleries(uid: string): Promise<number> {
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: creditKey(uid) }));
    const v = JSON.parse((await res.Body?.transformToString()) || "{}") as { n?: number };
    return Math.max(0, v.n ?? 0);
  } catch {
    return 0;
  }
}

async function setFreeGalleries(uid: string, n: number) {
  const { PutObjectCommand } = await import("@aws-sdk/client-s3");
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: creditKey(uid), Body: JSON.stringify({ n, at: new Date().toISOString() }), ContentType: "application/json" }));
}

export async function addFreeGallery(uid: string, n = 1) {
  await setFreeGalleries(uid, (await freeGalleries(uid)) + n);
}

export async function useFreeGallery(uid: string): Promise<boolean> {
  const n = await freeGalleries(uid);
  if (n <= 0) return false;
  await setFreeGalleries(uid, n - 1);
  return true;
}

export const creditCovers = (plan: string, months: number) => (FREE_CREDIT_PLANS as readonly string[]).includes(plan) && months <= FREE_CREDIT_MAX_MONTHS;

import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { getMeta } from "@/lib/galleries";
import { ownedGalleryIds } from "@/lib/pro";

// Dodatki za darmo (od 9.12.2026): Projektor albumów i Zdjęcia od gości (kody QR) są bezpłatne dla konta,
// które wykupiło w Lenslie co najmniej jedną galerię (pakiet albo abonament Pro). Raz zdobyte – zostają na stałe.
const key = (uid: string) => `profiles/${uid}/perks.json`;
type Perks = { galleryBought?: string };

async function read(uid: string): Promise<Perks> {
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key(uid) }));
    return JSON.parse((await res.Body?.transformToString()) || "{}") as Perks;
  } catch {
    return {};
  }
}

export async function markGalleryBought(uid: string) {
  const p = await read(uid);
  if (p.galleryBought) return;
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key(uid), Body: JSON.stringify({ ...p, galleryBought: new Date().toISOString() }), ContentType: "application/json" }));
}

// Czy konto ma darmowe dodatki: zapisany znacznik albo (pierwszy raz) opłacona galeria wśród galerii konta
export async function freeAddons(uid: string): Promise<boolean> {
  if ((await read(uid)).galleryBought) return true;
  const ids = await ownedGalleryIds(uid).catch(() => [] as string[]);
  for (let i = 0; i < ids.length; i += 10) {
    const metas = await Promise.all(ids.slice(i, i + 10).map((id) => getMeta(id).catch(() => null)));
    if (metas.some((m) => Boolean(m?.plan))) {
      await markGalleryBought(uid).catch(() => undefined);
      return true;
    }
  }
  return false;
}

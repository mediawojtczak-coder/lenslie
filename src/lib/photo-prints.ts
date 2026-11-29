import { randomBytes } from "crypto";
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import type { Shipping } from "@/lib/print";
import { PHOTO_PRINT_MAX, PHOTO_PRINT_MAX_COPIES, PHOTO_PRINT_MIN, type PhotoPaper } from "@/lib/photo-prints-prices";

// Zamówienia odbitek 10×15 – składa fotograf (panel) albo klient (galeria); realizuje administrator.
export * from "@/lib/photo-prints-prices";

export type PhotoPrintItem = { name: string; qty: number };

export type PhotoPrintOrder = {
  id: string;
  by: "owner" | "client";
  uid: string; // właściciel galerii (fotograf)
  email: string; // kupujący (konto fotografa albo e-mail klienta)
  galleryId: string;
  title: string;
  items: PhotoPrintItem[];
  count: number;
  paper: PhotoPaper;
  subtotal: number;
  discount: number;
  price: number; // zł brutto razem z wysyłką
  commission?: number; // zł na saldo fotografa (zamówienia klientów)
  shipping: Shipping;
  status: "draft" | "paid" | "ordered" | "sent";
  tracking?: string;
  createdAt: string;
  paidAt?: string;
};

const orderKey = (id: string) => `photo-prints/${id}.json`;
export const newPhotoPrintId = () => `odb-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
export const isPhotoPrintId = (id: string) => /^odb-[a-z0-9]+-[a-f0-9]{8}$/.test(id);

export async function getPhotoPrintOrder(id: string): Promise<PhotoPrintOrder | null> {
  if (!isPhotoPrintId(id)) return null;
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: orderKey(id) }));
    const text = await res.Body?.transformToString();
    return text ? (JSON.parse(text) as PhotoPrintOrder) : null;
  } catch {
    return null;
  }
}

export async function savePhotoPrintOrder(o: PhotoPrintOrder) {
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: orderKey(o.id), Body: JSON.stringify(o), ContentType: "application/json" }));
}

export async function listPhotoPrintOrders(limit = 200): Promise<PhotoPrintOrder[]> {
  const res = await r2.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: "photo-prints/", MaxKeys: 1000 }));
  const keys = (res.Contents ?? []).map((o) => o.Key!).filter((k) => /^photo-prints\/[^/]+\.json$/.test(k));
  const all = await Promise.all(keys.map((k) => getPhotoPrintOrder(k.slice("photo-prints/".length, -5))));
  return all
    .filter((o): o is PhotoPrintOrder => Boolean(o) && o!.status !== "draft")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

// Lista zdjęć z ilościami: tylko zdjęcia z tej galerii, ilości 1–50, razem min. 20 sztuk
export function cleanItems(raw: unknown, known: Set<string>): { ok: true; items: PhotoPrintItem[]; count: number } | { ok: false; error: string } {
  const list = Array.isArray(raw) ? raw : [];
  const map = new Map<string, number>();
  for (const r of list) {
    const name = String((r as { name?: unknown })?.name ?? "");
    const qty = Math.round(Number((r as { qty?: unknown })?.qty) || 0);
    if (!known.has(name) || qty <= 0) continue;
    map.set(name, Math.min(PHOTO_PRINT_MAX_COPIES, (map.get(name) ?? 0) + qty));
  }
  const items = [...map].map(([name, qty]) => ({ name, qty }));
  const count = items.reduce((s, i) => s + i.qty, 0);
  if (!count) return { ok: false, error: "Wybierz zdjęcia do wywołania." };
  if (count < PHOTO_PRINT_MIN) return { ok: false, error: `Minimalne zamówienie to ${PHOTO_PRINT_MIN} odbitek – masz ${count}. Dodaj zdjęcia albo zwiększ liczbę sztuk.` };
  if (count > PHOTO_PRINT_MAX) return { ok: false, error: `Jedno zamówienie może mieć najwyżej ${PHOTO_PRINT_MAX} odbitek.` };
  return { ok: true, items, count };
}

export const cleanPaper = (p: unknown): PhotoPaper => (p === "mat" ? "mat" : "blysk");

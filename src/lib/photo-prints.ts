import { randomBytes } from "crypto";
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import type { Shipping } from "@/lib/print";
import { DEFAULT_OWN, PHOTO_PRINT_MAX, PHOTO_PRINT_MAX_COPIES, PHOTO_PRINT_MIN, type OwnPrints, type PhotoPaper } from "@/lib/photo-prints-prices";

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
  status: "draft" | "paid" | "ordered" | "sent" | "fee_due" | "new" | "done";
  // sprzedaż przez fotografa: on drukuje i wysyła, klient płaci jemu; Lenslie pobiera prowizję z salda
  seller?: "photographer";
  fee?: number; // prowizja Lenslie (zł)
  feePaid?: boolean;
  method?: { name: string; price: number; address: boolean };
  address?: string;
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
  // znacznik pod galerią – panel galerii czyta tylko jej zamówienia, a nie wszystkie
  if (o.seller === "photographer") await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: `photo-prints-by-gallery/${o.galleryId}/${o.id}`, Body: "" }));
}

export async function listPhotoPrintOrders(limit = 200): Promise<PhotoPrintOrder[]> {
  const res = await r2.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: "photo-prints/", MaxKeys: 1000 }));
  const keys = (res.Contents ?? []).map((o) => o.Key!).filter((k) => /^photo-prints\/[^/]+\.json$/.test(k));
  const all = await Promise.all(keys.map((k) => getPhotoPrintOrder(k.slice("photo-prints/".length, -5))));
  return all
    .filter((o): o is PhotoPrintOrder => Boolean(o) && o!.status !== "draft" && !o!.seller)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

// Lista zdjęć z ilościami: tylko zdjęcia z tej galerii, ilości 1–50, razem min. 20 sztuk
export function cleanItems(raw: unknown, known: Set<string>, min = PHOTO_PRINT_MIN): { ok: true; items: PhotoPrintItem[]; count: number } | { ok: false; error: string } {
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
  if (count < min) return { ok: false, error: `Minimalne zamówienie to ${min} odbitek – masz ${count}. Dodaj zdjęcia albo zwiększ liczbę sztuk.` };
  if (count > PHOTO_PRINT_MAX) return { ok: false, error: `Jedno zamówienie może mieć najwyżej ${PHOTO_PRINT_MAX} odbitek.` };
  return { ok: true, items, count };
}

export const cleanPaper = (p: unknown): PhotoPaper => (p === "mat" ? "mat" : "blysk");

// Zamówienia odbitek w galerii sprzedawane przez fotografa (do panelu fotografa)
export async function listOwnOrders(galleryId: string): Promise<PhotoPrintOrder[]> {
  const prefix = `photo-prints-by-gallery/${galleryId}/`;
  const res = await r2.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, MaxKeys: 1000 }));
  let ids = (res.Contents ?? []).map((o) => o.Key!.slice(prefix.length));
  if (!ids.length) {
    // zamówienia sprzed indeksu (29.11) – jednorazowo pełna lista
    const old = await r2.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: "photo-prints/", MaxKeys: 1000 }));
    ids = (old.Contents ?? []).map((o) => o.Key!).filter((k) => /^photo-prints\/[^/]+\.json$/.test(k)).map((k) => k.slice("photo-prints/".length, -5));
  }
  const all = await Promise.all(ids.map((id) => getPhotoPrintOrder(id)));
  return all
    .filter((o): o is PhotoPrintOrder => Boolean(o) && o!.seller === "photographer" && o!.galleryId === galleryId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Ustawienia sprzedaży odbitek przez fotografa (z formularza w panelu)
export function cleanOwn(raw: unknown): OwnPrints {
  const r = (raw ?? {}) as Record<string, unknown>;
  const num = (v: unknown, lo: number, hi: number, d: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 100) / 100)) : d;
  };
  const methods = (Array.isArray(r.methods) ? r.methods : [])
    .map((m, i) => {
      const x = (m ?? {}) as Record<string, unknown>;
      return {
        id: String(x.id ?? `m${i}`).replace(/[^a-z0-9-]/gi, "").slice(0, 20) || `m${i}`,
        name: String(x.name ?? "").trim().slice(0, 60),
        price: num(x.price, 0, 500, 0),
        address: Boolean(x.address),
      };
    })
    .filter((m) => m.name)
    .slice(0, 6);
  return {
    price: num(r.price, 0.1, 500, DEFAULT_OWN.price),
    min: Math.round(num(r.min, 1, 500, DEFAULT_OWN.min)),
    methods: methods.length ? methods : DEFAULT_OWN.methods,
    payInfo: String(r.payInfo ?? "").trim().slice(0, 600),
  };
}

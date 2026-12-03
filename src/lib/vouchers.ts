import type { StudioLang, StudioCur } from "@/lib/studio-kinds";
import { randomBytes } from "crypto";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { listObjects } from "@/lib/photos";
import { readJson, writeJson } from "@/lib/studio";

// Bony podarunkowe fotografa (np. na sesję). Kupujący płaci prosto fotografowi (przelew/BLIK),
// fotograf potwierdza wpłatę – wtedy kupujący dostaje bon z kodem.
export type VoucherProduct = { id: string; name: string; amount: number; description: string; months: number; theme: "gold" | "blush" | "ink"; active: boolean };
export type VoucherShop = { token: string; products: VoucherProduct[]; intro?: string; lang?: StudioLang; cur?: StudioCur };
export type VoucherStatus = "awaiting" | "paid" | "used" | "cancelled";
export type Voucher = {
  id: string;
  uid: string;
  productId: string;
  name: string;
  amount: number;
  theme: VoucherProduct["theme"];
  code: string; // kod na bonie (np. LN-7KQ2-9XWD)
  token: string; // link do bonu dla kupującego
  buyer: { name: string; email: string; phone?: string };
  recipient: string;
  message: string;
  status: VoucherStatus;
  createdAt: string;
  paidAt?: string;
  usedAt?: string;
  validUntil?: string; // ustawiane przy potwierdzeniu wpłaty
  months: number;
  lang?: StudioLang;
  cur?: StudioCur;
};

const shopKey = (uid: string) => `studio/${uid}/vouchers/shop.json`;
const shopTokenKey = (t: string) => `studio/vshops/${t}.json`;
const voucherKey = (uid: string, id: string) => `studio/${uid}/vouchers/items/${id}.json`;
const voucherTokenKey = (t: string) => `studio/vtokens/${t}.json`;

export const newToken = (n = 18) => randomBytes(n).toString("base64url");
export const newCode = () => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(8);
  const s = Array.from(b, (x) => abc[x % abc.length]).join("");
  return `BON-${s.slice(0, 4)}-${s.slice(4, 8)}`;
};

export async function getShop(uid: string): Promise<VoucherShop> {
  const s = await readJson<VoucherShop>(shopKey(uid));
  if (s) return s;
  const fresh: VoucherShop = { token: newToken(12), products: [] };
  await writeJson(shopKey(uid), fresh);
  await writeJson(shopTokenKey(fresh.token), { uid });
  return fresh;
}
export const saveShop = (uid: string, s: VoucherShop) => writeJson(shopKey(uid), s);
export const uidByShop = async (t: string) => (/^[A-Za-z0-9_-]{8,40}$/.test(t) ? ((await readJson<{ uid: string }>(shopTokenKey(t)))?.uid ?? null) : null);

export const getVoucher = (uid: string, id: string) => readJson<Voucher>(voucherKey(uid, id));
export async function saveVoucher(v: Voucher) {
  await writeJson(voucherKey(v.uid, v.id), v);
}
export async function createVoucher(v: Voucher) {
  await saveVoucher(v);
  await writeJson(voucherTokenKey(v.token), { uid: v.uid, id: v.id });
}
export async function voucherByToken(t: string) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(t)) return null;
  const ref = await readJson<{ uid: string; id: string }>(voucherTokenKey(t));
  return ref ? getVoucher(ref.uid, ref.id) : null;
}
export async function listVouchers(uid: string): Promise<Voucher[]> {
  const objs = await listObjects(`studio/${uid}/vouchers/items/`).catch(() => []);
  const all = await Promise.all(objs.map((o) => readJson<Voucher>(o.key)));
  return all.filter((v): v is Voucher => Boolean(v)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function deleteVoucher(v: Voucher) {
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: voucherKey(v.uid, v.id) })).catch(() => undefined);
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: voucherTokenKey(v.token) })).catch(() => undefined);
}

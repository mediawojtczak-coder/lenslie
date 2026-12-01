import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { randomBytes } from "crypto";
import { r2, BUCKET } from "@/lib/r2";
import { listObjects } from "@/lib/photos";
import { readJson, writeJson } from "@/lib/studio";
import type { InvoiceLine } from "@/lib/ksef-xml";
import type { KsefEnv } from "@/lib/ksef";

// Faktury fotografa dla jego klientów (Studio) – PDF/wydruk dla klienta i opcjonalnie wysyłka do KSeF
export type InvoiceSettings = {
  vat: "zw" | "vat";
  rate: "23" | "8" | "5"; // domyślna stawka dla płatnika VAT
  exemptBasis: string;
  address1: string; // ulica i numer
  address2: string; // kod i miejscowość
  place: string; // miejsce wystawienia
  counters?: Record<string, number>; // numeracja: klucz RRRR-MM → ostatni numer
  ksef?: { on: boolean; env: KsefEnv; nip: string; token: string; checkedAt?: string };
};

export type StudioInvoice = {
  id: string;
  uid: string;
  token: string; // link dla klienta
  clientId?: string;
  number: string;
  issueDate: string;
  saleDate: string;
  seller: { nip: string; name: string; address1: string; address2: string; email?: string; phone?: string };
  place?: string;
  exemptBasis?: string;
  buyer: { name: string; nip?: string; address1?: string; address2?: string; email?: string };
  lines: InvoiceLine[];
  paid?: { date: string } | null;
  dueDate?: string;
  bankAccount?: string;
  xml: string;
  total: number;
  createdAt: string;
  mailedAt?: string;
  ksef?: { env: KsefEnv; state: "accepted" | "pending" | "rejected" | "error"; ksefNumber?: string; error?: string; sessionRef?: string; invoiceRef?: string; sentAt?: string };
};

const invKey = (uid: string, id: string) => `studio/${uid}/invoices/${id}.json`;
const invTokenKey = (t: string) => `studio/itokens/${t}.json`;

export const newInvoiceId = () => `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
export const newInvoiceToken = () => randomBytes(18).toString("base64url");
export const getInvoice = (uid: string, id: string) => readJson<StudioInvoice>(invKey(uid, id));
export async function saveInvoice(i: StudioInvoice, isNew = false) {
  await writeJson(invKey(i.uid, i.id), i);
  if (isNew) await writeJson(invTokenKey(i.token), { uid: i.uid, id: i.id });
}
export async function invoiceByToken(t: string) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(t)) return null;
  const ref = await readJson<{ uid: string; id: string }>(invTokenKey(t));
  return ref ? getInvoice(ref.uid, ref.id) : null;
}
export async function listInvoices(uid: string) {
  const objs = await listObjects(`studio/${uid}/invoices/`).catch(() => []);
  const all = await Promise.all(objs.map((o) => readJson<StudioInvoice>(o.key)));
  return all.filter((x): x is StudioInvoice => Boolean(x)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function deleteInvoice(i: StudioInvoice) {
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: invKey(i.uid, i.id) })).catch(() => undefined);
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: invTokenKey(i.token) })).catch(() => undefined);
}

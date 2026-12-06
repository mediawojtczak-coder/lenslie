import { randomBytes } from "crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { adminClient } from "@/lib/supabase/admin";

// Powiadomienia w panelu (dzwoneczek): najważniejsze zdarzenia dla fotografa
export type InboxKind = "selection" | "order" | "payment" | "album" | "contract" | "survey" | "voucher" | "booking" | "prints" | "gallery" | "lead" | "info";
// en – ta sama treść po angielsku (panel i telefon pokazują ją fotografowi korzystającemu z wersji angielskiej)
export type InboxItem = { id: string; kind: InboxKind; title: string; text?: string; url?: string; at: string; read?: boolean; en?: { title: string; text?: string } };

const key = (uid: string) => `profiles/${uid}/inbox.json`;
const MAX = 150;

export async function getInbox(uid: string): Promise<InboxItem[]> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key(uid) }));
    const v = JSON.parse((await r.Body?.transformToString()) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
export const saveInbox = (uid: string, list: InboxItem[]) =>
  r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key(uid), Body: JSON.stringify(list.slice(0, MAX)), ContentType: "application/json" }));

// Dodaje powiadomienie – nigdy nie przerywa głównej akcji (błędy są ciche)
// Zwraca false, gdy to duplikat sprzed chwili (wtedy nie wysyłamy też maila)
export async function inbox(uid: string | null | undefined, item: Omit<InboxItem, "id" | "at" | "read">): Promise<boolean> {
  if (!uid) return true;
  try {
    const list = await getInbox(uid);
    // To samo powiadomienie w ciągu 10 minut (np. podwójne kliknięcie „Wyślij”) – pomijamy duplikat
    const now = Date.now();
    const same = list.find((x) => x.kind === item.kind && x.title === item.title.slice(0, 160) && (x.text ?? "") === (item.text?.slice(0, 300) ?? "") && now - Date.parse(x.at) < 10 * 60_000);
    if (same) return false;
    const en = item.en ? { title: item.en.title.slice(0, 160), ...(item.en.text ? { text: item.en.text.slice(0, 300) } : {}) } : undefined;
    list.unshift({ ...item, title: item.title.slice(0, 160), text: item.text?.slice(0, 300), ...(en ? { en } : {}), id: randomBytes(6).toString("hex"), at: new Date().toISOString() });
    await saveInbox(uid, list);
    // to samo na telefon (jeśli fotograf włączył powiadomienia) – w jego języku
    const { pushUser } = await import("@/lib/user-push");
    let forPush: Omit<InboxItem, "id" | "at" | "read"> = item;
    if (en) {
      const { getUserLang } = await import("@/lib/lang-server");
      if ((await getUserLang(uid).catch(() => "pl")) === "en") forPush = { ...item, title: en.title, text: en.text };
    }
    await pushUser(uid, forPush);
  } catch {
    /* powiadomienie nie jest krytyczne */
  }
  return true;
}

// To samo dla zdarzeń w galerii – właściciela znajdujemy po galerii
export async function inboxGallery(galleryId: string, item: Omit<InboxItem, "id" | "at" | "read">): Promise<boolean> {
  try {
    const db = adminClient();
    const { data } = db ? await db.from("galleries").select("owner_id").eq("id", galleryId).maybeSingle() : { data: null };
    return await inbox((data as { owner_id?: string } | null)?.owner_id, item);
  } catch {
    return true;
  }
}

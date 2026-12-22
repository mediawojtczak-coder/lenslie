import { r2, BUCKET, galleryPrefix } from "@/lib/r2";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { adminClient } from "@/lib/supabase/admin";

// Wybór ulubionych zdjęć klienta. Ciasteczko przechowuje identyfikator wyboru.
export const selectionCookie = (galleryId: string) => `lsel_${galleryId}`;

export type Selection = {
  id: string;
  client_name: string;
  client_email: string | null;
  photos: string[];
  note: string | null;
  updated_at: string;
};

const UUID = /^[0-9a-f-]{36}$/i;

export async function getSelection(galleryId: string, token?: string | null): Promise<Selection | null> {
  const db = adminClient();
  if (!db || !token || !UUID.test(token)) return null;
  const { data } = await db
    .from("selections")
    .select("id, client_name, client_email, photos, note, updated_at")
    .eq("id", token)
    .eq("gallery_id", galleryId)
    .maybeSingle();
  return (data as Selection | null) ?? null;
}

// Historia wysłanych wyborów: przy każdym „Wyślij do fotografa” zapamiętujemy listę zdjęć,
// żeby fotograf widział wcześniejszą wersję, nawet gdy klient potem odznaczył zdjęcia.
export type SentVersion = { at: string; photos: string[]; note?: string | null };
const sentKey = (galleryId: string, selection: string) => `${galleryPrefix(galleryId)}sent/${selection}.json`;

export async function getSentHistory(galleryId: string, selection: string): Promise<SentVersion[]> {
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: sentKey(galleryId, selection) }));
    const text = await res.Body?.transformToString();
    const v = text ? (JSON.parse(text) as SentVersion[]) : [];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export async function addSentVersion(galleryId: string, selection: string, v: SentVersion) {
  const list = await getSentHistory(galleryId, selection);
  const last = list[list.length - 1];
  // ta sama lista wysłana drugi raz – tylko aktualizujemy datę i notatkę
  if (last && last.photos.length === v.photos.length && last.photos.every((p, i) => p === v.photos[i])) list[list.length - 1] = v;
  else list.push(v);
  await r2.send(
    new PutObjectCommand({ Bucket: BUCKET, Key: sentKey(galleryId, selection), Body: JSON.stringify(list.slice(-20)), ContentType: "application/json" }),
  );
}

import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";

// Krótki dziennik zdarzeń dla administratora (do „głośnego panelu”, który czyta je na głos).
// Ostatnie 60 zdarzeń w prywatnym R2. Nigdy nie rzuca błędem.
const KEY = "system/admin-feed.json";
export type FeedEvent = { id: string; at: string; title: string; body: string };

export async function readAdminFeed(): Promise<FeedEvent[]> {
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: KEY }));
    const list = JSON.parse((await res.Body?.transformToString()) ?? "[]");
    return Array.isArray(list) ? (list as FeedEvent[]) : [];
  } catch {
    return [];
  }
}

export async function logAdminEvent(title: string, body: string) {
  try {
    const list = await readAdminFeed();
    const at = new Date().toISOString();
    list.push({ id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, at, title: title.slice(0, 200), body: body.slice(0, 400) });
    await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: KEY, Body: JSON.stringify(list.slice(-60)), ContentType: "application/json" }));
  } catch {
    /* dziennik jest pomocniczy */
  }
}

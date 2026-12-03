import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";

// Opinie fotografów o Lenslie Studio („czego brakuje?”) – zespół je czyta i rozwija Studio
export type Feedback = { uid: string; email: string; text: string; at: string };
const ALL = "studio/feedback.json";
const flagKey = (uid: string) => `profiles/${uid}/studio-feedback.json`;

async function get<T>(Key: string, def: T): Promise<T> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key }));
    return JSON.parse((await r.Body?.transformToString()) ?? "null") ?? def;
  } catch {
    return def;
  }
}
const put = (Key: string, v: unknown) => r2.send(new PutObjectCommand({ Bucket: BUCKET, Key, Body: JSON.stringify(v), ContentType: "application/json" }));

export const listFeedback = () => get<Feedback[]>(ALL, []);
export const feedbackFlag = (uid: string) => get<{ hidden?: boolean; sent?: number }>(flagKey(uid), {});

export async function hideFeedbackCard(uid: string) {
  const f = await feedbackFlag(uid);
  await put(flagKey(uid), { ...f, hidden: true });
}

export async function addFeedback(uid: string, email: string, text: string) {
  const list = await listFeedback();
  list.unshift({ uid, email, text: text.slice(0, 3000), at: new Date().toISOString() });
  await put(ALL, list.slice(0, 1000));
  const f = await feedbackFlag(uid);
  await put(flagKey(uid), { ...f, hidden: true, sent: (f.sent ?? 0) + 1 });
}

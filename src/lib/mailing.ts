import { randomBytes } from "crypto";
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { sendEmail } from "@/lib/email";
import { consentingUsers, marketingHtml, unsubUrl } from "@/lib/marketing";

// Mailing do fotografów: od razu albo zaplanowany (wysyła go cron co 10 minut)
export type Mailing = {
  id: string;
  by: string; // e-mail administratora
  audience: "pl" | "en" | "all";
  everyone: boolean; // wszystkie konta (administrator potwierdził zgody) albo tylko ze zgodą w Lenslie
  subject: string;
  title: string;
  body: string;
  image?: string;
  button?: { label: string; url: string };
  sendAt: string; // ISO
  status: "scheduled" | "sending" | "sent" | "cancelled";
  createdAt: string;
  result?: { recipients: number; sent: number; failed: number; at: string };
};

const key = (id: string) => `system/mailings/scheduled/${id}.json`;
export const newMailingId = () => `m-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;

export async function saveMailing(m: Mailing) {
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key(m.id), Body: JSON.stringify(m), ContentType: "application/json" }));
}
export async function getMailing(id: string): Promise<Mailing | null> {
  if (!/^m-[a-z0-9]+-[a-f0-9]{6}$/.test(id)) return null;
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key(id) }));
    return JSON.parse((await res.Body?.transformToString()) ?? "null");
  } catch {
    return null;
  }
}
export async function listMailings(): Promise<Mailing[]> {
  const res = await r2.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: "system/mailings/scheduled/", MaxKeys: 500 }));
  const all = await Promise.all((res.Contents ?? []).map((o) => getMailing(o.Key!.slice("system/mailings/scheduled/".length, -5))));
  return all.filter((m): m is Mailing => Boolean(m)).sort((a, b) => b.sendAt.localeCompare(a.sendAt));
}

// Jeden mail dla odbiorcy (własny link „wypisz się”)
export function mailFor(m: Pick<Mailing, "title" | "body" | "image" | "button" | "audience" | "everyone">, uid: string) {
  const unsub = unsubUrl(uid);
  return {
    html: marketingHtml({ title: m.title, body: m.body, image: m.image, button: m.button, lang: m.audience === "en" ? "en" : "pl", unsub, service: m.everyone }),
    headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

export async function runMailing(m: Mailing) {
  const list = await consentingUsers(m.audience, m.everyone);
  let sent = 0;
  let failed = 0;
  for (const u of list) {
    const one = mailFor(m, u.id);
    if (await sendEmail({ to: u.email, subject: m.subject, html: one.html, headers: one.headers })) sent++;
    else failed++;
    await new Promise((r) => setTimeout(r, 550)); // limit Resend: ok. 2 maile na sekundę
  }
  m.status = "sent";
  m.result = { recipients: list.length, sent, failed, at: new Date().toISOString() };
  await saveMailing(m);
  return m.result;
}

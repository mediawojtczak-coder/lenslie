import { NextResponse } from "next/server";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { getUser } from "@/lib/supabase/server";
import { adminClient, isAdminEmail } from "@/lib/supabase/admin";
import { inbox } from "@/lib/inbox";
import { getUserPush } from "@/lib/user-push";
import { studioAllowed } from "@/lib/studio";

export const runtime = "nodejs";
export const maxDuration = 60;

const LOG = "admin/broadcasts.json";
type Broadcast = { at: string; title: string; text: string; url: string; target: string; people: number; phones: number };

// Panel administratora: własna wiadomość do fotografów – dzwoneczek w panelu + push na telefon (u tych, którzy włączyli powiadomienia)
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const f = await req.formData().catch(() => null);
  const back = (q: string) => NextResponse.redirect(new URL(`/admin?wiadomosc=${encodeURIComponent(q)}#wiadomosc`, req.url), 303);
  const title = String(f?.get("title") ?? "").trim().slice(0, 120);
  const text = String(f?.get("text") ?? "").trim().slice(0, 300);
  let url = String(f?.get("url") ?? "").trim().slice(0, 300);
  const target = String(f?.get("target") ?? "");
  if (!title) return back("brak-tytulu");
  if (url && !url.startsWith("/")) url = url.replace(/^https?:\/\/(www\.)?lenslie\.com/i, "") || "/panel";
  if (url && !url.startsWith("/")) return back("zly-link");

  const db = adminClient();
  if (!db) return back("baza");
  const users: { id: string; email?: string; app_metadata?: Record<string, unknown> }[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    const list = data?.users ?? [];
    users.push(...list);
    if (list.length < 1000) break;
  }
  let to = users.filter((u) => u.email && !isAdminEmail(u.email));
  if (target === "studio") to = to.filter((u) => studioAllowed(u));
  else if (target === "emails") {
    const want = String(f?.get("emails") ?? "")
      .toLowerCase()
      .split(/[\s,;]+/)
      .filter(Boolean);
    to = to.filter((u) => want.includes((u.email ?? "").toLowerCase()));
  } else if (target === "me") to = users.filter((u) => u.id === user.id);
  else if (target !== "all") return back("odbiorcy");
  if (!to.length) return back("nikt");

  let phones = 0;
  for (const u of to) {
    if ((await getUserPush(u.id).catch(() => ({ subs: [] as unknown[] }))).subs.length) phones++;
    await inbox(u.id, { kind: "info", title, text: text || undefined, url: url || undefined });
  }
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: LOG })).catch(() => null);
    const log = (r ? JSON.parse((await r.Body?.transformToString()) ?? "[]") : []) as Broadcast[];
    log.unshift({ at: new Date().toISOString(), title, text, url, target: target === "emails" ? `wybrani (${to.length})` : target === "studio" ? "Studio" : target === "me" ? "test (ja)" : "wszyscy", people: to.length, phones });
    await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: LOG, Body: JSON.stringify(log.slice(0, 50)), ContentType: "application/json" }));
  } catch {
    /* historia nie jest krytyczna */
  }
  return back(`ok-${to.length}-${phones}`);
}

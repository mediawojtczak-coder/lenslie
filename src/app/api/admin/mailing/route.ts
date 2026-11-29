import { NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { r2, BUCKET } from "@/lib/r2";
import { sendEmail } from "@/lib/email";
import { consentingUsers, marketingHtml, unsubUrl } from "@/lib/marketing";

export const runtime = "nodejs";
export const maxDuration = 300;

type Audience = "pl" | "en" | "all";
const aud = (v: unknown): Audience => (v === "en" || v === "all" ? v : "pl");

async function admin() {
  const { user } = await getUser();
  return user && isAdminEmail(user.email) ? user : null;
}

// Liczba odbiorców ze zgodą na nowości (PL / EN / wszyscy)
export async function GET() {
  if (!(await admin())) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const all = await consentingUsers("all");
  return NextResponse.json({ pl: all.filter((u) => u.lang === "pl").length, en: all.filter((u) => u.lang === "en").length, all: all.length });
}

// Wysyłka maila z nowościami: test do siebie albo do wszystkich ze zgodą (każdy dostaje własny link „wypisz się”)
export async function POST(req: Request) {
  const me = await admin();
  if (!me) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const subject = String(b.subject ?? "").trim().slice(0, 150);
  const title = String(b.title ?? "").trim().slice(0, 150) || subject;
  const body = String(b.body ?? "").trim().slice(0, 6000);
  const image = String(b.image ?? "").trim();
  const btnLabel = String(b.buttonLabel ?? "").trim().slice(0, 60);
  const btnUrl = String(b.buttonUrl ?? "").trim();
  if (!subject || !body) return NextResponse.json({ error: "Wpisz temat i treść." }, { status: 400 });
  if (image && !/^https:\/\//.test(image)) return NextResponse.json({ error: "Adres obrazka musi zaczynać się od https://" }, { status: 400 });
  if (btnLabel && !/^https:\/\//.test(btnUrl)) return NextResponse.json({ error: "Adres przycisku musi zaczynać się od https://" }, { status: 400 });
  const audience = aud(b.audience);
  const lang = audience === "en" ? "en" : "pl";
  const one = (uid: string) => {
    const unsub = unsubUrl(uid);
    return {
      html: marketingHtml({ title, body, image: image || undefined, button: btnLabel ? { label: btnLabel, url: btnUrl } : undefined, lang, unsub }),
      headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    };
  };

  if (b.mode === "test") {
    const m = one(me.id);
    const ok = await sendEmail({ to: me.email!, subject: `[TEST] ${subject}`, html: m.html, headers: m.headers });
    return NextResponse.json({ ok, sent: ok ? 1 : 0 });
  }
  if (b.mode !== "send") return NextResponse.json({ error: "Nieprawidłowe dane." }, { status: 400 });

  const list = await consentingUsers(audience);
  let sent = 0;
  const failed: string[] = [];
  for (const u of list) {
    const m = one(u.id);
    const ok = await sendEmail({ to: u.email, subject, html: m.html, headers: m.headers });
    if (ok) sent++;
    else failed.push(u.email);
    await new Promise((r) => setTimeout(r, 550)); // limit Resend: ok. 2 maile na sekundę
  }
  const at = new Date().toISOString();
  await r2
    .send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: `system/mailings/${at}.json`,
        Body: JSON.stringify({ at, by: me.email, audience, subject, title, body, image, btnLabel, btnUrl, recipients: list.length, sent, failed: failed.length }),
        ContentType: "application/json",
      }),
    )
    .catch(() => undefined);
  return NextResponse.json({ ok: true, sent, total: list.length, failed: failed.length });
}

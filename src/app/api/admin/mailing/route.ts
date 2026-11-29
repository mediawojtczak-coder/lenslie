import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { consentingUsers } from "@/lib/marketing";
import { getMailing, listMailings, mailFor, newMailingId, runMailing, saveMailing, type Mailing } from "@/lib/mailing";

export const runtime = "nodejs";
export const maxDuration = 300;

type Audience = "pl" | "en" | "all";
const aud = (v: unknown): Audience => (v === "en" || v === "all" ? v : "pl");

async function admin() {
  const { user } = await getUser();
  return user && isAdminEmail(user.email) ? user : null;
}

// Liczba odbiorców (ze zgodą / wszystkie konta) i lista zaplanowanych wysyłek
export async function GET() {
  if (!(await admin())) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const [c, e, list] = await Promise.all([consentingUsers("all"), consentingUsers("all", true), listMailings().catch(() => [])]);
  const n = (l: typeof c, lang?: "pl" | "en") => (lang ? l.filter((u) => u.lang === lang).length : l.length);
  return NextResponse.json({
    consent: { pl: n(c, "pl"), en: n(c, "en"), all: n(c) },
    everyone: { pl: n(e, "pl"), en: n(e, "en"), all: n(e) },
    mailings: list.slice(0, 30).map((m) => ({ id: m.id, subject: m.subject, sendAt: m.sendAt, status: m.status, audience: m.audience, everyone: m.everyone, result: m.result ?? null })),
  });
}

// test do siebie · wysyłka teraz · zaplanowanie na dzień i godzinę · anulowanie zaplanowanej
export async function POST(req: Request) {
  const me = await admin();
  if (!me) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  if (b.mode === "cancel") {
    const m = await getMailing(String(b.id ?? ""));
    if (!m || m.status !== "scheduled") return NextResponse.json({ error: "Nie można anulować tej wysyłki." }, { status: 400 });
    m.status = "cancelled";
    await saveMailing(m);
    return NextResponse.json({ ok: true });
  }

  const subject = String(b.subject ?? "").trim().slice(0, 150);
  const title = String(b.title ?? "").trim().slice(0, 150) || subject;
  const body = String(b.body ?? "").trim().slice(0, 6000);
  const image = String(b.image ?? "").trim();
  const btnLabel = String(b.buttonLabel ?? "").trim().slice(0, 60);
  const btnUrl = String(b.buttonUrl ?? "").trim();
  if (!subject || !body) return NextResponse.json({ error: "Wpisz temat i treść." }, { status: 400 });
  if (image && !/^https:\/\//.test(image)) return NextResponse.json({ error: "Adres obrazka musi zaczynać się od https://" }, { status: 400 });
  if (btnLabel && !/^https:\/\//.test(btnUrl)) return NextResponse.json({ error: "Adres przycisku musi zaczynać się od https://" }, { status: 400 });
  const everyone = b.scope === "everyone";
  if (everyone && b.serviceOk !== true) return NextResponse.json({ error: "Zaznacz potwierdzenie zgód odbiorców." }, { status: 400 });

  const m: Mailing = {
    id: newMailingId(),
    by: me.email ?? "",
    audience: aud(b.audience),
    everyone,
    subject,
    title,
    body,
    image: image || undefined,
    button: btnLabel ? { label: btnLabel, url: btnUrl } : undefined,
    sendAt: new Date().toISOString(),
    status: "scheduled",
    createdAt: new Date().toISOString(),
  };

  if (b.mode === "test") {
    const one = mailFor(m, me.id);
    const ok = await sendEmail({ to: me.email!, subject: `[TEST] ${subject}`, html: one.html, headers: one.headers });
    return NextResponse.json({ ok, sent: ok ? 1 : 0 });
  }
  if (b.mode === "schedule") {
    const at = new Date(String(b.sendAt ?? ""));
    if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60_000) return NextResponse.json({ error: "Wybierz dzień i godzinę w przyszłości." }, { status: 400 });
    if (at.getTime() > Date.now() + 90 * 864e5) return NextResponse.json({ error: "Wysyłkę można zaplanować najwyżej 90 dni naprzód." }, { status: 400 });
    m.sendAt = at.toISOString();
    await saveMailing(m);
    return NextResponse.json({ ok: true, scheduled: m.sendAt });
  }
  if (b.mode !== "send") return NextResponse.json({ error: "Nieprawidłowe dane." }, { status: 400 });
  m.status = "sending";
  await saveMailing(m);
  const r = await runMailing(m);
  return NextResponse.json({ ok: true, sent: r.sent, total: r.recipients, failed: r.failed });
}

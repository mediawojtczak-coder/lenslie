import { NextResponse } from "next/server";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getUser } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/owner";
import { r2, BUCKET } from "@/lib/r2";
import { getMeta } from "@/lib/galleries";
import { getGalleryBrand } from "@/lib/profiles";
import { sendEmail, siteUrl } from "@/lib/email";

export const runtime = "nodejs";

const LIMIT_PER_DAY = 30; // zabezpieczenie przed wysyłaniem spamu z konta fotografa
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Udostępnianie galerii: Lenslie wysyła klientowi maila z linkiem (wcześniej tylko program pocztowy fotografa)
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await requireOwner(id);
  if (denied) return denied;
  const { user } = await getUser();
  const b = (await req.json().catch(() => ({}))) as { to?: unknown; subject?: unknown; body?: unknown; link?: unknown };
  const en = (await getMeta(id).catch(() => null))?.lang === "en";
  const L = (pl: string, e: string) => (en ? e : pl);

  const to = String(b.to ?? "")
    .split(/[,;\s]+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  if (!to.length || to.length > 5 || to.some((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x)))
    return NextResponse.json({ error: L("Wpisz poprawny adres e-mail klienta (najwyżej 5, po przecinku).", "Enter a valid client email (up to 5, comma-separated).") }, { status: 400 });
  const body = String(b.body ?? "").trim().slice(0, 4000);
  const subject = String(b.subject ?? "").trim().slice(0, 150);
  const link = String(b.link ?? "");
  if (!body || !subject) return NextResponse.json({ error: L("Wpisz treść wiadomości.", "Write the message.") }, { status: 400 });
  const linkOk = /^https:\/\//.test(link) && link.includes(id);

  // dzienny limit wysyłek na galerię
  const day = new Date().toISOString().slice(0, 10);
  const key = `system/share-mail/${id}.json`;
  let st = { day, n: 0 };
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    const v = JSON.parse((await r.Body?.transformToString()) ?? "{}");
    if (v.day === day) st = v;
  } catch {
    /* pierwszy raz */
  }
  if (st.n + to.length > LIMIT_PER_DAY) return NextResponse.json({ error: L("Dzisiejszy limit wysyłek z tej galerii został wykorzystany.", "Today's sending limit for this gallery has been reached.") }, { status: 429 });

  const brand = await getGalleryBrand(id).catch(() => ({ studioName: null as string | null }));
  const studio = brand.studioName?.trim() || "";
  const linkify = (s: string) => esc(s).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#3b3633">${u}</a>`);
  const paras = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const html = `<!doctype html><html lang="${en ? "en" : "pl"}"><body style="margin:0;background:#f8f4f1;font-family:Helvetica,Arial,sans-serif;color:#3b3633">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
<p style="font-family:Georgia,serif;font-size:22px;letter-spacing:.03em;margin:0 0 24px">${esc(studio || "Lenslie")}</p>
<div style="background:#fff;border-radius:10px;padding:32px 28px">
${paras.map((p) => `<p style="font-size:15px;line-height:1.65;margin:0 0 14px">${linkify(p).replace(/\n/g, "<br>")}</p>`).join("")}
${linkOk ? `<p style="margin:24px 0 4px"><a href="${esc(link)}" style="display:inline-block;background:#3b3633;color:#fff;text-decoration:none;padding:13px 28px;border-radius:999px;font-size:14px">${L("Otwórz galerię", "Open the gallery")}</a></p>` : ""}
</div>
<p style="font-size:12px;line-height:1.6;color:#958c85;margin:20px 0 0">${
    en
      ? `Sent by ${esc(studio || "your photographer")} via <a href="${siteUrl()}/en" style="color:#958c85">Lenslie</a>. Reply to this email to write to your photographer.`
      : `Wiadomość od ${esc(studio || "Twojego fotografa")} wysłana przez <a href="${siteUrl()}" style="color:#958c85">Lenslie</a>. Odpowiedz na tego maila, aby napisać do fotografa.`
  }</p>
</div></body></html>`;

  let sent = 0;
  for (const addr of to) {
    if (await sendEmail({ to: addr, subject, html, replyTo: user?.email ?? undefined, fromName: studio ? `${studio}${en ? " via Lenslie" : " przez Lenslie"}` : null })) sent++;
  }
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: JSON.stringify({ day, n: st.n + sent }), ContentType: "application/json" })).catch(() => undefined);
  if (!sent) return NextResponse.json({ error: L("Nie udało się wysłać maila. Spróbuj za chwilę.", "Could not send the email. Try again shortly.") }, { status: 502 });
  return NextResponse.json({ ok: true, sent });
}

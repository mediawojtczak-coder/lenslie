import { createHmac, timingSafeEqual } from "crypto";
import { adminClient } from "@/lib/supabase/admin";
import { getUserLang } from "@/lib/lang-server";
import { siteUrl } from "@/lib/email";

// Zgoda na maile z nowościami (informacja handlowa – tylko za zgodą). Zapis w user_metadata.marketing = { on, at, source }.
export type Consent = { on: boolean; at: string; source: string };

export async function getConsent(uid: string): Promise<Consent | null> {
  const db = adminClient();
  if (!db) return null;
  const { data } = await db.auth.admin.getUserById(uid);
  return (data?.user?.user_metadata?.marketing as Consent | undefined) ?? null;
}

export async function setConsent(uid: string, on: boolean, source: string) {
  const db = adminClient();
  if (!db) return false;
  const { data } = await db.auth.admin.getUserById(uid);
  if (!data?.user) return false;
  const meta = { ...(data.user.user_metadata ?? {}), marketing: { on, at: new Date().toISOString(), source } satisfies Consent };
  const { error } = await db.auth.admin.updateUserById(uid, { user_metadata: meta });
  return !error;
}

// Link „wypisz się” – podpisany, działa bez logowania
const secret = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.CRON_SECRET ?? "lenslie";
export const unsubToken = (uid: string) => createHmac("sha256", secret()).update(`unsub:${uid}`).digest("hex").slice(0, 32);
export function checkUnsub(uid: string, token: string) {
  const a = Buffer.from(unsubToken(uid));
  const b = Buffer.from(String(token));
  return a.length === b.length && timingSafeEqual(a, b);
}
export const unsubUrl = (uid: string) => `${siteUrl()}/api/nowosci/wypisz?u=${encodeURIComponent(uid)}&t=${unsubToken(uid)}`;

// Odbiorcy z aktywną zgodą i potwierdzonym adresem; język konta: pl / en
export async function consentingUsers(audience: "pl" | "en" | "all", everyone = false) {
  const db = adminClient();
  if (!db) return [];
  const out: { id: string; email: string; lang: "pl" | "en" }[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) break;
    for (const u of data.users) {
      const c = u.user_metadata?.marketing as Consent | undefined;
      // everyone: komunikat o usłudze do wszystkich kont (bez tych, którzy wypisali się linkiem lub w ustawieniach)
      if (!u.email || !u.email_confirmed_at) continue;
      if (everyone ? c?.on === false : !c?.on) continue;
      out.push({ id: u.id, email: u.email, lang: "pl" });
    }
    if (data.users.length < 1000) break;
  }
  const langs = await Promise.all(out.map((u) => getUserLang(u.id).catch(() => "pl" as const)));
  out.forEach((u, i) => (u.lang = langs[i] === "en" ? "en" : "pl"));
  return audience === "all" ? out : out.filter((u) => u.lang === audience);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Mail z nowościami: tytuł, akapity (pusta linia = nowy akapit), opcjonalny obrazek i przycisk, stopka z wypisaniem
export function marketingHtml(o: { title: string; body: string; image?: string; button?: { label: string; url: string }; lang: "pl" | "en"; unsub: string; service?: boolean }) {
  const paras = o.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const why = o.service
    ? o.lang === "en"
      ? `You are receiving this message because you have a Lenslie account – it is about changes to the service. <a href="${esc(o.unsub)}" style="color:#958c85">Don't send me such messages</a>.`
      : `Dostajesz tę wiadomość, bo masz konto w Lenslie – dotyczy zmian w usłudze. <a href="${esc(o.unsub)}" style="color:#958c85">Nie wysyłaj mi takich wiadomości</a>.`
    : o.lang === "en"
      ? `You are receiving this email because news emails are switched on for your Lenslie account. <a href="${esc(o.unsub)}" style="color:#958c85">Unsubscribe</a>.`
      : `Dostajesz tę wiadomość, bo na Twoim koncie Lenslie włączona jest zgoda na informacje o nowościach. <a href="${esc(o.unsub)}" style="color:#958c85">Wypisz się</a> – jednym kliknięciem.`;
  return `<!doctype html><html lang="${o.lang}"><body style="margin:0;background:#f8f4f1;font-family:Helvetica,Arial,sans-serif;color:#3b3633">
<div style="max-width:600px;margin:0 auto;padding:40px 24px">
<p style="font-family:Georgia,serif;font-size:24px;letter-spacing:.04em;margin:0 0 28px"><img src="${siteUrl()}/icon-192.png" alt="" width="30" height="30" style="vertical-align:-6px;margin-right:10px;border-radius:7px">Lenslie</p>
<div style="background:#fff;border-radius:12px;overflow:hidden">
${o.image ? `<img src="${esc(o.image)}" alt="" width="600" style="display:block;width:100%;height:auto">` : ""}
<div style="padding:32px 28px">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:26px;margin:0 0 18px">${esc(o.title)}</h1>
${paras.map((p) => `<p style="font-size:15px;line-height:1.65;margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}
${o.button ? `<p style="margin:26px 0 4px"><a href="${esc(o.button.url)}" style="display:inline-block;background:#3b3633;color:#fff;text-decoration:none;padding:13px 28px;border-radius:999px;font-size:14px">${esc(o.button.label)}</a></p>` : ""}
</div></div>
<p style="font-size:12px;line-height:1.6;color:#958c85;margin:20px 0 0">${why}<br>Lenslie · www.lenslie.com</p>
</div></body></html>`;
}

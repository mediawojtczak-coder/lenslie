// Wersja tekstowa maila (bez niej poczty typu Interia/WP/Onet częściej wrzucają wiadomość do „Ofert”)
export function htmlToText(html: string) {
  return html
    .replace(/<(style|script|head)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => {
      const l = label.replace(/<[^>]+>/g, "").trim();
      return l && !href.startsWith("mailto:") && l !== href ? `${l}: ${href}` : l || href;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|tr|li|table)>/gi, "\n")
    .replace(/<td[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Wysyłka e-maili przez Resend (https://resend.com). Bez klucza RESEND_API_KEY nic nie wysyła i zwraca false.
export async function sendEmail({
  to,
  subject,
  html,
  replyTo,
  fromName,
  headers,
  attachments,
}: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  fromName?: string | null;
  headers?: Record<string, string>;
  attachments?: { filename: string; content: string }[]; // content w base64
}) {
  const key = process.env.RESEND_API_KEY;
  let from = process.env.EMAIL_FROM ?? "Lenslie <powiadomienia@lenslie.com>";
  // nadawca widoczny jako studio fotografa (np. „Studio Aurora przez Lenslie”) – adres zostaje nasz
  const name = fromName?.replace(/[<>"\\\r\n,;]/g, "").trim().slice(0, 80);
  if (name) from = `"${name}" <${from.match(/<([^>]+)>/)?.[1] ?? from}>`;
  if (!key || !to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html, text: htmlToText(html), ...(replyTo ? { reply_to: replyTo } : {}), ...(headers ? { headers } : {}), ...(attachments?.length ? { attachments } : {}) }),
    });
    if (!res.ok) console.error("Resend:", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch {
    return false;
  }
}

export function siteUrl() {
  return (process.env.SITE_URL ?? "https://www.lenslie.com").replace(/\/$/, "");
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Prosty, elegancki szablon wiadomości w stylu Lenslie
export function emailLayout(title: string, paragraphs: string[], button?: { label: string; url: string }, lang: "pl" | "en" = "pl") {
  return `<!doctype html><html lang="${lang}"><body style="margin:0;background:#f8f4f1;font-family:Helvetica,Arial,sans-serif;color:#3b3633">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
<p style="font-family:Georgia,serif;font-size:24px;letter-spacing:.04em;margin:0 0 28px"><img src="${siteUrl()}/icon-192.png" alt="" width="30" height="30" style="vertical-align:-6px;margin-right:10px;border-radius:7px">Lenslie</p>
<div style="background:#fff;border-radius:10px;padding:32px 28px">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:24px;margin:0 0 18px">${esc(title)}</h1>
${paragraphs.map((p) => `<p style="font-size:15px;line-height:1.6;margin:0 0 14px">${esc(p)}</p>`).join("")}
${button ? `<p style="margin:26px 0 4px"><a href="${esc(button.url)}" style="display:inline-block;background:#3b3633;color:#fff;text-decoration:none;padding:12px 26px;border-radius:999px;font-size:14px">${esc(button.label)}</a></p>` : ""}
</div>
<p style="font-size:12px;color:#958c85;margin:20px 0 0">${lang === "en" ? "This message was sent automatically by Lenslie." : "Wiadomość wysłana automatycznie przez Lenslie."}</p>
</div></body></html>`;
}

// Powiadomienie administratorów (adresy z ADMIN_EMAILS)
// Zdarzenia, które dodatkowo idą jako powiadomienie push na telefon administratora
const PUSH_SUBJECT = /^(Nowy fotograf|Zakup z salda|Zakup domeny|Przedłużenie domeny|Pierwsza galeria gratis|Faktury do wystawienia|Nowy fotograf w Studio|Opinia o Studio)/;

export async function notifyAdmins(subject: string, title: string, lines: string[]) {
  if (PUSH_SUBJECT.test(subject)) {
    const { pushAdmins } = await import("@/lib/admin-push");
    const inv = subject.startsWith("Faktury do wystawienia");
    const st = subject.startsWith("Nowy fotograf w Studio") || subject.startsWith("Opinia o Studio");
    await pushAdmins(`${inv ? "🧾" : st ? "🗂️" : subject.startsWith("Nowy fotograf") ? "👤" : /galeri/i.test(subject) ? "🖼️" : "💰"} ${title}`, subject, inv ? "/admin#faktury" : st ? "/admin#studio-beta" : subject.startsWith("Nowy fotograf") ? "/admin#fotografowie" : "/admin#platnosci");
  }
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  for (const to of admins) {
    await sendEmail({
      to,
      subject,
      html: emailLayout(title, lines, { label: "Panel administratora", url: `${siteUrl()}/admin${subject.startsWith("Faktury do wystawienia") ? "#faktury" : "#platnosci"}` }),
    }).catch(() => undefined);
  }
}

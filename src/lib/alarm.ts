import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";

// Alarmy o błędach: push na telefon administratora + e-mail (ADMIN_EMAILS).
// Ten sam błąd najwyżej raz na 30 minut, łącznie najwyżej 40 alarmów na dobę – żeby nie zasypać telefonu.
const KEY = "system/alarmy.json";
type State = { day: string; n: number; last: Record<string, number> };

async function load(): Promise<State> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: KEY }));
    return JSON.parse((await r.Body?.transformToString()) ?? "null") ?? { day: "", n: 0, last: {} };
  } catch {
    return { day: "", n: 0, last: {} };
  }
}

export async function alarm(source: string, where: string, err: unknown, extra?: string) {
  try {
    const e = err as { message?: string; stack?: string; digest?: string };
    const msg = String(e?.message ?? err ?? "nieznany błąd").slice(0, 400);
    if (/^NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR)/.test(e?.digest ?? msg)) return;   // przekierowania i 404 to nie błędy
    const sig = `${source}|${where.replace(/[0-9a-f]{8,}|\d+/gi, "#")}|${msg.replace(/[0-9a-f]{8,}|\d+/gi, "#").slice(0, 120)}`;
    const now = Date.now(), day = new Date(now + 3600e3).toISOString().slice(0, 10);
    const st = await load();
    if (st.day !== day) { st.day = day; st.n = 0; }
    for (const k of Object.keys(st.last)) if (now - st.last[k] > 864e5) delete st.last[k];
    if (st.last[sig] && now - st.last[sig] < 30 * 60e3) return;
    if (st.n >= 40) return;
    st.last[sig] = now; st.n += 1;
    await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: KEY, Body: JSON.stringify(st), ContentType: "application/json" })).catch(() => undefined);

    const { pushAdmins } = await import("@/lib/admin-push");
    await pushAdmins(`⚠️ Błąd: ${source}`, `${where} – ${msg}`.slice(0, 180), "/admin");
    const { sendEmail, emailLayout } = await import("@/lib/email");
    const when = new Date(now).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw" });
    const stack = String(e?.stack ?? "").split("\n").slice(0, 6).join("<br>").replace(/[<>](?!br>)/g, "");
    const lines = [`<b>Gdzie:</b> ${source} · ${where.replace(/</g, "&lt;")}`, `<b>Kiedy:</b> ${when}`, `<b>Błąd:</b> ${msg.replace(/</g, "&lt;")}`];
    if (extra) lines.push(`<b>Szczegóły:</b> ${extra.replace(/</g, "&lt;").slice(0, 400)}`);
    if (stack) lines.push(`<span style="font-size:12px;color:#888">${stack}</span>`);
    lines.push("Ten sam błąd przyjdzie ponownie najwcześniej za 30 minut.");
    const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    for (const to of admins) await sendEmail({ to, subject: `⚠️ Błąd: ${source} – ${where}`.slice(0, 140), html: emailLayout("Alarm o błędzie", lines) }).catch(() => undefined);
  } catch (e) {
    console.error("alarm", e);
  }
}

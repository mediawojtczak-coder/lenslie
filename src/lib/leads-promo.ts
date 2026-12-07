import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { adminClient, isAdminEmail } from "@/lib/supabase/admin";
import { STUDIO_BETA } from "@/lib/studio";
import { getSeats } from "@/lib/studio-seats";
import { getPro } from "@/lib/leads";
import { inbox } from "@/lib/inbox";
import { sendEmail, siteUrl } from "@/lib/email";

// Ogłoszenie Poleceń dla fotografów ze Studio: baner w panelu (do zamknięcia) + jednorazowy push i mail
const closedKey = (uid: string) => `profiles/${uid}/leads-promo.json`;
const SENT = "leads/announce.json";

async function getJson<T>(key: string): Promise<T | null> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    return JSON.parse((await r.Body?.transformToString()) ?? "null") as T;
  } catch {
    return null;
  }
}
const putJson = (key: string, v: unknown) => r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: JSON.stringify(v), ContentType: "application/json" }));

export async function promoClosed(uid: string) {
  return Boolean(await getJson<{ at: string }>(closedKey(uid)));
}
export const closePromo = (uid: string) => putJson(closedKey(uid), { at: new Date().toISOString() });

// Baner widzi fotograf ze Studio, który nie włączył Poleceń i nie zamknął banera
export async function showLeadsPromo(uid: string) {
  const [pro, closed] = await Promise.all([getPro(uid), promoClosed(uid)]);
  return !pro?.enabled && !closed;
}

export type AnnounceState = { sentAt?: string; uids: string[] };
export const getAnnounce = async () => (await getJson<AnnounceState>(SENT)) ?? { uids: [] };

// Odbiorcy: konta ze Studio (miejsca w becie + testerzy), bez administratora, bez tych, co już włączyli Polecenia albo dostali ogłoszenie
export async function announceRecipients() {
  const [seats, sent] = await Promise.all([getSeats(), getAnnounce()]);
  const list = new Map<string, string>();
  for (const s of seats.seats) list.set(s.uid, s.email);
  const db = adminClient();
  if (db) {
    const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
    for (const u of data?.users ?? []) if (u.email && STUDIO_BETA.includes(u.email.toLowerCase())) list.set(u.id, u.email);
  }
  const cand = [...list].filter(([uid, email]) => !isAdminEmail(email) && !sent.uids.includes(uid));
  const pros = await Promise.all(cand.map(([uid]) => getPro(uid).catch(() => null)));
  return cand.filter((_, i) => !pros[i]?.enabled).map(([uid, email]) => ({ uid, email }));
}

function mailHtml() {
  const url = `${siteUrl()}/panel/studio/polecenia`;
  const li = (b: string, t: string) => `<li style="margin:0 0 8px"><strong>${b}</strong> ${t}</li>`;
  return `<!doctype html><html lang="pl"><body style="margin:0;background:#f8f4f1;font-family:Helvetica,Arial,sans-serif;color:#3b3633">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
<p style="font-family:Georgia,serif;font-size:24px;letter-spacing:.04em;margin:0 0 28px"><img src="${siteUrl()}/icon-192.png" alt="" width="30" height="30" style="vertical-align:-6px;margin-right:10px;border-radius:7px">Lenslie</p>
<div style="background:#fff;border-radius:10px;padding:32px 28px">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:24px;margin:0 0 18px">Zajęty termin to nie stracony klient</h1>
<p style="font-size:15px;line-height:1.6;margin:0 0 14px">Cześć! W Lenslie Studio właśnie ruszyły <strong>Polecenia</strong> – miejsce, w którym fotografowie przekazują sobie klientów na zajęte terminy.</p>
<ul style="font-size:15px;line-height:1.6;margin:0 0 14px;padding-left:20px">
${li("Masz wolny dzień?", "Dostaniesz powiadomienie, gdy ktoś szuka fotografa na ten termin w Twojej okolicy.")}
${li("Masz zajęty termin?", "Wyślij klientowi swój link – gdy podpisze umowę z innym fotografem, dostajesz 200 zł.")}
<li style="margin:0 0 8px">Rozmawiasz z klientem na czacie, a <strong>250 zł płacisz tylko po podpisaniu umowy.</strong></li>
</ul>
<p style="margin:26px 0 4px"><a href="${url}" style="display:inline-block;background:#3b3633;color:#fff;text-decoration:none;padding:12px 26px;border-radius:999px;font-size:14px">Włącz Polecenia</a></p>
</div>
<p style="font-size:12px;color:#958c85;margin:20px 0 0">Wiadomość wysłana automatycznie przez Lenslie do fotografów korzystających z Lenslie Studio.</p>
</div></body></html>`;
}

// Jednorazowa wysyłka (push + dzwoneczek + mail); każdy dostaje ją najwyżej raz
export async function sendAnnouncement() {
  const to = await announceRecipients();
  const st = await getAnnounce();
  let mails = 0;
  for (const r of to) {
    await inbox(r.uid, { kind: "lead", title: "✦ Nowość: Polecenia", text: "Klienci na Twoje wolne dni od innych fotografów. Włącz w minutę – płacisz tylko za podpisaną umowę.", url: "/panel/studio/polecenia" });
    if (await sendEmail({ to: r.email, subject: "Nowość w Lenslie Studio: klienci na Twoje wolne dni", html: mailHtml() }).catch(() => false)) mails++;
    st.uids.push(r.uid);
    await new Promise((res) => setTimeout(res, 250)); // Resend: bez przekraczania limitu na sekundę
  }
  st.sentAt = new Date().toISOString();
  await putJson(SENT, st);
  return { people: to.length, mails };
}

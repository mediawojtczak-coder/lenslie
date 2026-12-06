import webpush from "web-push";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { vapidKeys, type PushSub } from "@/lib/admin-push";
import type { InboxKind } from "@/lib/inbox";

// Powiadomienia push dla fotografów: wszystko, co trafia do dzwoneczka, przychodzi też na telefon.
// Urządzenia i wybrane rodzaje powiadomień leżą w R2: profiles/{uid}/push.json
export type UserPush = { subs: PushSub[]; off: InboxKind[]; nudged?: boolean };
const key = (uid: string) => `profiles/${uid}/push.json`;

export const PUSH_KINDS: { kind: InboxKind; pl: string; en: string }[] = [
  { kind: "selection", pl: "Wybór zdjęć przez klienta", en: "Client photo picks" },
  { kind: "payment", pl: "Wpłaty", en: "Payments" },
  { kind: "order", pl: "Zamówienia i sprzedaż zdjęć", en: "Orders and photo sales" },
  { kind: "album", pl: "Akceptacje i uwagi do albumów", en: "Album approvals and comments" },
  { kind: "contract", pl: "Podpisane umowy", en: "Signed contracts" },
  { kind: "survey", pl: "Ankiety od par", en: "Couple questionnaires" },
  { kind: "booking", pl: "Rezerwacje terminów", en: "Bookings" },
  { kind: "voucher", pl: "Bony podarunkowe", en: "Gift vouchers" },
  { kind: "prints", pl: "Odbitki", en: "Prints" },
  { kind: "gallery", pl: "Galerie (wygasanie, zdjęcia gości)", en: "Galleries (expiry, guest photos)" },
  { kind: "lead", pl: "Polecenia – nowi klienci i wiadomości", en: "Referrals – new clients and messages" },
  { kind: "info", pl: "Inne ważne informacje", en: "Other important updates" },
];

export async function getUserPush(uid: string): Promise<UserPush> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key(uid) }));
    const v = JSON.parse((await r.Body?.transformToString()) ?? "{}") as Partial<UserPush>;
    return { subs: Array.isArray(v.subs) ? v.subs : [], off: Array.isArray(v.off) ? v.off : [], nudged: Boolean(v.nudged) };
  } catch {
    return { subs: [], off: [] };
  }
}
const saveUserPush = (uid: string, v: UserPush) =>
  r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key(uid), Body: JSON.stringify(v), ContentType: "application/json" }));

export async function addUserSub(uid: string, sub: PushSub) {
  const v = await getUserPush(uid);
  v.subs = [...v.subs.filter((x) => x.endpoint !== sub.endpoint), { ...sub, added: new Date().toISOString() }].slice(-10);
  v.nudged = true;
  await saveUserPush(uid, v);
}
export async function removeUserSub(uid: string, endpoint: string) {
  const v = await getUserPush(uid);
  v.subs = v.subs.filter((x) => x.endpoint !== endpoint);
  await saveUserPush(uid, v);
}
// pasek „Nowość – powiadomienia” zamknięty albo funkcja włączona
export async function setUserPushNudged(uid: string) {
  const v = await getUserPush(uid);
  if (v.nudged) return;
  v.nudged = true;
  await saveUserPush(uid, v);
}
export async function setUserPushOff(uid: string, off: InboxKind[]) {
  const v = await getUserPush(uid);
  v.off = off.filter((k) => PUSH_KINDS.some((p) => p.kind === k));
  await saveUserPush(uid, v);
}

// Wysyła na wszystkie urządzenia fotografa. Nigdy nie rzuca błędem.
export async function pushUser(uid: string, n: { kind: InboxKind; title: string; text?: string; url?: string }, force = false) {
  try {
    const v = await getUserPush(uid);
    if (!v.subs.length || (!force && v.off.includes(n.kind))) return;
    const keys = await vapidKeys();
    const payload = JSON.stringify({ title: n.title.slice(0, 120), body: (n.text ?? "").slice(0, 240), url: n.url || "/panel", tag: `${n.kind}-${n.url ?? ""}` });
    const dead: string[] = [];
    await Promise.all(
      v.subs.map((sub) =>
        webpush
          .sendNotification(sub, payload, {
            vapidDetails: { subject: "https://www.lenslie.com", publicKey: keys.publicKey, privateKey: keys.privateKey },
            TTL: 24 * 3600,
            urgency: "high",
          })
          .catch((e: { statusCode?: number }) => {
            if (e?.statusCode === 404 || e?.statusCode === 410) dead.push(sub.endpoint);
          }),
      ),
    );
    if (dead.length) {
      v.subs = v.subs.filter((x) => !dead.includes(x.endpoint));
      await saveUserPush(uid, v);
    }
  } catch {
    /* ciche */
  }
}

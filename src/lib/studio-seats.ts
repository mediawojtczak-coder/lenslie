import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { adminClient } from "@/lib/supabase/admin";
import { STUDIO_BETA } from "@/lib/studio";

// Darmowe Lenslie Studio w wersji beta – ograniczona liczba miejsc.
// Lista miejsc i oczekujących: R2 studio/beta-seats.json; dostęp zapisany też w app_metadata konta (studio = "beta").
export const STUDIO_SEATS = 100;
export type Seat = { uid: string; email: string; at: string; warnedAt?: string };
type Store = { seats: Seat[]; waitlist: Seat[] };
const KEY = "studio/beta-seats.json";

export async function getSeats(): Promise<Store> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: KEY }));
    const v = JSON.parse((await r.Body?.transformToString()) ?? "{}") as Partial<Store>;
    return { seats: v.seats ?? [], waitlist: v.waitlist ?? [] };
  } catch {
    return { seats: [], waitlist: [] };
  }
}
const save = (s: Store) => r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: KEY, Body: JSON.stringify(s), ContentType: "application/json" }));

// Konta z dostępem „z urzędu” (administrator i testerzy) też zajmują miejsca z puli
export function reservedEmails() {
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return [...new Set([...admins, ...STUDIO_BETA.map((e) => e.toLowerCase())])];
}
export function usedSeats(s: Store) {
  const claimed = new Set(s.seats.map((x) => x.email.toLowerCase()));
  return s.seats.length + reservedEmails().filter((e) => !claimed.has(e)).length;
}

export async function seatsLeft() {
  return Math.max(0, STUDIO_SEATS - usedSeats(await getSeats()));
}

// Zajęcie miejsca: „ok” | „full” (zapis na listę oczekujących) | „already”
export async function claimSeat(uid: string, email: string): Promise<"ok" | "full" | "already"> {
  const s = await getSeats();
  if (s.seats.some((x) => x.uid === uid)) return "already";
  const at = new Date().toISOString();
  if (usedSeats(s) >= STUDIO_SEATS) {
    if (!s.waitlist.some((x) => x.uid === uid)) s.waitlist.push({ uid, email, at });
    await save(s);
    return "full";
  }
  await setStudioFlag(uid, true);
  s.seats.push({ uid, email, at });
  s.waitlist = s.waitlist.filter((x) => x.uid !== uid);
  await save(s);
  return "ok";
}

// Usunięte konto: miejsce w becie i wpis na liście oczekujących wracają do puli
export async function releaseSeat(uid: string) {
  const s = await getSeats();
  const before = s.seats.length + s.waitlist.length;
  s.seats = s.seats.filter((x) => x.uid !== uid);
  s.waitlist = s.waitlist.filter((x) => x.uid !== uid);
  if (s.seats.length + s.waitlist.length !== before) await save(s);
}

export async function onWaitlist(uid: string) {
  return (await getSeats()).waitlist.some((x) => x.uid === uid);
}

// Dostęp do Studio zapisany w app_metadata konta
async function setStudioFlag(uid: string, on: boolean) {
  const sb = adminClient();
  if (!sb) throw new Error("no admin client");
  const { data } = await sb.auth.admin.getUserById(uid);
  if (!data.user) return false;
  const meta = { ...(data.user.app_metadata ?? {}) } as Record<string, unknown>;
  if (on) meta.studio = "beta";
  else delete meta.studio;
  await sb.auth.admin.updateUserById(uid, { app_metadata: meta });
  return true;
}

// Nieużywane miejsca wracają do puli: kto po 30 dniach od zajęcia miejsca nie dodał w Studio żadnego klienta,
// dostaje ostrzeżenie (po 23 dniach), a po 30 dniach miejsce przechodzi na pierwszą osobę z listy oczekujących.
export const SEAT_IDLE_DAYS = 30;
export const SEAT_WARN_DAYS = 23;
const DAY = 86400000;

export async function recycleSeats(dry = false) {
  const { listObjects } = await import("@/lib/photos");
  const { inbox } = await import("@/lib/inbox");
  const { getUserLang } = await import("@/lib/lang-server");
  const { sendEmail, emailLayout, siteUrl, notifyAdmins } = await import("@/lib/email");
  const s = await getSeats();
  const reserved = new Set(reservedEmails());
  const now = Date.now();
  const log = { warned: 0, freed: 0, granted: 0 };
  const freed: Seat[] = [];

  for (const seat of s.seats) {
    if (reserved.has(seat.email.toLowerCase())) continue;
    const age = (now - new Date(seat.at).getTime()) / DAY;
    if (age < SEAT_WARN_DAYS) continue;
    const used = (await listObjects(`studio/${seat.uid}/clients/`).catch(() => [{ key: "?" }])).length > 0;
    if (used) continue;
    const en = (await getUserLang(seat.uid).catch(() => "pl")) === "en";
    if (age >= SEAT_IDLE_DAYS && seat.warnedAt && now - new Date(seat.warnedAt).getTime() >= (SEAT_IDLE_DAYS - SEAT_WARN_DAYS) * DAY - DAY / 2) {
      freed.push(seat);
      if (dry) continue;
      await setStudioFlag(seat.uid, false).catch(() => false);
      await inbox(seat.uid, {
        kind: "info",
        title: en ? "Your Lenslie Studio seat has been released" : "Twoje miejsce w Lenslie Studio zostało zwolnione",
        text: en
          ? `You didn't add any clients in ${SEAT_IDLE_DAYS} days, so the free beta seat went to the next photographer on the waitlist. You can join the waitlist again anytime.`
          : `Przez ${SEAT_IDLE_DAYS} dni w Studio nie pojawił się żaden klient, więc darmowe miejsce przeszło na kolejnego fotografa z listy oczekujących. W każdej chwili możesz zapisać się na listę ponownie.`,
        url: "/panel/studio",
      }).catch(() => undefined);
    } else if (!seat.warnedAt) {
      log.warned++;
      if (dry) continue;
      seat.warnedAt = new Date().toISOString();
      const left = Math.max(SEAT_IDLE_DAYS - SEAT_WARN_DAYS, Math.ceil(SEAT_IDLE_DAYS - age));
      const title = en ? "Your free Studio seat is waiting" : "Twoje darmowe miejsce w Studio czeka";
      const text = en
        ? `You haven't added any clients in Lenslie Studio yet. If Studio stays unused, in ${left} days the seat will go to the next photographer on the waitlist. Adding your first client takes a minute.`
        : `W Lenslie Studio nie ma jeszcze żadnego klienta. Jeśli Studio dalej będzie nieużywane, za ${left} dni miejsce przejdzie na kolejnego fotografa z listy oczekujących. Dodanie pierwszego klienta zajmuje minutę.`;
      await inbox(seat.uid, { kind: "info", title, text, url: "/panel/studio/nowy" }).catch(() => undefined);
      await sendEmail({
        to: seat.email,
        subject: title,
        html: emailLayout(title, [en ? "Hello," : "Dzień dobry,", text], { label: en ? "Add your first client" : "Dodaj pierwszego klienta", url: `${siteUrl()}/panel/studio/nowy` }, en ? "en" : "pl"),
      }).catch(() => false);
    }
  }
  log.freed = freed.length;
  if (dry || !freed.length) {
    if (!dry && log.warned) await save(s);
    return log;
  }

  const gone = new Set(freed.map((x) => x.uid));
  s.seats = s.seats.filter((x) => !gone.has(x.uid));
  // zwolnione miejsca dostają kolejne osoby z listy oczekujących
  const granted: Seat[] = [];
  while (s.waitlist.length && usedSeats(s) < STUDIO_SEATS) {
    const next = s.waitlist.shift()!;
    const ok = await setStudioFlag(next.uid, true).catch(() => false);
    if (!ok) continue;
    const seat = { uid: next.uid, email: next.email, at: new Date().toISOString() };
    s.seats.push(seat);
    granted.push(seat);
  }
  await save(s);
  for (const g of granted) {
    const en = (await getUserLang(g.uid).catch(() => "pl")) === "en";
    const title = en ? "A Lenslie Studio seat is yours!" : "Masz miejsce w Lenslie Studio!";
    const text = en
      ? "A free beta seat has just opened up and it's yours. Contracts with online signing, client questionnaires, payments, calendar and crew – all next to your galleries. Tell us what's missing – the most helpful beta users get a free year after the beta, the most active ones lifetime access."
      : "Właśnie zwolniło się darmowe miejsce w becie i jest Twoje. Umowy z podpisem online, ankiety dla par, wpłaty, kalendarz i ekipa – obok Twoich galerii. Pisz nam, czego brakuje – za pomoc w becie dostaniesz rok abonamentu za darmo, a najbardziej aktywni dostęp dożywotnio.";
    await inbox(g.uid, { kind: "info", title, text, url: "/panel/studio" }).catch(() => undefined);
    await sendEmail({
      to: g.email,
      subject: title,
      html: emailLayout(title, [en ? "Hello," : "Dzień dobry,", text], { label: en ? "Open Studio" : "Otwórz Studio", url: `${siteUrl()}/panel/studio` }, en ? "en" : "pl"),
    }).catch(() => false);
  }
  log.granted = granted.length;
  await notifyAdmins(`Studio: zwolnione miejsca (${freed.length})`, "Nieużywane miejsca w Studio wróciły do puli", [
    `Zwolnione (brak klientów po ${SEAT_IDLE_DAYS} dniach): ${freed.map((x) => x.email).join(", ")}`,
    `Przyznane z listy oczekujących: ${granted.map((x) => x.email).join(", ") || "nikt – lista pusta"}`,
    `Zajęte miejsca: ${usedSeats(s)} z ${STUDIO_SEATS}`,
  ]).catch(() => undefined);
  return log;
}

// Ostatnie wejście do Studio (zapis najwyżej raz na godzinę) – do tabeli aktywności w panelu administratora
const seenKey = (uid: string) => `studio/${uid}/seen.json`;
export async function lastSeen(uid: string): Promise<string> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: seenKey(uid) }));
    return (JSON.parse((await r.Body?.transformToString()) ?? "{}") as { at?: string }).at ?? "";
  } catch {
    return "";
  }
}
export async function markSeen(uid: string) {
  const prev = await lastSeen(uid);
  if (prev && Date.now() - new Date(prev).getTime() < 3600000) return;
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: seenKey(uid), Body: JSON.stringify({ at: new Date().toISOString() }), ContentType: "application/json" }));
}

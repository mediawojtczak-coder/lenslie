import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";
import { adminClient } from "@/lib/supabase/admin";

// Darmowe Lenslie Studio w wersji beta – ograniczona liczba miejsc.
// Lista miejsc i oczekujących: R2 studio/beta-seats.json; dostęp zapisany też w app_metadata konta (studio = "beta").
export const STUDIO_SEATS = 100;
export type Seat = { uid: string; email: string; at: string };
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

export async function seatsLeft() {
  const s = await getSeats();
  return Math.max(0, STUDIO_SEATS - s.seats.length);
}

// Zajęcie miejsca: „ok” | „full” (zapis na listę oczekujących) | „already”
export async function claimSeat(uid: string, email: string): Promise<"ok" | "full" | "already"> {
  const s = await getSeats();
  if (s.seats.some((x) => x.uid === uid)) return "already";
  const at = new Date().toISOString();
  if (s.seats.length >= STUDIO_SEATS) {
    if (!s.waitlist.some((x) => x.uid === uid)) s.waitlist.push({ uid, email, at });
    await save(s);
    return "full";
  }
  const sb = adminClient();
  if (!sb) throw new Error("no admin client");
  const { data } = await sb.auth.admin.getUserById(uid);
  await sb.auth.admin.updateUserById(uid, { app_metadata: { ...(data.user?.app_metadata ?? {}), studio: "beta" } });
  s.seats.push({ uid, email, at });
  s.waitlist = s.waitlist.filter((x) => x.uid !== uid);
  await save(s);
  return "ok";
}

export async function onWaitlist(uid: string) {
  return (await getSeats()).waitlist.some((x) => x.uid === uid);
}

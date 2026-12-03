import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { claimSeat, getSeats, STUDIO_SEATS } from "@/lib/studio-seats";
import { notifyAdmins } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Darmowe miejsce w Lenslie Studio (beta)
export async function POST() {
  const { user } = await getUser();
  if (!user?.email) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  try {
    const r = await claimSeat(user.id, user.email);
    if (r === "ok") {
      const s = await getSeats();
      await notifyAdmins(`Nowy fotograf w Studio (${s.seats.length}/${STUDIO_SEATS})`, "Ktoś włączył darmowe Lenslie Studio", [
        `Konto: ${user.email}`,
        `Zajęte miejsca: ${s.seats.length} z ${STUDIO_SEATS}`,
      ]).catch(() => undefined);
    }
    return NextResponse.json({ result: r });
  } catch {
    return NextResponse.json({ error: "Nie udało się włączyć Studio. Spróbuj za chwilę." }, { status: 500 });
  }
}

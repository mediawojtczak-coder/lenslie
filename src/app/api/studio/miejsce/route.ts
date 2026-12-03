import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { claimSeat, getSeats, usedSeats, STUDIO_SEATS } from "@/lib/studio-seats";
import { notifyAdmins } from "@/lib/email";
import { inbox } from "@/lib/inbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Darmowe miejsce w Lenslie Studio (beta)
export async function POST() {
  const { user } = await getUser();
  if (!user?.email) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  try {
    const r = await claimSeat(user.id, user.email);
    if (r === "ok") {
      // powitanie w dzwoneczku (i na telefonie, jeśli fotograf włączył powiadomienia)
      await inbox(user.id, {
        kind: "info",
        title: "Witaj w Lenslie Studio! Czego Ci brakuje?",
        text: "Studio tworzymy razem z fotografami. Napisz nam, czego brakuje albo co jest niewygodne – każda wiadomość trafia prosto do zespołu.",
        url: "/panel/studio?opinia=1",
      });
      const s = await getSeats();
      await notifyAdmins(`Nowy fotograf w Studio (${usedSeats(s)}/${STUDIO_SEATS})`, "Ktoś włączył darmowe Lenslie Studio", [
        `Konto: ${user.email}`,
        `Zajęte miejsca: ${usedSeats(s)} z ${STUDIO_SEATS}`,
      ]).catch(() => undefined);
    }
    return NextResponse.json({ result: r });
  } catch {
    return NextResponse.json({ error: "Nie udało się włączyć Studio. Spróbuj za chwilę." }, { status: 500 });
  }
}

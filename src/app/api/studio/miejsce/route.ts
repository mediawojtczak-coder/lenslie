import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { claimSeat, getSeats, usedSeats, STUDIO_SEATS } from "@/lib/studio-seats";
import { notifyAdmins } from "@/lib/email";
import { inbox } from "@/lib/inbox";
import { promoEvent } from "@/lib/studio-promo";
import { studioLangFor } from "@/lib/studio-lang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Darmowe miejsce w Lenslie Studio (beta)
export async function POST() {
  const E = errFor(await getLang());
  const { user } = await getUser();
  if (!user?.email) return NextResponse.json({ error: E("Zaloguj się.") }, { status: 401 });
  try {
    const r = await claimSeat(user.id, user.email);
    if (r === "ok") {
      // powitanie w dzwoneczku (i na telefonie, jeśli fotograf włączył powiadomienia)
      const en = (await studioLangFor(user.email)) === "en";
      await inbox(user.id, en ? {
        kind: "info",
        title: "Welcome to Lenslie Studio! What's missing?",
        text: "We're building Studio together with photographers. Tell us what's missing or awkward – every message goes straight to the team. Help us during the beta and you'll get a free year, and the most active users get lifetime access.",
        url: "/panel/studio?opinia=1",
      } : {
        kind: "info",
        title: "Witaj w Lenslie Studio! Czego Ci brakuje?",
        text: "Studio tworzymy razem z fotografami. Napisz nam, czego brakuje albo co jest niewygodne – każda wiadomość trafia prosto do zespołu. Za pomoc w becie dostaniesz rok abonamentu za darmo, a najbardziej aktywni – dostęp dożywotnio.",
        url: "/panel/studio?opinia=1",
      });
      const pr = await promoEvent(user.id, "claim").catch(() => null);
      const s = await getSeats();
      await notifyAdmins(`Nowy fotograf w Studio (${usedSeats(s)}/${STUDIO_SEATS})`, "Ktoś włączył darmowe Lenslie Studio", [
        `Konto: ${user.email}`,
        `Zajęte miejsca: ${usedSeats(s)} z ${STUDIO_SEATS}`,
        `Skąd: ${pr?.src === "baner" ? "pasek „Nowość” w panelu" : "inna droga (strona /studio, menu)"}`,
      ]).catch(() => undefined);
    }
    return NextResponse.json({ result: r });
  } catch {
    return NextResponse.json({ error: E("Nie udało się włączyć Studio. Spróbuj za chwilę.") }, { status: 500 });
  }
}

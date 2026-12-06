import { NextResponse } from "next/server";
import { leadByToken, updateLead } from "@/lib/leads";
import { remindClaim } from "@/lib/leads-actions";
import { notifyAdmins } from "@/lib/email";

export const runtime = "nodejs";

// Odpowiedź klienta z ankiety w mailu: „Tak – <fotograf>” albo „Jeszcze szukamy”
export async function GET(req: Request) {
  const u = new URL(req.url);
  const token = u.searchParams.get("t") ?? "";
  const answer = u.searchParams.get("a") ?? "";
  const l0 = await leadByToken(token);
  if (!l0) return NextResponse.redirect(new URL("/", req.url), 303);
  const back = NextResponse.redirect(new URL(`/polecenie/czat/${token}?dziekujemy=1`, req.url), 303);
  if (answer !== "none" && !l0.takers.some((t) => t.uid === answer)) return back;
  const r = await updateLead(l0.id, (l) => {
    l.survey = { ...(l.survey ?? {}), answer, answeredAt: new Date().toISOString() };
    if (answer !== "none" && !l.deal && l.claim?.uid !== answer) {
      l.claim = { uid: answer, at: new Date().toISOString() };
      return true;
    }
    return false;
  });
  if (r?.result) {
    await remindClaim(r.lead, answer);
    const name = r.lead.takers.find((t) => t.uid === answer)?.name ?? answer;
    await notifyAdmins("Polecenia: klient wskazał fotografa bez zgłoszonej umowy", "Polecenia – do rozliczenia", [
      `Klient (${r.lead.event.type} ${r.lead.event.date}, ${r.lead.event.city}) odpowiedział w ankiecie, że wybrał: ${name}.`,
      "Fotograf dostał przypomnienie o prowizji 250 zł. Jeśli nie rozliczy jej w 14 dni, dostęp do Poleceń zostanie wstrzymany automatycznie.",
    ]).catch(() => undefined);
  }
  return back;
}

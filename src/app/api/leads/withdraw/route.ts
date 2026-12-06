import { NextResponse } from "next/server";
import { leadByToken, updateLead, deleteChats } from "@/lib/leads";
import { inbox } from "@/lib/inbox";

export const runtime = "nodejs";

// Klient wycofuje zgłoszenie (wycofanie zgody): usuwamy dane kontaktowe i rozmowy
export async function POST(req: Request) {
  const b = ((await req.json().catch(() => null)) ?? {}) as { t?: string };
  const l0 = await leadByToken(String(b.t ?? ""));
  if (!l0) return NextResponse.json({ error: "Nie ma takiego zgłoszenia." }, { status: 404 });
  if (l0.withdrawnAt) return NextResponse.json({ ok: true });
  const r = await updateLead(l0.id, (l) => {
    l.withdrawnAt = new Date().toISOString();
    l.client = { names: "Klient", email: "", phone: "" };
    l.event.note = "";
    return l.takers.map((t) => t.uid);
  });
  if (r) {
    await deleteChats(r.lead);
    for (const uid of r.result) await inbox(uid, { kind: "lead", title: "Klient wycofał zgłoszenie", text: "Rozmowa została usunięta na prośbę klienta.", url: "/panel/studio/polecenia?v=rozmowy" });
  }
  return NextResponse.json({ ok: true });
}

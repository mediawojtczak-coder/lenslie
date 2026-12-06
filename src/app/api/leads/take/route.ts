import { NextResponse } from "next/server";
import { leadsUser } from "@/lib/leads-auth";
import { updateLead, updateChat, newMsg, isLeadId, leadOpen, eventOf, dateLong, LEAD_MAX_TAKERS } from "@/lib/leads";
import { mailClient } from "@/lib/leads-actions";

export const runtime = "nodejs";

// „Biorę zlecenie” – fotograf zgłasza się do klienta pierwszą wiadomością (najwyżej 3 fotografów)
export async function POST(req: Request) {
  const a = await leadsUser();
  if ("err" in a) return a.err;
  const { user, pro } = a;
  if (pro!.blocked) return NextResponse.json({ error: "Dostęp do Poleceń jest wstrzymany – rozlicz najpierw prowizję za polecenie." }, { status: 403 });
  const b = ((await req.json().catch(() => null)) ?? {}) as { id?: string; text?: string; accept?: boolean };
  if (!isLeadId(b.id)) return NextResponse.json({ error: "Nie ma takiego zlecenia." }, { status: 404 });
  const text = String(b.text ?? "").trim();
  if (text.length < 10) return NextResponse.json({ error: "Napisz kilka słów do klienta – to Twoja pierwsza wiadomość." }, { status: 400 });
  if (b.accept !== true) return NextResponse.json({ error: "Zaakceptuj zasadę: 250 zł tylko po podpisaniu umowy." }, { status: 400 });

  const r = await updateLead(b.id, (l) => {
    if (!leadOpen(l)) return "Zlecenie jest już zamknięte.";
    if (l.ref.uid === user.id) return "To Twój polecony klient.";
    if (l.takers.some((t) => t.uid === user.id)) return "ok";
    if (l.takers.length >= LEAD_MAX_TAKERS) return "Niestety, trzech fotografów już się zgłosiło.";
    l.takers.push({ uid: user.id, name: pro!.name, at: new Date().toISOString() });
    return "new";
  });
  if (!r) return NextResponse.json({ error: "Nie ma takiego zlecenia." }, { status: 404 });
  if (r.result !== "new" && r.result !== "ok") return NextResponse.json({ error: r.result }, { status: 409 });
  if (r.result === "new") {
    await updateChat(b.id, user.id, (c) => {
      c.msgs.push(newMsg("pro", text));
      c.proRead = new Date().toISOString();
      c.clientMailAt = new Date().toISOString();
    });
    const l = r.lead;
    await mailClient(
      l,
      `${pro!.name} chce zrobić zdjęcia ${eventOf(l.event.type)} – odpisz na czacie`,
      `${pro!.name} ma wolny termin ${dateLong(l.event.date)}`,
      [`„${text.slice(0, 400)}${text.length > 400 ? "…" : ""}”`, "Odpowiedz jednym kliknięciem – bez zakładania konta. Wasz telefon i e-mail zobaczy tylko fotograf, któremu sami je pokażecie."],
      "Odpowiedz na czacie",
    );
  }
  return NextResponse.json({ ok: true });
}

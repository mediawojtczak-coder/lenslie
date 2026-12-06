import { NextResponse } from "next/server";
import { leadByToken, updateLead, updateChat, newMsg } from "@/lib/leads";
import { inbox } from "@/lib/inbox";

export const runtime = "nodejs";

// Klient pokazuje swój telefon i e-mail jednemu fotografowi
export async function POST(req: Request) {
  const b = ((await req.json().catch(() => null)) ?? {}) as { t?: string; p?: string };
  const l0 = await leadByToken(String(b.t ?? ""));
  if (!l0 || l0.withdrawnAt || l0.purgedAt) return NextResponse.json({ error: "Zgłoszenie jest nieaktywne." }, { status: 404 });
  const r = await updateLead(l0.id, (l) => {
    const t = l.takers.find((x) => x.uid === b.p);
    if (!t) return false;
    if (!t.revealedAt) t.revealedAt = new Date().toISOString();
    return t;
  });
  if (!r || !r.result) return NextResponse.json({ error: "Nie ma takiej rozmowy." }, { status: 404 });
  const t = r.result;
  await updateChat(l0.id, t.uid, (c) => {
    if (!c.msgs.some((m) => m.text.startsWith("✓ "))) c.msgs.push(newMsg("client", `✓ ${l0.client.names} pokazuje Ci swój numer telefonu i e-mail.`));
  });
  await inbox(t.uid, { kind: "lead", title: `${l0.client.names}: numer telefonu dla Ciebie`, text: `${l0.client.phone || "(bez telefonu)"} · ${l0.client.email}`, url: `/panel/studio/polecenia?v=rozmowy&l=${l0.id}` });
  return NextResponse.json({ ok: true });
}

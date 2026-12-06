import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { leadsUser } from "@/lib/leads-auth";
import { getLead, leadByToken, getChat, updateChat, newMsg, getPro, isLeadId, eventOf, dateLong, type Lead } from "@/lib/leads";
import { mailClient } from "@/lib/leads-actions";
import { inbox } from "@/lib/inbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAIL_GAP = 15 * 60_000; // mail do klienta najwyżej co 15 min (chyba że w międzyczasie przeczytał)

// Widok dla klienta: fotografowie, którzy się zgłosili, i rozmowy z nimi
async function clientView(l: Lead, open?: string | null) {
  const takers = await Promise.all(
    l.takers.map(async (t) => {
      const [chat, pro] = await Promise.all([getChat(l.id, t.uid), getPro(t.uid)]);
      return { uid: t.uid, name: t.name, site: pro?.site ?? null, city: pro?.city ?? "", revealed: Boolean(t.revealedAt), msgs: chat.msgs, unread: chat.msgs.filter((m) => m.from === "pro" && (!chat.clientRead || m.at > chat.clientRead)).length, deal: l.deal?.uid === t.uid };
    }),
  );
  if (open && takers.some((t) => t.uid === open && t.unread)) await updateChat(l.id, open, (c) => void (c.clientRead = new Date().toISOString()));
  return {
    lead: { type: l.event.type, date: l.event.date, city: l.event.city, names: l.client.names, withdrawn: Boolean(l.withdrawnAt || l.purgedAt), deal: l.deal?.uid ?? null, answer: l.survey?.answer ?? null },
    takers,
  };
}

// Widok dla fotografa: jego rozmowa z klientem
async function proView(l: Lead, uid: string) {
  const t = l.takers.find((x) => x.uid === uid);
  const { chat } = await updateChat(l.id, uid, (c) => void (c.proRead = new Date().toISOString()));
  return {
    msgs: chat.msgs,
    clientRead: chat.clientRead ?? null,
    contact: t?.revealedAt ? { names: l.client.names, phone: l.client.phone, email: l.client.email } : null,
    deal: l.deal?.uid ?? null,
    withdrawn: Boolean(l.withdrawnAt || l.purgedAt),
  };
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const token = u.searchParams.get("t");
  if (token) {
    const l = await leadByToken(token);
    if (!l) return NextResponse.json({ error: "Nie ma takiego zgłoszenia." }, { status: 404 });
    return NextResponse.json(await clientView(l, u.searchParams.get("p")));
  }
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się ponownie." }, { status: 401 });
  const id = u.searchParams.get("id");
  if (!isLeadId(id)) return NextResponse.json({ error: "Nie ma takiej rozmowy." }, { status: 404 });
  const l = await getLead(id);
  if (!l || !l.takers.some((t) => t.uid === user.id)) return NextResponse.json({ error: "Nie ma takiej rozmowy." }, { status: 404 });
  return NextResponse.json(await proView(l, user.id));
}

export async function POST(req: Request) {
  const b = ((await req.json().catch(() => null)) ?? {}) as { t?: string; p?: string; id?: string; text?: string };
  const text = String(b.text ?? "").trim();
  if (!text) return NextResponse.json({ error: "Napisz wiadomość." }, { status: 400 });

  // klient → fotograf
  if (b.t) {
    const l = await leadByToken(b.t);
    if (!l || l.withdrawnAt || l.purgedAt) return NextResponse.json({ error: "Zgłoszenie jest nieaktywne." }, { status: 404 });
    const t = l.takers.find((x) => x.uid === b.p);
    if (!t) return NextResponse.json({ error: "Nie ma takiej rozmowy." }, { status: 404 });
    await updateChat(l.id, t.uid, (c) => {
      c.msgs.push(newMsg("client", text));
      c.clientRead = new Date().toISOString();
    });
    await inbox(t.uid, { kind: "lead", title: `Nowa wiadomość: ${l.client.names}`, text: text.slice(0, 200), url: `/panel/studio/polecenia?v=rozmowy&l=${l.id}` });
    return NextResponse.json(await clientView(l, t.uid));
  }

  // fotograf → klient
  const a = await leadsUser();
  if ("err" in a) return a.err;
  const { user, pro } = a;
  if (!isLeadId(b.id)) return NextResponse.json({ error: "Nie ma takiej rozmowy." }, { status: 404 });
  const l = await getLead(b.id);
  if (!l || !l.takers.some((t) => t.uid === user.id)) return NextResponse.json({ error: "Nie ma takiej rozmowy." }, { status: 404 });
  if (l.withdrawnAt || l.purgedAt) return NextResponse.json({ error: "Klient wycofał zgłoszenie." }, { status: 410 });
  const { result: mail } = await updateChat(l.id, user.id, (c) => {
    c.msgs.push(newMsg("pro", text));
    c.proRead = new Date().toISOString();
    const last = c.clientMailAt ? Date.parse(c.clientMailAt) : 0;
    const readSince = c.clientRead && c.clientMailAt ? c.clientRead > c.clientMailAt : false;
    if (Date.now() - last > MAIL_GAP || readSince) {
      c.clientMailAt = new Date().toISOString();
      return true;
    }
    return false;
  });
  if (mail)
    await mailClient(
      l,
      `${pro!.name} odpisał(a) na Wasze zapytanie`,
      `Nowa wiadomość od: ${pro!.name}`,
      [`„${text.slice(0, 400)}${text.length > 400 ? "…" : ""}”`, `Dotyczy: fotograf ${eventOf(l.event.type)}, ${dateLong(l.event.date)}.`],
      "Odpowiedz na czacie",
    );
  return NextResponse.json(await proView(l, user.id));
}

import { NextResponse } from "next/server";
import { proByCode, getPro, createLead, listLeadIndex, getLead, geocode, isCode, isLeadEvent, isLeadService, today, eventLabel, dateLong, LEAD_MAX_TAKERS } from "@/lib/leads";
import { notifyNewLead, mailClient } from "@/lib/leads-actions";
import { inbox } from "@/lib/inbox";

export const runtime = "nodejs";
export const maxDuration = 60;

// Zgłoszenie klienta z linku polecającego (strona /polecenie/<kod>) – dane i zgoda wpisane przez samego klienta
export async function POST(req: Request) {
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (b.website) return NextResponse.json({ ok: true }); // pułapka na boty
  if (!isCode(b.code)) return NextResponse.json({ error: "Link jest nieprawidłowy." }, { status: 400 });
  const ref = await proByCode(b.code);
  if (!ref) return NextResponse.json({ error: "Link jest nieprawidłowy albo wygasł." }, { status: 404 });

  const date = String(b.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today() || date > `${Number(today().slice(0, 4)) + 4}-12-31`) return NextResponse.json({ error: "Wybierz datę wydarzenia." }, { status: 400 });
  if (!isLeadEvent(b.type)) return NextResponse.json({ error: "Wybierz rodzaj wydarzenia." }, { status: 400 });
  const city = String(b.city ?? "").trim().slice(0, 60);
  if (city.length < 2) return NextResponse.json({ error: "Wpisz miejscowość." }, { status: 400 });
  const services = (Array.isArray(b.services) ? b.services : []).filter(isLeadService);
  const names = String(b.names ?? "").trim().slice(0, 80);
  if (names.length < 2) return NextResponse.json({ error: "Wpisz imię (imiona)." }, { status: 400 });
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Wpisz poprawny e-mail – wyślemy na niego wiadomości od fotografów." }, { status: 400 });
  const phone = String(b.phone ?? "").replace(/[^\d+ ]/g, "").trim().slice(0, 20);
  if (b.consent !== true) return NextResponse.json({ error: "Zaznacz zgodę, żebyśmy mogli przekazać zapytanie fotografom." }, { status: 400 });
  const source = b.source === "instagram" ? "instagram" : b.source === "kalendarz" ? "kalendarz" : "link";

  // to samo zgłoszenie drugi raz (np. podwójne kliknięcie) – wracamy do istniejącego
  const index = await listLeadIndex();
  const todays = index.filter((x) => x.refUid === ref.uid && x.createdAt.slice(0, 10) === new Date().toISOString().slice(0, 10));
  if (todays.length >= 30) return NextResponse.json({ error: "Za dużo zgłoszeń z tego linku. Spróbuj jutro." }, { status: 429 });
  for (const x of index.filter((x) => x.date === date && x.type === b.type && !x.closed && !x.dealUid).slice(0, 50)) {
    const l = await getLead(x.id);
    if (l && l.client.email === email) return NextResponse.json({ ok: true, token: l.token });
  }

  const refPro = await getPro(ref.uid);
  const geo = await geocode(city);
  const lead = await createLead({
    source,
    ref: { uid: ref.uid, city: refPro?.city ?? ref.city },
    event: { type: b.type, date, city, lat: geo?.lat, lon: geo?.lon, services: services.length ? services : ["zdjecia"], budget: String(b.budget ?? "").trim().slice(0, 40), note: String(b.note ?? "").trim().slice(0, 500) },
    client: { names, email, phone },
    consentAt: new Date().toISOString(),
  });

  await mailClient(
    lead,
    "Szukamy dla Was fotografa – Lenslie",
    "Zapytanie przekazane fotografom",
    [
      `Dziękujemy! Wasze zapytanie (${eventLabel(lead.event.type).toLowerCase()}, ${dateLong(date)}, ${city}) zobaczą fotografowie z Lenslie, którzy mają ten dzień wolny.`,
      `Napisać do Was może najwyżej ${LEAD_MAX_TAKERS} fotografów – na czacie. Gdy ktoś napisze, dostaniecie maila. Telefon i e-mail zobaczy tylko ten fotograf, któremu sami je pokażecie.`,
      "Pod przyciskiem poniżej jest Wasza strona z rozmowami. W każdej chwili możecie tam też wycofać zgłoszenie.",
    ],
    "Wasze rozmowy z fotografami",
  );
  await inbox(ref.uid, { kind: "lead", title: "Klient przyjął Twoje polecenie", text: `${eventLabel(lead.event.type)} ${dateLong(date)}, ${city} – zapytanie trafiło do fotografów z wolnym terminem.`, url: "/panel/studio/polecenia?v=moje" });
  await notifyNewLead(lead).catch((e) => console.error("Polecenia – powiadomienia:", e));
  return NextResponse.json({ ok: true, token: lead.token });
}

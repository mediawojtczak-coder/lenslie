import { listClients, uidByCalToken, coupleName } from "@/lib/studio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => {
  const out: string[] = [];
  let rest = line;
  while (Buffer.byteLength(rest, "utf8") > 74) {
    let cut = 74;
    while (Buffer.byteLength(rest.slice(0, cut), "utf8") > 74) cut--;
    out.push(rest.slice(0, cut));
    rest = " " + rest.slice(cut);
  }
  out.push(rest);
  return out.join("\r\n");
};

// Kalendarz zleceń Studio do subskrypcji w telefonie (Apple, Google, Outlook)
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = token.replace(/\.ics$/, "");
  const uid = /^[A-Za-z0-9_-]{16,40}$/.test(t) ? await uidByCalToken(t) : null;
  if (!uid) return new Response("Nie znaleziono kalendarza.", { status: 404 });
  const clients = await listClients(uid);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  // kalendarz po angielsku, gdy większość zleceń jest angielska (fotograf z wersji EN)
  const en = clients.filter((c) => c.lang === "en").length > clients.length / 2;
  const lines = en
    ? ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lenslie//Studio//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Lenslie Studio – jobs"]
    : ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lenslie//Studio//PL", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Lenslie Studio – zlecenia", "X-WR-TIMEZONE:Europe/Warsaw"];
  for (const c of clients) {
    if (!c.date) continue;
    const d = c.date.replace(/-/g, "");
    lines.push("BEGIN:VEVENT", `UID:${c.id}@studio.lenslie.com`, `DTSTAMP:${stamp}`);
    if (c.time && /^\d{1,2}:\d{2}$/.test(c.time)) {
      const [h, m] = c.time.split(":");
      const hh = h.padStart(2, "0");
      const end = `${d}T${String(Math.min(23, Number(hh) + 8)).padStart(2, "0")}${m}00`;
      // zlecenia angielskie: czas lokalny telefonu (fotograf może być w innej strefie niż Polska)
      if (c.lang === "en") lines.push(`DTSTART:${d}T${hh}${m}00`, `DTEND:${end}`);
      else lines.push(`DTSTART;TZID=Europe/Warsaw:${d}T${hh}${m}00`, `DTEND;TZID=Europe/Warsaw:${end}`);
    } else {
      const next = new Date(Date.parse(c.date) + 86400000).toISOString().slice(0, 10).replace(/-/g, "");
      lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`);
    }
    lines.push(fold(`SUMMARY:${esc(`${coupleName(c, c.lang === "en" ? "en" : "pl")} – ${c.kind}`)}`));
    if (c.place) lines.push(fold(`LOCATION:${esc(c.place)}`));
    const ce = c.lang === "en";
    const desc = [
      c.hours && `${ce ? "Coverage" : "Zakres"}: ${c.hours}`,
      c.phone && `${ce ? "Phone" : "Tel."}: ${c.phone}`,
      c.email && `E-mail: ${c.email}`,
      c.status === "signed" ? (ce ? "Contract signed" : "Umowa podpisana") : c.status === "sent" ? (ce ? "Contract sent – awaiting signature" : "Umowa wysłana – czeka na podpis") : ce ? "Contract – draft" : "Umowa – szkic",
    ]
      .filter(Boolean)
      .join("\n");
    lines.push(fold(`DESCRIPTION:${esc(desc)}`), "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n") + "\r\n", { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=900" } });
}

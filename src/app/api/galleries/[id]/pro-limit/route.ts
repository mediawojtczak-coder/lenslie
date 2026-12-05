import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { E } from "@/lib/api-lang";
import { requireOwner } from "@/lib/owner";
import { getMeta, saveMeta, applyProLimit } from "@/lib/galleries";
import { addMonths } from "@/lib/plans";
import { COUPLE_REMIND_DAYS } from "@/lib/couple-mail";

export const runtime = "nodejs";

// Galeria w abonamencie Pro: fotograf ustawia, jak długo klient ma dostęp (bez limitu, 1–12 mies. albo własna data).
// Po limicie galeria zamyka się dla klienta, ale zostaje w puli – fotograf może ją znów otworzyć, a klient przedłużyć.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await requireOwner(id);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as { months?: number; date?: string };
  const meta = await getMeta(id).catch(() => null);
  if (!meta || meta.plan !== "pro") return NextResponse.json({ error: await E("Nieprawidłowe dane.") }, { status: 400 });

  let limit: string | undefined;
  if (body.date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date)) return NextResponse.json({ error: await E("Nieprawidłowa data.") }, { status: 400 });
    // dostęp do końca wybranego dnia (czas polski)
    const d = new Date(`${body.date}T23:59:59+01:00`);
    if (Number.isNaN(d.getTime()) || d.getTime() < Date.now()) return NextResponse.json({ error: await E("Wybierz datę w przyszłości.") }, { status: 400 });
    limit = d.toISOString();
  } else if (body.months && [1, 3, 6, 12].includes(body.months)) {
    limit = addMonths(new Date(), body.months as 1 | 3 | 6 | 12).toISOString();
  } else if (body.months !== 0) {
    return NextResponse.json({ error: await E("Nieprawidłowe dane.") }, { status: 400 });
  }

  meta.proLimit = limit;
  applyProLimit(meta);
  meta.notices = undefined;
  // e-mail pary wpisany wcześniej: przypomnienie przed końcem dostępu (tylko gdy jest limit)
  const others = (meta.reminders ?? []).filter((r) => r.by !== "photographer");
  const emails = (meta.clientEmail ?? "").split(/[,;\s]+/).filter(Boolean);
  const old = new Map((meta.reminders ?? []).filter((r) => r.by === "photographer").map((r) => [r.email, r]));
  const mine = limit ? emails.map((email) => old.get(email) ?? { email, days: COUPLE_REMIND_DAYS, token: randomBytes(12).toString("hex"), by: "photographer" as const }) : [];
  meta.reminders = [...others, ...mine].slice(-20);
  await saveMeta(id, meta);
  return NextResponse.json({ ok: true, proLimit: meta.proLimit ?? null, expiresAt: meta.expiresAt ?? null });
}

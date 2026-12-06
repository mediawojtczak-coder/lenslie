import { NextResponse } from "next/server";
import { leadsUser } from "@/lib/leads-auth";
import { getLead, isLeadId, eventLabel, dateLong, LEAD_FEE } from "@/lib/leads";
import { purchase } from "@/lib/purchase";

export const runtime = "nodejs";

// „Podpisaliśmy umowę” – fotograf płaci 250 zł prowizji (z salda albo BLIK / Przelewy24)
export async function POST(req: Request) {
  const a = await leadsUser();
  if ("err" in a) return a.err;
  const { user } = a;
  const b = ((await req.json().catch(() => null)) ?? {}) as { id?: string; pay?: unknown; invoice?: unknown };
  if (!isLeadId(b.id)) return NextResponse.json({ error: "Nie ma takiego zlecenia." }, { status: 404 });
  const l = await getLead(b.id);
  if (!l || !l.takers.some((t) => t.uid === user.id)) return NextResponse.json({ error: "Nie ma takiego zlecenia." }, { status: 404 });
  if (l.deal) return NextResponse.json({ error: l.deal.uid === user.id ? "Ta prowizja jest już rozliczona." : "To zlecenie zostało już rozliczone." }, { status: 409 });
  return purchase({
    req,
    user,
    amount: LEAD_FEE,
    label: `Prowizja za polecenie klienta – ${eventLabel(l.event.type).toLowerCase()} ${dateLong(l.event.date)}`,
    pay: b.pay,
    invoice: b.invoice,
    action: { action: "product", product: "lead", uid: user.id, leadId: l.id },
    returnPath: `/panel/studio/polecenia?v=rozmowy&l=${l.id}&oplacone=1`,
  });
}

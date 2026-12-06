import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { updateLedger } from "@/lib/leads";
import { inbox } from "@/lib/inbox";
import { zlFromGr } from "@/lib/wallet";

export const runtime = "nodejs";

// Panel administratora: wypłata środków z poleceń wykonana (przelew zrobiony ręcznie)
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const id = String(form?.get("payout") ?? "");
  const p = await updateLedger((g) => {
    const x = g.payouts.find((y) => y.id === id && y.status === "requested");
    if (x) {
      x.status = "paid";
      x.paidAt = new Date().toISOString();
    }
    return x ?? null;
  });
  if (p) await inbox(p.uid, { kind: "lead", title: `Wypłata ${zlFromGr(p.amount)} wysłana`, text: `Przelew na konto ${p.account} został zlecony.`, url: "/panel/studio/polecenia?v=srodki" });
  return NextResponse.redirect(new URL("/admin#polecenia", req.url), 303);
}

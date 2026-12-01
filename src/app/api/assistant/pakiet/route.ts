import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { spend } from "@/lib/wallet";
import { stripeCurrency } from "@/lib/stripe";
import { AI_PACK, AI_PACK_PRICE, AI_PACK_PRICE_FOREIGN, assistantAllowed } from "@/lib/assistant";
import { aiAddPack, aiMonth } from "@/lib/ai-quota";

export const runtime = "nodejs";

// Dokupienie pakietu pytań do asystenta (z salda konta)
export async function POST() {
  const { user } = await getUser();
  if (!user || !assistantAllowed(user.email)) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  const cur = await stripeCurrency(user.email).catch(() => null);
  const amount = cur ? AI_PACK_PRICE_FOREIGN : AI_PACK_PRICE;
  const ok = await spend(user.id, amount, cur ? `AI assistant: +${AI_PACK} questions` : `Asystent AI: +${AI_PACK} pytań`, `ai-${aiMonth()}-${Date.now()}`, cur);
  if (!ok)
    return NextResponse.json(
      { error: cur ? "Not enough funds – top up your balance in Account → Balance." : "Za mało środków na saldzie – doładuj je w Konto → Saldo.", topup: true },
      { status: 402 },
    );
  await aiAddPack(user.id, AI_PACK);
  return NextResponse.json({ ok: true });
}

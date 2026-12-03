import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { promoEvent } from "@/lib/studio-promo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Zdarzenia paska „Nowość: Lenslie Studio”: wyświetlenie, kliknięcie, zamknięcie
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const b = ((await req.json().catch(() => null)) ?? {}) as { ev?: string };
  if (b.ev !== "view" && b.ev !== "click" && b.ev !== "close") return NextResponse.json({ ok: false }, { status: 400 });
  await promoEvent(user.id, b.ev).catch(() => undefined);
  return NextResponse.json({ ok: true });
}

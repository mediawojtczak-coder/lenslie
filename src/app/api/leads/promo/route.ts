import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { closePromo } from "@/lib/leads-promo";

export const runtime = "nodejs";

// Zamknięcie banera „Nowość: Polecenia”
export async function POST() {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się ponownie." }, { status: 401 });
  await closePromo(user.id);
  return NextResponse.json({ ok: true });
}

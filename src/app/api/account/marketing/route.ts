import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { setConsent } from "@/lib/marketing";

export const runtime = "nodejs";

// Fotograf: zgoda na maile z nowościami (ustawienia konta)
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się ponownie." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { on?: unknown };
  const on = Boolean(body.on);
  if (!(await setConsent(user.id, on, "ustawienia konta"))) return NextResponse.json({ error: "Nie udało się zapisać." }, { status: 500 });
  return NextResponse.json({ ok: true, on });
}

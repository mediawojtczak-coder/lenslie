import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { setPanelNotice } from "@/lib/panel-notice";

export const runtime = "nodejs";

// Zamknięcie jednorazowego powiadomienia w panelu
export async function POST() {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  await setPanelNotice(user.id, null);
  return NextResponse.json({ ok: true });
}

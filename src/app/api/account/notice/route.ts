import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { dismissPanelNotice } from "@/lib/panel-notice";

export const runtime = "nodejs";

// Zamknięcie jednorazowego powiadomienia w panelu
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  const { at } = (await req.json().catch(() => ({}))) as { at?: string };
  if (typeof at === "string") await dismissPanelNotice(user.id, at);
  return NextResponse.json({ ok: true });
}

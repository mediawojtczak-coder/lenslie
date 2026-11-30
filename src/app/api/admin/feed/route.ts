import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { readAdminFeed } from "@/lib/admin-feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Zdarzenia dla „głośnego panelu” administratora (tylko admin)
export async function GET(req: Request) {
  const { user } = await getUser();
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const since = new URL(req.url).searchParams.get("since") ?? "";
  const list = await readAdminFeed();
  return NextResponse.json({ events: since ? list.filter((e) => e.at > since) : list.slice(-5), now: new Date().toISOString() });
}

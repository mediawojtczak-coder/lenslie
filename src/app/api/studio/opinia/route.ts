import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed } from "@/lib/studio";
import { addFeedback, hideFeedbackCard } from "@/lib/studio-feedback";
import { pushAdmins } from "@/lib/admin-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// „Czego brakuje Ci w Studio?” – wiadomość od fotografa do zespołu Lenslie
export async function POST(req: Request) {
  const E = errFor(await getLang());
  const { user } = await getUser();
  if (!user?.email || !studioAllowed(user)) return NextResponse.json({ error: E("Brak dostępu.") }, { status: 403 });
  const b = (await req.json().catch(() => null)) as { text?: string; hide?: boolean } | null;
  if (b?.hide) {
    await hideFeedbackCard(user.id);
    return NextResponse.json({ ok: true });
  }
  const text = (b?.text ?? "").trim();
  if (text.length < 3) return NextResponse.json({ error: E("Napisz kilka słów.") }, { status: 400 });
  await addFeedback(user.id, user.email, text);
  // tylko powiadomienie na urządzenia administratora (bez maila); treść czytasz w panelu admina
  await pushAdmins("💬 Opinia o Studio", `${user.email}: ${text.slice(0, 140)}`, "/admin#studio-opinie").catch(() => undefined);
  return NextResponse.json({ ok: true });
}

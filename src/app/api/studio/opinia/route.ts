import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed } from "@/lib/studio";
import { addFeedback, hideFeedbackCard } from "@/lib/studio-feedback";
import { notifyAdmins } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// „Czego brakuje Ci w Studio?” – wiadomość od fotografa do zespołu Lenslie
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user?.email || !studioAllowed(user)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const b = (await req.json().catch(() => null)) as { text?: string; hide?: boolean } | null;
  if (b?.hide) {
    await hideFeedbackCard(user.id);
    return NextResponse.json({ ok: true });
  }
  const text = (b?.text ?? "").trim();
  if (text.length < 3) return NextResponse.json({ error: "Napisz kilka słów." }, { status: 400 });
  await addFeedback(user.id, user.email, text);
  await notifyAdmins("Opinia o Studio", "Fotograf napisał, czego brakuje w Studio", [`Od: ${user.email}`, "", text.slice(0, 3000)]).catch(() => undefined);
  return NextResponse.json({ ok: true });
}

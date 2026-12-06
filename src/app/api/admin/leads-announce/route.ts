import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { sendAnnouncement } from "@/lib/leads-promo";

export const runtime = "nodejs";
export const maxDuration = 60;

// Panel administratora: jednorazowe ogłoszenie Poleceń (push + mail) do fotografów ze Studio
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const r = await sendAnnouncement();
  return NextResponse.redirect(new URL(`/admin?ogloszenie=${r.people}-${r.mails}#polecenia`, req.url), 303);
}

import { NextResponse } from "next/server";
import { listMailings, runMailing, saveMailing } from "@/lib/mailing";
import { healthCheck } from "@/lib/health";

export const runtime = "nodejs";
export const maxDuration = 300;

// Co 10 minut: wysyła zaplanowane mailingi, których godzina już minęła
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Brak dostępu." }, { status: 401 });
  const health = await healthCheck().catch(() => ({}));   // przy okazji: czy działa pick.lenslie.com
  const due = (await listMailings()).filter((m) => m.status === "scheduled" && new Date(m.sendAt).getTime() <= Date.now());
  const done: { id: string; sent: number }[] = [];
  for (const m of due) {
    m.status = "sending"; // żeby kolejne uruchomienie nie wysłało drugi raz
    await saveMailing(m);
    const r = await runMailing(m);
    done.push({ id: m.id, sent: r.sent });
  }
  return NextResponse.json({ ok: true, done, health });
}

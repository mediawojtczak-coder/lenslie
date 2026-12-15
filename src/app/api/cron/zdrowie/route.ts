import { NextResponse } from "next/server";
import { alarm } from "@/lib/alarm";

export const runtime = "nodejs";

// Co 10 minut: czy działają strony, z których korzystają klienci (alarm, gdy nie)
const CHECKS = [
  { name: "pick.lenslie.com", url: "https://pick.lenslie.com/" },
  { name: "pick.lenslie.com (serwer)", url: "https://pick.lenslie.com/api/ruch?d=1" },
];

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Brak dostępu." }, { status: 401 });
  const out: Record<string, number | string> = {};
  await Promise.all(
    CHECKS.map(async (c) => {
      const t = Date.now();
      try {
        let r = await fetch(c.url, { cache: "no-store", signal: AbortSignal.timeout(15000), headers: { "user-agent": "Lenslie-zdrowie (bot)" } });
        if (!r.ok) { await new Promise((s) => setTimeout(s, 5000)); r = await fetch(c.url, { cache: "no-store", signal: AbortSignal.timeout(15000), headers: { "user-agent": "Lenslie-zdrowie (bot)" } }); }
        out[c.name] = r.status;
        if (!r.ok) await alarm(c.name, "strona nie odpowiada", new Error(`HTTP ${r.status} – ${c.url}`));
      } catch (e) {
        out[c.name] = "błąd";
        await alarm(c.name, "strona nie odpowiada", new Error(`${(e as Error).message} – ${c.url} (po ${Math.round((Date.now() - t) / 1000)} s)`));
      }
    }),
  );
  return NextResponse.json({ ok: true, out });
}

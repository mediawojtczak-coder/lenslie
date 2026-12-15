import { NextResponse } from "next/server";
import { alarm } from "@/lib/alarm";

export const runtime = "nodejs";

// Alarmy z innych serwisów (np. pick.lenslie.com) – tylko z kluczem ALARM_SECRET (ten sam w obu projektach Vercel)
export async function POST(req: Request) {
  const key = process.env.ALARM_SECRET;
  if (!key || key.length < 24 || req.headers.get("x-alarm-key") !== key) return NextResponse.json({ error: "Brak dostępu." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { source?: string; where?: string; message?: string; extra?: string };
  await alarm(String(b.source ?? "inny serwis").slice(0, 60), String(b.where ?? "").slice(0, 120), new Error(String(b.message ?? "").slice(0, 400)), b.extra ? String(b.extra).slice(0, 400) : undefined);
  return NextResponse.json({ ok: true });
}

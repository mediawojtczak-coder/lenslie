import { NextResponse } from "next/server";
import { checkUnsub, setConsent } from "@/lib/marketing";

export const runtime = "nodejs";

// Wypisanie z maili z nowościami (link w stopce i nagłówek List-Unsubscribe)
async function handle(req: Request) {
  const u = new URL(req.url);
  const uid = u.searchParams.get("u") ?? "";
  const t = u.searchParams.get("t") ?? "";
  const ok = /^[0-9a-f-]{36}$/i.test(uid) && checkUnsub(uid, t) && (await setConsent(uid, false, "link wypisz").catch(() => false));
  return { ok };
}
export async function GET(req: Request) {
  const { ok } = await handle(req);
  return NextResponse.redirect(new URL(ok ? "/wypisano" : "/wypisano?blad=1", req.url), 303);
}
export async function POST(req: Request) {
  const { ok } = await handle(req);
  return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
}

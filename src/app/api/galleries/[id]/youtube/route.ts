import { NextResponse } from "next/server";
import { E } from "@/lib/api-lang";
import { requireOwner } from "@/lib/owner";
import { getUser } from "@/lib/supabase/server";
import { getMeta, saveMeta } from "@/lib/galleries";
import { ytAllowed, parseVideoLink, YT_MAX, type YtLink } from "@/lib/youtube";

export const runtime = "nodejs";

// Instagram „Udostępnij” daje krótki link instagram.com/share/KOD – zamieniamy go na adres rolki / posta (przekierowanie Instagrama)
async function resolveIgShare(url: string): Promise<string> {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
  } catch {
    return url;
  }
  if (!/(^|\.)instagram\.com$/.test(u.hostname) || !/^\/share\//.test(u.pathname)) return url;
  let next = u.toString();
  for (let i = 0; i < 3; i++) {
    const r = await fetch(next, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(5000) }).catch(() => null);
    const loc = r?.headers.get("location");
    if (!loc) break;
    next = new URL(loc, next).toString();
    if (!/\/share\//.test(new URL(next).pathname)) return next;
  }
  return url;
}

// Filmy z YouTube w galerii: włącznik i lista linków
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await requireOwner(id);
  if (denied) return denied;
  const { user } = await getUser();
  if (!ytAllowed(user?.email)) return NextResponse.json({ error: await E("Nieprawidłowe dane.") }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { enabled?: boolean; links?: unknown } | null;
  const meta = await getMeta(id);
  if (!meta || typeof body?.enabled !== "boolean" || !Array.isArray(body.links)) {
    return NextResponse.json({ error: await E("Nieprawidłowe dane.") }, { status: 400 });
  }
  const links: YtLink[] = [];
  const bad: string[] = [];
  for (const raw of body.links.slice(0, YT_MAX)) {
    const url = String(raw ?? "").trim().slice(0, 300);
    if (!url) continue;
    const link = parseVideoLink(await resolveIgShare(url));
    if (!link) bad.push(url);
    else if (!links.some((l) => l.id === link.id)) links.push(link);
  }
  if (bad.length) {
    return NextResponse.json({ error: `To nie wygląda na link do filmu z YouTube ani Instagrama: ${bad[0]}`, bad }, { status: 400 });
  }
  meta.youtube = { enabled: body.enabled, links };
  await saveMeta(id, meta);
  return NextResponse.json({ ok: true, links });
}

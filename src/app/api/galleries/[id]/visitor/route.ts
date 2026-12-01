import { NextResponse } from "next/server";
import { getMeta, saveMeta } from "@/lib/galleries";
import { requireOwner } from "@/lib/owner";
import { addVisitor } from "@/lib/visitors";
import { isValidGalleryId } from "@/lib/r2";

export const runtime = "nodejs";

// Gość albo klient zostawia e-mail przy wejściu do galerii
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidGalleryId(id)) return NextResponse.json({ error: "Nie znaleziono galerii." }, { status: 404 });
  const b = (await req.json().catch(() => null)) as { email?: unknown; name?: unknown; consent?: unknown; via?: unknown } | null;
  const meta = await getMeta(id).catch(() => null);
  const via = b?.via === "guest" ? "guest" : "client";
  const on = meta?.emails && meta.emails.mode !== "off" && (via === "guest" ? meta.emails.guests : meta.emails.client);
  if (!meta || !on) return NextResponse.json({ error: "Nie znaleziono galerii." }, { status: 404 });
  const email = String(b?.email ?? "").trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: meta.lang === "en" ? "Enter a valid email address." : "Wpisz poprawny adres e-mail." }, { status: 400 });
  const name = String(b?.name ?? "").trim().slice(0, 80);
  await addVisitor(id, { email, name: name || undefined, consent: b?.consent === true, via, at: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}

// Ustawienia zbierania e-maili (fotograf)
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await requireOwner(id);
  if (denied) return denied;
  const b = (await req.json().catch(() => null)) as { mode?: unknown; client?: unknown; guests?: unknown } | null;
  const meta = await getMeta(id);
  if (!meta) return NextResponse.json({ error: "Nie znaleziono galerii." }, { status: 404 });
  const mode = b?.mode === "ask" || b?.mode === "require" ? b.mode : "off";
  meta.emails = { mode, client: b?.client !== false, guests: b?.guests !== false };
  await saveMeta(id, meta);
  return NextResponse.json({ ok: true });
}

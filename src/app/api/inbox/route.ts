import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { getInbox, saveInbox } from "@/lib/inbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lista powiadomień zalogowanego fotografa
export async function GET() {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ items: [], unread: 0 }, { status: 401 });
  const items = await getInbox(user.id);
  return NextResponse.json({ items: items.slice(0, 60), unread: items.filter((i) => !i.read).length });
}

// Oznaczanie jako przeczytane: { id } albo { all: true }
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  const b = ((await req.json().catch(() => null)) ?? {}) as { id?: string; all?: boolean; clear?: boolean };
  let items = await getInbox(user.id);
  if (b.clear) items = items.filter((i) => !i.read);
  else items = items.map((i) => (b.all || i.id === b.id ? { ...i, read: true } : i));
  await saveInbox(user.id, items);
  return NextResponse.json({ ok: true, unread: items.filter((i) => !i.read).length });
}

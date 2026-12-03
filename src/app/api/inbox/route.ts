import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { getInbox, saveInbox, inbox } from "@/lib/inbox";
import { adminClient } from "@/lib/supabase/admin";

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
  const b = ((await req.json().catch(() => null)) ?? {}) as { id?: string; all?: boolean; clear?: boolean; uploaded?: { gallery: string; done: number; failed: number } };
  // koniec wgrywania zdjęć (zgłasza przeglądarka) – dzwoneczek i powiadomienie na telefon
  if (b.uploaded?.gallery) {
    const { data } = await adminClient()!.from("galleries").select("title").eq("id", b.uploaded.gallery).eq("owner_id", user.id).maybeSingle();
    if (!data) return NextResponse.json({ error: "Brak galerii." }, { status: 404 });
    const en = (user.user_metadata as { lang?: string } | undefined)?.lang === "en";
    const n = Math.max(0, Math.min(100000, Number(b.uploaded.done) || 0));
    const f = Math.max(0, Math.min(100000, Number(b.uploaded.failed) || 0));
    await inbox(user.id, {
      kind: "gallery",
      title: en ? `Upload finished: ${(data as { title: string }).title}` : `Wgrywanie zakończone: ${(data as { title: string }).title}`,
      text: en ? `${n} photos uploaded${f ? `, ${f} failed` : ""}.` : `Przesłano ${n} zdjęć${f ? `, błędy: ${f}` : ""}.`,
      url: `/panel/galeria/${b.uploaded.gallery}`,
    });
    return NextResponse.json({ ok: true });
  }
  let items = await getInbox(user.id);
  if (b.clear) items = items.filter((i) => !i.read);
  else items = items.map((i) => (b.all || i.id === b.id ? { ...i, read: true } : i));
  await saveInbox(user.id, items);
  return NextResponse.json({ ok: true, unread: items.filter((i) => !i.read).length });
}

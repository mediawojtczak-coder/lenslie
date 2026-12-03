import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { isUnlocked } from "@/lib/studio-lock";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed, docxToText } from "@/lib/studio";

export const runtime = "nodejs";

// Wczytanie własnej umowy z pliku .docx albo .txt – zwraca sam tekst do edycji
export async function POST(req: Request) {
  const E = errFor(await getLang());
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) return NextResponse.json({ error: E("Brak dostępu.") }, { status: 403 });
  if (!(await isUnlocked(user.id))) return NextResponse.json({ error: E("Studio jest zablokowane – odśwież stronę i podaj PIN albo kod.") }, { status: 423 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: E("Wybierz plik.") }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: E("Plik może mieć najwyżej 4 MB.") }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".docx")) return NextResponse.json({ ok: true, text: docxToText(buf) });
    if (name.endsWith(".txt")) return NextResponse.json({ ok: true, text: buf.toString("utf8").trim() });
  } catch (e) {
    return NextResponse.json({ error: E(e instanceof Error ? e.message : "Nie udało się odczytać pliku.") }, { status: 400 });
  }
  return NextResponse.json({ error: E("Wgraj plik Word (.docx) albo tekstowy (.txt). Z PDF skopiuj treść i wklej ją.") }, { status: 400 });
}

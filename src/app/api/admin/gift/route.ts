import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { adminClient, isAdminEmail } from "@/lib/supabase/admin";
import { addEntries } from "@/lib/wallet";
import { extendAlbumSub } from "@/lib/albums";

export const runtime = "nodejs";

// Gratis od Lenslie: dopisuje bonus do salda wybranego fotografa (np. darmowy pakiet)
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const email = String(form?.get("email") ?? "").trim().toLowerCase();
  const back0 = (q: string) => NextResponse.redirect(new URL(`/admin?gratis=${q}#gratis`, req.url), 303);
  // Darmowy dostęp do projektora albumów (abonament albumów) na X miesięcy
  if (form?.get("kind") === "album") {
    const months = Math.round(Number(form?.get("months") ?? 12));
    if (!email || !(months >= 1 && months <= 36)) return back0("dane");
    const db0 = adminClient();
    if (!db0) return back0("baza");
    const { data: d0 } = await db0.auth.admin.listUsers({ perPage: 1000 });
    const u0 = d0?.users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (!u0) return back0("brak");
    await extendAlbumSub(u0.id, months);
    return back0("album");
  }
  // dowolna kwota w złotych, także z groszami („37,50”)
  const amount = Math.round((Number(String(form?.get("amount") ?? "").replace(/\s/g, "").replace(",", ".")) || 0) * 100) / 100;
  const note = String(form?.get("note") ?? "").trim().slice(0, 80) || "Gratis od Lenslie";
  const back = (q: string) => NextResponse.redirect(new URL(`/admin?gratis=${q}#gratis`, req.url), 303);
  if (!email || amount <= 0 || amount > 5000) return back("dane");

  const db = adminClient();
  if (!db) return back("baza");
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  const target = data?.users.find((u) => (u.email ?? "").toLowerCase() === email);
  if (!target) return back("brak");
  await addEntries(target.id, [{ type: "bonus", amount: Math.round(amount * 100), description: note, ref: `gift-${Date.now()}` }]);
  return back("ok");
}

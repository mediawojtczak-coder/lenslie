import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { pushPublicKey, type PushSub } from "@/lib/admin-push";
import { addUserSub, removeUserSub, getUserPush, setUserPushOff, setUserPushNudged, pushUser, PUSH_KINDS } from "@/lib/user-push";
import type { InboxKind } from "@/lib/inbox";
import { tr } from "@/lib/lang";
import { getLang } from "@/lib/lang-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Powiadomienia na telefonie fotografa: klucz, urządzenia, wybrane rodzaje
export async function GET() {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  const v = await getUserPush(user.id);
  return NextResponse.json({ publicKey: await pushPublicKey(), devices: v.subs.map((s) => ({ endpoint: s.endpoint, label: s.label ?? "", added: s.added ?? "" })), off: v.off, kinds: PUSH_KINDS });
}

export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { action?: string; sub?: PushSub; endpoint?: string; label?: string; off?: InboxKind[] } | null;
  if (b?.action === "subscribe" && b.sub?.endpoint?.startsWith("https://") && b.sub.keys?.p256dh && b.sub.keys?.auth) {
    await addUserSub(user.id, { endpoint: b.sub.endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth }, label: (b.label ?? "").slice(0, 60) });
    return NextResponse.json({ ok: true });
  }
  if (b?.action === "unsubscribe" && b.endpoint) {
    await removeUserSub(user.id, b.endpoint);
    return NextResponse.json({ ok: true });
  }
  if (b?.action === "nudged") {
    await setUserPushNudged(user.id);
    return NextResponse.json({ ok: true });
  }
  if (b?.action === "prefs" && Array.isArray(b.off)) {
    await setUserPushOff(user.id, b.off);
    return NextResponse.json({ ok: true });
  }
  if (b?.action === "test") {
    const lang = await getLang();
    await pushUser(
      user.id,
      { kind: "info", title: tr(lang, "Lenslie: powiadomienia działają", "Lenslie: notifications work"), text: tr(lang, "Tak będą wyglądać wybory zdjęć, wpłaty i akceptacje albumów.", "Photo picks, payments and album approvals will look like this."), url: "/panel" },
      true,
    );
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Nieprawidłowe dane." }, { status: 400 });
}

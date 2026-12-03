import { STUDIO_EN_READY } from "@/lib/studio";
import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import QRCode from "qrcode";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed } from "@/lib/studio";
import { getLock, saveLock, hashPin, checkPin, newTotpSecret, checkTotp, sealTotp, openTotp, setUnlocked, clearUnlocked, isUnlocked } from "@/lib/studio-lock";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";

export const runtime = "nodejs";

const MAX_FAILS = 5;
const BLOCK_MIN = 15;

// Zamek Studio: ustawienie PIN-u / Google Authenticator, odblokowanie, zablokowanie, reset przez e-mail
export async function POST(req: Request) {
  const lang = await getLang();
  const E = errFor(lang);
  const en = lang === "en" && STUDIO_EN_READY;
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) return NextResponse.json({ error: E("Brak dostępu.") }, { status: 403 });
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = String(b.action ?? "");
  const lock = await getLock(user.id);
  const configured = Boolean(lock.type);

  if (action === "lock") {
    await clearUnlocked();
    return NextResponse.json({ ok: true });
  }

  // zmiana zabezpieczenia wymaga odblokowanego Studio (albo pierwszej konfiguracji)
  if (action === "setup-pin" || action === "totp-start" || action === "totp-confirm") {
    if (configured && !(await isUnlocked(user.id))) return NextResponse.json({ error: E("Najpierw odblokuj Studio.") }, { status: 403 });
    if (action === "setup-pin") {
      const pin = String(b.pin ?? "");
      if (!/^\d{4,8}$/.test(pin)) return NextResponse.json({ error: E("PIN musi mieć od 4 do 8 cyfr.") }, { status: 400 });
      if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) return NextResponse.json({ error: E("Ten PIN jest zbyt łatwy do odgadnięcia – wybierz inny.") }, { status: 400 });
      if (pin !== String(b.pin2 ?? "")) return NextResponse.json({ error: E("PIN-y się różnią.") }, { status: 400 });
      await saveLock(user.id, { type: "pin", pinHash: hashPin(pin) });
      await setUnlocked(user.id);
      return NextResponse.json({ ok: true });
    }
    if (action === "totp-start") {
      const s = newTotpSecret();
      await saveLock(user.id, { ...lock, pendingTotp: sealTotp(s) });
      const label = encodeURIComponent(`Lenslie Studio:${user.email ?? ""}`);
      const url = `otpauth://totp/${label}?secret=${s}&issuer=${encodeURIComponent("Lenslie Studio")}&algorithm=SHA1&digits=6&period=30`;
      return NextResponse.json({ ok: true, secret: s.match(/.{1,4}/g)!.join(" "), qr: await QRCode.toDataURL(url, { width: 240, margin: 1 }) });
    }
    const code = String(b.code ?? "").replace(/\s/g, "");
    if (!lock.pendingTotp || !checkTotp(openTotp(lock.pendingTotp), code)) return NextResponse.json({ error: E("Kod się nie zgadza. Wpisz aktualny kod z aplikacji.") }, { status: 400 });
    await saveLock(user.id, { type: "totp", totp: lock.pendingTotp });
    await setUnlocked(user.id);
    return NextResponse.json({ ok: true });
  }

  if (action === "unlock") {
    if (!configured) return NextResponse.json({ error: E("Najpierw ustaw zabezpieczenie.") }, { status: 400 });
    if (lock.blockedUntil && Date.parse(lock.blockedUntil) > Date.now()) {
      const min = Math.ceil((Date.parse(lock.blockedUntil) - Date.now()) / 60000);
      return NextResponse.json({ error: !en ? `Za dużo błędnych prób. Spróbuj za ${min} min albo zresetuj zabezpieczenie mailem.` : `Too many wrong attempts. Try again in ${min} min or reset your security by e-mail.` }, { status: 429 });
    }
    const v = String(b.code ?? "").replace(/\s/g, "");
    const good = lock.type === "pin" ? Boolean(lock.pinHash && /^\d{4,8}$/.test(v) && checkPin(v, lock.pinHash)) : Boolean(lock.totp && /^\d{6}$/.test(v) && checkTotp(openTotp(lock.totp), v));
    if (!good) {
      const fails = (lock.fails ?? 0) + 1;
      await saveLock(user.id, { ...lock, fails: fails >= MAX_FAILS ? 0 : fails, blockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + BLOCK_MIN * 60000).toISOString() : lock.blockedUntil });
      return NextResponse.json({ error: en ? (fails >= MAX_FAILS ? `Too many wrong attempts – Studio is locked for ${BLOCK_MIN} min.` : `Wrong ${lock.type === "pin" ? "PIN" : "code"}. Attempts left: ${MAX_FAILS - fails}.`) : fails >= MAX_FAILS ? `Za dużo błędnych prób – Studio zablokowane na ${BLOCK_MIN} min.` : `Niepoprawny ${lock.type === "pin" ? "PIN" : "kod"}. Zostało prób: ${MAX_FAILS - fails}.` }, { status: 400 });
    }
    if (lock.fails || lock.blockedUntil) await saveLock(user.id, { ...lock, fails: 0, blockedUntil: undefined });
    await setUnlocked(user.id);
    return NextResponse.json({ ok: true });
  }

  if (action === "forgot") {
    if (!user.email) return NextResponse.json({ error: E("Brak adresu e-mail konta.") }, { status: 400 });
    const token = randomBytes(24).toString("base64url");
    await saveLock(user.id, { ...lock, reset: { token, until: new Date(Date.now() + 30 * 60000).toISOString() } });
    await sendEmail({
      to: user.email,
      subject: "Reset zabezpieczenia Lenslie Studio",
      html: emailLayout(
        "Reset PIN-u / kodu do Studio",
        ["Ktoś (mamy nadzieję, że Ty) poprosił o reset zabezpieczenia Lenslie Studio.", "Link działa 30 minut. Po kliknięciu ustawisz nowy PIN albo Google Authenticator. Jeśli to nie Ty – zignoruj tę wiadomość i zmień hasło do konta."],
        { label: "Zresetuj zabezpieczenie", url: `${siteUrl()}/api/studio/zamek?reset=${token}` },
      ),
    }).catch(() => undefined);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: E("Nieznana akcja.") }, { status: 400 });
}

// Link z maila: kasuje zabezpieczenie (tylko dla zalogowanego właściciela) i prowadzi do ustawienia nowego
export async function GET(req: Request) {
  const lang = await getLang();
  const E = errFor(lang);
  const en = lang === "en" && STUDIO_EN_READY;
  const { user } = await getUser();
  const url = new URL(req.url);
  if (!user) return NextResponse.redirect(new URL("/logowanie", url));
  const lock = await getLock(user.id);
  const t = url.searchParams.get("reset") ?? "";
  if (!lock.reset || lock.reset.token !== t || Date.parse(lock.reset.until) < Date.now()) return NextResponse.redirect(new URL("/panel/studio?zamek=wygasl", url));
  await saveLock(user.id, {});
  await clearUnlocked();
  return NextResponse.redirect(new URL("/panel/studio", url));
}

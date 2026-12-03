import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { NextResponse } from "next/server";
import { inbox } from "@/lib/inbox";
import { uidByShop, getShop, createVoucher, newToken, newCode, listVouchers } from "@/lib/vouchers";
import { getSettings, zl } from "@/lib/studio";
import { getPayout } from "@/lib/sales";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { getUserBrand } from "@/lib/profiles";

export const runtime = "nodejs";

const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

// Zamówienie bonu podarunkowego (strona /bony/<sklep>) – płatność prosto do fotografa
export async function POST(req: Request) {
  const E = errFor(await getLang());
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const uid = await uidByShop(str(b.shop, 40));
  if (!uid) return NextResponse.json({ error: E("Nie znaleziono strony z bonami.") }, { status: 404 });
  const shop = await getShop(uid);
  const prod = shop.products.find((p) => p.id === str(b.productId, 30) && p.active);
  if (!prod) return NextResponse.json({ error: E("Ten bon nie jest już dostępny.") }, { status: 400 });
  const payout = await getPayout(uid).catch(() => null);
  if (!payout?.account && !payout?.blik) return NextResponse.json({ error: E("Fotograf nie podał jeszcze danych do wpłaty. Napisz do niego bezpośrednio.") }, { status: 400 });
  const name = str(b.name, 100);
  const email = str(b.email, 120).toLowerCase();
  if (name.length < 3) return NextResponse.json({ error: E("Podaj swoje imię i nazwisko.") }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: E("Podaj poprawny e-mail – na niego wyślemy bon.") }, { status: 400 });
  // prosty bezpiecznik: najwyżej 5 nieopłaconych zamówień z jednego adresu
  const mine = (await listVouchers(uid)).filter((v) => v.buyer.email === email && v.status === "awaiting");
  if (mine.length >= 5) return NextResponse.json({ error: E("Masz już kilka nieopłaconych zamówień. Opłać je albo napisz do fotografa.") }, { status: 429 });

  const now = new Date().toISOString();
  const v = {
    id: `${Date.now().toString(36)}${newToken(3)}`,
    uid,
    productId: prod.id,
    name: prod.name,
    amount: prod.amount,
    theme: prod.theme,
    code: newCode(),
    token: newToken(18),
    buyer: { name, email, phone: str(b.phone, 30) || undefined },
    recipient: str(b.recipient, 100),
    message: str(b.message, 400),
    status: "awaiting" as const,
    createdAt: now,
    months: prod.months,
  };
  await createVoucher(v);
  await inbox(uid, { kind: "voucher", title: `Nowe zamówienie bonu: ${v.name} (${zl(v.amount)})`, text: `${name}${v.recipient ? ` · dla: ${v.recipient}` : ""} · czeka na wpłatę`, url: "/panel/studio?tab=bony" });

  const settings = await getSettings(uid);
  const brand = await getUserBrand(uid).catch(() => null);
  const from = brand?.studioName || settings?.seller?.name || "Fotograf";
  const link = `${siteUrl()}/bon/${v.token}`;
  await sendEmail({
    to: email,
    subject: `Zamówienie bonu – ${from}`,
    fromName: `${from} przez Lenslie`,
    replyTo: settings?.seller?.email || brand?.email || undefined,
    html: emailLayout(
      "Dziękujemy za zamówienie bonu",
      [
        `Zamówiłeś(-aś) bon „${v.name}” o wartości ${zl(v.amount)}.`,
        `Wpłać kwotę bezpośrednio fotografowi – dane do przelewu i BLIK znajdziesz pod linkiem. W tytule wpisz kod ${v.code}.`,
        "Gdy fotograf potwierdzi wpłatę, dostaniesz maila z gotowym bonem do wydruku.",
      ],
      { label: "Dane do wpłaty", url: link },
    ),
  }).catch(() => undefined);
  const to = settings?.seller?.email || brand?.email;
  if (to)
    await sendEmail({
      to,
      subject: `🎁 Nowe zamówienie bonu: ${v.name} (${zl(v.amount)})`,
      html: emailLayout(
        "Nowe zamówienie bonu",
        [`${name} (${email}) zamówił(a) bon „${v.name}” za ${zl(v.amount)}${v.recipient ? ` dla: ${v.recipient}` : ""}.`, `Gdy wpłata z tytułem ${v.code} pojawi się na Twoim koncie, potwierdź ją w Studio – kupujący od razu dostanie bon.`],
        { label: "Otwórz bony w Studio", url: `${siteUrl()}/panel/studio?tab=bony` },
      ),
    }).catch(() => undefined);
  return NextResponse.json({ ok: true, redirect: `/bon/${v.token}` });
}

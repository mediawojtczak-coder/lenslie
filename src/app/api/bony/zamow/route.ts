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
  const en = shop.lang === "en";
  const E2 = errFor(en ? "en" : "pl", true);
  const payout = await getPayout(uid).catch(() => null);
  if (!payout?.account && !payout?.blik && !payout?.paypal) return NextResponse.json({ error: E2("Fotograf nie podał jeszcze danych do wpłaty. Napisz do niego bezpośrednio.") }, { status: 400 });
  const name = str(b.name, 100);
  const email = str(b.email, 120).toLowerCase();
  if (name.length < 3) return NextResponse.json({ error: E2("Podaj swoje imię i nazwisko.") }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: E2("Podaj poprawny e-mail – na niego wyślemy bon.") }, { status: 400 });
  // prosty bezpiecznik: najwyżej 5 nieopłaconych zamówień z jednego adresu
  const mine = (await listVouchers(uid)).filter((v) => v.buyer.email === email && v.status === "awaiting");
  if (mine.length >= 5) return NextResponse.json({ error: E2("Masz już kilka nieopłaconych zamówień. Opłać je albo napisz do fotografa.") }, { status: 429 });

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
    ...(en ? { lang: "en" as const } : {}),
    ...(shop.cur ? { cur: shop.cur } : {}),
  };
  await createVoucher(v);
  await inbox(
    uid,
    en
      ? { kind: "voucher", title: `New voucher order: ${v.name} (${zl(v.amount, v.cur)})`, text: `${name}${v.recipient ? ` · for ${v.recipient}` : ""} · awaiting payment`, url: "/panel/studio?tab=bony" }
      : { kind: "voucher", title: `Nowe zamówienie bonu: ${v.name} (${zl(v.amount, v.cur)})`, text: `${name}${v.recipient ? ` · dla: ${v.recipient}` : ""} · czeka na wpłatę`, url: "/panel/studio?tab=bony" },
  );

  const settings = await getSettings(uid);
  const brand = await getUserBrand(uid).catch(() => null);
  const from = brand?.studioName || settings?.seller?.name || (en ? "Photographer" : "Fotograf");
  const link = `${siteUrl()}/bon/${v.token}`;
  const to = settings?.seller?.email || brand?.email;
  if (en) {
    await sendEmail({
      to: email,
      subject: `Your voucher order – ${from}`,
      fromName: `${from} via Lenslie`,
      replyTo: settings?.seller?.email || brand?.email || undefined,
      html: emailLayout(
        "Thank you for your order",
        [
          `You've ordered the “${v.name}” voucher worth ${zl(v.amount, v.cur)}.`,
          `Please pay the photographer directly – you'll find the payment details at the link. Use the code ${v.code} as the payment reference.`,
          "Once the photographer confirms your payment, you'll get an e-mail with the voucher ready to print.",
        ],
        { label: "Payment details", url: link },
        "en",
      ),
    }).catch(() => undefined);
    if (to)
      await sendEmail({
        to,
        subject: `🎁 New voucher order: ${v.name} (${zl(v.amount, v.cur)})`,
        html: emailLayout(
          "New voucher order",
          [
            `${name} (${email}) ordered the “${v.name}” voucher for ${zl(v.amount, v.cur)}${v.recipient ? ` for ${v.recipient}` : ""}.`,
            `When a payment with the reference ${v.code} reaches your account, confirm it in Studio – the buyer gets the voucher straight away.`,
          ],
          { label: "Open vouchers in Studio", url: `${siteUrl()}/panel/studio?tab=bony` },
          "en",
        ),
      }).catch(() => undefined);
    return NextResponse.json({ ok: true, redirect: `/bon/${v.token}` });
  }
  await sendEmail({
    to: email,
    subject: `Zamówienie bonu – ${from}`,
    fromName: `${from} przez Lenslie`,
    replyTo: settings?.seller?.email || brand?.email || undefined,
    html: emailLayout(
      "Dziękujemy za zamówienie bonu",
      [
        `Zamówiłeś(-aś) bon „${v.name}” o wartości ${zl(v.amount, v.cur)}.`,
        `Wpłać kwotę bezpośrednio fotografowi – dane do przelewu i BLIK znajdziesz pod linkiem. W tytule wpisz kod ${v.code}.`,
        "Gdy fotograf potwierdzi wpłatę, dostaniesz maila z gotowym bonem do wydruku.",
      ],
      { label: "Dane do wpłaty", url: link },
    ),
  }).catch(() => undefined);
  if (to)
    await sendEmail({
      to,
      subject: `🎁 Nowe zamówienie bonu: ${v.name} (${zl(v.amount, v.cur)})`,
      html: emailLayout(
        "Nowe zamówienie bonu",
        [`${name} (${email}) zamówił(a) bon „${v.name}” za ${zl(v.amount, v.cur)}${v.recipient ? ` dla: ${v.recipient}` : ""}.`, `Gdy wpłata z tytułem ${v.code} pojawi się na Twoim koncie, potwierdź ją w Studio – kupujący od razu dostanie bon.`],
        { label: "Otwórz bony w Studio", url: `${siteUrl()}/panel/studio?tab=bony` },
      ),
    }).catch(() => undefined);
  return NextResponse.json({ ok: true, redirect: `/bon/${v.token}` });
}

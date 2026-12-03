import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { isUnlocked } from "@/lib/studio-lock";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed, getSettings, zl } from "@/lib/studio";
import { getShop, saveShop, getVoucher, saveVoucher, deleteVoucher, newToken, type VoucherProduct } from "@/lib/vouchers";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { getUserBrand } from "@/lib/profiles";
import { studioLangFor } from "@/lib/studio-lang";

export const runtime = "nodejs";

const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

// Bony podarunkowe – panel fotografa: oferta bonów i zamówienia
export async function POST(req: Request) {
  const E = errFor(await getLang());
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) return NextResponse.json({ error: E("Brak dostępu.") }, { status: 403 });
  if (!(await isUnlocked(user.id))) return NextResponse.json({ error: E("Studio jest zablokowane – odśwież stronę i podaj PIN albo kod.") }, { status: 423 });
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = str(b.action, 30);
  const shop = await getShop(user.id);

  if (action === "product-save") {
    const p = (b.product ?? {}) as Record<string, unknown>;
    const amount = Math.round(Number(String(p.amount ?? "").replace(",", ".")) * 100) / 100;
    const name = str(p.name, 80);
    if (!name) return NextResponse.json({ error: E("Podaj nazwę bonu.") }, { status: 400 });
    if (!(amount >= 10 && amount <= 50000)) return NextResponse.json({ error: E("Podaj kwotę bonu (od 10 zł).") }, { status: 400 });

    const theme = p.theme === "blush" || p.theme === "ink" ? p.theme : "gold";
    const prod: VoucherProduct = {
      id: str(p.id, 30) || newToken(6),
      name,
      amount,
      description: str(p.description, 600),
      months: Math.min(36, Math.max(1, Math.round(Number(p.months) || 12))),
      theme,
      active: p.active !== false,
    };
    const i = shop.products.findIndex((x) => x.id === prod.id);
    // język i waluta strony z bonami = język panelu Studio i waluta z ustawień (w chwili zapisu bonu)
    const L = await studioLangFor(user.email);
    shop.lang = L;
    shop.cur = (await getSettings(user.id))?.cur ?? (L === "en" ? "EUR" : "PLN");
    if (i >= 0) shop.products[i] = prod;
    else {
      if (shop.products.length >= 20) return NextResponse.json({ error: E("Za dużo rodzajów bonów.") }, { status: 400 });
      shop.products.push(prod);
    }
    await saveShop(user.id, shop);
    return NextResponse.json({ ok: true });
  }

  if (action === "product-delete") {
    shop.products = shop.products.filter((x) => x.id !== str(b.productId, 30));
    await saveShop(user.id, shop);
    return NextResponse.json({ ok: true });
  }

  if (action === "intro") {
    shop.intro = str(b.intro, 800);
    await saveShop(user.id, shop);
    return NextResponse.json({ ok: true });
  }

  const v = await getVoucher(user.id, str(b.voucherId, 40));
  if (!v) return NextResponse.json({ error: E("Nie znaleziono bonu.") }, { status: 404 });

  if (action === "delete") {
    if (v.status !== "awaiting" && v.status !== "cancelled") return NextResponse.json({ error: E("Opłaconego bonu nie można usunąć – możesz go anulować.") }, { status: 400 });
    await deleteVoucher(v);
    return NextResponse.json({ ok: true });
  }

  if (action === "status" || action === "resend") {
    const next = action === "resend" ? v.status : str(b.status, 12);
    if (!["awaiting", "paid", "used", "cancelled"].includes(next)) return NextResponse.json({ error: E("Zły status.") }, { status: 400 });
    const now = new Date();
    const becamePaid = next === "paid" && v.status === "awaiting";
    v.status = next as typeof v.status;
    if (becamePaid) {
      v.paidAt = now.toISOString();
      const until = new Date(now);
      until.setMonth(until.getMonth() + v.months);
      v.validUntil = until.toISOString().slice(0, 10);
    }
    if (next === "used") v.usedAt = now.toISOString();
    if (next !== "used") v.usedAt = undefined;
    await saveVoucher(v);
    // po potwierdzeniu wpłaty kupujący dostaje bon
    if (becamePaid || (action === "resend" && v.status === "paid")) {
      const settings = await getSettings(user.id);
      const brand = await getUserBrand(user.id).catch(() => null);
      const en = v.lang === "en";
      const from = brand?.studioName || settings?.seller?.name || (en ? "Your photographer" : "Twój fotograf");
      if (en) {
        await sendEmail({
          to: v.buyer.email,
          subject: `Your gift voucher – ${from}`,
          fromName: `${from} via Lenslie`,
          replyTo: settings?.seller?.email || user.email || undefined,
          html: emailLayout(
            "Your gift voucher is ready 🎁",
            [
              `Thank you! Your payment has arrived and the “${v.name}” voucher worth ${zl(v.amount, v.cur)}${v.recipient ? ` for ${v.recipient}` : ""} is ready.`,
              `Voucher code: ${v.code}. Valid until ${new Date(v.validUntil!).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`,
              "Open the link to print it or save it as a PDF to give as a gift.",
            ],
            { label: "View and print the voucher", url: `${siteUrl()}/bon/${v.token}` },
            "en",
          ),
        }).catch(() => undefined);
        return NextResponse.json({ ok: true });
      }
      await sendEmail({
        to: v.buyer.email,
        subject: `Twój bon podarunkowy – ${from}`,
        fromName: `${from} przez Lenslie`,
        replyTo: settings?.seller?.email || user.email || undefined,
        html: emailLayout(
          "Bon podarunkowy gotowy 🎁",
          [
            `Dziękujemy! Wpłata dotarła, a bon „${v.name}” o wartości ${zl(v.amount, v.cur)}${v.recipient ? ` dla: ${v.recipient}` : ""} jest gotowy.`,
            `Kod bonu: ${v.code}. Ważny do ${new Date(v.validUntil!).toLocaleDateString("pl-PL")}.`,
            "Pod linkiem możesz go wydrukować albo zapisać jako PDF i podarować.",
          ],
          { label: "Zobacz i wydrukuj bon", url: `${siteUrl()}/bon/${v.token}` },
        ),
      }).catch(() => undefined);
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: E("Nieznana akcja.") }, { status: 400 });
}

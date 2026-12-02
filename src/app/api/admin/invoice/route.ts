import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { getOrder, saveOrder } from "@/lib/p24";
import { sendEmail } from "@/lib/email";
import { COMPANY } from "@/lib/company";
import { invoiceMail } from "@/lib/invoice-mail";
import { orderAmount } from "@/lib/invoice-groups";

export const runtime = "nodejs";

// Oznacza fakturę jako wystawioną (albo cofa oznaczenie) albo wysyła fakturę PDF mailem do fotografa
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const form = await req.formData().catch(() => null);
  // jedna płatność albo kilka (faktura zbiorcza): „sid1,sid2,…”
  const sids = String(form?.get("sid") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 100);
  const orders = (await Promise.all(sids.map((s) => getOrder(s)))).filter((o): o is NonNullable<typeof o> => Boolean(o));
  const order = orders[orders.length - 1];
  const back = (q = "") => NextResponse.redirect(new URL(`/admin${q}#faktury`, req.url), 303);
  if (!order) return back("?faktura=brak");

  const file = form?.get("pdf");
  if (file && typeof file !== "string" && file.size > 0) {
    if (file.size > 5 * 1024 * 1024 || !/\.pdf$/i.test(file.name)) return back("?faktura=plik");
    const content = Buffer.from(await file.arrayBuffer()).toString("base64");
    const en = order.gateway === "stripe" || Boolean(order.invoice?.country);
    const what = order.description.replace(/^Lenslie [–-] /, "");
    const paid = new Date(order.paidAt ?? order.createdAt).toLocaleDateString(en ? "en-GB" : "pl-PL", { timeZone: "Europe/Warsaw" });
    const amount = order.foreign && en
      ? `${order.foreign.amount.toFixed(2)} ${order.foreign.cur.toUpperCase()}`
      : `${(order.amount / 100).toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł`;
    const name = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 80) || "faktura.pdf";
    const multi = orders.length > 1;
    const loc = en ? "en-GB" : "pl-PL";
    const day = (o: typeof order) => new Date(o.paidAt ?? o.createdAt).toLocaleDateString(loc, { timeZone: "Europe/Warsaw" });
    const items = multi ? orders.map((o) => ({ what: o.description.replace(/^Lenslie [–-] /, ""), paid: day(o), amount: orderAmount(o) })) : undefined;
    const sumPln = orders.reduce((a, o) => a + o.amount / 100, 0);
    const sumFx = orders.reduce((a, o) => a + (o.foreign?.amount ?? 0), 0);
    const html = invoiceMail({
      what: multi ? (en ? `Lenslie services – ${orders.length} payments` : `Usługi Lenslie – ${orders.length} płatności`) : what,
      amount: multi ? (order.foreign && en ? `${sumFx.toFixed(2)} ${order.foreign.cur.toUpperCase()}` : `${sumPln.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł`) : amount,
      paid: multi ? `${day(orders[0])} – ${day(order)}` : paid,
      file: name,
      company: order.invoice?.company || order.email,
      en,
      items,
    });
    const ok = await sendEmail({
      to: order.email,
      subject: multi ? (en ? "Invoice – Lenslie services" : "Faktura zbiorcza – Lenslie") : en ? `Invoice – ${what}` : `Faktura – ${what}`,
      html,
      replyTo: COMPANY.email,
      fromName: "Lenslie",
      attachments: [{ filename: name, content }],
    });
    if (!ok) return back("?faktura=blad");
    const at = new Date().toISOString();
    for (const o of orders) await saveOrder({ ...o, invoiceIssued: true, invoiceSentAt: at });
    return back("?faktura=wyslana");
  }

  for (const o of orders) await saveOrder({ ...o, invoiceIssued: form?.get("issued") === "1" });
  return back();
}

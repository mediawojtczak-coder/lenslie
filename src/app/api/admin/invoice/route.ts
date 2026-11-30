import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { getOrder, saveOrder } from "@/lib/p24";
import { sendEmail, emailLayout } from "@/lib/email";
import { COMPANY } from "@/lib/company";

export const runtime = "nodejs";

// Oznacza fakturę jako wystawioną (albo cofa oznaczenie) albo wysyła fakturę PDF mailem do fotografa
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const order = await getOrder(String(form?.get("sid") ?? ""));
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
    const footer = `${COMPANY.name}, ${COMPANY.address}, NIP ${COMPANY.nip}`;
    const html = en
      ? emailLayout("Your invoice", [
          "Hello,",
          `Please find attached the invoice for: ${what} (${amount}, paid on ${paid}).`,
          "The invoice is issued without VAT – the seller is VAT-exempt under Art. 113(1) of the Polish VAT Act.",
          "Thank you for using Lenslie. If you have any questions, just reply to this email.",
          footer,
        ], undefined, "en")
      : emailLayout("Twoja faktura", [
          "Dzień dobry,",
          `w załączniku przesyłamy fakturę za: ${what} (${amount}, opłacone ${paid}).`,
          "Faktura jest bez VAT – sprzedawca korzysta ze zwolnienia na podstawie art. 113 ust. 1 ustawy o VAT.",
          "Dziękujemy, że korzystasz z Lenslie. W razie pytań po prostu odpowiedz na tę wiadomość.",
          footer,
        ]);
    const name = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 80) || "faktura.pdf";
    const ok = await sendEmail({
      to: order.email,
      subject: en ? `Invoice – ${what}` : `Faktura – ${what}`,
      html,
      replyTo: COMPANY.email,
      fromName: "Lenslie",
      attachments: [{ filename: name, content }],
    });
    if (!ok) return back("?faktura=blad");
    await saveOrder({ ...order, invoiceIssued: true, invoiceSentAt: new Date().toISOString() });
    return back("?faktura=wyslana");
  }

  await saveOrder({ ...order, invoiceIssued: form?.get("issued") === "1" });
  return back();
}

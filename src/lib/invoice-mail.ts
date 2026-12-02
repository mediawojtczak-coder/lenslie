import { siteUrl } from "@/lib/email";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Mail z fakturą PDF w załączniku (wysyłany z panelu admina)
export function invoiceMail(o: { what: string; amount: string; paid: string; file: string; company: string; en: boolean; items?: { what: string; paid: string; amount: string }[] }) {
  const t = o.en
    ? { title: "Your invoice", hi: "Hello,", lead: "thank you for your payment. Your invoice is attached to this email.", what: "For", amount: "Amount", paid: "Paid on", buyer: "Buyer", file: "Attachment", vat: "No VAT – the seller is VAT-exempt under Art. 113(1) of the Polish VAT Act.", q: "Questions? Just reply to this email.", thanks: "Thank you for using Lenslie." }
    : { title: "Twoja faktura", hi: "Dzień dobry,", lead: "dziękujemy za płatność. W załączniku przesyłamy fakturę.", what: "Za co", amount: "Kwota", paid: "Data płatności", buyer: "Nabywca", file: "Załącznik", vat: "Faktura bez VAT – sprzedawca korzysta ze zwolnienia na podstawie art. 113 ust. 1 ustawy o VAT.", q: "Masz pytania? Po prostu odpowiedz na tę wiadomość.", thanks: "Dziękujemy, że korzystasz z Lenslie." };
  const row = (k: string, v: string) =>
    `<tr><td style="padding:9px 0;border-bottom:1px solid #f1ebe6;font-size:13px;color:#958c85;width:40%">${esc(k)}</td><td style="padding:9px 0;border-bottom:1px solid #f1ebe6;font-size:14px;text-align:right">${esc(v)}</td></tr>`;
  return `<!doctype html><html lang="${o.en ? "en" : "pl"}"><body style="margin:0;background:#f8f4f1;font-family:Helvetica,Arial,sans-serif;color:#3b3633">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
<p style="font-family:Georgia,serif;font-size:24px;letter-spacing:.04em;margin:0 0 28px"><img src="${siteUrl()}/icon-192.png" alt="" width="30" height="30" style="vertical-align:-6px;margin-right:10px;border-radius:7px">Lenslie</p>
<div style="background:#fff;border-radius:10px;padding:32px 28px">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:24px;margin:0 0 18px">${esc(t.title)}</h1>
<p style="font-size:15px;line-height:1.6;margin:0 0 4px">${esc(t.hi)}</p>
<p style="font-size:15px;line-height:1.6;margin:0 0 22px">${esc(t.lead)}</p>
<p style="font-family:Georgia,serif;font-size:34px;margin:0 0 6px">${esc(o.amount)}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:8px 0 20px">
${row(t.what, o.what)}${row(t.paid, o.paid)}${row(t.buyer, o.company)}${row(t.file, o.file)}
</table>
${o.items?.length ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:0 0 20px">${o.items.map((i) => `<tr><td style="padding:7px 0;border-bottom:1px solid #f1ebe6;font-size:13px;color:#958c85;white-space:nowrap;padding-right:12px">${esc(i.paid)}</td><td style="padding:7px 0;border-bottom:1px solid #f1ebe6;font-size:13px">${esc(i.what)}</td><td style="padding:7px 0;border-bottom:1px solid #f1ebe6;font-size:13px;text-align:right;white-space:nowrap;padding-left:12px">${esc(i.amount)}</td></tr>`).join("")}</table>` : ""}
<p style="font-size:13px;line-height:1.6;color:#958c85;margin:0 0 18px">${esc(t.vat)}</p>
<p style="font-size:15px;line-height:1.6;margin:0 0 4px">${esc(t.thanks)}</p>
<p style="font-size:15px;line-height:1.6;margin:0">${esc(t.q)}</p>
</div>
<p style="font-size:12px;line-height:1.6;color:#958c85;margin:20px 0 0"><a href="${siteUrl()}" style="color:#958c85">lenslie.com</a></p>
</div></body></html>`;
}

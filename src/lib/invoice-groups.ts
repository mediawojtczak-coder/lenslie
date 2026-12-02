import type { Order } from "@/lib/p24";

// Faktury do wystawienia pogrupowane po nabywcy (ten sam NIP/e-mail i waluta) – z kilku płatności jedna faktura zbiorcza
export type InvoiceGroup = { key: string; orders: Order[]; company: string; taxId: string; address: string; email: string; en: boolean; total: string };

const isEn = (o: Order) => o.gateway === "stripe" || Boolean(o.invoice?.country);
export const orderAmount = (o: Order) =>
  o.foreign && isEn(o) ? `${o.foreign.amount.toFixed(2)} ${o.foreign.cur.toUpperCase()}` : `${(o.amount / 100).toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł`;

export function groupInvoices(todo: Order[]): InvoiceGroup[] {
  const map = new Map<string, Order[]>();
  for (const o of todo) {
    const inv = o.invoice!;
    const cur = o.foreign && isEn(o) ? o.foreign.cur : "pln";
    const k = `${(inv.nip || "").replace(/\W/g, "") || o.email.toLowerCase()}|${cur}`;
    map.set(k, [...(map.get(k) ?? []), o]);
  }
  return [...map.entries()].map(([key, orders]) => {
    orders.sort((a, b) => (a.paidAt ?? a.createdAt).localeCompare(b.paidAt ?? b.createdAt));
    const o = orders[orders.length - 1];
    const inv = o.invoice!;
    const en = isEn(o);
    const foreign = Boolean(o.foreign && en);
    const sum = orders.reduce((a, x) => a + (foreign ? (x.foreign?.amount ?? 0) : x.amount / 100), 0);
    return {
      key,
      orders,
      company: inv.company,
      taxId: inv.country ? `${inv.country} ${inv.nip || "–"}` : inv.nip,
      address: `${inv.street}, ${inv.postcode} ${inv.city}`,
      email: o.email,
      en,
      total: foreign ? `${sum.toFixed(2)} ${o.foreign!.cur.toUpperCase()}` : `${sum.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł`,
    };
  });
}

// Najbliższy 20. dzień miesiąca (dziś, jeśli jest 20.)
export function nextInvoiceDay(now = new Date()) {
  const pl = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Warsaw" }));
  const d = new Date(pl.getFullYear(), pl.getMonth(), 20);
  if (pl.getDate() > 20) d.setMonth(d.getMonth() + 1);
  return d;
}

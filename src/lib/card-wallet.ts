import { spend, getWallet, zlFromGr, type WalletCur } from "@/lib/wallet";
import { fmtCur } from "@/lib/foreign-prices";
import { stripeCurrency } from "@/lib/stripe";
import { foreignAmount } from "@/lib/checkout";
import type { Order } from "@/lib/p24";

// Płatność z salda: w wersji angielskiej z kartą – z salda w walucie fotografa (kwota z cennika w €/$/£),
// w polskiej – z salda w złotych. Zwraca false, gdy środków jest za mało,
// a po udanej płatności: walutę i kwotę faktycznie pobraną (do powiadomień dla administratora).
export type Spent = { cur: WalletCur | null; gr: number };
export async function spendAny(
  user: { id: string; email?: string | null },
  plnGrosze: number,
  description: string,
  ref: string,
  ctx: { action: Order["action"]; galleryId?: string },
) {
  const cur = await stripeCurrency(user.email).catch(() => null);
  if (cur) {
    const pseudo = { action: ctx.action, amount: plnGrosze, galleryId: ctx.galleryId ?? "" } as Order;
    const amt = await foreignAmount(pseudo, cur);
    if (amt != null) {
      const gr = Math.round(amt * 100);
      return (await spend(user.id, gr, description, ref, cur)) ? ({ cur, gr } as Spent) : false;
    }
  }
  return (await spend(user.id, plnGrosze, description, ref)) ? ({ cur: null, gr: plnGrosze } as Spent) : false;
}

// Kwota w walucie salda: „5,00 zł” albo „US$2.00”
export const spentLabel = (s: Spent) => (s.cur ? fmtCur(s.gr / 100, s.cur) : zlFromGr(s.gr));
// Ile zostało na saldzie, z którego zapłacono
export const leftLabel = async (uid: string, s: Spent) => {
  const w = await getWallet(uid, s.cur);
  return s.cur ? fmtCur(w.balance / 100, s.cur) : zlFromGr(w.balance);
};

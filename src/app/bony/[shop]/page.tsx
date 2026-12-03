import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { uidByShop, getShop } from "@/lib/vouchers";
import { getSettings, zl } from "@/lib/studio";
import { getUserBrand } from "@/lib/profiles";
import VoucherOrder from "./VoucherOrder";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ shop: string }> }): Promise<Metadata> {
  const uid = await uidByShop((await params).shop);
  const [brand, shop] = uid ? await Promise.all([getUserBrand(uid).catch(() => null), getShop(uid)]) : [null, null];
  const en = shop?.lang === "en";
  return { title: `${en ? "Gift vouchers" : "Bony podarunkowe"}${brand?.studioName ? ` – ${brand.studioName}` : ""}`, robots: { index: false, follow: false } };
}

// Publiczna strona z bonami podarunkowymi fotografa
export default async function Bony({ params }: { params: Promise<{ shop: string }> }) {
  const { shop: token } = await params;
  const uid = await uidByShop(token);
  if (!uid) notFound();
  const [shop, brand, settings] = await Promise.all([getShop(uid), getUserBrand(uid).catch(() => null), getSettings(uid)]);
  const en = shop.lang === "en";
  const studio = brand?.studioName || settings?.seller?.name || (en ? "Photographer" : "Fotograf");
  const products = shop.products.filter((p) => p.active);
  return (
    <main className="um vb" lang={en ? "en" : "pl"}>
      <header className="um-head">
        {brand?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logoUrl} alt={studio} className="um-logo" />
        ) : (
          <p className="um-studio">{studio}</p>
        )}
        <h1>{en ? "Gift vouchers" : "Bony podarunkowe"}</h1>
        <p className="um-sub">
          {shop.intro || (en ? "Give someone beautiful photos – a photo session voucher is a gift that lasts for years." : "Podaruj komuś wyjątkowe zdjęcia – bon na sesję to prezent, który zostaje na lata.")}
        </p>
      </header>
      {products.length === 0 ? (
        <p className="um-note" style={{ textAlign: "center" }}>
          {en ? "There are no vouchers available right now." : "W tej chwili nie ma dostępnych bonów."}
        </p>
      ) : (
        <VoucherOrder shop={token} products={products.map((p) => ({ id: p.id, name: p.name, amount: p.amount, amountLabel: zl(p.amount, shop.cur), description: p.description, months: p.months, theme: p.theme }))} lang={en ? "en" : "pl"} />
      )}
      <p className="um-foot">{en ? `Your payment goes directly to ${studio}. Page made with Lenslie Studio.` : `Płatność trafia bezpośrednio do ${studio}. Strona przygotowana w Lenslie Studio.`}</p>
    </main>
  );
}

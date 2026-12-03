import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { voucherByToken } from "@/lib/vouchers";
import { getSettings, zl } from "@/lib/studio";
import { getUserBrand } from "@/lib/profiles";
import { getPayout } from "@/lib/sales";
import PrintButton from "../../umowa/[token]/PrintButton";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const v = await voucherByToken((await params).token).catch(() => null);
  return { title: v?.lang === "en" ? "Gift voucher | Lenslie" : "Bon podarunkowy | Lenslie", robots: { index: false, follow: false } };
}

// Bon podarunkowy: przed wpłatą – dane do przelewu; po wpłacie – bon do wydruku
export default async function Bon({ params }: { params: Promise<{ token: string }> }) {
  const v = await voucherByToken((await params).token);
  if (!v) notFound();
  const [brand, settings] = await Promise.all([getUserBrand(v.uid).catch(() => null), getSettings(v.uid)]);
  const en = v.lang === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const plDay = (d: string) => new Date(d).toLocaleDateString(en ? "en-GB" : "pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" });
  const m$ = (n: number) => zl(n, v.cur);
  const studio = brand?.studioName || settings?.seller?.name || t("Fotograf", "Photographer");

  if (v.status === "awaiting" || v.status === "cancelled") {
    const payout = v.status === "awaiting" ? await getPayout(v.uid).catch(() => null) : null;
    const digits = payout?.account?.replace(/\s/g, "") ?? "";
    const qr = !en && /^\d{26}$/.test(digits)
      ? await QRCode.toDataURL(`|PL|${digits}|${String(Math.round(v.amount * 100)).padStart(6, "0")}|${(payout?.holder ?? "").slice(0, 20)}|${v.code}|||`, { width: 320, margin: 1, color: { dark: "#3b3633", light: "#ffffff" } }).catch(() => null)
      : null;
    return (
      <main className="um" lang={en ? "en" : "pl"}>
        <header className="um-head">
          <p className="um-studio">{studio}</p>
          <h1>{v.status === "cancelled" ? t("Zamówienie anulowane", "Order cancelled") : t("Prawie gotowe", "Almost there")}</h1>
          <p className="um-sub">
            {en ? `“${v.name}” voucher` : `Bon „${v.name}”`} · {m$(v.amount)}
            {v.recipient ? ` · ${t("dla", "for")}: ${v.recipient}` : ""}
          </p>
        </header>
        {v.status === "awaiting" && payout && (
          <section className="um-box um-pay">
            <h2>{t("Wpłata", "Payment")}</h2>
            <p className="um-note">
              {en
                ? `Please pay the photographer directly. Once they confirm your payment, you'll get the voucher by e-mail (${v.buyer.email}).`
                : `Wpłać kwotę bezpośrednio fotografowi. Gdy potwierdzi wpłatę, dostaniesz mailem gotowy bon (${v.buyer.email}).`}
            </p>
            <dl className="um-sum">
              <div>
                <dt>{t("Kwota", "Amount")}</dt>
                <dd>{m$(v.amount)}</dd>
              </div>
              {payout.account && (
                <>
                  <div>
                    <dt>{t("Odbiorca", "Payee")}</dt>
                    <dd>{payout.holder}</dd>
                  </div>
                  <div>
                    <dt>{t("Numer konta", "Account number / IBAN")}</dt>
                    <dd className="um-mono">{payout.account}</dd>
                  </div>
                  {en && payout.swift && (
                    <div>
                      <dt>SWIFT / BIC</dt>
                      <dd className="um-mono">{payout.swift}</dd>
                    </div>
                  )}
                </>
              )}
              <div>
                <dt>{t("Tytuł", "Reference")}</dt>
                <dd className="um-mono">{v.code}</dd>
              </div>
              {en && payout.paypal && (
                <div>
                  <dt>PayPal</dt>
                  <dd className="um-mono">{payout.paypal}</dd>
                </div>
              )}
              {!en && payout.blik && (
                <div>
                  <dt>BLIK na telefon</dt>
                  <dd className="um-mono">{payout.blik}</dd>
                </div>
              )}
            </dl>
            {qr && (
              <div className="um-qr">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="Kod QR do przelewu" width={160} height={160} />
                <span>Zeskanuj w aplikacji banku – dane przelewu uzupełnią się same.</span>
              </div>
            )}
          </section>
        )}
        <p className="um-foot">{t("Strona przygotowana w Lenslie Studio", "Page made with Lenslie Studio")} · lenslie.com</p>
      </main>
    );
  }

  return (
    <main className="vbp" lang={en ? "en" : "pl"}>
      <div className={`vb-print vb-${v.theme}${v.status === "used" ? " used" : ""}`}>
        <div className="vb-frame">
          {brand?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt={studio} className="vb-logo" />
          ) : (
            <p className="vb-studio">{studio}</p>
          )}
          <p className="vb-kick">{t("Bon podarunkowy", "Gift voucher")}</p>
          <h1>{v.name}</h1>
          <p className="vb-amount">{m$(v.amount)}</p>
          {v.recipient && (
            <p className="vb-for">
              {t("dla", "for")} <b>{v.recipient}</b>
            </p>
          )}
          {v.message && <p className="vb-msg">{en ? `“${v.message}”` : `„${v.message}”`}</p>}
          <div className="vb-meta">
            <span>
              {t("Kod", "Code")}: <b>{v.code}</b>
            </span>
            {v.validUntil && (
              <span>
                {t("Ważny do", "Valid until")} {plDay(v.validUntil)}
              </span>
            )}
          </div>
          <p className="vb-how">
            {t("Aby skorzystać z bonu, skontaktuj się z", "To use this voucher, contact")} {studio}
            {settings?.seller?.phone ? ` (${t("tel.", "phone")} ${settings.seller.phone})` : ""}
            {settings?.seller?.email ? ` · ${settings.seller.email}` : ""} {t("i podaj kod bonu.", "and give the voucher code.")}
          </p>
          {v.status === "used" && (
            <p className="vb-used">
              {t("Bon wykorzystany", "Voucher redeemed")} {v.usedAt ? plDay(v.usedAt) : ""}
            </p>
          )}
        </div>
      </div>
      <p className="um-print">
        <PrintButton label={t("Wydrukuj albo zapisz jako PDF", "Print or save as PDF")} />
      </p>
    </main>
  );
}

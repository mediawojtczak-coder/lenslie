import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { voucherByToken } from "@/lib/vouchers";
import { getSettings, zl } from "@/lib/studio";
import { getUserBrand } from "@/lib/profiles";
import { getPayout } from "@/lib/sales";
import PrintButton from "../../umowa/[token]/PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bon podarunkowy | Lenslie", robots: { index: false, follow: false } };

const plDay = (d: string) => new Date(d).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" });

// Bon podarunkowy: przed wpłatą – dane do przelewu; po wpłacie – bon do wydruku
export default async function Bon({ params }: { params: Promise<{ token: string }> }) {
  const v = await voucherByToken((await params).token);
  if (!v) notFound();
  const [brand, settings] = await Promise.all([getUserBrand(v.uid).catch(() => null), getSettings(v.uid)]);
  const studio = brand?.studioName || settings?.seller?.name || "Fotograf";

  if (v.status === "awaiting" || v.status === "cancelled") {
    const payout = v.status === "awaiting" ? await getPayout(v.uid).catch(() => null) : null;
    const digits = payout?.account?.replace(/\s/g, "") ?? "";
    const qr = /^\d{26}$/.test(digits)
      ? await QRCode.toDataURL(`|PL|${digits}|${String(Math.round(v.amount * 100)).padStart(6, "0")}|${(payout?.holder ?? "").slice(0, 20)}|${v.code}|||`, { width: 320, margin: 1, color: { dark: "#3b3633", light: "#ffffff" } }).catch(() => null)
      : null;
    return (
      <main className="um">
        <header className="um-head">
          <p className="um-studio">{studio}</p>
          <h1>{v.status === "cancelled" ? "Zamówienie anulowane" : "Prawie gotowe"}</h1>
          <p className="um-sub">
            Bon „{v.name}” · {zl(v.amount)}
            {v.recipient ? ` · dla: ${v.recipient}` : ""}
          </p>
        </header>
        {v.status === "awaiting" && payout && (
          <section className="um-box um-pay">
            <h2>Wpłata</h2>
            <p className="um-note">Wpłać kwotę bezpośrednio fotografowi. Gdy potwierdzi wpłatę, dostaniesz mailem gotowy bon ({v.buyer.email}).</p>
            <dl className="um-sum">
              <div>
                <dt>Kwota</dt>
                <dd>{zl(v.amount)}</dd>
              </div>
              {payout.account && (
                <>
                  <div>
                    <dt>Odbiorca</dt>
                    <dd>{payout.holder}</dd>
                  </div>
                  <div>
                    <dt>Numer konta</dt>
                    <dd className="um-mono">{payout.account}</dd>
                  </div>
                </>
              )}
              <div>
                <dt>Tytuł</dt>
                <dd className="um-mono">{v.code}</dd>
              </div>
              {payout.blik && (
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
        <p className="um-foot">Strona przygotowana w Lenslie Studio · lenslie.com</p>
      </main>
    );
  }

  return (
    <main className="vbp">
      <div className={`vb-print vb-${v.theme}${v.status === "used" ? " used" : ""}`}>
        <div className="vb-frame">
          {brand?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt={studio} className="vb-logo" />
          ) : (
            <p className="vb-studio">{studio}</p>
          )}
          <p className="vb-kick">Bon podarunkowy</p>
          <h1>{v.name}</h1>
          <p className="vb-amount">{zl(v.amount)}</p>
          {v.recipient && (
            <p className="vb-for">
              dla <b>{v.recipient}</b>
            </p>
          )}
          {v.message && <p className="vb-msg">„{v.message}”</p>}
          <div className="vb-meta">
            <span>
              Kod: <b>{v.code}</b>
            </span>
            {v.validUntil && <span>Ważny do {plDay(v.validUntil)}</span>}
          </div>
          <p className="vb-how">
            Aby skorzystać z bonu, skontaktuj się z {studio}
            {settings?.seller?.phone ? ` (tel. ${settings.seller.phone})` : ""}
            {settings?.seller?.email ? ` · ${settings.seller.email}` : ""} i podaj kod bonu.
          </p>
          {v.status === "used" && <p className="vb-used">Bon wykorzystany {v.usedAt ? plDay(v.usedAt) : ""}</p>}
        </div>
      </div>
      <p className="um-print">
        <PrintButton />
      </p>
    </main>
  );
}

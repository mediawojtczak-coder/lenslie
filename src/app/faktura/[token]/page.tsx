import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { invoiceByToken } from "@/lib/studio-invoices";
import { invoiceTotals } from "@/lib/ksef-xml";
import { qrUrl } from "@/lib/ksef";
import { zl } from "@/lib/studio";
import PrintButton from "../../umowa/[token]/PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Faktura | Lenslie", robots: { index: false, follow: false } };

const d = (s: string) => s.split("-").reverse().join(".");
const n2 = (v: number) => v.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Faktura do wydruku / PDF (link dla klienta); z kodem QR KSeF, gdy faktura jest w KSeF
export default async function Faktura({ params }: { params: Promise<{ token: string }> }) {
  const inv = await invoiceByToken((await params).token);
  if (!inv) notFound();
  const t = invoiceTotals(inv);
  const exempt = Boolean(t.by["zw"]);
  const sellerNip = inv.seller.nip;
  const seller = { name: inv.seller.name, a1: inv.seller.address1, a2: inv.seller.address2 };
  const unesc = (x: string) => x;
  const ks = inv.ksef?.state === "accepted" && inv.ksef.ksefNumber ? inv.ksef : null;
  const qr = ks ? await QRCode.toDataURL(qrUrl(ks.env, sellerNip, inv.issueDate, inv.xml), { width: 260, margin: 1 }).catch(() => null) : null;

  return (
    <main className="fv-page">
      <article className="fv">
        <header className="fv-head">
          <div>
            <p className="fv-kick">Faktura</p>
            <h1>nr {inv.number}</h1>
          </div>
          <dl className="fv-dates">
            <div>
              <dt>Data wystawienia</dt>
              <dd>
                {d(inv.issueDate)}
                {inv.place ? `, ${inv.place}` : ""}
              </dd>
            </div>
            <div>
              <dt>Data sprzedaży</dt>
              <dd>{d(inv.saleDate)}</dd>
            </div>
          </dl>
        </header>
        <section className="fv-parties">
          <div>
            <h2>Sprzedawca</h2>
            <p>
              <b>{unesc(seller.name)}</b>
              <br />
              {unesc(seller.a1)}
              <br />
              {unesc(seller.a2)}
              <br />
              NIP {sellerNip}
            </p>
          </div>
          <div>
            <h2>Nabywca</h2>
            <p>
              <b>{inv.buyer.name}</b>
              {inv.buyer.address1 && (
                <>
                  <br />
                  {inv.buyer.address1}
                </>
              )}
              {inv.buyer.address2 && (
                <>
                  <br />
                  {inv.buyer.address2}
                </>
              )}
              {inv.buyer.nip && (
                <>
                  <br />
                  NIP {inv.buyer.nip}
                </>
              )}
            </p>
          </div>
        </section>
        <table className="fv-table">
          <thead>
            <tr>
              <th>Lp.</th>
              <th>Nazwa</th>
              <th>Ilość</th>
              <th>Cena{exempt ? "" : " netto"}</th>
              <th>VAT</th>
              <th>Wartość{exempt ? "" : " netto"}</th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{l.name}</td>
                <td>
                  {l.qty} {l.unit}
                </td>
                <td>{n2(l.price)}</td>
                <td>{l.vat === "zw" ? "zw." : `${l.vat}%`}</td>
                <td>{n2(l.qty * l.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="fv-sum">
          {!exempt && (
            <>
              <p>
                <span>Razem netto</span>
                <b>{zl(t.net)}</b>
              </p>
              <p>
                <span>VAT</span>
                <b>{zl(t.vat)}</b>
              </p>
            </>
          )}
          <p className="fv-total">
            <span>Do zapłaty</span>
            <b>{zl(t.gross)}</b>
          </p>
          <p className="fv-paid">{inv.paid ? `Zapłacono ${d(inv.paid.date)}` : inv.dueDate ? `Termin płatności: ${d(inv.dueDate)}${inv.bankAccount ? ` · konto ${inv.bankAccount.replace(/(\d{2})(?=\d)/, "$1 ").replace(/(\d{4})(?=\d)/g, "$1 ")}` : ""}` : ""}</p>
        </div>
        {exempt && <p className="fv-note">Sprzedawca zwolniony z VAT – {inv.exemptBasis || "art. 113 ust. 1 ustawy o VAT"}.</p>}
        {ks && qr && (
          <div className="fv-ksef">
            <figure className="fv-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Kod QR weryfikacji faktury w KSeF" width={130} height={130} />
              <figcaption>{ks.ksefNumber}</figcaption>
            </figure>
            <p>
              Faktura wystawiona w Krajowym Systemie e-Faktur
              <br />
              <b>{ks.ksefNumber}</b>
              {ks.env !== "prod" && <em> (środowisko testowe – bez skutków prawnych)</em>}
            </p>
          </div>
        )}
      </article>
      <p className="um-print">
        <PrintButton />
      </p>
    </main>
  );
}

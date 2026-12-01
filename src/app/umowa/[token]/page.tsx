import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { clientByToken, contractHash, getSettings, coupleName, plDate, zl, paidTotal } from "@/lib/studio";
import { getUserBrand } from "@/lib/profiles";
import { getPayout } from "@/lib/sales";
import SignForm from "./SignForm";
import PrintButton from "./PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Umowa | Lenslie", robots: { index: false, follow: false } };

// Strona dla pary: treść umowy, podpis palcem, dane do wpłaty zadatku (bezpośrednio na konto fotografa)
export default async function Umowa({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await clientByToken(token);
  if (!c || c.status === "draft") notFound();
  const [settings, brand, payout] = await Promise.all([getSettings(c.uid), getUserBrand(c.uid).catch(() => null), getPayout(c.uid).catch(() => null)]);
  const studio = brand?.studioName || settings?.seller?.name || "Fotograf";
  const who = coupleName(c);
  const paid = paidTotal(c);
  const depositLeft = Math.max(0, Math.round((c.deposit - paid) * 100) / 100);
  const title = `Zadatek ${who} ${plDate(c.date)}`.slice(0, 32);
  const accountDigits = payout?.account?.replace(/\s/g, "") ?? "";
  // kod QR „przelew” (standard polskich banków): NIP|kraj|konto|kwota w groszach|odbiorca|tytuł|||
  const qr =
    c.status === "signed" && depositLeft > 0 && /^\d{26}$/.test(accountDigits)
      ? await QRCode.toDataURL(
          `|PL|${accountDigits}|${String(Math.round(depositLeft * 100)).padStart(6, "0")}|${(payout?.holder ?? "").slice(0, 20)}|${title}|||`,
          { width: 320, margin: 1, color: { dark: "#3b3633", light: "#ffffff" } },
        ).catch(() => null)
      : null;
  const paragraphs = c.body.split(/\n{2,}/);

  return (
    <main className="um">
      <header className="um-head">
        {brand?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logoUrl} alt={studio} className="um-logo" />
        ) : (
          <p className="um-studio">{studio}</p>
        )}
        <h1>{who}</h1>
        <p className="um-sub">
          {c.kind} · {plDate(c.date)}
          {c.place ? ` · ${c.place}` : ""}
        </p>
      </header>

      {c.status === "signed" && (
        <div className="um-done">
          <strong>✓ Umowa podpisana</strong>
          <span>
            {c.signed?.name} · {new Date(c.signed!.at).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", dateStyle: "long", timeStyle: "short" })}
          </span>
        </div>
      )}

      <section className="um-box">
        <h2>Podsumowanie</h2>
        <dl className="um-sum">
          <div>
            <dt>Wynagrodzenie</dt>
            <dd>{zl(c.price)}</dd>
          </div>
          {c.deposit > 0 && (
            <div>
              <dt>Zadatek</dt>
              <dd>
                {zl(c.deposit)}
                {paid >= c.deposit ? " · wpłacony ✓" : ""}
              </dd>
            </div>
          )}
          <div>
            <dt>Dopłata</dt>
            <dd>
              {zl(Math.max(0, c.price - c.deposit))}
              {c.balanceDue ? ` – ${c.balanceDue}` : ""}
            </dd>
          </div>
        </dl>
      </section>

      {c.status === "signed" && depositLeft > 0 && payout && (
        <section className="um-box um-pay">
          <h2>Wpłata zadatku</h2>
          <p className="um-note">Zadatek wpłacasz bezpośrednio fotografowi. Termin jest zarezerwowany od dnia wpłaty.</p>
          <dl className="um-sum">
            <div>
              <dt>Kwota</dt>
              <dd>{zl(depositLeft)}</dd>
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
                <div>
                  <dt>Tytuł</dt>
                  <dd>{title}</dd>
                </div>
              </>
            )}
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

      <section className="um-box um-doc">
        <h2>Treść umowy</h2>
        {paragraphs.map((p, i) => (
          <p key={i} className={i === 0 ? "um-title" : /^§/.test(p) ? "um-par" : undefined}>
            {p.split("\n").map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
        ))}
        {c.status === "signed" && c.signed && (
          <div className="um-signed">
            <div>
              <p className="um-k">Fotograf</p>
              <p>{settings?.seller?.name || studio}</p>
              <p className="um-k">zaakceptował treść, wysyłając umowę {c.sentAt ? new Date(c.sentAt).toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw" }) : ""}</p>
            </div>
            <div>
              <p className="um-k">Para</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.signed.signature} alt={`Podpis: ${c.signed.name}`} className="um-sig" />
              <p>{c.signed.name}</p>
              <p className="um-k">
                Zgoda na pokazanie zdjęć w portfolio: {c.signed.portfolio ? "tak" : "nie"} · kontrolny skrót treści: {c.signed.hash.slice(0, 12)}
              </p>
            </div>
          </div>
        )}
      </section>

      {c.status === "sent" ? (
        <section className="um-box">
          <h2>Podpis</h2>
          <SignForm token={token} hash={contractHash(c.body)} names={[c.nameA, c.nameB].filter(Boolean)} />
        </section>
      ) : (
        <p className="um-print">
          <PrintButton />
        </p>
      )}
      <p className="um-foot">Umowa przygotowana w Lenslie Studio · lenslie.com</p>
    </main>
  );
}

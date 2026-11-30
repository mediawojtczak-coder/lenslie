"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { tr, money } from "@/lib/lang";
import { fmtCur, type Cur } from "@/lib/foreign-prices";

// Sprzedaż zdjęć: klient wybiera zdjęcia do pakietu, za dodatkowe dopłaca fotografowi
export default function SaleCard({
  id,
  sale,
  watermark,
  hasPayout,
  card = null,
}: {
  id: string;
  sale: { enabled: boolean; included: number; extraPrice: number; cur?: Cur; packagePrice?: number; prepaid?: number } | null;
  watermark: boolean;
  hasPayout: boolean;
  // galeria angielska: waluta i płatność kartą (Stripe); ready – fotograf ma podłączone konto Stripe
  card?: { ready: boolean } | null;
}) {
  const router = useRouter();
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const [enabled, setEnabled] = useState(sale?.enabled ?? false);
  const [included, setIncluded] = useState(String(sale?.included ?? 10));
  const [price, setPrice] = useState(String(sale?.extraPrice ?? 20));
  const [pkgPrice, setPkgPrice] = useState(sale?.packagePrice ? String(sale.packagePrice) : "");
  const [prepaid, setPrepaid] = useState(sale?.prepaid ? String(sale.prepaid) : "");
  const [cur, setCur] = useState<Cur | "pln">(card && sale?.cur ? sale.cur : card ? "eur" : "pln");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const inc = Math.max(0, Math.floor(Number(included) || 0));
  const p = Math.max(0, Number(price.replace(",", ".")) || 0);
  const example = inc + 3;
  const pkgN = Math.max(0, Number(pkgPrice.replace(",", ".")) || 0);
  // waluta w etykietach: zł albo €/$/£ (galerie angielskie z płatnością kartą)
  const curLabel = card && cur !== "pln" ? fmtCur(0, cur).replace(/[\d.,\s]/g, "") : lang === "en" ? "PLN" : "zł";
  const preN = Math.max(0, Number(prepaid.replace(",", ".")) || 0);
  const fmt = (n: number) => (cur !== "pln" ? fmtCur(n, cur) : money(n, lang));

  async function save() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/galleries/${id}/sale`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", sale: { enabled, included, extraPrice: price, packagePrice: pkgPrice, prepaid, ...(card && cur !== "pln" ? { cur } : {}) } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t("Nie udało się zapisać.", "Could not save."));
      setMessage(t("Zapisano.", "Saved."));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Nie udało się zapisać.", "Could not save."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings-card" id="sprzedaz">
      <h2>{t("Sprzedaż zdjęć", "Photo sales")}</h2>
      <p>
        {t(
          "Klient wybiera zdjęcia do pakietu z sesji, a za każde kolejne dopłaca Tobie przelewem lub BLIK-iem. Po wpłacie jednym kliknięciem udostępniasz mu zdjęcia bez znaku wodnego.",
          card
            ? "Your client picks the photos included in the session package and pays for each extra photo by card, right in the gallery. The photos unlock automatically after payment."
            : "Your client picks the photos included in the session package and pays you for each extra photo by bank transfer. After payment, one click gives them the photos without the watermark.",
        )}
      </p>

      <label className="check">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        {t("Włącz wybór i sprzedaż zdjęć w tej galerii", "Turn on photo selection and sales in this gallery")}
      </label>

      {enabled && (
        <>
          <div className="sale-fields">
            <div>
              <label htmlFor="sale-inc">{t("Zdjęcia w pakiecie", "Photos included")}</label>
              <input id="sale-inc" type="number" min={0} max={2000} inputMode="numeric" value={included} onChange={(e) => setIncluded(e.target.value)} />
            </div>
            <div>
              <label htmlFor="sale-price">
                {card ? `Price per extra photo (${cur === "pln" ? "PLN" : fmtCur(0, cur).replace("0", "")})` : t("Cena dodatkowego zdjęcia (zł)", "Price per extra photo (PLN)")}
              </label>
              <input id="sale-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div>
              <label htmlFor="sale-pkg">{t(`Cena pakietu zdjęć (${curLabel}, opcjonalnie)`, `Package price (${curLabel}, optional)`)}</label>
              <input id="sale-pkg" inputMode="decimal" placeholder={t("np. 380", "e.g. 380")} value={pkgPrice} onChange={(e) => setPkgPrice(e.target.value)} />
            </div>
            <div>
              <label htmlFor="sale-prepaid">{t(`Klient już wpłacił (${curLabel}) – np. zadatek`, `Client has already paid (${curLabel}) – e.g. deposit`)}</label>
              <input id="sale-prepaid" inputMode="decimal" placeholder="0" value={prepaid} onChange={(e) => setPrepaid(e.target.value)} />
            </div>
            {card && (
              <div>
                <label htmlFor="sale-cur">Currency</label>
                <select id="sale-cur" value={cur} onChange={(e) => setCur(e.target.value as Cur | "pln")}>
                  <option value="eur">€ EUR – card payment</option>
                  <option value="usd">$ USD – card payment</option>
                  <option value="gbp">£ GBP – card payment</option>
                  <option value="pln">PLN – bank transfer</option>
                </select>
              </div>
            )}
          </div>
          {card && cur !== "pln" && (
            <p className={card.ready ? "hint-inline" : "warn-inline"}>
              {card.ready ? (
                "Your clients pay by card, Apple Pay or Google Pay in the gallery. The photos unlock automatically and the money goes to your Stripe account."
              ) : (
                <>
                  To take card payments, connect your Stripe account first:{" "}
                  <Link href="/panel/konto?tab=wplaty">My account › Client payments</Link>
                </>
              )}
            </p>
          )}
          {(pkgN > 0 || preN > 0) && (
            <div className="sale-calc">
              <p className="field-title">{t("Kalkulacja – przykład dla", "Calculation – example for")} {example} {t("zdjęć", "photos")}</p>
              <dl>
                {pkgN > 0 && (
                  <div>
                    <dt>
                      {t("Pakiet", "Package")} ({inc} {t("zdj.", "photos")})
                    </dt>
                    <dd>{fmt(pkgN)}</dd>
                  </div>
                )}
                <div>
                  <dt>{t("Dodatkowe", "Extra")} (3 × {fmt(p)})</dt>
                  <dd>{fmt(3 * p)}</dd>
                </div>
                <div>
                  <dt>{t("Razem", "Total")}</dt>
                  <dd>{fmt(pkgN + 3 * p)}</dd>
                </div>
                {preN > 0 && (
                  <div>
                    <dt>{t("Klient już wpłacił", "Already paid")}</dt>
                    <dd>−{fmt(preN)}</dd>
                  </div>
                )}
                <div className="sale-calc-due">
                  <dt>{t("Do zapłaty", "To pay")}</dt>
                  <dd>{fmt(Math.max(0, pkgN + 3 * p - preN))}</dd>
                </div>
              </dl>
            </div>
          )}
          <p className="hint-inline">
            {inc > 0
              ? t(
                  `Przykład: klient wybiera ${example} zdjęć – ${inc} ma w pakiecie, za 3 dopłaca ${fmt(3 * p)}.`,
                  `Example: your client picks ${example} photos – ${inc} are included, 3 extra cost ${fmt(3 * p)}.`,
                )
              : t(`Każde zdjęcie kosztuje ${fmt(p)}.`, `Each photo costs ${fmt(p)}.`)}
          </p>
          {!watermark && (
            <p className="warn-inline">
              {t(
                "Włącz znak wodny w „Ochronie zdjęć” poniżej – inaczej klient zobaczy zdjęcia bez zabezpieczenia jeszcze przed zapłatą. Pobieranie jest wyłączone do czasu dostarczenia zamówienia.",
                "Turn on the watermark in “Photo protection” below – otherwise your client sees unprotected photos before paying. Downloads stay off until you deliver the order.",
              )}
            </p>
          )}
          {!hasPayout && !(card && cur !== "pln") && (
            <p className="warn-inline">
              {t("Podaj numer konta lub telefon do BLIK, na które klienci mają wpłacać: ", "Add the bank account (IBAN) or PayPal your clients should pay to: ")}
              <Link href="/panel/konto?tab=wplaty">{t("Moje konto › Wpłaty od klientów", "My account › Client payments")}</Link>
            </p>
          )}
        </>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && <p className="success">{message}</p>}
      <button type="button" className="btn" onClick={save} disabled={busy}>
        {busy ? t("Zapisuję…", "Saving…") : t("Zapisz sprzedaż zdjęć", "Save photo sales")}
      </button>
    </div>
  );
}

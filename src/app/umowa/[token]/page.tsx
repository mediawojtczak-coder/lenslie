import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { clientByToken, contractHash, getSettings, coupleName, zl, paidTotal, emptySurvey, surveyProgress, dateLabel } from "@/lib/studio";
import { getMeta } from "@/lib/galleries";
import { getDomainByUser, domainActive } from "@/lib/domains";
import { siteUrl } from "@/lib/email";
import SurveyForm from "./SurveyForm";
import { getUserBrand } from "@/lib/profiles";
import { getPayout } from "@/lib/sales";
import SignForm from "./SignForm";
import PrintButton from "./PrintButton";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const c = await clientByToken((await params).token).catch(() => null);
  return { title: c?.lang === "en" ? "Your page | Lenslie" : "Wasza strona | Lenslie", robots: { index: false, follow: false } };
}

// Strona dla pary: treść umowy, podpis palcem, dane do wpłaty zadatku (bezpośrednio na konto fotografa)
export default async function Umowa({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await clientByToken(token);
  if (!c || c.status === "draft") notFound();
  const [settings, brand, payout] = await Promise.all([getSettings(c.uid), getUserBrand(c.uid).catch(() => null), getPayout(c.uid).catch(() => null)]);
  // język strony pary = język umowy (ustawiony przy tworzeniu zlecenia)
  const en = c.lang === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const loc = en ? "en-GB" : "pl-PL";
  const m$ = (n: number) => zl(n, c.cur);
  const dl = (iso: string) => dateLabel(iso, en ? "en" : "pl");
  const studio = brand?.studioName || settings?.seller?.name || t("Fotograf", "Photographer");
  const who = coupleName(c, en ? "en" : "pl");
  const paid = paidTotal(c);
  const depositLeft = Math.max(0, Math.round((c.deposit - paid) * 100) / 100);
  const title = `${t("Zadatek", "Deposit")} ${who} ${dl(c.date)}`.slice(0, 32);
  const accountDigits = payout?.account?.replace(/\s/g, "") ?? "";
  // kod QR „przelew” (standard polskich banków): NIP|kraj|konto|kwota w groszach|odbiorca|tytuł|||
  const qr =
    c.status === "signed" && depositLeft > 0 && (c.cur ?? "PLN") === "PLN" && /^\d{26}$/.test(accountDigits)
      ? await QRCode.toDataURL(
          `|PL|${accountDigits}|${String(Math.round(depositLeft * 100)).padStart(6, "0")}|${(payout?.holder ?? "").slice(0, 20)}|${title}|||`,
          { width: 320, margin: 1, color: { dark: "#3b3633", light: "#ffffff" } },
        ).catch(() => null)
      : null;
  const paragraphs = c.body ? c.body.split(/\n{2,}/) : [];
  const portal = c.status === "signed";
  // galeria pokazuje się parze, gdy fotograf ją wysłał albo oznaczył zlecenie jako wydane
  const gMeta = portal && c.galleryId && (c.galleryMailedAt || c.deliveredAt) ? await getMeta(c.galleryId).catch(() => null) : null;
  const galleryLive = Boolean(gMeta?.plan && !(gMeta.expiresAt && new Date(gMeta.expiresAt).getTime() < Date.now()));
  const dom = galleryLive ? await getDomainByUser(c.uid).catch(() => null) : null;
  const galleryUrl = galleryLive ? (domainActive(dom) && dom!.verified ? `https://${dom!.host}/${c.galleryId}` : `${siteUrl()}/galeria/${c.galleryId}`) : null;
  const survey = c.survey?.answers ?? emptySurvey(c.occasion, c.lang);
  const surveyPct = surveyProgress(survey);
  const left = Math.max(0, Math.round((c.price - paid) * 100) / 100);

  return (
    <main className="um" lang={en ? "en" : "pl"}>
      <header className="um-head">
        {brand?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logoUrl} alt={studio} className="um-logo" />
        ) : (
          <p className="um-studio">{studio}</p>
        )}
        <h1>{who}</h1>
        <p className="um-sub">
          {c.kind} · {dl(c.date)}
          {c.place ? ` · ${c.place}` : ""}
        </p>
      </header>

      {c.status === "signed" && (
        <div className="um-done">
          <strong>✓ {t("Umowa podpisana", "Contract signed")}</strong>
          <span>
            {c.signed
              ? `${c.signed.name} · ${new Date(c.signed.at).toLocaleString(loc, { timeZone: "Europe/Warsaw", dateStyle: "long", timeStyle: "short" })}`
              : c.external
                ? `${new Date(c.external.signedOn).toLocaleDateString(loc, { timeZone: "Europe/Warsaw", dateStyle: "long" })}`
                : ""}
          </span>
        </div>
      )}

      {portal && (
        <nav className="um-nav" aria-label={t("Sekcje", "Sections")}>
          {galleryUrl && <a href="#galeria">{t("Galeria", "Gallery")}</a>}
          <a href="#platnosci">{t("Płatności", "Payments")}</a>
          <a href="#ankieta">
            {t("Ankieta", "Questionnaire")}
            {c.survey?.doneAt ? " ✓" : ""}
          </a>
          <a href="#umowa">{t("Umowa", "Contract")}</a>
        </nav>
      )}

      {galleryUrl && (
        <section className="um-box um-gallery" id="galeria">
          <h2>{t("Wasza galeria", "Your gallery")}</h2>
          <p className="um-big">{t("Zdjęcia są gotowe 🎉", "Your photos are ready 🎉")}</p>
          <p className="um-note">
            {t(
              "Możecie je oglądać, zaznaczać ulubione i pobrać wszystko w pełnej jakości. Pobierzcie je i zabezpieczcie, póki galeria jest dostępna.",
              "You can view them, mark your favourites and download everything in full quality. Download and back them up while the gallery is available.",
            )}
          </p>
          {gMeta?.password && (
            <p className="um-note">
              {t("Hasło do galerii:", "Gallery password:")} <b className="um-mono">{gMeta.password}</b>
            </p>
          )}
          <a href={galleryUrl} className="um-btn">
            {t("Otwórz galerię", "Open the gallery")}
          </a>
        </section>
      )}

      <section className="um-box" id="platnosci">
        <h2>{portal ? t("Płatności", "Payments") : t("Podsumowanie", "Summary")}</h2>
        <dl className="um-sum">
          <div>
            <dt>{t("Wynagrodzenie", "Fee")}</dt>
            <dd>{m$(c.price)}</dd>
          </div>
          {c.deposit > 0 && (
            <div>
              <dt>{t("Zadatek", "Deposit")}</dt>
              <dd>
                {m$(c.deposit)}
                {paid >= c.deposit ? t(" · wpłacony ✓", " · paid ✓") : ""}
              </dd>
            </div>
          )}
          <div>
            <dt>{t("Dopłata", "Balance")}</dt>
            <dd>
              {m$(Math.max(0, c.price - c.deposit))}
              {c.balanceDue ? ` – ${c.balanceDue}` : ""}
            </dd>
          </div>
        </dl>
        {portal && c.payments.length > 0 && (
          <ul className="um-pays">
            {c.payments.map((x, i) => (
              <li key={i}>
                <span>
                  {new Date(x.at).toLocaleDateString(loc, { timeZone: "Europe/Warsaw", day: "numeric", month: "long", year: "numeric" })}
                  {x.note ? ` · ${x.note}` : ""}
                </span>
                <b>{m$(x.amount)} ✓</b>
              </li>
            ))}
            <li className="um-left">
              <span>{t("Zostało do zapłaty", "Remaining")}</span>
              <b>{left > 0 ? m$(left) : t("nic – wszystko opłacone ✓", "nothing – all paid ✓")}</b>
            </li>
          </ul>
        )}
      </section>

      {c.status === "signed" && depositLeft > 0 && payout && (
        <section className="um-box um-pay">
          <h2>{t("Wpłata zadatku", "Paying the deposit")}</h2>
          <p className="um-note">{t("Zadatek wpłacasz bezpośrednio fotografowi. Termin jest zarezerwowany od dnia wpłaty.", "You pay the deposit directly to the photographer. Your date is reserved from the day of payment.")}</p>
          <dl className="um-sum">
            <div>
              <dt>{t("Kwota", "Amount")}</dt>
              <dd>{m$(depositLeft)}</dd>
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
                <div>
                  <dt>{t("Tytuł", "Reference")}</dt>
                  <dd>{title}</dd>
                </div>
              </>
            )}
            {en && payout.paypal && (
              <div>
                <dt>PayPal</dt>
                <dd className="um-mono">{payout.paypal}</dd>
              </div>
            )}
            {payout.blik && !en && (
              <div>
                <dt>BLIK na telefon</dt>
                <dd className="um-mono">{payout.blik}</dd>
              </div>
            )}
          </dl>
          {qr && (
            <div className="um-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={t("Kod QR do przelewu", "Bank transfer QR code")} width={160} height={160} />
              <span>{t("Zeskanuj w aplikacji banku – dane przelewu uzupełnią się same.", "Scan it in your banking app – the transfer details fill in automatically.")}</span>
            </div>
          )}
        </section>
      )}

      {portal && (
        <section className="um-box" id="ankieta">
          <h2>{t("Ankieta przed uroczystością", "Questionnaire before your day")}</h2>
          <p className="um-note" style={{ marginTop: 0 }}>
            {en
              ? `A few details that will help ${studio} prepare for your day. Fill it in at your own pace – everything saves automatically.`
              : `Kilka informacji, dzięki którym ${studio} przygotuje się do Waszego dnia. Wypełniajcie w swoim tempie – wszystko zapisuje się samo.`}
          </p>
          <div className="um-progress" aria-label={t(`Wypełniono ${surveyPct}%`, `${surveyPct}% complete`)}>
            <i style={{ width: `${surveyPct}%` }} />
          </div>
          <SurveyForm token={token} initial={survey} done={Boolean(c.survey?.doneAt)} lang={en ? "en" : "pl"} />
        </section>
      )}

      <section className="um-box um-doc" id="umowa">
        <h2>{t("Treść umowy", "Contract")}</h2>
        {c.external && (
          <p className="um-note">
            {t("Umowa została podpisana wcześniej, poza Lenslie", "The contract was signed earlier, outside Lenslie")}
            {c.external.file ? t(" – kopię macie od fotografa.", " – you have a copy from the photographer.") : "."}
          </p>
        )}
        {paragraphs.map((p, i) => (
          <p key={i} className={i === 0 ? "um-title" : /^(§|\d+\. )/.test(p) ? "um-par" : undefined}>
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
              <p className="um-k">{t("Fotograf", "Photographer")}</p>
              <p>{settings?.seller?.name || studio}</p>
              <p className="um-k">
                {t("zaakceptował treść, wysyłając umowę", "accepted the terms by sending the contract on")} {c.sentAt ? new Date(c.sentAt).toLocaleDateString(loc, { timeZone: "Europe/Warsaw" }) : ""}
              </p>
            </div>
            <div>
              <p className="um-k">{t("Para", "Clients")}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.signed.signature} alt={`${t("Podpis", "Signature")}: ${c.signed.name}`} className="um-sig" />
              <p>{c.signed.name}</p>
              <p className="um-k">
                {t("Zgoda na pokazanie zdjęć w portfolio", "Consent to show photos in the portfolio")}: {c.signed.portfolio ? t("tak", "yes") : t("nie", "no")} · {t("kontrolny skrót treści", "content checksum")}: {c.signed.hash.slice(0, 12)}
              </p>
            </div>
          </div>
        )}
      </section>

      {c.status === "sent" ? (
        <section className="um-box">
          <h2>{t("Podpis", "Signature")}</h2>
          <SignForm token={token} hash={contractHash(c.body)} names={[c.nameA, c.nameB].filter(Boolean)} lang={en ? "en" : "pl"} />
        </section>
      ) : (
        <p className="um-print">
          <PrintButton label={t("Drukuj / zapisz PDF", "Print / save as PDF")} />
        </p>
      )}
      <p className="um-foot">{t("Umowa przygotowana w Lenslie Studio", "Contract prepared with Lenslie Studio")} · lenslie.com</p>
    </main>
  );
}

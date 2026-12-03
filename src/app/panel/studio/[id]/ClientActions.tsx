"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Payment } from "@/lib/studio";
import { money, type StudioCur } from "@/lib/studio-kinds";
import { useStudioLang } from "@/components/StudioLangProvider";

// Status umowy, wpłaty, galeria i link dla pary
export default function ClientActions(p: {
  id: string;
  status: "draft" | "sent" | "signed";
  sentAt: string | null;
  signed: { at: string; name: string; portfolio: boolean; signature: string } | null;
  price: number;
  deposit: number;
  paid: number;
  payments: Payment[];
  galleryId: string;
  galleryMailedAt: string | null;
  external: { signedOn: string; hasFile: boolean } | null;
  galleries: { id: string; title: string }[];
  hasEmail: boolean;
  summary: string;
  cur?: StudioCur;
}) {
  const router = useRouter();
  const en = useStudioLang() === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const zl = (n: number) => money(n, p.cur ?? "PLN");
  const loc = en ? "en-GB" : "pl-PL";
  const day = (iso: string) => new Date(iso).toLocaleDateString(loc, { timeZone: "Europe/Warsaw", day: "numeric", month: "short", year: "numeric" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [amount, setAmount] = useState(p.paid < p.deposit ? String(p.deposit - p.paid).replace(".", ",") : "");
  const [notify, setNotify] = useState(true);

  async function call(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setMsg("");
    setErr("");
    const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id: p.id, ...extra }) }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string; link?: string } | null;
    setBusy(false);
    if (!d?.ok) {
      setErr(d?.error ?? t("Coś poszło nie tak.", "Something went wrong."));
      return null;
    }
    return d;
  }

  async function copyLink() {
    const d = await call("link");
    if (d?.link) {
      await navigator.clipboard?.writeText(d.link).catch(() => undefined);
      setMsg(
        t(
          "Link do strony pary skopiowany – umowa, płatności, ankieta i galeria w jednym miejscu. Możesz go wysłać np. SMS-em.",
          "Link to your clients' page copied – contract, payments, questionnaire and gallery in one place. You can send it e.g. by text message.",
        ),
      );
    }
  }

  const statusLabel = p.external
    ? t("Podpisana poza Lenslie", "Signed outside Lenslie")
    : p.status === "signed"
      ? t("Podpisana", "Signed")
      : p.status === "sent"
        ? t("Wysłana – czeka na podpis", "Sent – awaiting signature")
        : t("Szkic – jeszcze nie wysłana", "Draft – not sent yet");

  return (
    <div className="st-tiles" style={{ gridTemplateColumns: "1.1fr 1.2fr 1fr", alignItems: "start", marginBottom: 0 }}>
      <div className="st-card">
        <h2>{t("Umowa", "Contract")}</h2>
        <p style={{ margin: "0 0 6px" }}>
          <span className={p.status === "signed" ? "st-pill st-ok" : p.status === "sent" ? "st-pill st-wait" : "st-pill st-mute"}>{statusLabel}</span>
        </p>
        {p.signed && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.signed.signature} alt={`${t("Podpis", "Signature")}: ${p.signed.name}`} className="st-sig" />
            <p className="hint-inline" style={{ margin: "4px 0" }}>
              {p.signed.name} · {day(p.signed.at)} · portfolio: {p.signed.portfolio ? t("tak", "yes") : t("nie", "no")}
            </p>
          </>
        )}
        {p.external && (
          <p className="hint-inline" style={{ margin: "4px 0" }}>
            {day(p.external.signedOn)} ·{" "}
            {p.external.hasFile ? (
              <a href={`/api/studio/plik?id=${p.id}`} target="_blank" rel="noreferrer">
                {t("zobacz PDF", "view PDF")}
              </a>
            ) : (
              t("bez PDF – możesz go dodać niżej", "no PDF – you can add it below")
            )}
          </p>
        )}
        {p.status === "sent" && p.sentAt && <p className="hint-inline" style={{ margin: "4px 0" }}>{t("Wysłana", "Sent")} {day(p.sentAt)}</p>}
        <div className="st-actions" style={{ marginTop: 10 }}>
          {p.status !== "draft" && (
            <button type="button" className="st-btn ghost" disabled={busy} onClick={copyLink}>
              {t("Kopiuj link do strony pary", "Copy link to clients' page")}
            </button>
          )}
          {p.status === "sent" && p.hasEmail && (
            <button
              type="button"
              className="st-btn ghost"
              disabled={busy}
              onClick={async () => {
                if (await call("send")) setMsg(t("Wysłano ponownie.", "Sent again."));
              }}
            >
              {t("Wyślij ponownie", "Send again")}
            </button>
          )}
        </div>
      </div>

      <div className="st-card st-form">
        <h2 className="st-h2row">
          <span>
            {t("Wpłaty", "Payments")} · {p.summary}
          </span>
          {!en && (
            <Link href={`/panel/studio?tab=faktury&klient=${p.id}`} className="st-text" style={{ letterSpacing: 0, textTransform: "none", fontSize: ".82rem" }}>
              Wystaw fakturę
            </Link>
          )}
        </h2>
        {p.payments.length > 0 && (
          <dl className="st-facts">
            {p.payments.map((x) => (
              <div key={x.at}>
                <dt>
                  {day(x.at)}
                  {x.note ? ` · ${x.note}` : ""}
                </dt>
                <dd>
                  {zl(x.amount)}{" "}
                  <button
                    type="button"
                    className="st-x"
                    aria-label={t("Usuń wpłatę", "Remove payment")}
                    onClick={async () => {
                      if (confirm(t("Usunąć tę wpłatę?", "Remove this payment?")) && (await call("payment-remove", { at: x.at }))) router.refresh();
                    }}
                  >
                    ×
                  </button>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <label htmlFor="pay-a">{t("Dodaj wpłatę", "Add payment")} ({zl(0).replace(/[\d.,\s]/g, "")})</label>
        <div className="st-payrow">
          <input id="pay-a" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
          <button
            type="button"
            className="st-btn"
            disabled={busy || !amount}
            onClick={async () => {
              const note = p.paid < p.deposit ? t("zadatek", "deposit") : t("dopłata", "balance");
              if (await call("payment", { amount, note, notify: notify && p.hasEmail })) {
                setAmount("");
                setMsg(t("Wpłata zapisana.", "Payment recorded."));
                router.refresh();
              }
            }}
          >
            {t("Zapisz", "Save")}
          </button>
        </div>
        {p.hasEmail && (
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: ".82rem" }}>
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} style={{ width: "auto" }} /> {t("Wyślij parze potwierdzenie mailem", "E-mail your clients a confirmation")}
          </label>
        )}
      </div>

      <div className="st-card st-form">
        <h2>{t("Galeria", "Gallery")}</h2>
        <select
          value={p.galleryId}
          disabled={busy}
          onChange={async (e) => {
            if (await call("gallery", { galleryId: e.target.value })) router.refresh();
          }}
          aria-label={t("Galeria tej pary", "These clients' gallery")}
        >
          <option value="">{t("– nie połączono –", "– not linked –")}</option>
          {p.galleries.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
        {p.galleryId && p.hasEmail && (
          <button
            type="button"
            className="st-btn"
            disabled={busy}
            style={{ marginTop: 12 }}
            onClick={async () => {
              if (p.galleryMailedAt && !confirm(t("Link był już wysłany. Wysłać jeszcze raz?", "The link was already sent. Send it again?"))) return;
              if (await call("gallery-mail")) {
                setMsg(t("Wysłano parze maila z linkiem do galerii.", "Your clients have been e-mailed the gallery link."));
                router.refresh();
              }
            }}
          >
            {p.galleryMailedAt ? t("Wyślij link ponownie", "Send the link again") : t("Wyślij parze link do galerii", "E-mail the gallery link")}
          </button>
        )}
        {p.galleryMailedAt && (
          <p style={{ margin: "8px 0 0", fontSize: ".82rem", color: "var(--taupe)" }}>
            {t("Wysłano", "Sent")} {new Date(p.galleryMailedAt).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" })}
          </p>
        )}
        <div className="st-actions">
          {p.galleryId ? (
            <Link href={`/panel/galeria/${p.galleryId}`} className="st-btn ghost">
              {t("Otwórz galerię", "Open gallery")}
            </Link>
          ) : (
            <Link href="/panel" className="st-btn ghost">
              {t("+ Utwórz galerię", "+ Create a gallery")}
            </Link>
          )}
          <button
            type="button"
            className="st-del"
            disabled={busy}
            onClick={async () => {
              if (confirm(t("Usunąć tego klienta razem z umową? Tego nie da się cofnąć.", "Delete this client together with the contract? This can't be undone.")) && (await call("delete"))) router.push("/panel/studio");
            }}
          >
            {t("Usuń klienta", "Delete client")}
          </button>
        </div>
      </div>
      {(msg || err) && <p className={err ? "st-err" : "st-msg"} style={{ gridColumn: "1 / -1", margin: 0 }}>{err || msg}</p>}
    </div>
  );
}

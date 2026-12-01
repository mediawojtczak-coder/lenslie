"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Payment } from "@/lib/studio";

const zl = (n: number) => `${n.toLocaleString("pl-PL", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} zł`;
const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw", day: "numeric", month: "short", year: "numeric" });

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
}) {
  const router = useRouter();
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
      setErr(d?.error ?? "Coś poszło nie tak.");
      return null;
    }
    return d;
  }

  async function copyLink() {
    const d = await call("link");
    if (d?.link) {
      await navigator.clipboard?.writeText(d.link).catch(() => undefined);
      setMsg("Link do strony pary skopiowany – umowa, płatności, ankieta i galeria w jednym miejscu. Możesz go wysłać np. SMS-em.");
    }
  }

  const statusLabel = p.external
    ? "Podpisana poza Lenslie"
    : p.status === "signed" ? "Podpisana" : p.status === "sent" ? "Wysłana – czeka na podpis" : "Szkic – jeszcze nie wysłana";

  return (
    <div className="st-tiles" style={{ gridTemplateColumns: "1.1fr 1.2fr 1fr", alignItems: "start", marginBottom: 0 }}>
      <div className="st-card">
        <h2>Umowa</h2>
        <p style={{ margin: "0 0 6px" }}>
          <span className={p.status === "signed" ? "st-pill st-ok" : p.status === "sent" ? "st-pill st-wait" : "st-pill st-mute"}>{statusLabel}</span>
        </p>
        {p.signed && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.signed.signature} alt={`Podpis: ${p.signed.name}`} className="st-sig" />
            <p className="hint-inline" style={{ margin: "4px 0" }}>
              {p.signed.name} · {day(p.signed.at)} · portfolio: {p.signed.portfolio ? "tak" : "nie"}
            </p>
          </>
        )}
        {p.external && (
          <p className="hint-inline" style={{ margin: "4px 0" }}>
            {day(p.external.signedOn)} ·{" "}
            {p.external.hasFile ? (
              <a href={`/api/studio/plik?id=${p.id}`} target="_blank" rel="noreferrer">
                zobacz PDF
              </a>
            ) : (
              "bez PDF – możesz go dodać niżej"
            )}
          </p>
        )}
        {p.status === "sent" && p.sentAt && <p className="hint-inline" style={{ margin: "4px 0" }}>Wysłana {day(p.sentAt)}</p>}
        <div className="st-actions" style={{ marginTop: 10 }}>
          {p.status !== "draft" && (
            <button type="button" className="st-btn ghost" disabled={busy} onClick={copyLink}>
              Kopiuj link do strony pary
            </button>
          )}
          {p.status === "sent" && p.hasEmail && (
            <button
              type="button"
              className="st-btn ghost"
              disabled={busy}
              onClick={async () => {
                if (await call("send")) setMsg("Wysłano ponownie.");
              }}
            >
              Wyślij ponownie
            </button>
          )}
        </div>
      </div>

      <div className="st-card st-form">
        <h2 className="st-h2row">
          <span>Wpłaty · {p.summary}</span>
          <Link href={`/panel/studio?tab=faktury&klient=${p.id}`} className="st-text" style={{ letterSpacing: 0, textTransform: "none", fontSize: ".82rem" }}>
            Wystaw fakturę
          </Link>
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
                    aria-label="Usuń wpłatę"
                    onClick={async () => {
                      if (confirm("Usunąć tę wpłatę?") && (await call("payment-remove", { at: x.at }))) router.refresh();
                    }}
                  >
                    ×
                  </button>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <label htmlFor="pay-a">Dodaj wpłatę (zł)</label>
        <div className="st-payrow">
          <input id="pay-a" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
          <button
            type="button"
            className="st-btn"
            disabled={busy || !amount}
            onClick={async () => {
              const note = p.paid < p.deposit ? "zadatek" : "dopłata";
              if (await call("payment", { amount, note, notify: notify && p.hasEmail })) {
                setAmount("");
                setMsg("Wpłata zapisana.");
                router.refresh();
              }
            }}
          >
            Zapisz
          </button>
        </div>
        {p.hasEmail && (
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: ".82rem" }}>
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} style={{ width: "auto" }} /> Wyślij parze potwierdzenie mailem
          </label>
        )}
      </div>

      <div className="st-card st-form">
        <h2>Galeria</h2>
        <select
          value={p.galleryId}
          disabled={busy}
          onChange={async (e) => {
            if (await call("gallery", { galleryId: e.target.value })) router.refresh();
          }}
          aria-label="Galeria tej pary"
        >
          <option value="">– nie połączono –</option>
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
              if (p.galleryMailedAt && !confirm("Link był już wysłany. Wysłać jeszcze raz?")) return;
              if (await call("gallery-mail")) {
                setMsg("Wysłano parze maila z linkiem do galerii.");
                router.refresh();
              }
            }}
          >
            {p.galleryMailedAt ? "Wyślij link ponownie" : "Wyślij parze link do galerii"}
          </button>
        )}
        {p.galleryMailedAt && (
          <p style={{ margin: "8px 0 0", fontSize: ".82rem", color: "var(--taupe)" }}>
            Wysłano {new Date(p.galleryMailedAt).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" })}
          </p>
        )}
        <div className="st-actions">
          {p.galleryId ? (
            <Link href={`/panel/galeria/${p.galleryId}`} className="st-btn ghost">
              Otwórz galerię
            </Link>
          ) : (
            <Link href="/panel" className="st-btn ghost">
              + Utwórz galerię
            </Link>
          )}
          <button
            type="button"
            className="st-del"
            disabled={busy}
            onClick={async () => {
              if (confirm("Usunąć tego klienta razem z umową? Tego nie da się cofnąć.") && (await call("delete"))) router.push("/panel/studio");
            }}
          >
            Usuń klienta
          </button>
        </div>
      </div>
      {(msg || err) && <p className={err ? "st-err" : "st-msg"} style={{ gridColumn: "1 / -1", margin: 0 }}>{err || msg}</p>}
    </div>
  );
}

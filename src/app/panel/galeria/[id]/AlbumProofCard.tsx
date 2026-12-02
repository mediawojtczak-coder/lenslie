"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";

type Proof = { url: string; status: "sent" | "approved" | "changes"; current: boolean; sentAt?: string; sentTo?: string; decidedAt?: string; clientName?: string; note?: string; comments: { spreadId: string; page: string; text: string; at: string }[] };

// Projekt albumu do akceptacji: wysłanie klientowi, status, uwagi do stron
export default function AlbumProofCard({ id, clientEmail }: { id: string; clientEmail: string }) {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const [proof, setProof] = useState<Proof | null>(null);
  const [email, setEmail] = useState(clientEmail);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const load = () =>
    fetch(`/api/galleries/${id}/album-proof`)
      .then((r) => r.json())
      .then((d) => {
        setProof(d.proof ?? null);
        if (d.proof?.sentTo && !email) setEmail(d.proof.sentTo);
      })
      .catch(() => undefined);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const call = async (body: Record<string, unknown>) => {
    setBusy(true);
    setErr("");
    setMsg("");
    const r = await fetch(`/api/galleries/${id}/album-proof`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { ok?: boolean; error?: string; url?: string } | null;
    setBusy(false);
    if (!d?.ok) {
      setErr(d?.error ?? t("Nie udało się.", "Something went wrong."));
      return null;
    }
    await load();
    return d;
  };
  const day = (s?: string) => (s ? new Date(s).toLocaleDateString(lang === "en" ? "en-GB" : "pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  const st = proof && proof.current ? proof.status : proof ? "outdated" : "none";

  return (
    <section className="settings-card alb-proof" id="projekt-klienta">
      <div className="alb-proof-head">
        <h2>{t("Projekt dla klienta", "Design for your client")}</h2>
        {st === "approved" && <span className="st-pill st-ok">✓ {t("Zaakceptowany", "Approved")} {day(proof?.decidedAt)}</span>}
        {st === "changes" && <span className="st-pill st-wait">{t("Prośba o zmiany", "Changes requested")} {day(proof?.decidedAt)}</span>}
        {st === "sent" && proof?.sentAt && <span className="st-pill st-mute">{t("Wysłany", "Sent")} {day(proof.sentAt)} · {t("czeka na akceptację", "awaiting approval")}</span>}
        {st === "outdated" && <span className="st-pill st-wait">{t("Projekt zmieniony – wyślij nową wersję", "Design changed – send the new version")}</span>}
      </div>
      <p className="hint-inline">
        {t(
          "Przed drukiem wyślij klientowi elegancki podgląd albumu. Przegląda rozkładówki jak w prawdziwej książce, dodaje uwagi do stron i akceptuje projekt – dostaniesz maila.",
          "Before printing, send your client an elegant album preview. They flip through the spreads like a real book, comment on pages and approve the design – you'll get an email.",
        )}
      </p>
      {proof?.note && (
        <p className="alb-proof-note">
          {proof.clientName ? `${proof.clientName}: ` : ""}„{proof.note}”
        </p>
      )}
      {proof && proof.comments.length > 0 && (
        <ul className="alb-proof-comments">
          {proof.comments.map((c, i) => (
            <li key={i}>
              <b>{c.page}</b> {c.text}
            </li>
          ))}
        </ul>
      )}
      <div className="alb-proof-send">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("E-mail klienta", "Client email")} />
        <button type="button" className="btn" disabled={busy || !email} onClick={async () => (await call({ action: "send", email, message })) && setMsg(t("Wysłano projekt klientowi.", "Design sent to your client."))}>
          {busy ? t("Chwila…", "One moment…") : proof?.sentAt ? t("Wyślij ponownie", "Send again") : t("Wyślij klientowi", "Send to client")}
        </button>
      </div>
      <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} maxLength={600} placeholder={t("Wiadomość do klienta (nieobowiązkowo)", "Message to your client (optional)")} className="alb-proof-msg" />
      <div className="alb-proof-links">
        <button
          type="button"
          className="link-quiet st-text"
          disabled={busy}
          onClick={async () => {
            const d = await call({ action: "link" });
            if (d?.url) {
              await navigator.clipboard?.writeText(d.url).catch(() => undefined);
              setMsg(t("Link skopiowany – możesz go wysłać SMS-em lub na Messengerze.", "Link copied – you can send it by text or Messenger."));
            }
          }}
        >
          {t("Kopiuj link", "Copy link")}
        </button>
        {proof && (
          <a className="st-text" href={proof.url} target="_blank" rel="noreferrer">
            {t("Zobacz, jak widzi to klient", "See what your client sees")}
          </a>
        )}
      </div>
      {msg && <p className="st-msg">{msg}</p>}
      {err && <p className="st-err">{err}</p>}
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";

type P = { status: "sent" | "approved" | "changes"; current: boolean; sentAt?: string; decidedAt?: string; clientName?: string; note?: string; comments: unknown[] };

// Na górze zakładki Album: czy klient zaakceptował projekt
export default function AlbumProofBanner({ id }: { id: string }) {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const [p, setP] = useState<P | null>(null);
  useEffect(() => {
    fetch(`/api/galleries/${id}/album-proof`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setP(d?.proof ?? null))
      .catch(() => undefined);
  }, [id]);
  if (!p || (!p.sentAt && !p.decidedAt)) return null;
  const day = (s?: string) => (s ? new Date(s).toLocaleDateString(lang === "en" ? "en-GB" : "pl-PL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "");
  const who = p.clientName || t("Klient", "Your client");
  const go = () => document.getElementById("projekt-klienta")?.scrollIntoView({ behavior: "smooth", block: "start" });
  const n = p.comments.length;

  if (!p.current && p.decidedAt)
    return (
      <div className="apb warn">
        <span className="apb-ico">!</span>
        <span className="apb-txt">
          <b>{t("Projekt zmieniony po decyzji klienta", "Design changed after the client's decision")}</b>
          <small>{t("Wyślij klientowi nową wersję do akceptacji przed drukiem.", "Send the new version to your client for approval before printing.")}</small>
        </span>
        <button type="button" className="apb-btn" onClick={go}>
          {t("Wyślij nową wersję", "Send new version")}
        </button>
      </div>
    );
  if (p.status === "approved")
    return (
      <div className="apb ok">
        <span className="apb-ico">✓</span>
        <span className="apb-txt">
          <b>{t(`Projekt zaakceptowany przez klienta`, `Design approved by your client`)}</b>
          <small>
            {who} · {day(p.decidedAt)}
            {p.note ? ` · „${p.note.slice(0, 120)}”` : ""} · {t("możesz zamówić druk albo pobrać pliki", "you can order the print or download the files")}
          </small>
        </span>
        <button type="button" className="apb-btn" onClick={go}>
          {t("Szczegóły", "Details")}
        </button>
      </div>
    );
  if (p.status === "changes")
    return (
      <div className="apb warn">
        <span className="apb-ico">✎</span>
        <span className="apb-txt">
          <b>{t("Klient prosi o zmiany w projekcie", "Your client asked for changes")}</b>
          <small>
            {who} · {day(p.decidedAt)}
            {n ? ` · ${t(`uwagi do stron: ${n}`, `page comments: ${n}`)}` : ""}
            {p.note ? ` · „${p.note.slice(0, 120)}”` : ""}
          </small>
        </span>
        <button type="button" className="apb-btn" onClick={go}>
          {t("Zobacz uwagi", "See comments")}
        </button>
      </div>
    );
  return (
    <div className="apb wait">
      <span className="apb-ico">…</span>
      <span className="apb-txt">
        <b>{t("Projekt wysłany – czeka na akceptację klienta", "Design sent – awaiting your client's approval")}</b>
        <small>
          {t("Wysłano", "Sent")} {day(p.sentAt)}
          {n ? ` · ${t(`uwagi do stron: ${n}`, `page comments: ${n}`)}` : ""}
        </small>
      </span>
      <button type="button" className="apb-btn" onClick={go}>
        {t("Szczegóły", "Details")}
      </button>
    </div>
  );
}

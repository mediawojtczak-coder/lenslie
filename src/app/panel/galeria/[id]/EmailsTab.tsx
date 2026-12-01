"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { tr, locale as localeOf } from "@/lib/lang";

type V = { email: string; name?: string; consent: boolean; via: "client" | "guest"; at: string };

// E-maile osób oglądających galerię: ustawienia, lista i eksport do pliku CSV
export default function EmailsTab({ id, settings, visitors, guestLink }: { id: string; settings: { mode: "off" | "ask" | "require"; client: boolean; guests: boolean }; visitors: V[]; guestLink: boolean }) {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const locale = localeOf(lang);
  const router = useRouter();
  const [s, setS] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [only, setOnly] = useState(false);

  async function save(next: typeof s) {
    setS(next);
    setBusy(true);
    setMsg("");
    const res = await fetch(`/api/galleries/${id}/visitor`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) }).catch(() => null);
    setBusy(false);
    setMsg(res?.ok ? t("Zapisano.", "Saved.") : t("Nie udało się zapisać.", "Could not save."));
    router.refresh();
  }

  const list = [...visitors].sort((a, b) => b.at.localeCompare(a.at)).filter((v) => !only || v.consent);
  const csv = () => {
    const q = (x: string) => `"${x.replace(/"/g, '""')}"`;
    const rows = [["email", "imie", "zgoda_na_oferty", "skad", "data"], ...list.map((v) => [v.email, v.name ?? "", v.consent ? "tak" : "nie", v.via === "guest" ? "goscie" : "klient", v.at.slice(0, 10)])];
    const blob = new Blob(["﻿" + rows.map((r) => r.map(q).join(";")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `emaile-galeria-${id}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <div className="settings-card">
        <h2>{t("Zbieranie e-maili", "Collecting emails")}</h2>
        <p className="hint-inline" style={{ marginTop: 0 }}>
          {t(
            "Przy wejściu do galerii pojawi się elegancka prośba o e-mail. Zgoda na oferty jest osobna i nieobowiązkowa – wysyłaj promocje tylko osobom, które ją zaznaczyły.",
            "Visitors will see an elegant email prompt when they open the gallery. Consent to offers is separate and optional – only send promotions to people who ticked it.",
          )}
        </p>
        <div className="em-modes">
          {(
            [
              ["off", t("Wyłączone", "Off"), t("Nikt nie jest pytany o e-mail.", "Nobody is asked for an email.")],
              ["ask", t("Pytaj – można pominąć", "Ask – can be skipped"), t("Polecane: goście chętnie zostawiają adres, a nikogo to nie blokuje.", "Recommended: guests happily leave their address and nobody is blocked.")],
              ["require", t("Wymagaj e-maila", "Require an email"), t("Bez adresu nie obejrzą zdjęć.", "No photos without an email address.")],
            ] as const
          ).map(([k, label, hint]) => (
            <label key={k} className={s.mode === k ? "em-mode on" : "em-mode"}>
              <input type="radio" name="em-mode" checked={s.mode === k} disabled={busy} onChange={() => save({ ...s, mode: k })} />
              <span>
                <b>{label}</b>
                <small>{hint}</small>
              </span>
            </label>
          ))}
        </div>
        {s.mode !== "off" && (
          <div className="em-who">
            <label>
              <input type="checkbox" checked={s.client} disabled={busy} onChange={(e) => save({ ...s, client: e.target.checked })} /> {t("Link dla klienta", "Client link")}
            </label>
            <label>
              <input type="checkbox" checked={s.guests} disabled={busy} onChange={(e) => save({ ...s, guests: e.target.checked })} /> {t("Link dla gości", "Guest link")}
              {!guestLink && <small> {t("(włącz go w Ustawieniach)", "(turn it on in Settings)")}</small>}
            </label>
          </div>
        )}
        {msg && <p className="st-msg">{msg}</p>}
      </div>

      <div className="settings-card">
        <div className="em-head">
          <h2>
            {t("Zebrane adresy", "Collected addresses")} · {visitors.length}
          </h2>
          {visitors.length > 0 && (
            <span className="em-tools">
              <label>
                <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> {t("tylko ze zgodą na oferty", "only with consent to offers")}
              </label>
              <button type="button" className="btn btn-small" onClick={csv}>
                {t("Pobierz CSV", "Download CSV")}
              </button>
            </span>
          )}
        </div>
        {list.length === 0 ? (
          <p className="hint-inline">{t("Jeszcze nikt nie zostawił adresu.", "Nobody has left an address yet.")}</p>
        ) : (
          <table className="em-table">
            <thead>
              <tr>
                <th>{t("E-mail", "Email")}</th>
                <th>{t("Imię", "Name")}</th>
                <th>{t("Oferty", "Offers")}</th>
                <th>{t("Link", "Link")}</th>
                <th>{t("Data", "Date")}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.email}>
                  <td>{v.email}</td>
                  <td>{v.name ?? "–"}</td>
                  <td>{v.consent ? <span className="em-yes">✓ {t("tak", "yes")}</span> : <span className="em-no">{t("nie", "no")}</span>}</td>
                  <td>{v.via === "guest" ? t("goście", "guests") : t("klient", "client")}</td>
                  <td>{new Date(v.at).toLocaleDateString(locale, { day: "numeric", month: "short" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

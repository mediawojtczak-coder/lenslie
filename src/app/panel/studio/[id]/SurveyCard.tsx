"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Survey } from "@/lib/studio-kinds";
import { useStudioLang } from "@/components/StudioLangProvider";

// Ankieta pary widziana przez fotografa: status, odpowiedzi, wysłanie linku mailem
export default function SurveyCard({ id, survey, canSend, pct }: { id: string; survey: Survey | null; canSend: boolean; pct: number }) {
  const router = useRouter();
  const en = useStudioLang() === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const day = (iso: string) => new Date(iso).toLocaleDateString(en ? "en-GB" : "pl-PL", { timeZone: "Europe/Warsaw", day: "numeric", month: "short", year: "numeric" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const a = survey?.answers;
  const status = survey?.doneAt
    ? `${t("Wysłana", "Submitted")} ${day(survey.doneAt)}`
    : survey?.updatedAt && pct > 0
      ? `${t("W trakcie", "In progress")} (${pct}%)`
      : survey?.remindedAt
        ? `${t("Wysłano prośbę", "Request sent")} ${day(survey.remindedAt)}`
        : t("Jeszcze niewypełniona", "Not filled in yet");

  return (
    <div className="st-card st-survey">
      <div className="st-survey-head">
        <h2>{t("Ankieta pary", "Clients' questionnaire")}</h2>
        <span className={survey?.doneAt ? "st-pill st-ok" : pct > 0 ? "st-pill st-wait" : "st-pill st-mute"}>{status}</span>
      </div>
      {a && pct > 0 ? (
        <div className="st-survey-body">
          {a.schedule.some((x) => x.time || x.what) && (
            <div>
              <h3>{t("Harmonogram", "Timeline")}</h3>
              <ul>
                {a.schedule
                  .filter((x) => x.time || x.what)
                  .sort((x, y) => x.time.localeCompare(y.time))
                  .map((x, i) => (
                    <li key={i}>
                      <b>{x.time || "–"}</b> {x.what}
                    </li>
                  ))}
              </ul>
            </div>
          )}
          {a.places.some((x) => x.address.trim()) && (
            <div>
              <h3>{t("Adresy", "Addresses")}</h3>
              <ul>
                {a.places
                  .filter((x) => x.address.trim())
                  .map((x, i) => (
                    <li key={i}>
                      <b>{x.label}:</b>{" "}
                      <a href={`https://maps.google.com/?q=${encodeURIComponent(x.address)}`} target="_blank" rel="noreferrer">
                        {x.address}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          {a.contacts.some((x) => x.name.trim() || x.phone.trim()) && (
            <div>
              <h3>{t("Kontakty", "Contacts")}</h3>
              <ul>
                {a.contacts
                  .filter((x) => x.name.trim() || x.phone.trim())
                  .map((x, i) => (
                    <li key={i}>
                      <b>{x.role}:</b> {x.name} {x.phone && <a href={`tel:${x.phone.replace(/\s/g, "")}`}>{x.phone}</a>}
                    </li>
                  ))}
              </ul>
            </div>
          )}
          {a.groups.trim() && (
            <div>
              <h3>{t("Zdjęcia grupowe", "Group photos")}</h3>
              <ol>
                {a.groups
                  .split("\n")
                  .filter((x) => x.trim())
                  .map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
              </ol>
            </div>
          )}
          {a.special.trim() && (
            <div>
              <h3>{t("Na czym im zależy", "What matters to them")}</h3>
              <p>{a.special}</p>
            </div>
          )}
          {a.notes.trim() && (
            <div>
              <h3>{t("Uwagi", "Notes")}</h3>
              <p>{a.notes}</p>
            </div>
          )}
        </div>
      ) : (
        <p className="hint-inline" style={{ margin: "6px 0 10px" }}>
          {t(
            "Para wypełnia ankietę na swojej stronie (ten sam link co umowa): harmonogram dnia, adresy, kontakty i listę zdjęć grupowych. Link do ankiety dostaje w mailu po podpisaniu umowy, a jeśli jej nie wypełni, 30 dni przed uroczystością Lenslie samo wyśle przypomnienie.",
            "Your clients fill in the questionnaire on their page (the same link as the contract): the day's timeline, addresses, contacts and a list of group photos. They get the link by e-mail after signing, and if they don't fill it in, Lenslie sends a reminder 30 days before the event.",
          )}
        </p>
      )}
      {canSend && (
        <div className="st-actions">
          <button
            type="button"
            className="st-btn ghost"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setMsg("");
              const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "survey-mail", id }) }).catch(() => null);
              const j = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
              setBusy(false);
              setMsg(j?.ok ? t("Wysłano parze maila z linkiem do ankiety.", "Your clients have been e-mailed the questionnaire link.") : (j?.error ?? t("Nie udało się wysłać.", "Couldn't send.")));
              if (j?.ok) router.refresh();
            }}
          >
            {busy ? t("Chwila…", "One moment…") : t("Wyślij parze ankietę mailem", "E-mail the questionnaire")}
          </button>
          {survey?.doneAt && (
            <button type="button" className="st-text" onClick={() => window.print()}>
              {t("Drukuj", "Print")}
            </button>
          )}
        </div>
      )}
      {msg && <p className="st-msg">{msg}</p>}
    </div>
  );
}

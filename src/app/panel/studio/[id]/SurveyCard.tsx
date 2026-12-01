"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Survey } from "@/lib/studio-kinds";

const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw", day: "numeric", month: "short", year: "numeric" });

// Ankieta pary widziana przez fotografa: status, odpowiedzi, wysłanie linku mailem
export default function SurveyCard({ id, survey, canSend, pct }: { id: string; survey: Survey | null; canSend: boolean; pct: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const a = survey?.answers;
  const status = survey?.doneAt ? `Wysłana ${day(survey.doneAt)}` : survey?.updatedAt && pct > 0 ? `W trakcie (${pct}%)` : survey?.remindedAt ? `Wysłano prośbę ${day(survey.remindedAt)}` : "Jeszcze niewypełniona";

  return (
    <div className="st-card st-survey">
      <div className="st-survey-head">
        <h2>Ankieta pary</h2>
        <span className={survey?.doneAt ? "st-pill st-ok" : pct > 0 ? "st-pill st-wait" : "st-pill st-mute"}>{status}</span>
      </div>
      {a && pct > 0 ? (
        <div className="st-survey-body">
          {a.schedule.some((x) => x.time || x.what) && (
            <div>
              <h3>Harmonogram</h3>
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
              <h3>Adresy</h3>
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
              <h3>Kontakty</h3>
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
              <h3>Zdjęcia grupowe</h3>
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
              <h3>Na czym im zależy</h3>
              <p>{a.special}</p>
            </div>
          )}
          {a.notes.trim() && (
            <div>
              <h3>Uwagi</h3>
              <p>{a.notes}</p>
            </div>
          )}
        </div>
      ) : (
        <p className="hint-inline" style={{ margin: "6px 0 10px" }}>
          Para wypełnia ankietę na swojej stronie (ten sam link co umowa): harmonogram dnia, adresy, kontakty i listę zdjęć grupowych. Link do ankiety dostaje w mailu po podpisaniu umowy, a jeśli jej nie wypełni, 30 dni przed uroczystością Lenslie samo wyśle przypomnienie.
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
              setMsg(j?.ok ? "Wysłano parze maila z linkiem do ankiety." : (j?.error ?? "Nie udało się wysłać."));
              if (j?.ok) router.refresh();
            }}
          >
            {busy ? "Chwila…" : "Wyślij parze ankietę mailem"}
          </button>
          {survey?.doneAt && (
            <button type="button" className="st-text" onClick={() => window.print()}>
              Drukuj
            </button>
          )}
        </div>
      )}
      {msg && <p className="st-msg">{msg}</p>}
    </div>
  );
}

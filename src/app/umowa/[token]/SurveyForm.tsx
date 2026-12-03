"use client";

import { useEffect, useRef, useState } from "react";
import type { SurveyAnswers } from "@/lib/studio-kinds";

// Ankieta pary w portalu: zapisuje się sama, na końcu „Wyślij fotografowi”
export default function SurveyForm({ token, initial, done, lang = "pl" }: { token: string; initial: SurveyAnswers; done: boolean; lang?: "pl" | "en" }) {
  const en = lang === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const [a, setA] = useState<SurveyAnswers>(initial);
  const [state, setState] = useState<"" | "saving" | "saved" | "error">("");
  const [sent, setSent] = useState(done);
  const first = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function save(doneNow = false) {
    setState("saving");
    const res = await fetch("/api/studio/ankieta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, answers: a, done: doneNow || undefined, notify: doneNow && sent ? true : undefined }) }).catch(() => null);
    setState(res?.ok ? "saved" : "error");
    return Boolean(res?.ok);
  }

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(), 1200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a]);

  const upd = <K extends "schedule" | "places" | "contacts">(k: K, i: number, patch: Partial<SurveyAnswers[K][number]>) =>
    setA((x) => ({ ...x, [k]: x[k].map((row, j) => (j === i ? { ...row, ...patch } : row)) }));

  return (
    <div className="sv">
      <h3>{t("Harmonogram dnia", "Timeline of the day")}</h3>
      <p className="sv-hint">{t("Godziny i najważniejsze momenty – np. 13:00 przygotowania, 15:00 ślub, 17:00 sala, 21:00 tort.", "Times and key moments – e.g. 1 pm getting ready, 3 pm ceremony, 5 pm reception, 9 pm cake.")}</p>
      {a.schedule.map((r, i) => (
        <div className="sv-row sv-sched" key={i}>
          <input type="time" value={r.time} onChange={(e) => upd("schedule", i, { time: e.target.value })} aria-label={t("Godzina", "Time")} />
          <input value={r.what} onChange={(e) => upd("schedule", i, { what: e.target.value })} placeholder={t("Co się dzieje", "What happens")} />
          {a.schedule.length > 1 && (
            <button type="button" className="sv-x" aria-label={t("Usuń", "Remove")} onClick={() => setA((x) => ({ ...x, schedule: x.schedule.filter((_, j) => j !== i) }))}>
              ×
            </button>
          )}
        </div>
      ))}
      <button type="button" className="sv-add" onClick={() => setA((x) => ({ ...x, schedule: [...x.schedule, { time: "", what: "" }] }))}>
        {t("+ Dodaj punkt", "+ Add a moment")}
      </button>

      <h3>{t("Adresy", "Addresses")}</h3>
      {a.places.map((r, i) => (
        <div className="sv-field" key={i}>
          <label>{r.label}</label>
          <input value={r.address} onChange={(e) => upd("places", i, { address: e.target.value })} placeholder={t("Ulica, miejscowość", "Street, town")} />
        </div>
      ))}

      <h3>{t("Kontakty na ten dzień", "Contacts on the day")}</h3>
      <p className="sv-hint">{t("Do kogo fotograf może zadzwonić w dniu uroczystości, gdy Wy będziecie zajęci.", "Who the photographer can call on the day while you're busy.")}</p>
      {a.contacts.map((r, i) => (
        <div className="sv-row sv-contact" key={i}>
          <input value={r.role} onChange={(e) => upd("contacts", i, { role: e.target.value })} placeholder={t("Kto (np. świadkowa)", "Who (e.g. maid of honour)")} />
          <input value={r.name} onChange={(e) => upd("contacts", i, { name: e.target.value })} placeholder={t("Imię i nazwisko", "Full name")} />
          <input value={r.phone} onChange={(e) => upd("contacts", i, { phone: e.target.value })} placeholder={t("Telefon", "Phone")} inputMode="tel" />
        </div>
      ))}
      <button type="button" className="sv-add" onClick={() => setA((x) => ({ ...x, contacts: [...x.contacts, { role: "", name: "", phone: "" }] }))}>
        {t("+ Dodaj osobę", "+ Add a person")}
      </button>

      <h3>{t("Zdjęcia grupowe", "Group photos")}</h3>
      <p className="sv-hint">
        {t(
          "Kto z kim – po jednej grupie w linijce, np. „z rodzicami Panny Młodej”, „z dziadkami”, „ze znajomymi ze studiów”.",
          "Who with whom – one group per line, e.g. “with the bride's parents”, “with grandparents”, “with university friends”.",
        )}
      </p>
      <textarea value={a.groups} onChange={(e) => setA((x) => ({ ...x, groups: e.target.value }))} rows={5} />

      <h3>{t("Na czym Wam szczególnie zależy?", "What matters most to you?")}</h3>
      <textarea value={a.special} onChange={(e) => setA((x) => ({ ...x, special: e.target.value }))} rows={4} placeholder={t("Np. pamiątkowa obrączka po babci, wejście przy konkretnej piosence, niespodzianka dla rodziców…", "E.g. grandma's heirloom ring, your entrance to a special song, a surprise for your parents…")} />

      <h3>{t("Coś jeszcze?", "Anything else?")}</h3>
      <textarea value={a.notes} onChange={(e) => setA((x) => ({ ...x, notes: e.target.value }))} rows={3} />

      <div className="sv-foot">
        <span className={`sv-state ${state}`}>{state === "saving" ? t("Zapisuję…", "Saving…") : state === "saved" ? t("✓ Zapisano", "✓ Saved") : state === "error" ? t("Nie udało się zapisać – sprawdź internet", "Couldn't save – check your connection") : t("Ankieta zapisuje się sama", "The questionnaire saves automatically")}</span>
        <button
          type="button"
          className="sv-send"
          onClick={async () => {
            if (await save(true)) setSent(true);
          }}
        >
          {sent ? t("Wyślij zmiany fotografowi", "Send changes to the photographer") : t("Gotowe – wyślij fotografowi", "Done – send to the photographer")}
        </button>
      </div>
      {sent && <p className="sv-done">{t("✓ Fotograf dostał Waszą ankietę. Możecie ją jeszcze uzupełniać – zmiany zobaczy od razu.", "✓ The photographer has your questionnaire. You can keep adding to it – they'll see changes straight away.")}</p>}
    </div>
  );
}

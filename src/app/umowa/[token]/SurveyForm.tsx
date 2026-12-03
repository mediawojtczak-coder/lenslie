"use client";

import { useEffect, useRef, useState } from "react";
import type { SurveyAnswers } from "@/lib/studio-kinds";

// Ankieta pary w portalu: zapisuje się sama, na końcu „Wyślij fotografowi”
export default function SurveyForm({ token, initial, done, lang = "pl" }: { token: string; initial: SurveyAnswers; done: boolean; lang?: "pl" | "en" }) {
  void lang; // tłumaczenie formularza – następny krok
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
      <h3>Harmonogram dnia</h3>
      <p className="sv-hint">Godziny i najważniejsze momenty – np. 13:00 przygotowania, 15:00 ślub, 17:00 sala, 21:00 tort.</p>
      {a.schedule.map((r, i) => (
        <div className="sv-row sv-sched" key={i}>
          <input type="time" value={r.time} onChange={(e) => upd("schedule", i, { time: e.target.value })} aria-label="Godzina" />
          <input value={r.what} onChange={(e) => upd("schedule", i, { what: e.target.value })} placeholder="Co się dzieje" />
          {a.schedule.length > 1 && (
            <button type="button" className="sv-x" aria-label="Usuń" onClick={() => setA((x) => ({ ...x, schedule: x.schedule.filter((_, j) => j !== i) }))}>
              ×
            </button>
          )}
        </div>
      ))}
      <button type="button" className="sv-add" onClick={() => setA((x) => ({ ...x, schedule: [...x.schedule, { time: "", what: "" }] }))}>
        + Dodaj punkt
      </button>

      <h3>Adresy</h3>
      {a.places.map((r, i) => (
        <div className="sv-field" key={i}>
          <label>{r.label}</label>
          <input value={r.address} onChange={(e) => upd("places", i, { address: e.target.value })} placeholder="Ulica, miejscowość" />
        </div>
      ))}

      <h3>Kontakty na ten dzień</h3>
      <p className="sv-hint">Do kogo fotograf może zadzwonić w dniu uroczystości, gdy Wy będziecie zajęci.</p>
      {a.contacts.map((r, i) => (
        <div className="sv-row sv-contact" key={i}>
          <input value={r.role} onChange={(e) => upd("contacts", i, { role: e.target.value })} placeholder="Kto (np. świadkowa)" />
          <input value={r.name} onChange={(e) => upd("contacts", i, { name: e.target.value })} placeholder="Imię i nazwisko" />
          <input value={r.phone} onChange={(e) => upd("contacts", i, { phone: e.target.value })} placeholder="Telefon" inputMode="tel" />
        </div>
      ))}
      <button type="button" className="sv-add" onClick={() => setA((x) => ({ ...x, contacts: [...x.contacts, { role: "", name: "", phone: "" }] }))}>
        + Dodaj osobę
      </button>

      <h3>Zdjęcia grupowe</h3>
      <p className="sv-hint">Kto z kim – po jednej grupie w linijce, np. „z rodzicami Panny Młodej”, „z dziadkami”, „ze znajomymi ze studiów”.</p>
      <textarea value={a.groups} onChange={(e) => setA((x) => ({ ...x, groups: e.target.value }))} rows={5} />

      <h3>Na czym Wam szczególnie zależy?</h3>
      <textarea value={a.special} onChange={(e) => setA((x) => ({ ...x, special: e.target.value }))} rows={4} placeholder="Np. pamiątkowa obrączka po babci, wejście przy konkretnej piosence, niespodzianka dla rodziców…" />

      <h3>Coś jeszcze?</h3>
      <textarea value={a.notes} onChange={(e) => setA((x) => ({ ...x, notes: e.target.value }))} rows={3} />

      <div className="sv-foot">
        <span className={`sv-state ${state}`}>{state === "saving" ? "Zapisuję…" : state === "saved" ? "✓ Zapisano" : state === "error" ? "Nie udało się zapisać – sprawdź internet" : "Ankieta zapisuje się sama"}</span>
        <button
          type="button"
          className="sv-send"
          onClick={async () => {
            if (await save(true)) setSent(true);
          }}
        >
          {sent ? "Wyślij zmiany fotografowi" : "Gotowe – wyślij fotografowi"}
        </button>
      </div>
      {sent && <p className="sv-done">✓ Fotograf dostał Waszą ankietę. Możecie ją jeszcze uzupełniać – zmiany zobaczy od razu.</p>}
    </div>
  );
}

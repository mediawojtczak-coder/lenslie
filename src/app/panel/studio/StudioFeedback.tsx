"use client";

import { useState } from "react";

// Zwinięty pasek „Czego brakuje Ci w Studio?” – zawsze pod ręką, po kliknięciu rozwija formularz do zespołu Lenslie
export default function StudioFeedback({ open: startOpen }: { open: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [text, setText] = useState("");
  const [state, setState] = useState<"" | "busy" | "sent" | "error">("");
  const send = async () => {
    if (text.trim().length < 3) return;
    setState("busy");
    const r = await fetch("/api/studio/opinia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    if (r?.ok) {
      setState("sent");
      setText("");
      setOpen(false);
    } else setState("error");
  };

  if (!open)
    return (
      <button type="button" className="sfb-bar" onClick={() => (setOpen(true), setState(""))}>
        <span className="sfb-dot" aria-hidden="true" />
        <span className="sfb-bar-txt">{state === "sent" ? "Dziękujemy! Wiadomość trafiła do zespołu. Napisz kolejną" : "Czego brakuje Ci w Studio? Napisz do zespołu"}</span>
        <span className="sfb-bar-go" aria-hidden="true">
          ›
        </span>
      </button>
    );

  return (
    <section className="st-card sfb" aria-label="Opinia o Studio">
      <button type="button" className="sfb-x" onClick={() => setOpen(false)} aria-label="Zwiń">
        ×
      </button>
      <h2>Czego brakuje Ci w Studio?</h2>
      <p>
        Studio tworzymy razem z fotografami – ma ułatwiać Ci pracę i organizację firmy. Jeśli czegoś brakuje, coś jest niewygodne albo robisz to dziś w Excelu czy na kartce, napisz nam. Każda wiadomość trafia prosto do zespołu.
      </p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={3000} autoFocus placeholder="Np. przydałoby mi się przypomnienie o drugiej racie, lista sprzętu na zlecenie…" />
      <div className="sfb-actions">
        <button type="button" className="btn btn-dark btn-small" disabled={state === "busy" || text.trim().length < 3} onClick={send}>
          {state === "busy" ? "Wysyłam…" : "Wyślij do zespołu"}
        </button>
        <button type="button" className="link-quiet st-text" onClick={() => setOpen(false)}>
          Zwiń
        </button>
      </div>
      {state === "error" && <p className="st-err">Nie udało się wysłać. Spróbuj jeszcze raz.</p>}
    </section>
  );
}

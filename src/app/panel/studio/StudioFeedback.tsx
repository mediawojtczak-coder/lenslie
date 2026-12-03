"use client";

import { useState } from "react";

// Karta „Czego brakuje Ci w Studio?” – wiadomość prosto do zespołu Lenslie
export default function StudioFeedback({ welcome }: { welcome: boolean }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"" | "busy" | "sent" | "gone" | "error">("");
  if (state === "gone") return null;
  const send = async () => {
    if (text.trim().length < 3) return;
    setState("busy");
    const r = await fetch("/api/studio/opinia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    setState(r?.ok ? "sent" : "error");
  };
  const hide = () => {
    fetch("/api/studio/opinia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hide: true }) }).catch(() => undefined);
    setState("gone");
  };
  return (
    <section className="st-card sfb" aria-label="Opinia o Studio">
      <button type="button" className="sfb-x" onClick={hide} aria-label="Zamknij">
        ×
      </button>
      {state === "sent" ? (
        <>
          <h2>Dziękujemy!</h2>
          <p>Twoja wiadomość trafiła do zespołu Lenslie. Czytamy każdą i z nich powstają kolejne funkcje Studio.</p>
        </>
      ) : (
        <>
          <p className="sj-kicker">{welcome ? "Witaj w Lenslie Studio" : "Twoje zdanie"}</p>
          <h2>Czego brakuje Ci w Studio?</h2>
          <p>
            Studio tworzymy razem z fotografami – ma ułatwiać Ci pracę i organizację firmy. Jeśli czegoś brakuje, coś jest niewygodne albo robisz to dziś w Excelu czy na kartce, napisz nam. Każda wiadomość trafia prosto do zespołu.
          </p>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={3000} placeholder="Np. przydałoby mi się przypomnienie o drugiej racie, lista sprzętu na zlecenie…" />
          <div className="sfb-actions">
            <button type="button" className="btn btn-dark btn-small" disabled={state === "busy" || text.trim().length < 3} onClick={send}>
              {state === "busy" ? "Wysyłam…" : "Wyślij do zespołu"}
            </button>
            <button type="button" className="link-quiet st-text" onClick={hide}>
              Może później
            </button>
          </div>
          {state === "error" && <p className="st-err">Nie udało się wysłać. Spróbuj jeszcze raz.</p>}
        </>
      )}
    </section>
  );
}

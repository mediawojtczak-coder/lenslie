"use client";

import { useState } from "react";
import { useStudioLang } from "@/components/StudioLangProvider";

// Zwinięty pasek „Czego brakuje Ci w Studio?” – zawsze pod ręką, po kliknięciu rozwija formularz do zespołu Lenslie
export default function StudioFeedback({ open: startOpen }: { open: boolean }) {
  const en = useStudioLang() === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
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
        <span className="sfb-bar-txt">{state === "sent" ? t("Dziękujemy! Wiadomość trafiła do zespołu. Napisz kolejną", "Thank you! Your message reached the team. Write another one") : t("Czego brakuje Ci w Studio? Napisz do zespołu", "What's missing in Studio? Tell the team")}</span>
        <span className="sfb-bar-go" aria-hidden="true">
          ›
        </span>
      </button>
    );

  return (
    <section className="st-card sfb" aria-label={t("Opinia o Studio", "Studio feedback")}>
      <button type="button" className="sfb-x" onClick={() => setOpen(false)} aria-label={t("Zwiń", "Collapse")}>
        ×
      </button>
      <h2>{t("Czego brakuje Ci w Studio?", "What's missing in Studio?")}</h2>
      <p>
        {t(
          "Studio tworzymy razem z fotografami – ma ułatwiać Ci pracę i organizację firmy. Jeśli czegoś brakuje, coś jest niewygodne albo robisz to dziś w Excelu czy na kartce, napisz nam. Każda wiadomość trafia prosto do zespołu.",
          "We're building Studio together with photographers – it should make your work and business easier. If something's missing, awkward, or you still do it in a spreadsheet or on paper, tell us. Every message goes straight to the team.",
        )}
      </p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={3000} autoFocus placeholder={t("Np. przydałoby mi się przypomnienie o drugiej racie, lista sprzętu na zlecenie…", "E.g. I'd like a reminder for the second instalment, a gear list per job…")} />
      <div className="sfb-actions">
        <button type="button" className="btn btn-dark btn-small" disabled={state === "busy" || text.trim().length < 3} onClick={send}>
          {state === "busy" ? t("Wysyłam…", "Sending…") : t("Wyślij do zespołu", "Send to the team")}
        </button>
        <button type="button" className="link-quiet st-text" onClick={() => setOpen(false)}>
          {t("Zwiń", "Collapse")}
        </button>
      </div>
      {state === "error" && <p className="st-err">{t("Nie udało się wysłać. Spróbuj jeszcze raz.", "Couldn't send. Please try again.")}</p>}
    </section>
  );
}

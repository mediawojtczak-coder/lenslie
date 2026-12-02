"use client";

import { useState } from "react";
import { enablePush, pushPost, pushSupported } from "@/lib/push-client";

// Jednorazowy pasek: „Nowość – powiadomienia na telefonie”. Znika po włączeniu albo zamknięciu i więcej się nie pokazuje.
export default function PushNudge({ lang }: { lang: "pl" | "en" }) {
  const en = lang === "en";
  const [gone, setGone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  if (gone) return null;
  const hide = () => {
    setLeaving(true);
    pushPost({ action: "nudged" }).catch(() => undefined);
    setTimeout(() => setGone(true), 280);
  };
  async function on() {
    if (!pushSupported()) {
      // np. iPhone w zwykłym Safari – instrukcja jest w ustawieniach
      pushPost({ action: "nudged" }).catch(() => undefined);
      window.location.href = "/panel/konto?tab=powiadomienia";
      return;
    }
    setBusy(true);
    const r = await enablePush();
    setBusy(false);
    if (r === "on") {
      setNote(en ? "On! A test notification is on its way." : "Włączone! Za chwilę przyjdzie powiadomienie testowe.");
      setTimeout(hide, 2200);
    } else if (r === "denied") setNote(en ? "Notifications are blocked in the browser settings." : "Powiadomienia są zablokowane w ustawieniach przeglądarki.");
    else if (r === "error") setNote(en ? "Something went wrong. Try again." : "Coś poszło nie tak. Spróbuj jeszcze raz.");
  }
  return (
    <div className={leaving ? "gift-notice push-nudge leaving" : "gift-notice push-nudge"} role="status">
      <span className="gift-icon" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="2" width="12" height="20" rx="2.5" />
          <path d="M11 18h2" />
        </svg>
      </span>
      <div className="gift-body">
        <p className="gift-kicker">{en ? "New" : "Nowość"}</p>
        <p className="gift-title">{en ? "Notifications on your phone" : "Powiadomienia na telefonie"}</p>
        <p className="gift-text">
          {note ||
            (en
              ? "Photo picks, payments, album approvals and signed contracts – the moment they happen."
              : "Wybory zdjęć, wpłaty, akceptacje albumów i podpisane umowy – od razu, kiedy się wydarzą.")}
        </p>
        {!note.startsWith("Włączone") && !note.startsWith("On!") && (
          <div className="push-nudge-actions">
            <button type="button" className="btn btn-dark btn-small" disabled={busy} onClick={on}>
              {busy ? (en ? "Turning on…" : "Włączam…") : en ? "Turn on" : "Włącz"}
            </button>
            <button type="button" className="link-quiet st-text" onClick={hide}>
              {en ? "Not now" : "Nie teraz"}
            </button>
          </div>
        )}
      </div>
      <button type="button" className="gift-x" onClick={hide} aria-label={en ? "Close" : "Zamknij"}>
        ×
      </button>
    </div>
  );
}

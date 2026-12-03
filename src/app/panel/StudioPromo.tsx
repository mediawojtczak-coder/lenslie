"use client";

import { useEffect, useState } from "react";

const send = (ev: "view" | "click" | "close") =>
  fetch("/api/studio/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ev }), keepalive: true }).catch(() => undefined);

// Pasek „Nowość: Lenslie Studio za darmo” w panelu galerii. Po zamknięciu nie wraca; znika też po zajęciu miejsca.
export default function StudioPromo({ left, lang = "pl" }: { left: number; lang?: "pl" | "en" }) {
  const en = lang === "en";
  const [gone, setGone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    send("view");
  }, []);
  if (gone) return null;
  const hide = () => {
    setLeaving(true);
    send("close");
    setTimeout(() => setGone(true), 280);
  };
  const seats = en ? (left === 1 ? "1 seat left" : `${left} seats left`) : left === 1 ? "zostało 1 miejsce" : left % 10 >= 2 && left % 10 <= 4 && (left % 100 < 12 || left % 100 > 14) ? `zostały ${left} miejsca` : `zostało ${left} miejsc`;
  return (
    <div className={leaving ? "gift-notice push-nudge leaving" : "gift-notice push-nudge"} role="status">
      <span className="gift-icon" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M3 9h18M8 2v4M16 2v4M8 14l2.5 2.5L16 12" />
        </svg>
      </span>
      <div className="gift-body">
        <p className="gift-kicker">{en ? "New · free beta" : "Nowość · beta za darmo"}</p>
        <p className="gift-title">Lenslie Studio – {seats}</p>
        <p className="gift-text">
          {en
            ? "Contracts signed with a finger on the phone, client questionnaires, payments, calendar and crew – all in one place, next to your galleries."
            : "Umowy podpisywane palcem na telefonie, ankiety dla par, wpłaty, kalendarz i ekipa – wszystko w jednym miejscu, obok Twoich galerii."}
        </p>
        <div className="push-nudge-actions">
          <a href="/panel/studio" className="btn btn-dark btn-small" onClick={() => send("click")}>
            {en ? "See Studio" : "Zobacz Studio"}
          </a>
          <button type="button" className="link-quiet st-text" onClick={hide}>
            {en ? "Not now" : "Nie teraz"}
          </button>
        </div>
      </div>
      <button type="button" className="gift-x" onClick={hide} aria-label={en ? "Close" : "Zamknij"}>
        ×
      </button>
    </div>
  );
}

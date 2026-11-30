"use client";

import { useState } from "react";

// Eleganckie, jednorazowe powiadomienie (prezent od Lenslie) – znika na zawsze po zamknięciu
export default function GiftNotice({ id, title, text, lang }: { id: string; title: string; text: string; lang: "pl" | "en" }) {
  const [gone, setGone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (gone) return null;
  const close = () => {
    setLeaving(true);
    fetch("/api/account/notice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ at: id }) }).catch(() => undefined);
    setTimeout(() => setGone(true), 280);
  };
  return (
    <div className={leaving ? "gift-notice leaving" : "gift-notice"} role="status">
      <span className="gift-icon" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="8" width="18" height="4" rx="1" />
          <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
        </svg>
      </span>
      <div className="gift-body">
        <p className="gift-kicker">{lang === "en" ? "A gift from Lenslie" : "Prezent od Lenslie"}</p>
        <p className="gift-title">{title}</p>
        <p className="gift-text">{text}</p>
      </div>
      <button type="button" className="gift-x" onClick={close} aria-label={lang === "en" ? "Close" : "Zamknij"}>
        ×
      </button>
    </div>
  );
}

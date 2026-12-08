"use client";

import { useEffect, useState } from "react";

// Przełącznik widoku galerii: siatka (jak dotąd) albo zdjęcia pojedynczo, jedno pod drugim.
// Wybór zapamiętuje przeglądarka klienta; siatkę zdjęć (PhotoGrid) powiadamia zdarzenie „lenslie:view”.
export const VIEW_KEY = "lenslie-gview";
export type GView = "grid" | "single";

export function readView(): GView {
  try {
    return localStorage.getItem(VIEW_KEY) === "single" ? "single" : "grid";
  } catch {
    return "grid";
  }
}

export default function ViewToggle({ lang }: { lang: "pl" | "en" }) {
  const [view, setView] = useState<GView>("grid");
  useEffect(() => setView(readView()), []);

  function pick(v: GView) {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
    window.dispatchEvent(new CustomEvent("lenslie:view", { detail: v }));
  }

  const en = lang === "en";
  return (
    <div className="g-view" role="group" aria-label={en ? "Gallery view" : "Widok galerii"}>
      <button type="button" className={view === "grid" ? "on" : ""} onClick={() => pick("grid")} aria-pressed={view === "grid"} title={en ? "Grid" : "Siatka"}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
        </svg>
      </button>
      <button type="button" className={view === "single" ? "on" : ""} onClick={() => pick("single")} aria-pressed={view === "single"} title={en ? "One by one" : "Pojedynczo"}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="4.5" y="3.5" width="15" height="9" rx="1" />
          <rect x="4.5" y="15.5" width="15" height="5" rx="1" />
        </svg>
      </button>
    </div>
  );
}

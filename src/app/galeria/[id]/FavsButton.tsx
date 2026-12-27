"use client";

// Czerwone serduszko na górnym pasku galerii: liczba wybranych zdjęć,
// kliknięcie pokazuje tylko wybrane (drugie kliknięcie – wszystkie). Stan trzyma siatka (PhotoGrid).
import { useEffect, useState } from "react";

export default function FavsButton({ initial, label, showAll }: { initial: number; label: string; showAll: string }) {
  const [count, setCount] = useState(initial);
  const [only, setOnly] = useState(false);
  useEffect(() => {
    const onState = (e: Event) => {
      const d = (e as CustomEvent<{ count: number; only: boolean }>).detail;
      if (d) { setCount(d.count); setOnly(d.only); }
    };
    window.addEventListener("lenslie:favs-state", onState);
    return () => window.removeEventListener("lenslie:favs-state", onState);
  }, []);
  return (
    <button
      type="button"
      className={`g-favs${count > 0 ? " has" : ""}${only ? " on" : ""}`}
      aria-pressed={only}
      title={only ? showAll : label}
      onClick={() => {
        window.dispatchEvent(new Event("lenslie:favs-toggle"));
        document.getElementById("zdjecia")?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"
          fill={count > 0 ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span className="g-favs-label">{only ? showAll : label}</span>
      {count > 0 && <span className="g-favs-n">{count}</span>}
    </button>
  );
}

"use client";

import { useState } from "react";

// Link polecający dla klienta z zajętym terminem: data i rodzaj wydarzenia wpisane z góry
export default function RecommendBox({ code, origin, date, events, reward }: { code: string; origin: string; date: string; events: { id: string; label: string }[]; reward: number }) {
  const [d, setD] = useState(date);
  const [w, setW] = useState("slub");
  const [copied, setCopied] = useState("");
  const qs = new URLSearchParams();
  if (d) qs.set("d", d);
  if (w) qs.set("w", w);
  const link = `${origin}/polecenie/${code}${qs.toString() ? `?${qs}` : ""}`;
  const msg = `Dzień dobry! Niestety w tym terminie mam już zlecenie. Chętnie pomogę znaleźć innego sprawdzonego fotografa – wystarczy wpisać tu swoje dane, a napiszą do Was fotografowie z wolnym terminem: ${link}`;

  async function copy(what: string, label: string) {
    await navigator.clipboard.writeText(what).catch(() => undefined);
    setCopied(label);
    setTimeout(() => setCopied(""), 2500);
  }

  return (
    <div className="lp-panel">
      <div className="lp-k">Poleć klienta</div>
      <h3>Masz zajęty termin? Wyślij ten link.</h3>
      <p>Klient sam wpisze dane i wyrazi zgodę. Gdy podpisze umowę z innym fotografem z Lenslie, dostajesz {reward} zł.</p>
      <div className="lp-f">
        <label htmlFor="lp-d">Data wydarzenia (opcjonalnie)</label>
        <input id="lp-d" type="date" value={d} onChange={(e) => setD(e.target.value)} />
      </div>
      <div className="lp-f">
        <label htmlFor="lp-w">Rodzaj</label>
        <select id="lp-w" value={w} onChange={(e) => setW(e.target.value)}>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </select>
      </div>
      <div className="lp-link">
        <span style={{ flex: 1 }}>{link}</span>
        <button type="button" className="lp-btn" style={{ padding: "8px 12px", fontSize: 12.5 }} onClick={() => copy(link, "link")}>
          {copied === "link" ? "Skopiowane" : "Kopiuj"}
        </button>
      </div>
      <div className="lp-share">
        <a href={`sms:?&body=${encodeURIComponent(msg)}`}>SMS</a>
        <button type="button" onClick={() => copy(msg, "ig")}>
          {copied === "ig" ? "Skopiowane" : "Instagram"}
        </button>
        <a href={`mailto:?subject=${encodeURIComponent("Pomożemy znaleźć fotografa")}&body=${encodeURIComponent(msg)}`}>E-mail</a>
      </div>
      {copied === "ig" && <p style={{ marginTop: 10, fontSize: 12.5 }}>Wiadomość z linkiem skopiowana – wklej ją w rozmowie na Instagramie albo Messengerze.</p>}
    </div>
  );
}

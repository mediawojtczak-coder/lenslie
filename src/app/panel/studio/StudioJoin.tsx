"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const FEATURES: [string, string][] = [
  ["Umowy online", "Para podpisuje umowę w przeglądarce – bez drukowania i skanów. Własne wzory umów."],
  ["Klienci i kalendarz", "Wszystkie zlecenia w jednym miejscu, kilka zleceń w jeden dzień, kalendarz w telefonie."],
  ["Faktury z KSeF", "Wystawiasz fakturę przy kliencie i wysyłasz ją prosto do KSeF."],
  ["Ankieta dla pary", "Para wypełnia szczegóły dnia ślubu, a Ty dostajesz przypomnienie, gdy czegoś brakuje."],
  ["Bony podarunkowe", "Sprzedajesz bony na sesję, pieniądze trafiają prosto do Ciebie."],
  ["Ekipa, zadania i dyski", "Przypisujesz drugiego fotografa, pilnujesz zadań i wiesz, na którym dysku są zdjęcia."],
];

// Ekran dla fotografa bez dostępu do Studio: darmowe miejsce w becie (ograniczona liczba)
export default function StudioJoin({ left, total, waiting }: { left: number; total: number; waiting: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"" | "full" | "error">(waiting ? "full" : "");
  async function join() {
    setBusy(true);
    try {
      const r = await fetch("/api/studio/miejsce", { method: "POST" });
      const d = await r.json();
      if (d.result === "ok" || d.result === "already") router.refresh();
      else if (d.result === "full") setState("full");
      else setState("error");
    } catch {
      setState("error");
    } finally {
      setBusy(false);
    }
  }
  const pct = Math.round(((total - left) / total) * 100);
  return (
    <div className="sj">
      <section className="settings-card sj-hero">
        <p className="sj-kicker">Nowość · wersja beta</p>
        <h1>Lenslie Studio</h1>
        <p className="sj-lead">Cała obsługa klienta w jednym miejscu: od umowy i zadatku, przez ankietę i kalendarz, po fakturę i wydanie zdjęć. W wersji beta – za darmo.</p>
        <div className="sj-seats">
          <div className="sj-bar">
            <span style={{ width: `${Math.min(100, Math.max(4, pct))}%` }} />
          </div>
          <p>{left > 0 ? <>Zostało <b>{left}</b> z {total} darmowych miejsc</> : <>Wszystkie {total} miejsc jest zajętych</>}</p>
        </div>
        {state === "full" || left === 0 ? (
          <p className="sj-wait">{state === "full" ? "Jesteś na liście oczekujących – damy znać, gdy zwolni się miejsce." : ""}</p>
        ) : null}
        {state !== "full" && (
          <button type="button" className="btn btn-dark sj-btn" disabled={busy} onClick={join}>
            {busy ? "Włączam…" : left > 0 ? "Włącz Studio za darmo" : "Zapisz mnie na listę oczekujących"}
          </button>
        )}
        {state === "error" && <p className="st-err">Nie udało się. Spróbuj jeszcze raz za chwilę.</p>}
        <p className="sj-note">Darmowe w okresie beta. Jeśli kiedyś Studio będzie płatne, uprzedzimy Cię z wyprzedzeniem – dane klientów zawsze zostają Twoje.</p>
      </section>
      <section className="sj-grid">
        {FEATURES.map(([h, p]) => (
          <div key={h} className="settings-card sj-card">
            <h3>{h}</h3>
            <p>{p}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

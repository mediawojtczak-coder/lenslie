"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Opt = { id: string; label: string };

// Formularz klienta: termin, rodzaj wydarzenia, kontakt i zgoda
export default function ClientForm({ code, date, type, source, city, events, services, max }: { code: string; date: string; type: string; source: string; city: string; events: Opt[]; services: Opt[]; max: number }) {
  const router = useRouter();
  const [f, setF] = useState({ date, type: type || "slub", city, services: ["zdjecia"] as string[], budget: "", names: "", phone: "", email: "", note: "", website: "" });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const couple = f.type === "slub";
  const toggle = (id: string) => setF({ ...f, services: f.services.includes(id) ? f.services.filter((x) => x !== id) : [...f.services, id] });

  async function send() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/leads/new", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, code, source, consent }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Coś poszło nie tak.");
      if (d.token) router.push(`/polecenie/czat/${d.token}?nowe=1`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Coś poszło nie tak.");
      setBusy(false);
    }
  }

  return (
    <>
      <div className="lc-box">
        <div className="lc-two">
          <div className="lc-f">
            <label htmlFor="lc-d">Data</label>
            <input id="lc-d" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </div>
          <div className="lc-f">
            <label htmlFor="lc-c">Miejscowość</label>
            <input id="lc-c" type="text" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="np. Poznań" />
          </div>
        </div>
        <div className="lc-f">
          <span className="lc-q">Rodzaj wydarzenia</span>
          <div className="lc-chips">
            {events.map((e) => (
              <button type="button" key={e.id} className={f.type === e.id ? "on" : ""} onClick={() => setF({ ...f, type: e.id })}>
                {e.label}
              </button>
            ))}
          </div>
        </div>
        <div className="lc-f">
          <span className="lc-q">Czego szukacie</span>
          <div className="lc-chips">
            {services.map((s) => (
              <button type="button" key={s.id} className={f.services.includes(s.id) ? "on" : ""} onClick={() => toggle(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="lc-two">
          <div className="lc-f">
            <label htmlFor="lc-b">Budżet (opcjonalnie)</label>
            <input id="lc-b" type="text" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} placeholder="np. 6–8 tys. zł" />
          </div>
          <div className="lc-f">
            <label htmlFor="lc-n">{couple ? "Imiona" : "Imię"}</label>
            <input id="lc-n" type="text" value={f.names} onChange={(e) => setF({ ...f, names: e.target.value })} placeholder={couple ? "np. Ola i Tomek" : "np. Kasia"} />
          </div>
        </div>
        <div className="lc-two">
          <div className="lc-f">
            <label htmlFor="lc-e">E-mail</label>
            <input id="lc-e" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="tu przyjdą wiadomości" />
          </div>
          <div className="lc-f">
            <label htmlFor="lc-t">Telefon (opcjonalnie)</label>
            <input id="lc-t" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </div>
        </div>
        <div className="lc-f">
          <label htmlFor="lc-x">Kilka słów dla fotografa (opcjonalnie)</label>
          <textarea id="lc-x" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={couple ? "np. ślub w plenerze, ok. 120 gości, lubimy reportaż bez pozowania" : "np. impreza w restauracji, ok. 60 gości"} />
        </div>
        <input className="lc-hp" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} aria-hidden="true" />
      </div>
      <label className="lc-check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>
          Zgadzam się, żeby Lenslie pokazało {couple ? "nasze" : "moje"} zapytanie (bez danych kontaktowych) fotografom z wolnym terminem. Napisać mogą najwyżej {max} fotografów – na czacie. Telefon i e-mail zobaczy tylko ten, komu sam(a) je pokażę. Zgodę mogę wycofać w każdej chwili.
        </span>
      </label>
      <button type="button" className="lc-btn" disabled={busy || !consent} onClick={send}>
        {busy ? "Wysyłam…" : couple ? "Znajdźcie nam fotografa" : "Znajdźcie mi fotografa"}
      </button>
      {err && <p className="lc-err">{err}</p>}
      <p className="lc-sm">Bez zgody nikt nie zobaczy Twoich danych. To nic nie kosztuje.</p>
    </>
  );
}

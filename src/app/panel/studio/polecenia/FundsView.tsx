"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Entry = { id: string; at: string; type: "earn" | "payout" | "wallet"; amount: number; desc: string };
const zl = (gr: number) => `${(gr / 100).toLocaleString("pl-PL", { maximumFractionDigits: 2 })} zł`;
const day = (iso: string) => new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

// Środki z poleceń: wypłata na konto (faktura albo rachunek) albo przeniesienie do salda Lenslie
export default function FundsView({ balance, history }: { balance: number; history: Entry[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<"firma" | "rachunek">("firma");
  const [f, setF] = useState({ account: "", company: "", nip: "", address: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  async function go(action: "payout" | "wallet") {
    setBusy(true);
    setErr("");
    setOk("");
    try {
      const res = await fetch("/api/leads/funds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, kind, ...f }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Błąd");
      setOk(action === "payout" ? "Prośba o wypłatę wysłana. Przelew dostaniesz w ciągu 3 dni roboczych – damy znać powiadomieniem." : "Gotowe – środki są na Twoim saldzie Lenslie.");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Błąd");
    }
    setBusy(false);
  }

  return (
    <section className="lp-main" style={{ marginTop: 30 }}>
      <div className="lp-box">
        <h3>Środki z poleceń</h3>
        <p>Za klientów, których poleciłeś i którzy podpisali umowę z innym fotografem z Lenslie.</p>
        <div className="lp-amt">
          {zl(balance)} <small style={{ font: "600 13px var(--font-body),sans-serif", color: "var(--lp-pos)" }}>do wypłaty</small>
        </div>
        <div className="lp-hist">
          {history.length === 0 && <p>Na razie pusto. Polecaj klientów na zajęte terminy – za każdą podpisaną umowę dostaniesz 200 zł.</p>}
          {history.slice(0, 30).map((h) => (
            <div className="lp-row" key={h.id}>
              <span>
                {h.desc} <small style={{ color: "#8a7f75" }}>· {day(h.at)}</small>
              </span>
              <b style={{ color: h.amount > 0 ? "var(--lp-pos)" : "var(--lp-mute)" }}>
                {h.amount > 0 ? "+" : ""}
                {zl(h.amount)}
              </b>
            </div>
          ))}
        </div>
      </div>
      <aside className="lp-side">
        <div className="lp-panel">
          <div className="lp-k">Wypłata na konto</div>
          <div className="lp-f" style={{ marginTop: 14 }}>
            <label htmlFor="lp-acc">Numer konta</label>
            <input id="lp-acc" type="text" inputMode="numeric" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })} placeholder="PL 12 3456 …" />
          </div>
          <div className="lp-chips" style={{ marginBottom: 14 }}>
            <button type="button" className={kind === "firma" ? "on" : ""} onClick={() => setKind("firma")}>
              Mam firmę (faktura)
            </button>
            <button type="button" className={kind === "rachunek" ? "on" : ""} onClick={() => setKind("rachunek")}>
              Bez firmy (rachunek)
            </button>
          </div>
          <div className="lp-f">
            <label htmlFor="lp-co">{kind === "firma" ? "Nazwa firmy" : "Imię i nazwisko"}</label>
            <input id="lp-co" type="text" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />
          </div>
          {kind === "firma" && (
            <div className="lp-f">
              <label htmlFor="lp-nip">NIP</label>
              <input id="lp-nip" type="text" inputMode="numeric" value={f.nip} onChange={(e) => setF({ ...f, nip: e.target.value })} />
            </div>
          )}
          <div className="lp-f">
            <label htmlFor="lp-adr">Adres</label>
            <input id="lp-adr" type="text" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="ulica, kod, miasto" />
          </div>
          <button type="button" className="lp-btn wide" disabled={busy || balance <= 0} onClick={() => go("payout")}>
            Wypłać {zl(balance)} na konto
          </button>
          <p style={{ fontSize: 12.5, marginTop: 10 }}>
            {kind === "firma" ? "Do wypłaty wystaw fakturę na Lenslie (dane dostaniesz mailem)." : "Do wypłaty potrzebny jest prosty rachunek – przygotujemy go do podpisu."} Przelew w ciągu 3 dni roboczych.
          </p>
          <button type="button" className="lp-btn ghost wide" disabled={busy || balance <= 0} onClick={() => confirm(`Przenieść ${zl(balance)} do salda Lenslie? Będziesz mógł nimi płacić za galerie i dodatki (bez wypłaty na konto).`) && go("wallet")}>
            Zostaw w saldzie i płać nimi w Lenslie
          </button>
          {err && <p className="lp-err">{err}</p>}
          {ok && <p className="lp-alert ok">{ok}</p>}
        </div>
      </aside>
    </section>
  );
}

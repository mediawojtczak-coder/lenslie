"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type BoardLead = {
  id: string;
  type: string;
  date: string;
  city: string;
  km: number | null;
  services: string[];
  budget: string;
  note: string;
  refCity: string;
  takers: number;
  mine: boolean;
  free: boolean;
  near: boolean;
  fits: boolean;
};
type Ev = { id: string; label: string; icon: string };

const SERV: Record<string, string> = { zdjecia: "zdjęcia", film: "film", fotobudka: "fotobudka", dron: "dron" };
const fmt = (d: string) => new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const dow = (d: string) => new Intl.DateTimeFormat("pl-PL", { weekday: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

// Lista zleceń z filtrami (rodzaj wydarzenia, zasięg, wolne dni) i „Biorę zlecenie”
export default function LeadsBoard({ leads, events, fee, blocked }: { leads: BoardLead[]; events: Ev[]; fee: number; blocked: boolean }) {
  const router = useRouter();
  const [ev, setEv] = useState<string>("all");
  const [onlyFree, setOnlyFree] = useState(true);
  const [allPl, setAllPl] = useState(false);
  const [take, setTake] = useState<BoardLead | null>(null);
  const [text, setText] = useState("");
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);

  // filtry zapamiętane w przeglądarce – po odświeżeniu zostają tak, jak fotograf ustawił
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("lp-filters") ?? "{}") as { free?: boolean; all?: boolean; ev?: string };
      if (typeof v.free === "boolean") setOnlyFree(v.free);
      if (typeof v.all === "boolean") setAllPl(v.all);
      if (typeof v.ev === "string" && (v.ev === "all" || events.some((e) => e.id === v.ev))) setEv(v.ev);
    } catch {
      /* brak dostępu do pamięci przeglądarki – zostają domyślne */
    }
    setReady(true);
  }, [events]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem("lp-filters", JSON.stringify({ free: onlyFree, all: allPl, ev }));
    } catch {
      /* ignorujemy */
    }
  }, [ready, onlyFree, allPl, ev]);

  const base = useMemo(() => leads.filter((l) => (allPl || (l.near && l.fits)) && (!onlyFree || l.free || l.mine)), [leads, allPl, onlyFree]);
  const shown = base.filter((l) => ev === "all" || l.type === ev).sort((a, b) => Number(b.free) - Number(a.free) || a.date.localeCompare(b.date));
  const count = (id: string) => base.filter((l) => l.type === id).length;

  async function send() {
    if (!take) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/leads/take", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: take.id, text, accept }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Błąd");
      router.push(`/panel/studio/polecenia?v=rozmowy&l=${take.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Błąd");
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="lp-ev">
        <span>WYDARZENIE</span>
        <button type="button" className={ev === "all" ? "lp-chip on" : "lp-chip"} onClick={() => setEv("all")}>
          Wszystkie <i>{base.length}</i>
        </button>
        {events.map((e) => (
          <button type="button" key={e.id} className={ev === e.id ? "lp-chip on" : "lp-chip"} onClick={() => setEv(e.id)}>
            {e.icon} {e.label} <i>{count(e.id)}</i>
          </button>
        ))}
      </div>
      <div className="lp-bar">
        <button type="button" className="lp-tog" onClick={() => setOnlyFree(!onlyFree)}>
          <span className={onlyFree ? "lp-sw on" : "lp-sw"} /> Tylko moje wolne terminy
        </button>
        <button type="button" className="lp-tog" onClick={() => setAllPl(!allPl)}>
          <span className={allPl ? "lp-sw on" : "lp-sw"} /> Cała Polska i wszystkie rodzaje
        </button>
      </div>
      {shown.length === 0 ? (
        <div className="lp-empty">
          <b>Na razie nic tu nie ma</b>
          {leads.length ? "Zmień filtry, żeby zobaczyć inne zlecenia." : "Gdy fotograf z Lenslie poleci klienta na dzień, w który masz wolne, dostaniesz powiadomienie."}
        </div>
      ) : (
        <div className="lp-grid">
          {shown.map((l) => {
            const e = events.find((x) => x.id === l.type);
            const full = l.takers >= 3 && !l.mine;
            return (
              <div className={l.free && !full ? "lp-card hot" : "lp-card"} key={l.id}>
                <div className="lp-top">
                  <div className="lp-d">
                    {fmt(l.date)}
                    <small>{dow(l.date)}</small>
                  </div>
                  {l.free ? <span className="lp-free">✓ Masz wolny termin</span> : <span className="lp-busy">Masz już zlecenie</span>}
                </div>
                <div className="lp-meta">
                  <div>
                    <i>◆</i>
                    {e?.label ?? "Wydarzenie"} · {l.services.map((s) => SERV[s] ?? s).join(" i ")}
                  </div>
                  <div>
                    <i>⌖</i>
                    {l.city}
                    {l.km != null ? ` · ${l.km} km od Ciebie` : ""}
                  </div>
                  <div>
                    <i>≈</i>Budżet: {l.budget || "do uzgodnienia"}
                  </div>
                </div>
                {l.note && <p className="lp-note">„{l.note}”</p>}
                <div className="lp-foot">
                  <div className="lp-from">
                    Poleca: <b>fotograf z {l.refCity || "Lenslie"}</b>
                    <div className="lp-slots">
                      {[0, 1, 2].map((i) => (
                        <s key={i} className={i < l.takers ? "f" : ""} />
                      ))}
                    </div>
                    {l.takers === 0 ? "Wszystkie 3 miejsca wolne" : `${l.takers} z 3 miejsc zajęte`}
                  </div>
                  <div>
                    {l.mine ? (
                      <a className="lp-btn ghost" href={`/panel/studio/polecenia?v=rozmowy&l=${l.id}`}>
                        Otwórz rozmowę
                      </a>
                    ) : (
                      <button type="button" className="lp-btn" disabled={full || blocked} onClick={() => (setTake(l), setText(""), setErr(""))}>
                        {full ? "Komplet" : "Biorę zlecenie"}
                      </button>
                    )}
                    {!l.mine && !full && <div className="lp-fee">{fee} zł tylko po umowie</div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {take && (
        <div className="lp-dlg" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && !busy && setTake(null)}>
          <div>
            <div className="lp-k">Biorę zlecenie</div>
            <h3>
              {events.find((x) => x.id === take.type)?.label} · {fmt(take.date)}
            </h3>
            <p>Napisz pierwszą wiadomość – klient dostanie ją od razu mailem. Przedstaw się, napisz, że masz wolny termin, i podaj orientacyjną cenę. Link do portfolio dodasz w ustawieniach.</p>
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Dzień dobry! Mam wolny termin i bardzo chętnie zrobię Wam zdjęcia…" autoFocus />
            <label className="lp-check">
              <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
              <span>Jeśli podpiszę umowę z tym klientem, zapłacę {fee} zł prowizji za polecenie (przycisk „Podpisaliśmy umowę” w rozmowie).</span>
            </label>
            {err && <p className="lp-err">{err}</p>}
            <div className="lp-acts">
              <button type="button" className="lp-btn ghost" onClick={() => setTake(null)} disabled={busy}>
                Anuluj
              </button>
              <button type="button" className="lp-btn" onClick={send} disabled={busy || text.trim().length < 10 || !accept}>
                {busy ? "Wysyłam…" : "Wyślij i weź zlecenie"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

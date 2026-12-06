"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Opt = { id: string; label: string };
type Init = { name: string; city: string; km: number; events: string[]; services: string[]; notify: boolean; site?: string };

// Włączenie Poleceń: gdzie i co fotograf robi + akceptacja zasad
export default function SetupForm({ initial, enabled, accepted, events, services, fee, reward }: { initial: Init; enabled: boolean; accepted: boolean; events: Opt[]; services: Opt[]; fee: number; reward: number }) {
  const router = useRouter();
  const [f, setF] = useState<Init>({ ...initial, site: initial.site ?? "" });
  const [accept, setAccept] = useState(accepted);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const all = f.km >= 600 || f.km === 0;

  async function save(action?: "off") {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch("/api/leads/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action ? { action } : { ...f, km: all ? 0 : f.km, accept }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Błąd");
      if (action === "off") {
        router.push("/panel/studio");
        return;
      }
      if (!d.located) setMsg("Zapisane. Nie znaleźliśmy tego miasta na mapie – zlecenia dopasujemy po nazwie miejscowości.");
      router.push(d.located || enabled ? "/panel/studio/polecenia" : "/panel/studio/polecenia?v=zlecenia");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Błąd");
      setBusy(false);
    }
  }

  return (
    <section className="lp-setup">
      <div>
        <div className="lp-k">Lenslie Studio · Polecenia</div>
        <h1 style={{ fontFamily: "var(--font-display), Georgia, serif", fontWeight: 400, fontSize: "clamp(38px,4.6vw,58px)", lineHeight: 1.04, margin: "14px 0 14px" }}>
          Zajęty termin to nie <em style={{ color: "#d9b88f" }}>stracony klient.</em>
        </h1>
        <p className="lp-lead">
          Włącz Polecenia, a zobaczysz klientów, którym inni fotografowie musieli odmówić – na dni, w które masz wolne. Sam też możesz polecać klientów i zarabiać {reward} zł za każdą podpisaną umowę.
        </p>
        <div className="lp-how">
          <div>
            <i>1</i>Ustaw, gdzie i co fotografujesz – zajmie to minutę.
          </div>
          <div>
            <i>2</i>Dostajesz powiadomienie, gdy pojawi się klient na Twój wolny dzień (sprawdzamy kalendarz Studio).
          </div>
          <div>
            <i>3</i>Rozmawiasz z klientem na czacie. Płacisz {fee} zł tylko wtedy, gdy podpiszecie umowę.
          </div>
          <div>
            <i>4</i>Masz zajęty termin? Jednym linkiem polecasz klienta dalej i dostajesz {reward} zł, gdy podpisze umowę.
          </div>
        </div>
      </div>
      <div className="lp-form">
        <div className="lp-f">
          <label htmlFor="lp-name">Nazwa widoczna dla klienta</label>
          <input id="lp-name" type="text" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="np. Kasia Foto" />
        </div>
        <div className="lp-f">
          <label htmlFor="lp-city">Gdzie pracujesz</label>
          <input id="lp-city" type="text" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="np. Poznań" />
        </div>
        <div className="lp-f">
          <label htmlFor="lp-km">Zasięg dojazdu · {all ? "cała Polska" : `${f.km} km`}</label>
          <input id="lp-km" type="range" min={20} max={600} step={10} value={all ? 600 : f.km} onChange={(e) => setF({ ...f, km: Number(e.target.value) })} />
          <div className="lp-range">
            <span>20 km</span>
            <span>cała Polska</span>
          </div>
        </div>
        <div className="lp-f">
          <span className="lp-q">Jakie wydarzenia bierzesz</span>
          <div className="lp-chips">
            {events.map((e) => (
              <button type="button" key={e.id} className={f.events.includes(e.id) ? "on" : ""} onClick={() => setF({ ...f, events: toggle(f.events, e.id) })}>
                {e.label}
              </button>
            ))}
          </div>
        </div>
        <div className="lp-f">
          <span className="lp-q">Co oferujesz</span>
          <div className="lp-chips">
            {services.map((s) => (
              <button type="button" key={s.id} className={f.services.includes(s.id) ? "on" : ""} onClick={() => setF({ ...f, services: toggle(f.services, s.id) })}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="lp-f">
          <label htmlFor="lp-site">Portfolio (opcjonalnie – klient zobaczy link na czacie)</label>
          <input id="lp-site" type="url" value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })} placeholder="np. kasiafoto.pl" />
        </div>
        <button type="button" className="lp-tog" onClick={() => setF({ ...f, notify: !f.notify })} style={{ width: "100%", justifyContent: "space-between", padding: "12px 0", borderTop: "1px solid rgba(255,255,255,.07)" }}>
          <span style={{ textAlign: "left" }}>
            Powiadomienia o nowych zleceniach
            <small style={{ display: "block", color: "#9e9287", fontSize: 12, marginTop: 3 }}>Push i e-mail – tylko na Twoje wolne dni z kalendarza Studio</small>
          </span>
          <span className={f.notify ? "lp-sw on" : "lp-sw"} />
        </button>
        {!accepted && (
          <label className="lp-check">
            <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
            <span>
              Akceptuję zasady Poleceń: jeśli podpiszę umowę z klientem z Poleceń (w ciągu 12 miesięcy od pierwszej rozmowy), zapłacę {fee} zł prowizji ({reward} zł dla fotografa, który polecił klienta, {fee - reward} zł dla Lenslie). Nieopłacona prowizja wstrzymuje dostęp do Poleceń.
            </span>
          </label>
        )}
        <button type="button" className="lp-btn wide" disabled={busy} onClick={() => save()}>
          {busy ? "Zapisuję…" : enabled ? "Zapisz ustawienia" : "Włącz Polecenia"}
        </button>
        {err && <p className="lp-err">{err}</p>}
        {msg && <p className="lp-alert">{msg}</p>}
        {enabled && (
          <button type="button" className="lp-btn ghost wide" style={{ marginTop: 10 }} disabled={busy} onClick={() => confirm("Wyłączyć Polecenia? Nie będziesz widzieć nowych zleceń ani dostawać powiadomień. Rozmowy i środki zostaną.") && save("off")}>
            Wyłącz Polecenia
          </button>
        )}
      </div>
    </section>
  );
}

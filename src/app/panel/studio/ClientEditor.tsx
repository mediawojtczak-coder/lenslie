"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type EditorData = {
  id?: string;
  nameA: string;
  nameB: string;
  email: string;
  phone: string;
  kind: string;
  date: string;
  place: string;
  hours: string;
  price: string;
  deposit: string;
  balanceDue: string;
  delivery: string;
  gallery: string;
  extras: string;
  notes: string;
  body?: string;
  bodyEdited?: boolean;
};

const EMPTY_GALLERY_PHOTO = "prywatna galeria online Lenslie na 12 miesięcy, z możliwością pobrania zdjęć w pełnej rozdzielczości";
const EMPTY_GALLERY_FILM = "prywatna galeria online Lenslie na 12 miesięcy, z możliwością pobrania zdjęć i filmu w pełnej rozdzielczości";
export const EMPTY: EditorData = {
  nameA: "",
  nameB: "",
  email: "",
  phone: "",
  kind: "Reportaż ślubny",
  date: "",
  place: "",
  hours: "od przygotowań pary do oczepin",
  price: "",
  deposit: "",
  balanceDue: "do 7 dni po ślubie",
  delivery: "w terminie do 60 dni od ślubu",
  gallery: EMPTY_GALLERY_PHOTO,
  extras: "",
  notes: "",
};

const KINDS = ["Reportaż ślubny", "Reportaż ślubny + sesja plenerowa", "Film + Zdjęcia", "Sesja plenerowa", "Sesja narzeczeńska", "Chrzciny", "Komunia", "Osiemnastka", "Inne wydarzenie"];

// Formularz klienta i umowy z podglądem na żywo (umowa układa się z szablonu)
export default function ClientEditor({ initial, locked }: { initial: EditorData; locked?: boolean }) {
  const router = useRouter();
  const [d, setD] = useState<EditorData>(initial);
  const [preview, setPreview] = useState(initial.body ?? "");
  const [edit, setEdit] = useState(Boolean(initial.bodyEdited));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const set = (k: keyof EditorData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value });
  // przy „Film + Zdjęcia” domyślny opis galerii obejmuje też film (i z powrotem)
  const setKind = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const kind = e.target.value;
    const film = /film/i.test(kind);
    const gPhoto = EMPTY_GALLERY_PHOTO;
    const gFilm = EMPTY_GALLERY_FILM;
    const gallery = film && d.gallery === gPhoto ? gFilm : !film && d.gallery === gFilm ? gPhoto : d.gallery;
    setD({ ...d, kind, gallery });
  };
  const film = /film/i.test(d.kind);

  // podgląd umowy odświeża się chwilę po zmianie pól (gdy treść nie jest edytowana ręcznie)
  useEffect(() => {
    if (edit || locked) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "preview", ...d }) }).catch(() => null);
      const j = (await res?.json().catch(() => null)) as { body?: string } | null;
      if (j?.body) setPreview(j.body);
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [d, edit, locked]);

  async function save(then?: "send") {
    setBusy(true);
    setErr("");
    setMsg("");
    const res = await fetch("/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save", ...d, body: preview, bodyEdited: edit }),
    }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as { ok?: boolean; id?: string; error?: string } | null;
    if (!j?.ok || !j.id) {
      setBusy(false);
      return setErr(j?.error ?? "Nie udało się zapisać.");
    }
    if (then === "send") {
      const r2 = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send", id: j.id }) }).catch(() => null);
      const k = (await r2?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!k?.ok) {
        setBusy(false);
        setErr(k?.error ?? "Zapisano, ale nie udało się wysłać.");
        if (!d.id) router.replace(`/panel/studio/${j.id}`);
        return;
      }
    }
    setBusy(false);
    setMsg(then === "send" ? "Umowa wysłana do pary." : "Zapisano.");
    if (!d.id) router.replace(`/panel/studio/${j.id}`);
    else router.refresh();
  }

  return (
    <div className="st-grid">
      <div className="st-card st-form">
        <h2>Para i wydarzenie</h2>
        <div className="st-two">
          <div>
            <label htmlFor="c-a">Panna młoda</label>
            <input id="c-a" value={d.nameA} onChange={set("nameA")} disabled={locked} placeholder="Imię i nazwisko" />
          </div>
          <div>
            <label htmlFor="c-b">Pan młody</label>
            <input id="c-b" value={d.nameB} onChange={set("nameB")} disabled={locked} placeholder="Imię i nazwisko" />
          </div>
        </div>
        <div className="st-two">
          <div>
            <label htmlFor="c-e">E-mail pary</label>
            <input id="c-e" type="email" value={d.email} onChange={set("email")} disabled={locked} />
          </div>
          <div>
            <label htmlFor="c-p">Telefon</label>
            <input id="c-p" value={d.phone} onChange={set("phone")} disabled={locked} inputMode="tel" />
          </div>
        </div>
        <label htmlFor="c-k">Rodzaj</label>
        <select id="c-k" value={KINDS.includes(d.kind) ? d.kind : "Inne wydarzenie"} onChange={setKind} disabled={locked}>
          {KINDS.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <div className="st-two">
          <div>
            <label htmlFor="c-d">Data</label>
            <input id="c-d" type="date" value={d.date} onChange={set("date")} disabled={locked} />
          </div>
          <div>
            <label htmlFor="c-pl">Miejscowość</label>
            <input id="c-pl" value={d.place} onChange={set("place")} disabled={locked} />
          </div>
        </div>
        <label htmlFor="c-h">{film ? "Zakres realizacji" : "Zakres zdjęć"}</label>
        <input id="c-h" value={d.hours} onChange={set("hours")} disabled={locked} />

        <h2 style={{ marginTop: 22 }}>Cena i płatności</h2>
        <div className="st-two">
          <div>
            <label htmlFor="c-pr">Cena (zł)</label>
            <input id="c-pr" value={d.price} onChange={set("price")} disabled={locked} inputMode="decimal" />
          </div>
          <div>
            <label htmlFor="c-dep">Zadatek (zł)</label>
            <input id="c-dep" value={d.deposit} onChange={set("deposit")} disabled={locked} inputMode="decimal" />
          </div>
        </div>
        <label htmlFor="c-bd">Termin dopłaty</label>
        <input id="c-bd" value={d.balanceDue} onChange={set("balanceDue")} disabled={locked} />

        <h2 style={{ marginTop: 22 }}>Zdjęcia</h2>
        <label htmlFor="c-dl">Termin oddania</label>
        <input id="c-dl" value={d.delivery} onChange={set("delivery")} disabled={locked} />
        <label htmlFor="c-g">Forma przekazania</label>
        <textarea id="c-g" value={d.gallery} onChange={set("gallery")} disabled={locked} />
        <label htmlFor="c-x">Dodatkowe ustalenia (trafią do umowy)</label>
        <textarea id="c-x" value={d.extras} onChange={set("extras")} disabled={locked} placeholder="np. album 30×30 cm, 60 zdjęć; dojazd w cenie do 50 km" />
        <label htmlFor="c-n">Notatki tylko dla Ciebie</label>
        <textarea id="c-n" value={d.notes} onChange={set("notes")} disabled={locked} />

        {!locked && (
          <div className="st-actions">
            <button type="button" className="st-btn ghost" disabled={busy} onClick={() => save()}>
              Zapisz
            </button>
            <button type="button" className="st-btn" disabled={busy} onClick={() => save("send")}>
              {busy ? "Chwila…" : "Wyślij do podpisu"}
            </button>
          </div>
        )}
        {msg && <p className="st-msg">{msg}</p>}
        {err && <p className="st-err">{err}</p>}
      </div>

      <div className="st-doc">
        {!locked && (
          <p className="hint-inline" style={{ marginTop: 0, whiteSpace: "normal" }}>
            {edit ? (
              <>
                Edytujesz treść ręcznie – zmiany pól po lewej nie zmienią już umowy.{" "}
                <button type="button" className="link-quiet" onClick={() => setEdit(false)}>
                  Wróć do szablonu
                </button>
              </>
            ) : (
              <>
                Umowa układa się sama z szablonu. To wzór – sprawdź go przed wysłaniem.{" "}
                <button type="button" className="link-quiet" onClick={() => setEdit(true)}>
                  Edytuj treść
                </button>
              </>
            )}
          </p>
        )}
        {edit && !locked ? <textarea value={preview} onChange={(e) => setPreview(e.target.value)} aria-label="Treść umowy" /> : preview || "…"}
      </div>
    </div>
  );
}

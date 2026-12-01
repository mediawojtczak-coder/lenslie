"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SERVICES, OCCASIONS, kindFor, mediaOf, galleryDefault, occasionFromKind, type Service } from "@/lib/studio-kinds";

export type EditorData = {
  id?: string;
  nameA: string;
  nameB: string;
  email: string;
  phone: string;
  kind: string;
  time?: string;
  templateId?: string;
  occasion?: string;
  service?: Service;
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

const EMPTY_GALLERY_PHOTO =
  "prywatna galeria online Lenslie na 12 miesięcy, z możliwością pobrania zdjęć w pełnej rozdzielczości";
const EMPTY_GALLERY_FILM =
  "prywatna galeria online Lenslie na 12 miesięcy, z możliwością pobrania zdjęć i filmu w pełnej rozdzielczości";
export const EMPTY: EditorData = {
  nameA: "",
  nameB: "",
  email: "",
  phone: "",
  kind: "Reportaż ślubny",
  occasion: "Ślub",
  service: "zdjecia",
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


// Formularz klienta i umowy z podglądem na żywo (umowa układa się z szablonu)
export default function ClientEditor({
  initial,
  locked,
  imported,
  external,
  templates,
  dayJobs,
  dayLimit,
}: {
  initial: EditorData;
  locked?: boolean;
  templates?: { id: string; name: string; service?: Service }[]; // własne umowy fotografa (na zdjęcia / film / oba)
  dayJobs?: Record<string, { id: string; name: string; time?: string }[]>; // inne zlecenia wg dnia
  dayLimit?: number;
  imported?: boolean; // dodawanie klienta z umową podpisaną wcześniej poza Lenslie
  external?: { signedOn: string; fileName?: string } | null; // zapisany klient z taką umową
}) {
  const outside = Boolean(imported || external);
  const [signedOn, setSignedOn] = useState(
    new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }),
  );
  const [depositPaid, setDepositPaid] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const router = useRouter();
  const [d, setD] = useState<EditorData>(() =>
    initial.id || initial.templateId !== undefined ? initial : { ...initial, templateId: templates?.find((t) => t.service === (initial.service ?? "zdjecia"))?.id ?? "" },
  );
  const sameDay = (d.date && dayJobs?.[d.date] ? dayJobs[d.date] : []).filter((j) => j.id !== initial.id);
  const [preview, setPreview] = useState(initial.body ?? "");
  const [edit, setEdit] = useState(Boolean(initial.bodyEdited));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const set =
    (k: keyof EditorData) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) =>
      setD({ ...d, [k]: e.target.value });
  // uroczystość + usługa składają nazwę usługi; domyślny opis galerii idzie za usługą
  const occasion = d.occasion ?? occasionFromKind(d.kind);
  const service: Service = d.service ?? mediaOf(d);
  const setKindPart = (next: { occasion?: string; service?: Service }) => {
    const o = next.occasion ?? occasion;
    const sv = next.service ?? service;
    const gallery = d.gallery === galleryDefault(service) || d.gallery === EMPTY_GALLERY_FILM ? galleryDefault(sv) : d.gallery;
    // umowa idzie za usługą: Twoja umowa na tę usługę albo szablon Lenslie
    const tpl = sv !== service ? (templates?.find((t) => t.service === sv)?.id ?? "") : d.templateId;
    setD({ ...d, occasion: o, service: sv, kind: kindFor(o, sv), gallery, templateId: tpl });
  };

  // podgląd umowy odświeża się chwilę po zmianie pól (gdy treść nie jest edytowana ręcznie)
  useEffect(() => {
    if (edit || locked || outside) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const res = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", ...d }),
      }).catch(() => null);
      const j = (await res?.json().catch(() => null)) as {
        body?: string;
      } | null;
      if (j?.body) setPreview(j.body);
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [d, edit, locked, outside]);

  // wgranie PDF umowy podpisanej poza Lenslie
  async function uploadPdf(id: string, f: File) {
    const call = async (action: string, extra: Record<string, unknown>) => {
      const r = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id, ...extra }),
      }).catch(() => null);
      return (await r?.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        error?: string;
      } | null;
    };
    const u = await call("file-url", { size: f.size });
    if (!u?.ok || !u.url)
      throw new Error(u?.error ?? "Nie udało się wgrać PDF.");
    const put = await fetch(u.url, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: f,
    }).catch(() => null);
    if (!put?.ok) throw new Error("Nie udało się wgrać PDF.");
    const done = await call("file-done", { name: f.name });
    if (!done?.ok) throw new Error(done?.error ?? "Nie udało się wgrać PDF.");
  }

  async function save(then?: "send") {
    setBusy(true);
    setErr("");
    setMsg("");
    const res = await fetch("/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save",
        ...d,
        body: outside ? "" : preview,
        bodyEdited: outside ? false : edit,
        ...(imported ? { imported: true, signedOn, depositPaid } : {}),
      }),
    }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as {
      ok?: boolean;
      id?: string;
      error?: string;
    } | null;
    if (!j?.ok || !j.id) {
      setBusy(false);
      return setErr(j?.error ?? "Nie udało się zapisać.");
    }
    if (file && outside) {
      try {
        await uploadPdf(j.id, file);
      } catch (e) {
        setBusy(false);
        setErr(
          `Klient zapisany, ale ${e instanceof Error ? e.message.toLowerCase() : "PDF się nie wgrał."}`,
        );
        if (!d.id) router.replace(`/panel/studio/${j.id}`);
        return;
      }
      setFile(null);
    }
    if (then === "send") {
      const r2 = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", id: j.id }),
      }).catch(() => null);
      const k = (await r2?.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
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
            <input
              id="c-a"
              value={d.nameA}
              onChange={set("nameA")}
              disabled={locked}
              placeholder="Imię i nazwisko"
            />
          </div>
          <div>
            <label htmlFor="c-b">Pan młody</label>
            <input
              id="c-b"
              value={d.nameB}
              onChange={set("nameB")}
              disabled={locked}
              placeholder="Imię i nazwisko"
            />
          </div>
        </div>
        <div className="st-two">
          <div>
            <label htmlFor="c-e">E-mail pary</label>
            <input
              id="c-e"
              type="email"
              value={d.email}
              onChange={set("email")}
              disabled={locked}
            />
          </div>
          <div>
            <label htmlFor="c-p">Telefon</label>
            <input
              id="c-p"
              value={d.phone}
              onChange={set("phone")}
              disabled={locked}
              inputMode="tel"
            />
          </div>
        </div>
        <div className="st-two">
          <div>
            <label htmlFor="c-k">Rodzaj uroczystości</label>
            <select id="c-k" value={occasion} onChange={(e) => setKindPart({ occasion: e.target.value })} disabled={locked}>
              {OCCASIONS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c-s">Usługa</label>
            <select id="c-s" value={service} onChange={(e) => setKindPart({ service: e.target.value as Service })} disabled={locked}>
              {SERVICES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="st-three">
          <div>
            <label htmlFor="c-d">Data</label>
            <input id="c-d" type="date" value={d.date} onChange={set("date")} disabled={locked} />
          </div>
          <div>
            <label htmlFor="c-t">Godzina</label>
            <input id="c-t" type="time" value={d.time ?? ""} onChange={set("time")} disabled={locked} />
          </div>
          <div>
            <label htmlFor="c-pl">Miejscowość</label>
            <input id="c-pl" value={d.place} onChange={set("place")} disabled={locked} />
          </div>
        </div>
        {sameDay.length > 0 && (
          <p className={sameDay.length >= (dayLimit ?? 1) ? "st-day-warn hot" : "st-day-warn"}>
            {sameDay.length >= (dayLimit ?? 1) ? "Uwaga: " : ""}
            tego dnia masz już {sameDay.length === 1 ? "zlecenie" : `${sameDay.length} zlecenia`}:{" "}
            {sameDay.map((j, i) => (
              <span key={j.id}>
                {i > 0 && ", "}
                <a href={`/panel/studio/${j.id}`} target="_blank" rel="noreferrer">
                  {j.name}
                </a>
                {j.time ? ` (${j.time})` : ""}
              </span>
            ))}
            . {sameDay.length >= (dayLimit ?? 1) ? `To będzie ${sameDay.length + 1}. zlecenie tego dnia – upewnij się, że zdążysz.` : "Możesz dodać kolejne."}
          </p>
        )}
        <label htmlFor="c-h">
          {service === "film" ? "Zakres nagrania" : service === "oba" ? "Zakres realizacji" : "Zakres zdjęć"}
        </label>
        <input
          id="c-h"
          value={d.hours}
          onChange={set("hours")}
          disabled={locked}
        />

        <h2 style={{ marginTop: 22 }}>Cena i płatności</h2>
        <div className="st-two">
          <div>
            <label htmlFor="c-pr">Cena (zł)</label>
            <input
              id="c-pr"
              value={d.price}
              onChange={set("price")}
              disabled={locked}
              inputMode="decimal"
            />
          </div>
          <div>
            <label htmlFor="c-dep">Zadatek (zł)</label>
            <input
              id="c-dep"
              value={d.deposit}
              onChange={set("deposit")}
              disabled={locked}
              inputMode="decimal"
            />
          </div>
        </div>
        <label htmlFor="c-bd">Termin dopłaty</label>
        <input
          id="c-bd"
          value={d.balanceDue}
          onChange={set("balanceDue")}
          disabled={locked}
        />

        <h2 style={{ marginTop: 22 }}>Zdjęcia</h2>
        <label htmlFor="c-dl">Termin oddania</label>
        <input
          id="c-dl"
          value={d.delivery}
          onChange={set("delivery")}
          disabled={locked}
        />
        <label htmlFor="c-g">Forma przekazania</label>
        <textarea
          id="c-g"
          value={d.gallery}
          onChange={set("gallery")}
          disabled={locked}
        />
        <label htmlFor="c-x">
          {outside
            ? "Dodatkowe ustalenia"
            : "Dodatkowe ustalenia (trafią do umowy)"}
        </label>
        <textarea
          id="c-x"
          value={d.extras}
          onChange={set("extras")}
          disabled={locked}
          placeholder="np. album 30×30 cm, 60 zdjęć; dojazd w cenie do 50 km"
        />
        <label htmlFor="c-n">Notatki tylko dla Ciebie</label>
        <textarea
          id="c-n"
          value={d.notes}
          onChange={set("notes")}
          disabled={locked}
        />

        {!locked && (
          <div className="st-actions">
            {outside ? (
              <button
                type="button"
                className="st-btn"
                disabled={busy}
                onClick={() => save()}
              >
                {busy ? "Chwila…" : imported ? "Dodaj klienta" : "Zapisz"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="st-btn ghost"
                  disabled={busy}
                  onClick={() => save()}
                >
                  Zapisz
                </button>
                <button
                  type="button"
                  className="st-btn"
                  disabled={busy}
                  onClick={() => save("send")}
                >
                  {busy ? "Chwila…" : "Wyślij do podpisu"}
                </button>
              </>
            )}
          </div>
        )}
        {msg && <p className="st-msg">{msg}</p>}
        {err && <p className="st-err">{err}</p>}
      </div>

      {outside ? (
        <div className="st-card st-form st-outside">
          <h2>Umowa podpisana poza Lenslie</h2>
          <p
            className="hint-inline"
            style={{ marginTop: 0, whiteSpace: "normal" }}
          >
            Para podpisała już umowę wcześniej, np. na papierze. Lenslie nie
            wysyła jej do podpisu – możesz tylko dołączyć skan albo PDF, żeby
            mieć wszystko w jednym miejscu.
          </p>
          {imported ? (
            <>
              <label htmlFor="c-so">Data podpisania umowy</label>
              <input
                id="c-so"
                type="date"
                value={signedOn}
                onChange={(e) => setSignedOn(e.target.value)}
              />
            </>
          ) : (
            <p style={{ margin: "0 0 12px" }}>
              Podpisana{" "}
              {external?.signedOn
                ? new Date(external.signedOn).toLocaleDateString("pl-PL", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : ""}
            </p>
          )}
          {external?.fileName && d.id && (
            <p style={{ margin: "0 0 12px" }}>
              <a
                href={`/api/studio/plik?id=${d.id}`}
                target="_blank"
                rel="noreferrer"
                className="st-btn ghost"
              >
                Zobacz umowę (PDF)
              </a>
            </p>
          )}
          <label htmlFor="c-pdf">
            {external?.fileName
              ? "Podmień PDF umowy"
              : "PDF albo skan umowy (nieobowiązkowo)"}
          </label>
          <input
            id="c-pdf"
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {file && !imported && (
            <p className="hint-inline" style={{ margin: "6px 0 0" }}>
              Kliknij „Zapisz”, żeby wgrać plik.
            </p>
          )}
          {imported && (
            <label
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                fontSize: ".88rem",
                marginTop: 14,
              }}
            >
              <input
                type="checkbox"
                checked={depositPaid}
                onChange={(e) => setDepositPaid(e.target.checked)}
                style={{ width: "auto", margin: 0 }}
              />{" "}
              Zadatek już wpłacony (wpiszę go jako wpłatę)
            </label>
          )}
        </div>
      ) : (
        <div className="st-doc">
          {!locked && (
            <p
              className="hint-inline"
              style={{ marginTop: 0, whiteSpace: "normal" }}
            >
              {templates && templates.length > 0 && !edit && (
                <span className="st-tpl-pick">
                  <label htmlFor="c-tpl">Umowa:</label>{" "}
                  <select id="c-tpl" value={d.templateId ?? ""} onChange={set("templateId")}>
                    <option value="">Szablon Lenslie</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        Twoja umowa: {SERVICES.find((x) => x.id === t.service)?.label.toLowerCase() ?? t.name}
                      </option>
                    ))}
                  </select>
                </span>
              )}
              {edit ? (
                <>
                  Edytujesz treść ręcznie – zmiany pól po lewej nie zmienią już
                  umowy.{" "}
                  <button
                    type="button"
                    className="st-text"
                    onClick={() => setEdit(false)}
                  >
                    Wróć do szablonu
                  </button>
                </>
              ) : (
                <>
                  Umowa układa się sama z szablonu. To wzór – sprawdź go przed
                  wysłaniem.{" "}
                  <button
                    type="button"
                    className="st-text"
                    onClick={() => setEdit(true)}
                  >
                    Edytuj treść
                  </button>
                </>
              )}
            </p>
          )}
          {edit && !locked ? (
            <textarea
              value={preview}
              onChange={(e) => setPreview(e.target.value)}
              aria-label="Treść umowy"
            />
          ) : (
            preview || "…"
          )}
        </div>
      )}
    </div>
  );
}

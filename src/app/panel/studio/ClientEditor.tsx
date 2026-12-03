"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SERVICES, OCCASIONS, kindFor, mediaOf, galleryDefault, occasionFromKind, occasionLabel, serviceLabel, type Service, type StudioCur } from "@/lib/studio-kinds";
import { useStudioLang } from "@/components/StudioLangProvider";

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
// Puste zlecenie w wersji angielskiej (te same pola, angielskie wartości domyślne)
export const EMPTY_EN: EditorData = {
  ...EMPTY,
  kind: "Wedding photography",
  hours: "from getting ready to the evening reception",
  balanceDue: "within 7 days after the wedding",
  delivery: "within 60 days of the wedding",
  gallery: galleryDefault("zdjecia", "en"),
};
const CUR_SIGN: Record<StudioCur, string> = { PLN: "zł", EUR: "€", GBP: "£", USD: "$" };


// Formularz klienta i umowy z podglądem na żywo (umowa układa się z szablonu)
export default function ClientEditor({
  initial,
  locked,
  imported,
  external,
  templates,
  dayJobs,
  dayLimit,
  cur = "PLN",
}: {
  cur?: StudioCur;
  initial: EditorData;
  locked?: boolean;
  templates?: { id: string; name: string; service?: Service }[]; // własne umowy fotografa (na zdjęcia / film / oba)
  dayJobs?: Record<string, { id: string; name: string; time?: string }[]>; // inne zlecenia wg dnia
  dayLimit?: number;
  imported?: boolean; // dodawanie klienta z umową podpisaną wcześniej poza Lenslie
  external?: { signedOn: string; fileName?: string } | null; // zapisany klient z taką umową
}) {
  const lang = useStudioLang();
  const en = lang === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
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
    const gallery = d.gallery === galleryDefault(service, lang) || d.gallery === EMPTY_GALLERY_FILM || d.gallery === galleryDefault(service) ? galleryDefault(sv, lang) : d.gallery;
    // umowa idzie za usługą: Twoja umowa na tę usługę albo szablon Lenslie
    const tpl = sv !== service ? (templates?.find((t) => t.service === sv)?.id ?? "") : d.templateId;
    setD({ ...d, occasion: o, service: sv, kind: kindFor(o, sv, lang), gallery, templateId: tpl });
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
      throw new Error(u?.error ?? t("Nie udało się wgrać PDF.", "Couldn't upload the PDF."));
    const put = await fetch(u.url, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: f,
    }).catch(() => null);
    if (!put?.ok) throw new Error(t("Nie udało się wgrać PDF.", "Couldn't upload the PDF."));
    const done = await call("file-done", { name: f.name });
    if (!done?.ok) throw new Error(done?.error ?? t("Nie udało się wgrać PDF.", "Couldn't upload the PDF."));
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
      return setErr(j?.error ?? t("Nie udało się zapisać.", "Couldn't save."));
    }
    if (file && outside) {
      try {
        await uploadPdf(j.id, file);
      } catch (e) {
        setBusy(false);
        setErr(
          en
            ? `Client saved, but ${e instanceof Error ? e.message.charAt(0).toLowerCase() + e.message.slice(1) : "the PDF didn't upload."}`
            : `Klient zapisany, ale ${e instanceof Error ? e.message.toLowerCase() : "PDF się nie wgrał."}`,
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
        setErr(k?.error ?? t("Zapisano, ale nie udało się wysłać.", "Saved, but sending failed."));
        if (!d.id) router.replace(`/panel/studio/${j.id}`);
        return;
      }
    }
    setBusy(false);
    setMsg(then === "send" ? t("Umowa wysłana do pary.", "Contract sent to your clients.") : t("Zapisano.", "Saved."));
    if (!d.id) router.replace(`/panel/studio/${j.id}`);
    else router.refresh();
  }

  return (
    <div className="st-grid">
      <div className="st-card st-form">
        <h2>{t("Para i wydarzenie", "Clients & event")}</h2>
        <div className="st-two">
          <div>
            <label htmlFor="c-a">{t("Panna młoda", "Client 1 (e.g. bride)")}</label>
            <input
              id="c-a"
              value={d.nameA}
              onChange={set("nameA")}
              disabled={locked}
              placeholder={t("Imię i nazwisko", "Full name")}
            />
          </div>
          <div>
            <label htmlFor="c-b">{t("Pan młody", "Client 2 (e.g. groom)")}</label>
            <input
              id="c-b"
              value={d.nameB}
              onChange={set("nameB")}
              disabled={locked}
              placeholder={t("Imię i nazwisko", "Full name")}
            />
          </div>
        </div>
        <div className="st-two">
          <div>
            <label htmlFor="c-e">{t("E-mail pary", "Clients' e-mail")}</label>
            <input
              id="c-e"
              type="email"
              value={d.email}
              onChange={set("email")}
              disabled={locked}
            />
          </div>
          <div>
            <label htmlFor="c-p">{t("Telefon", "Phone")}</label>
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
            <label htmlFor="c-k">{t("Rodzaj uroczystości", "Occasion")}</label>
            <select id="c-k" value={occasion} onChange={(e) => setKindPart({ occasion: e.target.value })} disabled={locked}>
              {OCCASIONS.map((k) => (
                <option key={k} value={k}>
                  {occasionLabel(k, lang)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c-s">{t("Usługa", "Service")}</label>
            <select id="c-s" value={service} onChange={(e) => setKindPart({ service: e.target.value as Service })} disabled={locked}>
              {SERVICES.map((x) => (
                <option key={x.id} value={x.id}>
                  {serviceLabel(x.id, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="st-three">
          <div>
            <label htmlFor="c-d">{t("Data", "Date")}</label>
            <input id="c-d" type="date" value={d.date} onChange={set("date")} disabled={locked} />
          </div>
          <div>
            <label htmlFor="c-t">{t("Godzina", "Start time")}</label>
            <input id="c-t" type="time" value={d.time ?? ""} onChange={set("time")} disabled={locked} />
          </div>
          <div>
            <label htmlFor="c-pl">{t("Miejscowość", "Town / venue")}</label>
            <input id="c-pl" value={d.place} onChange={set("place")} disabled={locked} />
          </div>
        </div>
        {sameDay.length > 0 && (
          <p className={sameDay.length >= (dayLimit ?? 1) ? "st-day-warn hot" : "st-day-warn"}>
            {sameDay.length >= (dayLimit ?? 1) ? t("Uwaga: ", "Heads up: ") : ""}
            {en ? `you already have ${sameDay.length === 1 ? "a job" : `${sameDay.length} jobs`} on this day:` : `tego dnia masz już ${sameDay.length === 1 ? "zlecenie" : `${sameDay.length} zlecenia`}:`}{" "}
            {sameDay.map((j, i) => (
              <span key={j.id}>
                {i > 0 && ", "}
                <a href={`/panel/studio/${j.id}`} target="_blank" rel="noreferrer">
                  {j.name}
                </a>
                {j.time ? ` (${j.time})` : ""}
              </span>
            ))}
            .{" "}
            {sameDay.length >= (dayLimit ?? 1)
              ? en
                ? `This will be job no. ${sameDay.length + 1} that day – make sure you have time.`
                : `To będzie ${sameDay.length + 1}. zlecenie tego dnia – upewnij się, że zdążysz.`
              : t("Możesz dodać kolejne.", "You can add another one.")}
          </p>
        )}
        <label htmlFor="c-h">
          {service === "film" ? t("Zakres nagrania", "Video coverage") : service === "oba" ? t("Zakres realizacji", "Coverage") : t("Zakres zdjęć", "Photo coverage")}
        </label>
        <input
          id="c-h"
          value={d.hours}
          onChange={set("hours")}
          disabled={locked}
        />

        <h2 style={{ marginTop: 22 }}>{t("Cena i płatności", "Price & payments")}</h2>
        <div className="st-two">
          <div>
            <label htmlFor="c-pr">{t("Cena", "Price")} ({CUR_SIGN[cur]})</label>
            <input
              id="c-pr"
              value={d.price}
              onChange={set("price")}
              disabled={locked}
              inputMode="decimal"
            />
          </div>
          <div>
            <label htmlFor="c-dep">{t("Zadatek", "Deposit")} ({CUR_SIGN[cur]})</label>
            <input
              id="c-dep"
              value={d.deposit}
              onChange={set("deposit")}
              disabled={locked}
              inputMode="decimal"
            />
          </div>
        </div>
        <label htmlFor="c-bd">{t("Termin dopłaty", "Balance due")}</label>
        <input
          id="c-bd"
          value={d.balanceDue}
          onChange={set("balanceDue")}
          disabled={locked}
        />

        <h2 style={{ marginTop: 22 }}>{t("Zdjęcia", "Delivery")}</h2>
        <label htmlFor="c-dl">{t("Termin oddania", "Delivery time")}</label>
        <input
          id="c-dl"
          value={d.delivery}
          onChange={set("delivery")}
          disabled={locked}
        />
        <label htmlFor="c-g">{t("Forma przekazania", "How you deliver")}</label>
        <textarea
          id="c-g"
          value={d.gallery}
          onChange={set("gallery")}
          disabled={locked}
        />
        <label htmlFor="c-x">
          {outside ? t("Dodatkowe ustalenia", "Additional terms") : t("Dodatkowe ustalenia (trafią do umowy)", "Additional terms (added to the contract)")}
        </label>
        <textarea
          id="c-x"
          value={d.extras}
          onChange={set("extras")}
          disabled={locked}
          placeholder={t("np. album 30×30 cm, 60 zdjęć; dojazd w cenie do 50 km", "e.g. 30×30 cm album, 60 photos; travel included up to 30 miles")}
        />
        <label htmlFor="c-n">{t("Notatki tylko dla Ciebie", "Private notes (only for you)")}</label>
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
                {busy ? t("Chwila…", "One moment…") : imported ? t("Dodaj klienta", "Add client") : t("Zapisz", "Save")}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="st-btn ghost"
                  disabled={busy}
                  onClick={() => save()}
                >
                  {t("Zapisz", "Save")}
                </button>
                <button
                  type="button"
                  className="st-btn"
                  disabled={busy}
                  onClick={() => save("send")}
                >
                  {busy ? t("Chwila…", "One moment…") : t("Wyślij do podpisu", "Send for signature")}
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
          <h2>{t("Umowa podpisana poza Lenslie", "Contract signed outside Lenslie")}</h2>
          <p
            className="hint-inline"
            style={{ marginTop: 0, whiteSpace: "normal" }}
          >
            {t(
              "Para podpisała już umowę wcześniej, np. na papierze. Lenslie nie wysyła jej do podpisu – możesz tylko dołączyć skan albo PDF, żeby mieć wszystko w jednym miejscu.",
              "Your clients have already signed a contract, e.g. on paper. Lenslie won't send it for signature – you can attach a scan or PDF to keep everything in one place.",
            )}
          </p>
          {imported ? (
            <>
              <label htmlFor="c-so">{t("Data podpisania umowy", "Date signed")}</label>
              <input
                id="c-so"
                type="date"
                value={signedOn}
                onChange={(e) => setSignedOn(e.target.value)}
              />
            </>
          ) : (
            <p style={{ margin: "0 0 12px" }}>
              {t("Podpisana", "Signed")}{" "}
              {external?.signedOn
                ? new Date(external.signedOn).toLocaleDateString(en ? "en-GB" : "pl-PL", {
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
                {t("Zobacz umowę (PDF)", "View contract (PDF)")}
              </a>
            </p>
          )}
          <label htmlFor="c-pdf">
            {external?.fileName ? t("Podmień PDF umowy", "Replace contract PDF") : t("PDF albo skan umowy (nieobowiązkowo)", "PDF or scan of the contract (optional)")}
          </label>
          <input
            id="c-pdf"
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {file && !imported && (
            <p className="hint-inline" style={{ margin: "6px 0 0" }}>
              {t("Kliknij „Zapisz”, żeby wgrać plik.", "Click “Save” to upload the file.")}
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
              {t("Zadatek już wpłacony (wpiszę go jako wpłatę)", "Deposit already paid (record it as a payment)")}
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
                  <label htmlFor="c-tpl">{t("Umowa:", "Contract:")}</label>{" "}
                  <select id="c-tpl" value={d.templateId ?? ""} onChange={set("templateId")}>
                    <option value="">{t("Szablon Lenslie", "Lenslie template")}</option>
                    {templates.map((x) => (
                      <option key={x.id} value={x.id}>
                        {t("Twoja umowa:", "Your contract:")} {x.service ? serviceLabel(x.service, lang).toLowerCase() : x.name}
                      </option>
                    ))}
                  </select>
                </span>
              )}
              {edit ? (
                <>
                  {t("Edytujesz treść ręcznie – zmiany pól po lewej nie zmienią już umowy.", "You're editing the text by hand – changes to the fields on the left won't update the contract any more.")}{" "}
                  <button
                    type="button"
                    className="st-text"
                    onClick={() => setEdit(false)}
                  >
                    {t("Wróć do szablonu", "Back to the template")}
                  </button>
                </>
              ) : (
                <>
                  {t("Umowa układa się sama z szablonu. To wzór – sprawdź go przed wysłaniem.", "The contract builds itself from the template. It's a sample – check it before sending.")}{" "}
                  <button
                    type="button"
                    className="st-text"
                    onClick={() => setEdit(true)}
                  >
                    {t("Edytuj treść", "Edit the text")}
                  </button>
                </>
              )}
            </p>
          )}
          {edit && !locked ? (
            <textarea
              value={preview}
              onChange={(e) => setPreview(e.target.value)}
              aria-label={t("Treść umowy", "Contract text")}
            />
          ) : (
            preview || "…"
          )}
        </div>
      )}
    </div>
  );
}

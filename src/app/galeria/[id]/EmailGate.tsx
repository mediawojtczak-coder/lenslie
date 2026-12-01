"use client";

import { useEffect, useState } from "react";

// Prośba o e-mail przy wejściu do galerii (włącza fotograf). Zgoda na oferty jest osobna i nieobowiązkowa.
export default function EmailGate({ id, via, required, studio, lang = "pl" }: { id: string; via: "client" | "guest"; required: boolean; studio: string | null; lang?: "pl" | "en" }) {
  const en = lang === "en";
  const L = (pl: string, e: string) => (en ? e : pl);
  const who = studio || L("fotograf", "the photographer");
  const storeKey = `lenslie-em-${id}`;
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let seen = false;
    try {
      seen = Boolean(localStorage.getItem(storeKey));
    } catch {
      /* brak pamięci przeglądarki */
    }
    if (!seen) setOpen(true);
  }, [storeKey]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const remember = (v: string) => {
    try {
      localStorage.setItem(storeKey, v);
    } catch {
      /* trudno – zapytamy następnym razem */
    }
  };

  if (!open) return null;
  return (
    <div className="eg-overlay" role="dialog" aria-modal="true" aria-labelledby="eg-title">
      <form
        className="eg-card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          const res = await fetch(`/api/galleries/${id}/visitor`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, name, consent, via }) }).catch(() => null);
          const j = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
          setBusy(false);
          if (!j?.ok) return setErr(j?.error ?? L("Coś poszło nie tak. Spróbuj jeszcze raz.", "Something went wrong. Please try again."));
          remember("1");
          setOpen(false);
        }}
      >
        <p className="eg-kicker">{studio || "Lenslie"}</p>
        <h2 id="eg-title">{L("Witaj w galerii", "Welcome to the gallery")}</h2>
        <p className="eg-lead">
          {required
            ? L(`Zanim obejrzysz zdjęcia, zostaw swój e-mail – ${who} będzie wiedzieć, kto ogląda galerię.`, `Before you view the photos, please leave your email so ${who} knows who is viewing the gallery.`)
            : L(`Zostaw e-mail, a ${who} da Ci znać o nowych zdjęciach i odbitkach.`, `Leave your email and ${who} will let you know about new photos and prints.`)}
        </p>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={L("Imię (nieobowiązkowo)", "Name (optional)")} autoComplete="given-name" maxLength={80} />
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={L("Twój e-mail", "Your email")} autoComplete="email" maxLength={120} />
        <label className="eg-consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>{L(`Chcę dostawać od ${who} informacje o ofertach i promocjach (nieobowiązkowo).`, `I'd like to receive offers and promotions from ${who} (optional).`)}</span>
        </label>
        <button type="submit" className="eg-btn" disabled={busy}>
          {busy ? L("Chwila…", "One moment…") : L("Przejdź do zdjęć", "View the photos")}
        </button>
        {!required && (
          <button
            type="button"
            className="eg-skip"
            onClick={() => {
              remember("skip");
              setOpen(false);
            }}
          >
            {L("Pomiń", "Skip")}
          </button>
        )}
        {err && <p className="eg-err">{err}</p>}
        <p className="eg-note">
          {L(
            `Administratorem Twoich danych jest ${who}. Adres trafi tylko do fotografa – możesz w każdej chwili poprosić o jego usunięcie. Galerię obsługuje Lenslie.`,
            `Your data is controlled by ${who}. Your email goes only to the photographer – you can ask for it to be deleted at any time. Gallery powered by Lenslie.`,
          )}
        </p>
      </form>
    </div>
  );
}

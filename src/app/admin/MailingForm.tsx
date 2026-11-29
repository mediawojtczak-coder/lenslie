"use client";

import { useEffect, useState } from "react";

type N = { pl: number; en: number; all: number };
type Counts = { consent: N; everyone: N };

// Gotowe treści do wstawienia
const PRESETS: Record<string, { subject: string; title: string; body: string; image: string; buttonLabel: string; buttonUrl: string }> = {
  odbitki: {
    subject: "Nowość w Lenslie: odbitki 10×15 prosto z galerii",
    title: "Twoi klienci mogą teraz zamawiać odbitki",
    body:
      "W każdej polskiej galerii możesz włączyć odbitki 10×15. Klient przełącza „do albumu / do odbitek”, zaznacza zdjęcia i płaci BLIK-iem – a my drukujemy z oryginałów i wysyłamy InPostem.\n\n1 zł za odbitkę, błysk albo mat, min. 20 szt., powyżej 500 szt. −10%. Za każde zamówienie klienta 10% wartości odbitek trafia na Twoje saldo w Lenslie – bez żadnej pracy.\n\nWolisz drukować sam? Wybierz „Sprzedaję sam”, ustaw swoją cenę i sposób dostawy (np. odbiór osobisty), a klient zapłaci bezpośrednio Tobie.\n\nOdbitki włączysz w panelu galerii, w zakładce „Odbitki 10×15”.",
    image: "https://www.lenslie.com/odbitki/og.jpg",
    buttonLabel: "Zobacz, jak to działa",
    buttonUrl: "https://www.lenslie.com/odbitki",
  },
};

// Panel administratora: mail z nowościami do fotografów, którzy zgodzili się na takie wiadomości
export default function MailingForm() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [f, setF] = useState({ audience: "pl", scope: "consent", subject: "", title: "", body: "", image: "", buttonLabel: "", buttonUrl: "" });
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState("");
  const [serviceOk, setServiceOk] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/admin/mailing")
      .then((r) => r.json())
      .then((d) => setCounts(d))
      .catch(() => undefined);
  }, []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setF({ ...f, [k]: e.target.value });
    setConfirm(false);
  };
  const everyone = f.scope === "everyone";
  const n = counts ? (everyone ? counts.everyone : counts.consent)[f.audience as keyof N] : 0;

  async function go(mode: "test" | "send") {
    setBusy(true);
    setErr("");
    setMsg(mode === "send" ? `Wysyłam do ${n} osób… nie zamykaj strony.` : "");
    try {
      const res = await fetch("/api/admin/mailing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, mode, serviceOk }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Błąd wysyłki");
      setMsg(mode === "test" ? (d.ok ? "Test wysłany na Twój adres." : "Nie udało się wysłać testu.") : `Wysłano ${d.sent} z ${d.total}${d.failed ? ` (błędy: ${d.failed})` : ""}.`);
      setConfirm(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Błąd");
      setMsg("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mailing">
      <p className="hint-inline">
        Reklamy i promocje wysyłaj do osób ze zgodą. „Wszystkie konta” – tylko informacje o usłudze (nowa funkcja, zmiana cen lub regulaminu). Każdy mail ma link do wypisania.
        {counts && (
          <>
            {" "}
            Ze zgodą: <b>{counts.consent.pl}</b> PL · <b>{counts.consent.en}</b> EN. Wszystkie konta: <b>{counts.everyone.pl}</b> PL · <b>{counts.everyone.en}</b> EN.
          </>
        )}
      </p>
      <div className="pp-quick">
        <button type="button" className="chip" onClick={() => setF({ ...f, audience: "pl", ...PRESETS.odbitki })}>
          Wstaw: Odbitki 10×15
        </button>
      </div>
      <div className="invoice-grid">
        <label>
          Do kogo
          <select value={f.audience} onChange={set("audience")} className="plain-select">
            <option value="pl">Polskie konta</option>
            <option value="en">Angielskie konta</option>
            <option value="all">Wszyscy ze zgodą</option>
          </select>
        </label>
        <label>
          Odbiorcy
          <select value={f.scope} onChange={set("scope")} className="plain-select">
            <option value="consent">Tylko ze zgodą na nowości</option>
            <option value="everyone">Wszystkie konta (informacja o usłudze)</option>
          </select>
        </label>
        <label>
          Temat maila
          <input value={f.subject} onChange={set("subject")} maxLength={150} />
        </label>
        <label>
          Nagłówek w mailu
          <input value={f.title} onChange={set("title")} maxLength={150} placeholder="(jak temat)" />
        </label>
        <label>
          Obrazek (adres https://, opcjonalnie)
          <input value={f.image} onChange={set("image")} placeholder="https://www.lenslie.com/odbitki/og.jpg" />
        </label>
        <label>
          Napis na przycisku (opcjonalnie)
          <input value={f.buttonLabel} onChange={set("buttonLabel")} maxLength={60} />
        </label>
        <label>
          Adres przycisku
          <input value={f.buttonUrl} onChange={set("buttonUrl")} placeholder="https://www.lenslie.com/…" />
        </label>
      </div>
      <label className="pp-address">
        Treść (pusta linia = nowy akapit)
        <textarea rows={9} value={f.body} onChange={set("body")} />
      </label>
      {everyone && (
        <label className="check">
          <input type="checkbox" checked={serviceOk} onChange={(e) => setServiceOk(e.target.checked)} />
          <span>
            Potwierdzam, że to informacja o usłudze Lenslie (nowa funkcja, zmiana cen lub regulaminu), a nie reklama ani promocja. Bez zgody odbiorców nie wysyłaj
            rabatów ani ofert.
          </span>
        </label>
      )}
      <div className="pp-order-actions">
        <button type="button" className="inv-btn" disabled={busy} onClick={() => go("test")}>
          Wyślij test do siebie
        </button>
        {!confirm ? (
          <button type="button" className="inv-btn" disabled={busy || !n || (everyone && !serviceOk)} onClick={() => setConfirm(true)}>
            Wyślij do {n} osób…
          </button>
        ) : (
          <button type="button" className="inv-btn danger" disabled={busy} onClick={() => go("send")}>
            Na pewno – wyślij teraz do {n} osób
          </button>
        )}
      </div>
      {msg && <p className="success">{msg}</p>}
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

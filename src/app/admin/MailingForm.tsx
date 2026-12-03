"use client";

import { useEffect, useState } from "react";
import { STUDIO_EN_READY } from "@/lib/studio-kinds";

type N = { pl: number; en: number; all: number };
type Item = { id: string; subject: string; sendAt: string; status: string; audience: string; everyone: boolean; result: { recipients: number; sent: number; failed: number } | null };
type Counts = { consent: N; everyone: N; mailings?: Item[] };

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
  studio: {
    subject: "Lenslie Studio za darmo dla pierwszych 100 fotografów",
    title: "Umowy, ankiety i kalendarz – obok Twoich galerii",
    body:
      "Uruchomiliśmy Lenslie Studio – miejsce na całą obsługę klienta, w tym samym panelu, w którym oddajesz galerie.\n\nUmowę para podpisuje palcem na telefonie, zadatek wpłaca prosto na Twoje konto, a przed ślubem wypełnia ankietę z harmonogramem dnia i adresami. Ty masz wszystkie zlecenia w kalendarzu, przypisujesz ekipę, pilnujesz zadań i wiesz, na którym dysku są zdjęcia.\n\nW wersji beta Studio jest za darmo dla pierwszych 100 fotografów. Każdy, kto pomoże nam je rozwijać – korzysta i pisze, czego brakuje – po becie dostanie rok abonamentu za darmo, a najbardziej aktywni dostęp dożywotnio.\n\nDane Twoich klientów widzisz tylko Ty – nie ma do nich dostępu nikt inny, także zespół Lenslie.",
    image: "",
    buttonLabel: "Zajmij darmowe miejsce",
    buttonUrl: "https://www.lenslie.com/panel/studio",
  },
  studioEn: {
    subject: "Lenslie Studio is free for the first 100 photographers",
    title: "Contracts, questionnaires and your calendar – right next to your galleries",
    body:
      "We've launched Lenslie Studio – one place for everything you do with your clients, in the same dashboard where you deliver your galleries.\n\nYour clients sign the contract with a finger on their phone, pay the deposit straight to your account and fill in a questionnaire with the day's timeline and addresses. You see every job in your calendar, assign your crew, keep on top of tasks and know which disk the photos are on.\n\nDuring the beta, Studio is free for the first 100 photographers. Everyone who helps us develop it – uses it and tells us what's missing – gets a free year after the beta, and the most active users get lifetime access.\n\nOnly you can see your clients' data – nobody else, including the Lenslie team.",
    image: "",
    buttonLabel: "Claim your free seat",
    buttonUrl: "https://www.lenslie.com/panel/studio",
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
  const [when, setWhen] = useState("");
  const reload = () =>
    fetch("/api/admin/mailing")
      .then((r) => r.json())
      .then((d) => setCounts(d))
      .catch(() => undefined);
  const [err, setErr] = useState("");

  useEffect(() => {
    reload();
  }, []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setF({ ...f, [k]: e.target.value });
    setConfirm(false);
  };
  const everyone = f.scope === "everyone";
  const n = counts ? (everyone ? counts.everyone : counts.consent)[f.audience as keyof N] : 0;

  async function cancel(id: string) {
    setBusy(true);
    await fetch("/api/admin/mailing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "cancel", id }) }).catch(() => undefined);
    await reload();
    setBusy(false);
  }

  async function go(mode: "test" | "send" | "schedule") {
    setBusy(true);
    setErr("");
    setMsg(mode === "send" ? `Wysyłam do ${n} osób… nie zamykaj strony.` : "");
    try {
      const res = await fetch("/api/admin/mailing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, mode, serviceOk, sendAt: when ? new Date(when).toISOString() : "" }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Błąd wysyłki");
      setMsg(
        mode === "test"
          ? d.ok
            ? "Test wysłany na Twój adres."
            : "Nie udało się wysłać testu."
          : mode === "schedule"
            ? `Zaplanowano na ${new Date(d.scheduled).toLocaleString("pl-PL", { dateStyle: "long", timeStyle: "short" })}. Odbiorców policzymy w chwili wysyłki.`
            : `Wysłano ${d.sent} z ${d.total}${d.failed ? ` (błędy: ${d.failed})` : ""}.`,
      );
      if (mode !== "test") reload();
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
        „Wszystkie konta” – każdy fotograf z potwierdzonym adresem, poza tymi, którzy się wypisali. Każdy mail ma link do wypisania.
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
        <button type="button" className="chip" onClick={() => setF({ ...f, audience: "pl", scope: "consent", ...PRESETS.studio })}>
          Wstaw: Lenslie Studio (beta)
        </button>
        {STUDIO_EN_READY && (
          <button type="button" className="chip" onClick={() => setF({ ...f, audience: "en", scope: "consent", ...PRESETS.studioEn })}>
            Wstaw: Lenslie Studio (EN)
          </button>
        )}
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
            <option value="everyone">Wszystkie konta</option>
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
            Potwierdzam, że mam zgody odbiorców na maile od Lenslie albo że to informacja o usłudze (nowa funkcja, zmiana cen lub regulaminu). Potwierdzenie zapisuje
            się w archiwum wysyłek.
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
      <div className="pp-order-actions mailing-when">
        <label>
          Albo zaplanuj na dzień i godzinę
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>
        <button type="button" className="inv-btn" disabled={busy || !when || (everyone && !serviceOk)} onClick={() => go("schedule")}>
          Zaplanuj wysyłkę
        </button>
      </div>
      {msg && <p className="success">{msg}</p>}
      {counts?.mailings && counts.mailings.length > 0 && (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Kiedy</th>
                <th>Temat</th>
                <th>Do kogo</th>
                <th>Stan</th>
              </tr>
            </thead>
            <tbody>
              {counts.mailings.map((m) => (
                <tr key={m.id}>
                  <td data-l="Kiedy">{new Date(m.sendAt).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                  <td data-l="Temat" className="wrap">
                    {m.subject}
                  </td>
                  <td data-l="Do kogo">
                    {m.audience === "en" ? "EN" : m.audience === "all" ? "PL+EN" : "PL"} · {m.everyone ? "wszystkie konta" : "ze zgodą"}
                  </td>
                  <td data-l="Stan">
                    {m.status === "scheduled" ? (
                      <>
                        zaplanowany{" "}
                        <button type="button" className="as-link danger" disabled={busy} onClick={() => cancel(m.id)}>
                          anuluj
                        </button>
                      </>
                    ) : m.status === "sent" ? (
                      `wysłano ${m.result?.sent ?? 0}/${m.result?.recipients ?? 0}`
                    ) : m.status === "sending" ? (
                      "wysyłanie…"
                    ) : (
                      "anulowany"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

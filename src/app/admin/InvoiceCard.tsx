"use client";
import { useState } from "react";

type Props = {
  sid: string; // jedna lub kilka płatności (po przecinku)
  items?: { date: string; what: string; amount: string }[];
  date: string;
  amount: string;
  what: string;
  email: string;
  company: string;
  taxId: string;
  address: string;
  sentAt?: string;
};

// Karta prośby o fakturę: dane do przepisania w Taxxo + wysyłka PDF mailem
export default function InvoiceCard(p: Props) {
  const [file, setFile] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const copy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(""), 1500);
    });
  };
  const Row = ({ k, label, value }: { k: string; label: string; value: string }) => (
    <div className="ic-row">
      <span className="ic-label">{label}</span>
      <span className="ic-value">{value}</span>
      <button type="button" className="ic-copy" onClick={() => copy(k, value)} aria-label={`Kopiuj: ${label}`}>
        {copied === k ? "✓ skopiowano" : "kopiuj"}
      </button>
    </div>
  );

  return (
    <article className="inv-card">
      <header className="ic-head">
        <div>
          <p className="ic-amount">{p.amount}</p>
          <p className="ic-what">{p.what} · {p.date}</p>
        </div>
        <span className={p.items ? "ic-badge ic-badge-group" : "ic-badge"}>{p.sentAt ? `wysłana ${p.sentAt}` : p.items ? "zbiorcza" : "czeka"}</span>
      </header>

      {p.items && (
        <div className="ic-items">
          {p.items.map((it, i) => (
            <div key={i} className="ic-item">
              <span>{it.date}</span>
              <span>{it.what}</span>
              <b>{it.amount}</b>
            </div>
          ))}
          <button type="button" className="ic-copy" onClick={() => copy("i", p.items!.map((it) => `${it.what} (${it.date}) – ${it.amount}`).join("\n"))}>
            {copied === "i" ? "✓ skopiowano pozycje" : "kopiuj pozycje"}
          </button>
        </div>
      )}

      <div className="ic-data">
        <Row k="c" label="Nabywca" value={p.company} />
        <Row k="n" label="NIP" value={p.taxId} />
        <Row k="a" label="Adres" value={p.address} />
        <Row k="e" label="E-mail" value={p.email} />
      </div>

      <form method="post" action="/api/admin/invoice" encType="multipart/form-data" className="ic-send" onSubmit={() => setBusy(true)}>
        <input type="hidden" name="sid" value={p.sid} />
        <label className={file ? "ic-drop has" : "ic-drop"}>
          <input type="file" name="pdf" accept="application/pdf,.pdf" required onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
          <span className="ic-drop-icon" aria-hidden>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>
          </span>
          <span className="ic-drop-text">{file || "Wybierz PDF faktury z Taxxo"}</span>
        </label>
        <button type="submit" className="btn btn-dark ic-btn" disabled={!file || busy}>
          {busy ? "Wysyłam…" : "Wyślij fakturę"}
        </button>
      </form>

      <form method="post" action="/api/admin/invoice" className="ic-skip">
        <input type="hidden" name="sid" value={p.sid} />
        <input type="hidden" name="issued" value="1" />
        <button type="submit">Wysłałem inaczej – oznacz jako wystawioną</button>
      </form>
    </article>
  );
}

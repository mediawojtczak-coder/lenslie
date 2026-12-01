"use client";

import { useState } from "react";

type P = { id: string; name: string; amount: number; amountLabel: string; description: string; months: number; theme: "gold" | "blush" | "ink" };

// Wybór bonu i dane kupującego
export default function VoucherOrder({ shop, products }: { shop: string; products: P[] }) {
  const [pick, setPick] = useState(products[0]?.id ?? "");
  const [f, setF] = useState({ name: "", email: "", phone: "", recipient: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <div className="vb-grid">
        {products.map((p) => (
          <button type="button" key={p.id} className={`vb-card vb-${p.theme}${pick === p.id ? " on" : ""}`} onClick={() => setPick(p.id)} aria-pressed={pick === p.id}>
            <span className="vb-kick">Bon podarunkowy</span>
            <b>{p.name}</b>
            <span className="vb-amt">{p.amountLabel}</span>
            {p.description && <small>{p.description}</small>}
            <em>ważny {p.months} {p.months === 1 ? "miesiąc" : p.months < 5 ? "miesiące" : "miesięcy"}</em>
          </button>
        ))}
      </div>
      <form
        className="um-box vb-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          const res = await fetch("/api/bony/zamow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shop, productId: pick, ...f }) }).catch(() => null);
          const j = (await res?.json().catch(() => null)) as { ok?: boolean; redirect?: string; error?: string } | null;
          if (j?.ok && j.redirect) return (window.location.href = j.redirect);
          setBusy(false);
          setErr(j?.error ?? "Coś poszło nie tak. Spróbuj jeszcze raz.");
        }}
      >
        <h2>Twoje dane</h2>
        <div className="vb-two">
          <input value={f.name} onChange={set("name")} placeholder="Imię i nazwisko" required autoComplete="name" />
          <input type="email" value={f.email} onChange={set("email")} placeholder="E-mail (wyślemy na niego bon)" required autoComplete="email" />
        </div>
        <input value={f.phone} onChange={set("phone")} placeholder="Telefon (nieobowiązkowo)" inputMode="tel" autoComplete="tel" />
        <h2 style={{ marginTop: 18 }}>Dla kogo bon?</h2>
        <input value={f.recipient} onChange={set("recipient")} placeholder="Imię obdarowanej osoby (pojawi się na bonie)" />
        <textarea value={f.message} onChange={set("message")} rows={3} maxLength={400} placeholder="Życzenia na bonie (nieobowiązkowo)" />
        <button type="submit" className="um-btn vb-submit" disabled={busy || !pick}>
          {busy ? "Chwila…" : "Zamów bon"}
        </button>
        <p className="um-note" style={{ margin: "10px 0 0" }}>
          Po zamówieniu zobaczysz dane do przelewu i BLIK. Gdy fotograf potwierdzi wpłatę, dostaniesz mailem gotowy bon do wydruku.
        </p>
        {err && <p className="st-err">{err}</p>}
      </form>
    </>
  );
}

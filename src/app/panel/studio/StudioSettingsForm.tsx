"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Seller } from "@/lib/studio";

// Dane fotografa do umów (wpisywane raz)
export default function StudioSettingsForm({ seller }: { seller: Seller }) {
  const router = useRouter();
  const [s, setS] = useState(seller);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Seller) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value });

  async function save() {
    setBusy(true);
    setMsg("");
    setErr("");
    const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "settings", seller: s }) }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy(false);
    if (!d?.ok) return setErr(d?.error ?? "Nie udało się zapisać.");
    setMsg("Zapisano.");
    router.push("/panel/studio");
    router.refresh();
  }

  return (
    <div className="st-form">
      <label htmlFor="s-name">Firma albo imię i nazwisko</label>
      <input id="s-name" value={s.name} onChange={set("name")} placeholder="np. MEDIA Jan Kowalski" />
      <label htmlFor="s-addr">Adres</label>
      <input id="s-addr" value={s.address} onChange={set("address")} placeholder="ulica, kod, miasto" />
      <div className="st-two">
        <div>
          <label htmlFor="s-nip">NIP (jeśli masz firmę)</label>
          <input id="s-nip" value={s.nip} onChange={set("nip")} inputMode="numeric" />
        </div>
        <div>
          <label htmlFor="s-phone">Telefon</label>
          <input id="s-phone" value={s.phone} onChange={set("phone")} inputMode="tel" />
        </div>
      </div>
      <label htmlFor="s-email">E-mail do odpowiedzi od par</label>
      <input id="s-email" value={s.email} onChange={set("email")} type="email" />
      <p className="hint-inline">Dane do wpłaty zadatku (numer konta, BLIK) Lenslie bierze z ustawień sprzedaży zdjęć w Moim koncie.</p>
      <div className="st-actions">
        <button type="button" className="st-btn" disabled={busy} onClick={save}>
          {busy ? "Zapisuję…" : "Zapisz"}
        </button>
        {msg && <span className="st-msg">{msg}</span>}
        {err && <span className="st-err">{err}</span>}
      </div>
    </div>
  );
}

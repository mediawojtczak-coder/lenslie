"use client";

import { useState } from "react";

// Zgoda na maile z nowościami i promocjami Lenslie (dobrowolna, do odwołania w każdej chwili)
export default function NewsCard({ on: on0, lang }: { on: boolean; lang: "pl" | "en" }) {
  const [on, setOn] = useState(on0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const en = lang === "en";
  async function toggle(v: boolean) {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/account/marketing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: v }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Error");
      setOn(Boolean(data.on));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="settings-card">
      <h2>{en ? "News by email" : "Nowości mailem"}</h2>
      <p className="hint-inline">
        {en
          ? "Occasional emails about new Lenslie features and offers. Emails about your galleries and payments arrive regardless of this setting."
          : "Od czasu do czasu mail o nowych funkcjach i promocjach Lenslie. Maile o Twoich galeriach i płatnościach przychodzą niezależnie od tego ustawienia."}
      </p>
      <label className="check">
        <input type="checkbox" checked={on} disabled={busy} onChange={(e) => toggle(e.target.checked)} />
        <span>{en ? "Send me Lenslie news and offers" : "Chcę dostawać maile o nowościach i promocjach Lenslie"}</span>
      </label>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
    </section>
  );
}

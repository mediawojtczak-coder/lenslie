"use client";

import { useState } from "react";
import PhotoPrintsOrder from "@/components/PhotoPrintsOrder";
import type { Billing } from "@/lib/billing";

// Zakładka „Odbitki” w panelu galerii (tylko po polsku): pozwolenie dla klienta i zamówienie fotografa
export default function PhotoPrintsTab({
  id,
  photos,
  selections,
  clientOn,
  blocked,
  balance,
  billing,
}: {
  id: string;
  photos: { name: string; url: string; fileName: string }[];
  selections: { id: string; name: string; photos: string[] }[];
  clientOn: boolean;
  blocked: string | null; // powód, dla którego klient nie może zamawiać (np. sprzedaż zdjęć)
  balance: number;
  billing: Billing;
}) {
  const [on, setOn] = useState(clientOn);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function toggle(v: boolean) {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/photo-prints", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "settings", gallery: id, client: v }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Nie udało się zapisać.");
      setOn(Boolean(data.client));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nie udało się zapisać.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="settings-card">
        <p className="fs-kicker">Odbitki 10×15</p>
        <h2>Klient zamawia odbitki sam</h2>
        <p className="hint-inline">
          W galerii pojawi się przycisk „Zamów odbitki”. Klient wybiera zdjęcia (np. swoje ulubione) i płaci BLIK-iem albo przelewem, a druk i wysyłkę
          InPostem przygotowuje Lenslie. Ty nic nie musisz robić – dostaniesz maila z informacją o zamówieniu, a 10% wartości odbitek trafi na Twoje saldo w Lenslie.
        </p>
        {blocked ? (
          <p className="warn-inline">{blocked}</p>
        ) : (
          <label className="check">
            <input type="checkbox" checked={on} disabled={busy} onChange={(e) => toggle(e.target.checked)} />
            <span>{on ? "Włączone – klient widzi „Zamów odbitki” w galerii" : "Pozwól klientowi zamawiać odbitki w tej galerii"}</span>
          </label>
        )}
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
      </section>

      <section className="settings-card">
        <p className="fs-kicker">Zamów dla siebie lub klienta</p>
        <h2>Odbitki 10×15 z tej galerii</h2>
        <PhotoPrintsOrder
          mode="owner"
          galleryId={id}
          photos={photos}
          presets={selections.map((s) => ({ label: `Wybór: ${s.name || "klient"}`, names: s.photos }))}
          balance={balance}
          billing={billing}
        />
      </section>
    </>
  );
}

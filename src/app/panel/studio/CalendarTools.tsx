"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string; calToken?: string } | null) ?? { error: "Brak połączenia." };
}

// Limit zleceń dziennie i link do kalendarza w telefonie
export default function CalendarTools({ dayLimit, calUrl }: { dayLimit: number; calUrl: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  return (
    <div className="st-tiles" style={{ gridTemplateColumns: "1fr 1.6fr", alignItems: "start", marginTop: 18 }}>
      <div className="st-card st-form">
        <h2>Ile zleceń dziennie</h2>
        <p className="hint-inline" style={{ marginTop: 0 }}>
          Możesz przyjąć kilka zleceń jednego dnia. Gdy przekroczysz ten limit, Studio pokaże ostrzeżenie – ale niczego nie zablokuje.
        </p>
        <select
          value={dayLimit}
          disabled={busy}
          onChange={async (e) => {
            setBusy(true);
            await post({ action: "day-limit", dayLimit: Number(e.target.value) });
            setBusy(false);
            router.refresh();
          }}
          aria-label="Limit zleceń jednego dnia"
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? "1 zlecenie" : `${n} zlecenia`} dziennie
            </option>
          ))}
        </select>
      </div>
      <div className="st-card">
        <h2>Kalendarz w telefonie</h2>
        <p className="hint-inline" style={{ marginTop: 0 }}>
          Dodaj ten link w kalendarzu Apple, Google albo Outlook („Dodaj kalendarz z adresu URL” / „Subskrybuj”). Zlecenia pojawią się same i będą się aktualizować.
        </p>
        {calUrl ? (
          <>
            <input readOnly value={calUrl} className="st-cal-url" onFocus={(e) => e.target.select()} aria-label="Link do kalendarza" />
            <div className="st-actions">
              <button
                type="button"
                className="st-btn"
                onClick={async () => {
                  await navigator.clipboard?.writeText(calUrl).catch(() => undefined);
                  setMsg("Link skopiowany.");
                }}
              >
                Kopiuj link
              </button>
              <a className="st-btn ghost" href={calUrl.replace(/^https:/, "webcal:")}>
                Dodaj na iPhonie / Macu
              </a>
              <button
                type="button"
                className="st-del"
                disabled={busy}
                onClick={async () => {
                  if (!confirm("Utworzyć nowy link? Stary przestanie działać – trzeba będzie dodać kalendarz od nowa.")) return;
                  setBusy(true);
                  await post({ action: "cal-token", reset: true });
                  setBusy(false);
                  router.refresh();
                }}
              >
                Nowy link
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="st-btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await post({ action: "cal-token" });
              setBusy(false);
              router.refresh();
            }}
          >
            {busy ? "Chwila…" : "Utwórz link do kalendarza"}
          </button>
        )}
        {msg && <p className="st-msg">{msg}</p>}
      </div>
    </div>
  );
}

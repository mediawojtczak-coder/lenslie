"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStudioLang } from "@/components/StudioLangProvider";

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string; calToken?: string } | null) ?? { error: "Brak połączenia. / No connection." };
}

// Limit zleceń dziennie i link do kalendarza w telefonie
export default function CalendarTools({ dayLimit, calUrl }: { dayLimit: number; calUrl: string | null }) {
  const router = useRouter();
  const en = useStudioLang() === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  return (
    <div className="st-tiles" style={{ gridTemplateColumns: "1fr 1.6fr", alignItems: "start", marginTop: 18 }}>
      <div className="st-card st-form">
        <h2>{t("Ile zleceń dziennie", "Jobs per day")}</h2>
        <p className="hint-inline" style={{ marginTop: 0 }}>
          {t(
            "Możesz przyjąć kilka zleceń jednego dnia. Gdy przekroczysz ten limit, Studio pokaże ostrzeżenie – ale niczego nie zablokuje.",
            "You can take several jobs on one day. If you go over this limit, Studio shows a warning – but doesn't block anything.",
          )}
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
          aria-label={t("Limit zleceń jednego dnia", "Daily job limit")}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {en ? `${n} ${n === 1 ? "job" : "jobs"} per day` : `${n === 1 ? "1 zlecenie" : `${n} zlecenia`} dziennie`}
            </option>
          ))}
        </select>
      </div>
      <div className="st-card">
        <h2>{t("Kalendarz w telefonie", "Calendar on your phone")}</h2>
        <p className="hint-inline" style={{ marginTop: 0 }}>
          {t(
            "Dodaj ten link w kalendarzu Apple, Google albo Outlook („Dodaj kalendarz z adresu URL” / „Subskrybuj”). Zlecenia pojawią się same i będą się aktualizować.",
            "Add this link to Apple, Google or Outlook calendar (“Add calendar from URL” / “Subscribe”). Your jobs appear automatically and stay up to date.",
          )}
        </p>
        {calUrl ? (
          <>
            <input readOnly value={calUrl} className="st-cal-url" onFocus={(e) => e.target.select()} aria-label={t("Link do kalendarza", "Calendar link")} />
            <div className="st-actions">
              <button
                type="button"
                className="st-btn"
                onClick={async () => {
                  await navigator.clipboard?.writeText(calUrl).catch(() => undefined);
                  setMsg(t("Link skopiowany.", "Link copied."));
                }}
              >
                {t("Kopiuj link", "Copy link")}
              </button>
              <a className="st-btn ghost" href={calUrl.replace(/^https:/, "webcal:")}>
                {t("Dodaj na iPhonie / Macu", "Add on iPhone / Mac")}
              </a>
              <button
                type="button"
                className="st-del"
                disabled={busy}
                onClick={async () => {
                  if (!confirm(t("Utworzyć nowy link? Stary przestanie działać – trzeba będzie dodać kalendarz od nowa.", "Create a new link? The old one will stop working – you'll need to add the calendar again."))) return;
                  setBusy(true);
                  await post({ action: "cal-token", reset: true });
                  setBusy(false);
                  router.refresh();
                }}
              >
                {t("Nowy link", "New link")}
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
            {busy ? t("Chwila…", "One moment…") : t("Utwórz link do kalendarza", "Create calendar link")}
          </button>
        )}
        {msg && <p className="st-msg">{msg}</p>}
      </div>
    </div>
  );
}

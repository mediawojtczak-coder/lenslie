"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { tr, locale } from "@/lib/lang";
import { formatBytes } from "@/lib/plans";

// Galeria w abonamencie Pro (pasek z pulą miejsca) albo propozycja przeniesienia opłaconej galerii do abonamentu
export default function ProGalleryBar({
  id,
  mode,
  name,
  usedBytes,
  limitBytes,
  active,
  paidUntil,
  expiresAt,
  proLimit = null,
}: {
  id: string;
  mode: "pro" | "move";
  name: string;
  usedBytes: number;
  limitBytes: number;
  active: boolean;
  paidUntil: string | null;
  expiresAt: string | null;
  proLimit?: string | null;
}) {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const dateFmt = new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", year: "numeric" });
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const share = limitBytes ? Math.min(1, usedBytes / limitBytes) : 0;

  async function move() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/galleries/${id}/plan`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "pro" }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Error");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState("0");
  const [date, setDate] = useState("");
  const closed = Boolean(proLimit && expiresAt && expiresAt === proLimit && new Date(proLimit).getTime() < Date.now());

  async function saveLimit() {
    setBusy(true);
    setError("");
    try {
      const body = choice === "date" ? { date } : { months: Number(choice) };
      const res = await fetch(`/api/galleries/${id}/pro-limit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Error");
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  const limitBox = active && (
    <div className="pro-limit">
      {!editing ? (
        <p className={closed ? "plan-exp expired" : "plan-exp"}>
          {t("Dostęp dla klienta:", "Client access:")}{" "}
          <strong>
            {!proLimit
              ? t("bez limitu", "no limit")
              : closed
                ? t(`zamknięta od ${dateFmt.format(new Date(proLimit))}`, `closed since ${dateFmt.format(new Date(proLimit))}`)
                : t(`do ${dateFmt.format(new Date(proLimit))}`, `until ${dateFmt.format(new Date(proLimit))}`)}
          </strong>
          {closed && ` – ${t("klient może ją przedłużyć w galerii albo otwórz ją ponownie", "your client can extend it in the gallery, or reopen it")}`}{" "}
          <button type="button" className="link-quiet" onClick={() => setEditing(true)}>
            {proLimit ? t("Zmień", "Change") : t("Ustaw limit", "Set a limit")}
          </button>
        </p>
      ) : (
        <div className="pro-limit-form">
          <label>
            {t("Dostęp dla klienta", "Client access")}
            <select value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="0">{t("Bez limitu (dopóki trwa abonament)", "No limit (while your subscription lasts)")}</option>
              <option value="1">{t("1 miesiąc od dziś", "1 month from today")}</option>
              <option value="3">{t("3 miesiące od dziś", "3 months from today")}</option>
              <option value="6">{t("6 miesięcy od dziś", "6 months from today")}</option>
              <option value="12">{t("12 miesięcy od dziś", "12 months from today")}</option>
              <option value="date">{t("Własna data", "Custom date")}</option>
            </select>
          </label>
          {choice === "date" && <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} aria-label={t("Data końca dostępu", "Access end date")} />}
          <button type="button" className="btn btn-small btn-dark" onClick={saveLimit} disabled={busy || (choice === "date" && !date)}>
            {busy ? t("Zapisuję…", "Saving…") : t("Zapisz", "Save")}
          </button>
          <button type="button" className="btn btn-small btn-ghost" onClick={() => setEditing(false)} disabled={busy}>
            {t("Anuluj", "Cancel")}
          </button>
          <p className="hint-inline">
            {t(
              "Po tej dacie galeria zamknie się dla klienta, ale zostanie w Twojej puli. Klient może sam przedłużyć dostęp za opłatą, a Ty możesz w każdej chwili zmienić datę albo zdjąć limit.",
              "After this date the gallery closes for your client but stays in your pool. Your client can extend access for a fee, and you can change the date or remove the limit at any time.",
            )}
          </p>
        </div>
      )}
      {error && editing && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );

  if (mode === "move") {
    return (
      <div className="pro-move">
        <p>
          <span className="pro-chip">Pro</span>
          {t(
            `Przenieś tę galerię do abonamentu ${name} – nie wygaśnie, dopóki trwa abonament, a jej miejsce wliczy się do puli.`,
            `Move this gallery to your ${name} subscription – it won't expire while the subscription lasts, and its space counts towards your pool.`,
          )}
        </p>
        <button type="button" className="btn btn-small btn-dark" onClick={move} disabled={busy}>
          {busy ? t("Przenoszę…", "Moving…") : t("Przenieś do Pro", "Move to Pro")}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <section className="plan-bar pro-bar">
      <div className="plan-info">
        <p className="plan-name">
          <span className="pro-chip">Pro</span> {t("Galeria w abonamencie", "Gallery in your")} <strong>{name}</strong>
          {lang === "en" && " subscription"}
        </p>
        <div className={share >= 1 ? "usage full" : share > 0.85 ? "usage warn" : "usage"}>
          <div className="usage-bar">
            <span style={{ width: `${Math.max(2, share * 100)}%` }} />
          </div>
          <p>
            {formatBytes(usedBytes)} {t("z", "of")} {formatBytes(limitBytes)} {t("na wszystkie galerie", "across all galleries")}
          </p>
        </div>
        {active ? (
          <>
            {!proLimit && (
              <p className="plan-exp">
                {t("Galeria jest dostępna dla klienta, dopóki trwa abonament", "Clients can open this gallery while your subscription lasts")}
                {paidUntil && ` (${t("opłacony do", "paid until")} ${dateFmt.format(new Date(paidUntil))})`}.
              </p>
            )}
            {limitBox}
          </>
        ) : (
          <p className="plan-exp expired">
            {t("Abonament się skończył – galeria działa do ", "Your subscription has ended – the gallery works until ")}
            {expiresAt ? dateFmt.format(new Date(expiresAt)) : "–"}. {t("Odnów go, aby dodawać zdjęcia.", "Renew it to add photos.")}
          </p>
        )}
      </div>
      <div className="plan-actions">
        <Link href="/panel/pro" className="btn btn-ghost btn-small">
          {active ? t("Abonament", "Subscription") : t("Odnów abonament", "Renew subscription")}
        </Link>
      </div>
    </section>
  );
}

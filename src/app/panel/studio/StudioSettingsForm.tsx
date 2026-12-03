"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Seller } from "@/lib/studio";
import { STUDIO_CURS, type StudioCur } from "@/lib/studio-kinds";
import { useStudioLang } from "@/components/StudioLangProvider";

const CUR_LABEL: Record<StudioCur, string> = { PLN: "PLN (zł)", EUR: "EUR (€)", GBP: "GBP (£)", USD: "USD ($)" };

// Dane fotografa do umów (wpisywane raz); w wersji angielskiej także waluta umów i wpłat
export default function StudioSettingsForm({ seller, cur = "PLN" }: { seller: Seller; cur?: StudioCur }) {
  const router = useRouter();
  const en = useStudioLang() === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const [s, setS] = useState(seller);
  const [c, setC] = useState<StudioCur>(cur);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Seller) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value });

  async function save() {
    setBusy(true);
    setMsg("");
    setErr("");
    const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "settings", seller: s, ...(en ? { cur: c } : {}) }) }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy(false);
    if (!d?.ok) return setErr(d?.error ?? t("Nie udało się zapisać.", "Couldn't save."));
    setMsg(t("Zapisano.", "Saved."));
    router.push("/panel/studio");
    router.refresh();
  }

  return (
    <div className="st-form">
      <label htmlFor="s-name">{t("Firma albo imię i nazwisko", "Business or full name")}</label>
      <input id="s-name" value={s.name} onChange={set("name")} placeholder={t("np. MEDIA Jan Kowalski", "e.g. Rose Photography Ltd")} />
      <label htmlFor="s-addr">{t("Adres", "Address")}</label>
      <input id="s-addr" value={s.address} onChange={set("address")} placeholder={t("ulica, kod, miasto", "street, postcode, city")} />
      <div className="st-two">
        <div>
          <label htmlFor="s-nip">{t("NIP (jeśli masz firmę)", "Tax ID / VAT number (optional)")}</label>
          <input id="s-nip" value={s.nip} onChange={set("nip")} />
        </div>
        <div>
          <label htmlFor="s-phone">{t("Telefon", "Phone")}</label>
          <input id="s-phone" value={s.phone} onChange={set("phone")} inputMode="tel" />
        </div>
      </div>
      <label htmlFor="s-email">{t("E-mail do odpowiedzi od par", "E-mail for client replies")}</label>
      <input id="s-email" value={s.email} onChange={set("email")} type="email" />
      {en && (
        <>
          <label htmlFor="s-cur">Currency for contracts and payments</label>
          <select id="s-cur" className="plain-select" value={c} onChange={(e) => setC(e.target.value as StudioCur)}>
            {STUDIO_CURS.filter((x) => x !== "PLN").map((x) => (
              <option key={x} value={x}>
                {CUR_LABEL[x]}
              </option>
            ))}
          </select>
          <p className="hint-inline">New contracts use this currency. Contracts already sent keep theirs.</p>
        </>
      )}
      <p className="hint-inline">
        {t(
          "Dane do wpłaty zadatku (numer konta, BLIK) Lenslie bierze z ustawień sprzedaży zdjęć w Moim koncie.",
          "Payment details for the deposit (bank account, IBAN) come from the photo sales settings in My account.",
        )}
      </p>
      <div className="st-actions">
        <button type="button" className="st-btn" disabled={busy} onClick={save}>
          {busy ? t("Zapisuję…", "Saving…") : t("Zapisz", "Save")}
        </button>
        {msg && <span className="st-msg">{msg}</span>}
        {err && <span className="st-err">{err}</span>}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStudioLang } from "@/components/StudioLangProvider";

type M = { id: string; name: string; role: string; email?: string; phone?: string };
type Slot = { memberId: string; role?: string; notifiedAt?: string };

// Ekipa przypisana do zlecenia: dodawanie, rola, konflikty terminów, wysyłka szczegółów mailem
export default function CrewCard({ id, team, crew, conflicts }: { id: string; team: M[]; crew: Slot[]; conflicts: Record<string, string[]> }) {
  const router = useRouter();
  const en = useStudioLang() === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const call = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true);
    setErr("");
    setMsg("");
    const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...body }) }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy(false);
    if (!d?.ok) return setErr(d?.error ?? t("Nie udało się.", "Something went wrong."));
    setMsg(ok);
    router.refresh();
  };
  const free = team.filter((m) => !crew.some((c) => c.memberId === m.id));

  return (
    <div className="st-card">
      <div className="st-survey-head">
        <h2>{t("Ekipa", "Crew")}</h2>
        <span className={crew.length ? "st-pill st-ok" : "st-pill st-mute"}>{crew.length ? (en ? `${crew.length} ${crew.length === 1 ? "person" : "people"}` : `${crew.length} ${crew.length === 1 ? "osoba" : crew.length < 5 ? "osoby" : "osób"}`) : t("Tylko Ty", "Just you")}</span>
      </div>
      {team.length === 0 ? (
        <p className="hint-inline" style={{ margin: 0 }}>
          {en ? (
            <>
              First add people in the <Link href="/panel/studio?tab=ekipa">Crew</Link> tab – then you can assign them here.
            </>
          ) : (
            <>
              Najpierw dodaj osoby w zakładce <Link href="/panel/studio?tab=ekipa">Ekipa</Link> – potem przypiszesz je tutaj.
            </>
          )}
        </p>
      ) : (
        <>
          {crew.map((s) => {
            const m = team.find((x) => x.id === s.memberId);
            if (!m) return null;
            return (
              <div className="tm-slot" key={s.memberId}>
                <span className="tm-av">{m.name.split(" ").map((x) => x[0]).slice(0, 2).join("")}</span>
                <span className="tm-slot-main">
                  <b>{m.name}</b>
                  <small>
                    {s.role || m.role}
                    {s.notifiedAt ? t(" · szczegóły wysłane ✓", " · details sent ✓") : ""}
                  </small>
                  {(conflicts[m.id] ?? []).length > 0 && <em className="tm-conf">{t("Tego dnia ma już:", "Already booked that day:")} {conflicts[m.id].join(", ")}</em>}
                </span>
                {m.email && (
                  <button type="button" className="st-text" disabled={busy} onClick={() => call({ action: "crew-mail", memberId: m.id }, en ? `Details sent to ${m.name}.` : `Wysłano szczegóły do ${m.name}.`)}>
                    {s.notifiedAt ? t("Wyślij ponownie", "Send again") : t("Wyślij szczegóły", "Send details")}
                  </button>
                )}
                <button type="button" className="st-x" aria-label={`${t("Usuń", "Remove")} ${m.name}`} disabled={busy} onClick={() => call({ action: "crew", crew: crew.filter((x) => x.memberId !== m.id) }, t("Zapisano.", "Saved."))}>
                  ×
                </button>
              </div>
            );
          })}
          {free.length > 0 && (
            <select className="st-assign" value="" disabled={busy} onChange={(e) => e.target.value && call({ action: "crew", crew: [...crew, { memberId: e.target.value }] }, t("Dodano do zlecenia.", "Added to the job."))} aria-label={t("Dodaj osobę z ekipy", "Add a crew member")}>
              <option value="">{t("+ przypisz osobę z ekipy", "+ assign a crew member")}</option>
              {free.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} – {m.role}
                  {(conflicts[m.id] ?? []).length ? t(" (zajęty tego dnia)", " (busy that day)") : ""}
                </option>
              ))}
            </select>
          )}
        </>
      )}
      {msg && <p className="st-msg">{msg}</p>}
      {err && <p className="st-err">{err}</p>}
    </div>
  );
}

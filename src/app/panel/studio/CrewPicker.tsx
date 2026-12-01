"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type M = { id: string; name: string; role: string };
type Slot = { memberId: string; role?: string; notifiedAt?: string };
const ini = (n: string) => n.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();

// Szybkie przypisywanie ekipy z listy zleceń: kółka z inicjałami + „+” z wyborem osoby
export default function CrewPicker({ clientId, team, crew, busyIds }: { clientId: string; team: M[]; crew: Slot[]; busyIds: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const save = async (next: Slot[]) => {
    setBusy(true);
    await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "crew", id: clientId, crew: next }) }).catch(() => null);
    setBusy(false);
    router.refresh();
  };
  const assigned = crew.map((s) => ({ s, m: team.find((x) => x.id === s.memberId) })).filter((x) => x.m);
  const free = team.filter((m) => !crew.some((s) => s.memberId === m.id));
  if (!team.length) return <span className="cp-none">–</span>;
  return (
    <span className="cp" onClick={(e) => e.stopPropagation()}>
      {assigned.map(({ s, m }) => (
        <button
          key={s.memberId}
          type="button"
          className="cp-av"
          disabled={busy}
          title={`${m!.name} – ${s.role || m!.role}. Kliknij, aby odpiąć.`}
          onClick={() => confirm(`Odpiąć ${m!.name} od tego zlecenia?`) && save(crew.filter((x) => x.memberId !== s.memberId))}
        >
          {ini(m!.name)}
        </button>
      ))}
      {free.length > 0 && (
        <label className="cp-add" title="Przypisz osobę z ekipy">
          +
          <select value="" disabled={busy} onChange={(e) => e.target.value && save([...crew, { memberId: e.target.value }])} aria-label="Przypisz osobę z ekipy">
            <option value="">Przypisz z ekipy…</option>
            {free.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} – {m.role}
                {busyIds.includes(m.id) ? " (zajęty tego dnia)" : ""}
              </option>
            ))}
          </select>
        </label>
      )}
    </span>
  );
}

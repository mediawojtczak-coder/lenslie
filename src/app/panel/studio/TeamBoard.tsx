"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

type M = { id: string; name: string; role: string; phone?: string; email?: string; rate?: string };
type Job = { clientId: string; name: string; date: string; dateLabel: string; role?: string };
const ROLES = ["Drugi fotograf", "Operator / kamerzysta", "Asystent", "Montażysta", "Retuszer", "Selekcja zdjęć"];

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null) ?? { error: "Brak połączenia." };
}

function MemberForm({ m, onDone }: { m?: M; onDone: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({ name: m?.name ?? "", role: m?.role ?? ROLES[0], phone: m?.phone ?? "", email: m?.email ?? "", rate: m?.rate ?? "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="st-form vb-pform">
      <div className="st-two">
        <div>
          <label>Imię i nazwisko</label>
          <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} />
        </div>
        <div>
          <label>Rola</label>
          <input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} list="team-roles" maxLength={60} />
          <datalist id="team-roles">
            {ROLES.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="st-three">
        <div>
          <label>Telefon</label>
          <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" />
        </div>
        <div>
          <label>E-mail</label>
          <input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} type="email" />
        </div>
        <div>
          <label>Stawka (dla Ciebie)</label>
          <input value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} placeholder="np. 800 zł / ślub" />
        </div>
      </div>
      <div className="st-actions">
        <button
          type="button"
          className="st-btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr("");
            const d = await post({ action: "team-save", memberId: m?.id, member: f });
            setBusy(false);
            if (!d.ok) return setErr(d.error ?? "Nie udało się zapisać.");
            onDone();
            router.refresh();
          }}
        >
          {busy ? "Chwila…" : m ? "Zapisz" : "Dodaj osobę"}
        </button>
        <button type="button" className="st-text" onClick={onDone}>
          Anuluj
        </button>
        {m && (
          <button
            type="button"
            className="st-del"
            onClick={async () => {
              if (!confirm(`Usunąć ${m.name} z ekipy? Zniknie też z przypisanych zleceń.`)) return;
              await post({ action: "team-delete", memberId: m.id });
              onDone();
              router.refresh();
            }}
          >
            Usuń z ekipy
          </button>
        )}
      </div>
      {err && <p className="st-err">{err}</p>}
    </div>
  );
}

// Zakładka Ekipa: osoby współpracujące i ich najbliższe zlecenia
export default function TeamBoard({ team, jobs }: { team: M[]; jobs: Record<string, Job[]> }) {
  const [edit, setEdit] = useState<string | null>(team.length ? null : "new");
  return (
    <>
      <p className="hint-inline" style={{ marginTop: 0, maxWidth: 720 }}>
        Dodaj osoby, z którymi pracujesz – drugiego fotografa, operatora, asystenta. Przypiszesz je do zlecenia w karcie klienta, a Lenslie ostrzeże, gdy ktoś ma już tego dnia inne zlecenie, i wyśle mu szczegóły mailem. Ekipa nie ma dostępu do Twojego Studio.
      </p>
      <div className="tm-grid">
        {team.map((m) =>
          edit === m.id ? (
            <div className="st-card" key={m.id}>
              <MemberForm m={m} onDone={() => setEdit(null)} />
            </div>
          ) : (
            <div className="st-card tm-card" key={m.id}>
              <div className="tm-head">
                <span className="tm-av">{m.name.split(" ").map((x) => x[0]).slice(0, 2).join("")}</span>
                <span>
                  <b>{m.name}</b>
                  <small>{m.role}</small>
                </span>
                <button type="button" className="st-text" onClick={() => setEdit(m.id)}>
                  Edytuj
                </button>
              </div>
              <p className="tm-contact">
                {m.phone && <a href={`tel:${m.phone.replace(/\s/g, "")}`}>{m.phone}</a>}
                {m.email && <a href={`mailto:${m.email}`}>{m.email}</a>}
                {m.rate && <span>{m.rate}</span>}
              </p>
              {(jobs[m.id] ?? []).length > 0 ? (
                <ul className="tm-jobs">
                  {(jobs[m.id] ?? []).slice(0, 6).map((j) => (
                    <li key={j.clientId}>
                      <Link href={`/panel/studio/${j.clientId}`}>
                        <b>{j.dateLabel}</b> {j.name}
                        {j.role ? ` · ${j.role}` : ""}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="hint-inline" style={{ margin: 0 }}>
                  Brak nadchodzących zleceń.
                </p>
              )}
            </div>
          ),
        )}
      </div>
      <div className="st-card" style={{ maxWidth: 720, marginTop: 14 }}>
        {edit === "new" ? (
          <>
            <h2>Nowa osoba w ekipie</h2>
            <MemberForm onDone={() => setEdit(null)} />
          </>
        ) : (
          <button type="button" className="st-btn ghost" onClick={() => setEdit("new")}>
            + Dodaj osobę do ekipy
          </button>
        )}
      </div>
    </>
  );
}

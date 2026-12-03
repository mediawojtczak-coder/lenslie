"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { fmtGb as fmtGbL } from "@/lib/studio-kinds";
import { useStudioLang } from "@/components/StudioLangProvider";
const useT = () => {
  const lang = useStudioLang();
  const en = lang === "en";
  return { en, tr: (pl: string, e: string) => (en ? e : pl), fmtGb: (gb: number) => fmtGbL(gb, lang) };
};

export type DiskView = { id: string; name: string; totalGb: number; freeGb: number; updatedAt: string };
export type DiskClient = { id: string; name: string; dateLabel: string; disk: string };

const toGb = (v: string, unit: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? (unit === "TB" ? n * 1000 : n) : 0;
};
const split = (gb: number): [string, string] => (gb >= 1000 ? [String(gb / 1000).replace(".", ","), "TB"] : gb ? [String(gb).replace(".", ","), "GB"] : ["", "TB"]);

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null) ?? { error: "Brak połączenia. / No connection." };
}

function DiskForm({ disk, onDone }: { disk?: DiskView; onDone: () => void }) {
  const router = useRouter();
  const { tr } = useT();
  const [name, setName] = useState(disk?.name ?? "");
  const [t, tu] = split(disk?.totalGb ?? 0);
  const [f, fu] = split(disk?.freeGb ?? 0);
  const [total, setTotal] = useState(t);
  const [totalU, setTotalU] = useState(tu);
  const [free, setFree] = useState(f);
  const [freeU, setFreeU] = useState(fu);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <form
      className="st-form st-disk-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr("");
        const d = await post({ action: "disk-save", diskId: disk?.id, name, totalGb: toGb(total, totalU), freeGb: toGb(free, freeU) });
        setBusy(false);
        if (!d.ok) return setErr(d.error ?? tr("Nie udało się zapisać.", "Couldn't save."));
        if (!disk) {
          setName("");
          setTotal("");
          setFree("");
        }
        onDone();
        router.refresh();
      }}
    >
      <label>{tr("Nazwa dysku", "Disk name")}</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("np. Samsung T7 nr 2", "e.g. Samsung T7 no. 2")} maxLength={60} required />
      <div className="st-two">
        <div>
          <label>{tr("Pojemność", "Capacity")}</label>
          <div className="st-unit">
            <input value={total} onChange={(e) => setTotal(e.target.value)} inputMode="decimal" placeholder="4" />
            <select value={totalU} onChange={(e) => setTotalU(e.target.value)} aria-label={tr("Jednostka pojemności", "Capacity unit")}>
              <option>TB</option>
              <option>GB</option>
            </select>
          </div>
        </div>
        <div>
          <label>{tr("Wolne miejsce", "Free space")}</label>
          <div className="st-unit">
            <input value={free} onChange={(e) => setFree(e.target.value)} inputMode="decimal" placeholder={tr("1,2", "1.2")} />
            <select value={freeU} onChange={(e) => setFreeU(e.target.value)} aria-label={tr("Jednostka wolnego miejsca", "Free space unit")}>
              <option>TB</option>
              <option>GB</option>
            </select>
          </div>
        </div>
      </div>
      <div className="st-actions">
        <button type="submit" className="st-btn" disabled={busy}>
          {busy ? tr("Chwila…", "One moment…") : disk ? tr("Zapisz", "Save") : tr("+ Dodaj dysk", "+ Add disk")}
        </button>
        {disk && (
          <>
            <button type="button" className="st-text" onClick={onDone}>
              {tr("Anuluj", "Cancel")}
            </button>
            <button
              type="button"
              className="st-del"
              onClick={async () => {
                if (!confirm(tr(`Usunąć dysk „${disk.name}”? Klienci przypisani do niego zostaną bez dysku.`, `Delete the disk “${disk.name}”? Clients assigned to it will be left without a disk.`))) return;
                await post({ action: "disk-delete", diskId: disk.id });
                onDone();
                router.refresh();
              }}
            >
              {tr("Usuń dysk", "Delete disk")}
            </button>
          </>
        )}
      </div>
      {err && <p className="st-err">{err}</p>}
    </form>
  );
}

function DiskCard({ disk, top, clients, free }: { disk: DiskView; top?: boolean; clients: DiskClient[]; free: DiskClient[] }) {
  const router = useRouter();
  const { en, tr, fmtGb } = useT();
  const [edit, setEdit] = useState(false);
  const used = disk.totalGb > 0 ? Math.min(100, Math.max(0, ((disk.totalGb - disk.freeGb) / disk.totalGb) * 100)) : 0;
  const assign = async (clientId: string, diskId: string) => {
    const d = await post({ action: "delivery", id: clientId, disk: diskId });
    if (d.ok) router.refresh();
  };
  return (
    <div className={top ? "st-dcard is-top" : "st-dcard"}>
      {top && <span className="st-dcard-kicker">{tr("Najwięcej wolnego miejsca", "Most free space")}</span>}
      {edit ? (
        <DiskForm disk={disk} onDone={() => setEdit(false)} />
      ) : (
        <>
          <div className="st-dcard-head">
            <h3>{disk.name}</h3>
            <button type="button" className="st-text" onClick={() => setEdit(true)}>
              {tr("Edytuj", "Edit")}
            </button>
          </div>
          <p className="st-dcard-free">
            <b>{fmtGb(disk.freeGb)}</b> {tr("wolne", "free")}
            {disk.totalGb > 0 ? ` ${tr("z", "of")} ${fmtGb(disk.totalGb)}` : ""}
          </p>
          {disk.totalGb > 0 && (
            <div className="st-bar" aria-label={`${tr("Zajęte", "Used")} ${Math.round(used)}%`}>
              <i style={{ width: `${used}%` }} />
            </div>
          )}
          <small className="st-dcard-upd">{tr("Stan z", "As of")} {new Date(disk.updatedAt).toLocaleDateString(en ? "en-GB" : "pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" })}</small>
          <div className="st-dcard-clients">
            {clients.map((c) => (
              <span key={c.id} className="st-chip">
                <Link href={`/panel/studio/${c.id}`}>{c.name}</Link>
                <button type="button" aria-label={`${tr("Odepnij", "Remove")} ${c.name}`} onClick={() => assign(c.id, "")}>
                  ×
                </button>
              </span>
            ))}
            {free.length > 0 && (
              <select className="st-assign" value="" onChange={(e) => e.target.value && assign(e.target.value, disk.id)} aria-label={tr("Przypisz klienta do dysku", "Assign a client to this disk")}>
                <option value="">{tr("+ przypisz klienta", "+ assign a client")}</option>
                {free.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.dateLabel ? ` · ${c.dateLabel}` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// Zakładka Dyski: ręcznie dodane dyski, wolne miejsce i przypisani klienci
export default function DisksBoard({ disks, clients }: { disks: DiskView[]; clients: DiskClient[] }) {
  const [adding, setAdding] = useState(disks.length === 0);
  const { tr, fmtGb } = useT();
  const sorted = [...disks].sort((a, b) => b.freeGb - a.freeGb);
  const ids = new Set(disks.map((d) => d.id));
  const unassigned = clients.filter((c) => !c.disk || !ids.has(c.disk));
  const [top, ...rest] = sorted;
  const totalFree = disks.reduce((s, d) => s + d.freeGb, 0);
  return (
    <>
      <div className="st-tiles">
        <div className="st-tile">
          <b>{disks.length}</b>
          <span>{tr("dysków", "disks")}</span>
        </div>
        <div className="st-tile">
          <b>{fmtGb(totalFree)}</b>
          <span>{tr("wolnego miejsca razem", "free space in total")}</span>
        </div>
        <div className="st-tile">
          <b>{clients.length - unassigned.length}</b>
          <span>{tr("klientów na dyskach", "clients on disks")}</span>
        </div>
        <div className="st-tile">
          <b>{unassigned.length}</b>
          <span>{tr("bez przypisanego dysku", "without a disk")}</span>
        </div>
      </div>

      {top && <DiskCard disk={top} top clients={clients.filter((c) => c.disk === top.id)} free={unassigned} />}
      {rest.length > 0 && (
        <div className="st-dgrid">
          {rest.map((d) => (
            <DiskCard key={d.id} disk={d} clients={clients.filter((c) => c.disk === d.id)} free={unassigned} />
          ))}
        </div>
      )}

      <div className="st-card" style={{ maxWidth: 560, marginTop: 18 }}>
        {adding ? (
          <>
            <h2>{tr("Nowy dysk", "New disk")}</h2>
            <DiskForm onDone={() => setAdding(disks.length === 0)} />
          </>
        ) : (
          <button type="button" className="st-btn ghost" onClick={() => setAdding(true)}>
            {tr("+ Dodaj dysk", "+ Add disk")}
          </button>
        )}
      </div>
    </>
  );
}

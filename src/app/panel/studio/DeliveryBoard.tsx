"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

export type DeliveryItem = {
  id: string;
  name: string;
  kind: string;
  date: string; // RRRR-MM-DD
  dateLabel: string;
  waiting: number; // dni od wydarzenia
  left: number; // dni do terminu oddania (ujemne = po terminie)
  disk: string;
  deliveredAt?: string;
};

const dni = (n: number) => (n === 1 ? "1 dzień" : `${n} dni`);

// Zlecenia do wydania: ile czekają, ile zostało do terminu i na którym dysku leżą
export default function DeliveryBoard({ items, done, disks }: { items: DeliveryItem[]; done: DeliveryItem[]; disks: { id: string; name: string; free: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  async function call(id: string, extra: Record<string, unknown>) {
    setBusy(id);
    setErr("");
    const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delivery", id, ...extra }) }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy("");
    if (!d?.ok) return setErr(d?.error ?? "Nie udało się zapisać.");
    router.refresh();
  }

  const late = items.filter((x) => x.left < 0).length;
  const soon = items.filter((x) => x.left >= 0 && x.left <= 7).length;

  return (
    <>
      <div className="st-tiles">
        <div className="st-tile">
          <b>{items.length}</b>
          <span>czeka na wydanie</span>
        </div>
        <div className="st-tile">
          <b className={late ? "st-late-num" : ""}>{late}</b>
          <span>po terminie</span>
        </div>
        <div className="st-tile">
          <b>{soon}</b>
          <span>termin w ciągu 7 dni</span>
        </div>
        <div className="st-tile">
          <b>{items.length ? Math.max(...items.map((x) => x.waiting)) : 0}</b>
          <span>dni czeka najdłuższe</span>
        </div>
      </div>


      {items.length === 0 ? (
        <div className="st-card st-empty">
          <p>Wszystko wydane – nic nie czeka. 🎉</p>
          <p className="hint-inline">Zlecenie pojawi się tu samo dzień po dacie uroczystości i zniknie, gdy oznaczysz je jako wydane albo wyślesz parze link do galerii.</p>
        </div>
      ) : (
        <div className="st-list">
          <div className="st-row st-drow head">
            <span>Zlecenie</span>
            <span>Czeka</span>
            <span>Termin oddania</span>
            <span>Dysk</span>
            <span />
          </div>
          {items.map((x) => (
            <div className="st-row st-drow" key={x.id}>
              <span>
                <Link href={`/panel/studio/${x.id}`} className="st-dname">
                  {x.name}
                </Link>
                <small>
                  {x.kind} · {x.dateLabel}
                </small>
              </span>
              <span className="st-wait-days">
                <b>{x.waiting}</b> {x.waiting === 1 ? "dzień" : "dni"}
              </span>
              <span>
                {x.left < 0 ? (
                  <span className="st-pill st-late">Po terminie {dni(-x.left)}</span>
                ) : x.left <= 7 ? (
                  <span className="st-pill st-wait">Zostało {dni(x.left)}</span>
                ) : (
                  <span className="st-pill st-mute">Zostało {dni(x.left)}</span>
                )}
              </span>
              <span>
                {disks.length === 0 ? (
                  <Link href="/panel/studio?tab=dyski" className="st-text">
                    Dodaj dyski
                  </Link>
                ) : (
                  <select className="st-disk" value={disks.some((d) => d.id === x.disk) ? x.disk : ""} disabled={busy === x.id} onChange={(e) => call(x.id, { disk: e.target.value })} aria-label={`Dysk: ${x.name}`}>
                    <option value="">– wybierz dysk –</option>
                    {disks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.free} wolne)
                      </option>
                    ))}
                  </select>
                )}
              </span>
              <span>
                <button type="button" className="st-btn st-btn-sm" disabled={busy === x.id} onClick={() => call(x.id, { delivered: true })}>
                  {busy === x.id ? "…" : "Wydane ✓"}
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
      {err && <p className="st-err">{err}</p>}

      {done.length > 0 && (
        <details className="st-done">
          <summary>Ostatnio wydane ({done.length})</summary>
          <div className="st-list">
            {done.map((x) => (
              <div className="st-row st-drow past" key={x.id}>
                <span>
                  <Link href={`/panel/studio/${x.id}`} className="st-dname">
                    {x.name}
                  </Link>
                  <small>
                    {x.kind} · {x.dateLabel}
                  </small>
                </span>
                <span>po {dni(x.waiting)}</span>
                <span>{x.deliveredAt ? `wydane ${new Date(x.deliveredAt).toLocaleDateString("pl-PL", { day: "numeric", month: "short", timeZone: "Europe/Warsaw" })}` : ""}</span>
                <span>{disks.find((d) => d.id === x.disk)?.name ?? "–"}</span>
                <span>
                  <button type="button" className="st-text" disabled={busy === x.id} onClick={() => call(x.id, { delivered: false })}>
                    Cofnij
                  </button>
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
}

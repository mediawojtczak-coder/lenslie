"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStudioLang } from "@/components/StudioLangProvider";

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


// Zlecenia do wydania: ile czekają, ile zostało do terminu i na którym dysku leżą
export default function DeliveryBoard({ items, done, disks }: { items: DeliveryItem[]; done: DeliveryItem[]; disks: { id: string; name: string; free: string }[] }) {
  const router = useRouter();
  const en = useStudioLang() === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const dni = (n: number) => (en ? (n === 1 ? "1 day" : `${n} days`) : n === 1 ? "1 dzień" : `${n} dni`);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  async function call(id: string, extra: Record<string, unknown>) {
    setBusy(id);
    setErr("");
    const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delivery", id, ...extra }) }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy("");
    if (!d?.ok) return setErr(d?.error ?? t("Nie udało się zapisać.", "Couldn't save."));
    router.refresh();
  }

  const late = items.filter((x) => x.left < 0).length;
  const soon = items.filter((x) => x.left >= 0 && x.left <= 7).length;

  return (
    <>
      <div className="st-tiles">
        <div className="st-tile">
          <b>{items.length}</b>
          <span>{t("czeka na wydanie", "waiting for delivery")}</span>
        </div>
        <div className="st-tile">
          <b className={late ? "st-late-num" : ""}>{late}</b>
          <span>{t("po terminie", "overdue")}</span>
        </div>
        <div className="st-tile">
          <b>{soon}</b>
          <span>{t("termin w ciągu 7 dni", "due within 7 days")}</span>
        </div>
        <div className="st-tile">
          <b>{items.length ? Math.max(...items.map((x) => x.waiting)) : 0}</b>
          <span>{t("dni czeka najdłuższe", "days – longest wait")}</span>
        </div>
      </div>


      {items.length === 0 ? (
        <div className="st-card st-empty">
          <p>{t("Wszystko wydane – nic nie czeka. 🎉", "Everything's delivered – nothing waiting. 🎉")}</p>
          <p className="hint-inline">
            {t(
              "Zlecenie pojawi się tu samo dzień po dacie uroczystości i zniknie, gdy oznaczysz je jako wydane albo wyślesz parze link do galerii.",
              "A job appears here automatically the day after the event and disappears once you mark it delivered or send your clients the gallery link.",
            )}
          </p>
        </div>
      ) : (
        <div className="st-list">
          <div className="st-row st-drow head">
            <span>{t("Zlecenie", "Job")}</span>
            <span>{t("Czeka", "Waiting")}</span>
            <span>{t("Termin oddania", "Delivery due")}</span>
            <span>{t("Dysk", "Disk")}</span>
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
                <b>{x.waiting}</b> {en ? (x.waiting === 1 ? "day" : "days") : x.waiting === 1 ? "dzień" : "dni"}
              </span>
              <span>
                {x.left < 0 ? (
                  <span className="st-pill st-late">{en ? `${dni(-x.left)} overdue` : `Po terminie ${dni(-x.left)}`}</span>
                ) : x.left <= 7 ? (
                  <span className="st-pill st-wait">{en ? `${dni(x.left)} left` : `Zostało ${dni(x.left)}`}</span>
                ) : (
                  <span className="st-pill st-mute">{en ? `${dni(x.left)} left` : `Zostało ${dni(x.left)}`}</span>
                )}
              </span>
              <span>
                {disks.length === 0 ? (
                  <Link href="/panel/studio?tab=dyski" className="st-text">
                    {t("Dodaj dyski", "Add disks")}
                  </Link>
                ) : (
                  <select className="st-disk" value={disks.some((d) => d.id === x.disk) ? x.disk : ""} disabled={busy === x.id} onChange={(e) => call(x.id, { disk: e.target.value })} aria-label={`${t("Dysk", "Disk")}: ${x.name}`}>
                    <option value="">{t("– wybierz dysk –", "– choose a disk –")}</option>
                    {disks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.free} {t("wolne", "free")})
                      </option>
                    ))}
                  </select>
                )}
              </span>
              <span>
                <button type="button" className="st-btn st-btn-sm" disabled={busy === x.id} onClick={() => call(x.id, { delivered: true })}>
                  {busy === x.id ? "…" : t("Wydane ✓", "Delivered ✓")}
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
      {err && <p className="st-err">{err}</p>}

      {done.length > 0 && (
        <details className="st-done">
          <summary>
            {t("Ostatnio wydane", "Recently delivered")} ({done.length})
          </summary>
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
                <span>{en ? `after ${dni(x.waiting)}` : `po ${dni(x.waiting)}`}</span>
                <span>{x.deliveredAt ? `${t("wydane", "delivered")} ${new Date(x.deliveredAt).toLocaleDateString(en ? "en-GB" : "pl-PL", { day: "numeric", month: "short", timeZone: "Europe/Warsaw" })}` : ""}</span>
                <span>{disks.find((d) => d.id === x.disk)?.name ?? "–"}</span>
                <span>
                  <button type="button" className="st-text" disabled={busy === x.id} onClick={() => call(x.id, { delivered: false })}>
                    {t("Cofnij", "Undo")}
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

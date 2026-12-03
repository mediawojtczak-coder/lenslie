"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTr } from "@/components/LangProvider";
import { uploadPhotos, type FileState } from "@/lib/upload-client";

type Photo = { name: string; fileName: string; url: string };

// Zdjęcia gratis od fotografa: dorzucane do zamówienia klienta bez dopłaty (nie liczą się do pakietu)
export default function BonusPhotos({
  galleryId,
  selectionId,
  photos,
  ordered,
  bonus,
  ready,
  hasEmail,
}: {
  galleryId: string;
  selectionId: string;
  photos: Photo[];
  ordered: string[];
  bonus: string[];
  ready: boolean; // zamówienie udostępnione – klient od razu pobierze gratisy
  hasEmail: boolean;
}) {
  const t = useTr();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set(bonus));
  const [notify, setNotify] = useState(true);
  const [shown, setShown] = useState(120);
  const [onlyPicked, setOnlyPicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [up, setUp] = useState<{ total: number; done: number; failed: number } | null>(null);

  // Wgranie gratisów z komputera: pliki trafiają do galerii i od razu do gratisów tego klienta
  async function uploadFromDisk(list: FileList | null) {
    const files = [...(list ?? [])].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!files.length) return;
    setError("");
    setUp({ total: files.length, done: 0, failed: 0 });
    const st: FileState[] = files.map(() => ({ status: "queued", progress: 0 }));
    const count = () => setUp({ total: files.length, done: st.filter((x) => x.status === "done").length, failed: st.filter((x) => x.status === "error").length });
    const job = uploadPhotos(galleryId, files, (i, s) => {
      st[i] = s;
      count();
    });
    try {
      await job.done;
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Nie udało się wgrać zdjęć.", "Couldn't upload the photos."));
    }
    const ok = files.filter((_, i) => st[i].status === "done").map((f) => f.name);
    if (ok.length) {
      const r = await fetch(`/api/galleries/${galleryId}/sale`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bonus", selection: selectionId, photos: [...picked], add: ok, notify: notify && hasEmail && ready }),
      }).catch(() => null);
      const d = (await r?.json().catch(() => null)) as { ok?: boolean; bonus?: string[]; mailed?: boolean; error?: string } | null;
      if (!r?.ok || !d?.ok) setError(d?.error || t("Zdjęcia są w galerii, ale nie udało się oznaczyć ich jako gratis. Zaznacz je na liście.", "The photos are in the gallery but couldn't be marked as gifts. Select them in the list."));
      else {
        setPicked(new Set(d.bonus ?? []));
        dialog.current?.close();
        setNote(
          d.mailed
            ? t(`Wgrano ${ok.length} – gratisy zapisane, klient dostał maila o prezencie.`, `Uploaded ${ok.length} – gifts saved, the client got an e-mail.`)
            : t(`Wgrano ${ok.length} – gratisy zapisane.`, `Uploaded ${ok.length} – gifts saved.`),
        );
        router.refresh();
      }
    }
    setUp(null);
  }
  const inOrder = useMemo(() => new Set(ordered), [ordered]);
  const pool = useMemo(() => photos.filter((p) => !inOrder.has(p.name)), [photos, inOrder]);
  const list = onlyPicked ? pool.filter((p) => picked.has(p.name)) : pool;
  const added = [...picked].filter((n) => !bonus.includes(n)).length;

  function open() {
    setPicked(new Set(bonus));
    setError("");
    setShown(120);
    setOnlyPicked(false);
    dialog.current?.showModal();
  }
  function toggle(n: string) {
    setPicked((s) => {
      const x = new Set(s);
      if (x.has(n)) x.delete(n);
      else x.add(n);
      return x;
    });
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`/api/galleries/${galleryId}/sale`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bonus", selection: selectionId, photos: [...picked], notify: notify && hasEmail }),
      });
      const d = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; bonus?: string[]; mailed?: boolean } | null;
      if (!r.ok || !d?.ok) throw new Error(d?.error || t("Nie udało się zapisać. Spróbuj jeszcze raz.", "Couldn't save. Please try again."));
      dialog.current?.close();
      const n = d.bonus?.length ?? 0;
      setNote(
        n === 0
          ? t("Usunięto zdjęcia gratis.", "Gift photos removed.")
          : d.mailed
            ? t("Zapisane – klient dostał maila o prezencie.", "Saved – the client got an e-mail about the gift.")
            : ready
              ? t("Zapisane – klient może je już pobrać.", "Saved – the client can download them now.")
              : t("Zapisane – klient pobierze je razem z zamówieniem po udostępnieniu zdjęć.", "Saved – the client gets them with the order once you deliver the photos."),
      );
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rep bonus-box">
      <div className="rep-head">
        <div>
          <b>{t("Zdjęcia gratis", "Gift photos")}</b>
          <span>
            {bonus.length
              ? t(`${bonus.length} gratis · bez dopłaty, poza pakietem`, `${bonus.length} free · no charge, outside the package`)
              : t("Dorzuć klientowi kilka zdjęć od siebie – bez dopłaty i poza pakietem.", "Add a few extra photos for your client – free and outside the package.")}
          </span>
        </div>
        <button type="button" className="btn btn-small" onClick={open}>
          {bonus.length ? t("Zmień gratisy", "Edit gifts") : t("Dorzuć zdjęcia gratis", "Add gift photos")}
        </button>
      </div>
      {note && <p className="hint-inline">{note}</p>}

      <dialog
        ref={dialog}
        className="modal bonus-modal"
        aria-labelledby={`bonus-${selectionId}`}
        onClick={(e) => {
          if (e.target === dialog.current && !up) dialog.current?.close();
        }}
        onCancel={(e) => {
          if (up) e.preventDefault();
        }}
      >
        <div className="modal-body">
          <h2 id={`bonus-${selectionId}`}>{t("Dorzuć zdjęcia gratis", "Add gift photos")}</h2>
          <p className="hint">
            {t(
              "Zaznacz zdjęcia, które klient dostanie od Ciebie w prezencie. Nie liczą się do pakietu i nie zmieniają kwoty zamówienia. W galerii klient zobaczy je z oznaczeniem „Gratis od fotografa”.",
              "Pick photos your client gets from you as a gift. They don't count towards the package and don't change the order total. In the gallery they're marked “A gift from your photographer”.",
            )}
          </p>
          <div className="bonus-disk">
            <button type="button" className="btn btn-small" disabled={Boolean(up) || busy} onClick={() => fileInput.current?.click()}>
              {t("Wgraj z komputera", "Upload from computer")}
            </button>
            <span>
              {up
                ? t(`Wgrywam… ${up.done} z ${up.total}${up.failed ? ` · błędy: ${up.failed}` : ""}`, `Uploading… ${up.done} of ${up.total}${up.failed ? ` · failed: ${up.failed}` : ""}`)
                : t("Zdjęcia spoza galerii – trafią do niej i od razu będą gratisem dla tego klienta.", "Photos not in the gallery yet – they're added to it and marked as gifts for this client.")}
            </span>
            {up && (
              <i className="rep-mini" aria-hidden="true">
                <i style={{ width: `${Math.round((up.done / up.total) * 100)}%` }} />
              </i>
            )}
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              hidden
              onChange={(e) => {
                uploadFromDisk(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
          <div className="bonus-bar">
            <span>
              {t("Zaznaczone", "Selected")}: <b>{picked.size}</b>
              {added > 0 ? t(` (nowe: ${added})`, ` (new: ${added})`) : ""}
            </span>
            <button type="button" className="link-quiet" onClick={() => setOnlyPicked((v) => !v)} disabled={picked.size === 0 && !onlyPicked}>
              {onlyPicked ? t("Pokaż wszystkie", "Show all") : t("Pokaż zaznaczone", "Show selected")}
            </button>
          </div>
          <ul className="bonus-grid">
            {list.slice(0, shown).map((p) => (
              <li key={p.name}>
                <button type="button" className={picked.has(p.name) ? "on" : undefined} onClick={() => toggle(p.name)} aria-pressed={picked.has(p.name)} title={p.fileName}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.fileName} loading="lazy" decoding="async" />
                  <i aria-hidden="true">{picked.has(p.name) ? "✓" : ""}</i>
                </button>
              </li>
            ))}
          </ul>
          {list.length > shown && (
            <p className="bonus-more">
              <button type="button" className="btn btn-small btn-ghost" onClick={() => setShown((n) => n + 120)}>
                {t(`Pokaż więcej (${list.length - shown})`, `Show more (${list.length - shown})`)}
              </button>
            </p>
          )}
          {ready ? (
            hasEmail && (
              <label className="check bonus-notify">
                <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
                <span>{t("Wyślij klientowi maila o prezencie", "E-mail the client about the gift")}</span>
              </label>
            )
          ) : (
            <p className="hint-inline bonus-notify">
              {t(
                "Klient pobierze gratisy razem z zamówieniem, gdy udostępnisz zdjęcia – w mailu o gotowych zdjęciach wspomnimy o prezencie.",
                "The client gets the gifts with the order once you deliver the photos – the “photos ready” e-mail mentions them.",
              )}
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button type="button" className="as-link" onClick={() => dialog.current?.close()}>
              {t("Anuluj", "Cancel")}
            </button>
            <button type="button" className="btn btn-dark" disabled={busy} onClick={save}>
              {busy ? t("Zapisuję…", "Saving…") : t("Zapisz gratisy", "Save gifts")}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

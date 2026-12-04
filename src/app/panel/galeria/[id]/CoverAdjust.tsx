"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTr } from "@/components/LangProvider";

type Pt = [number, number];
type Pos = { d?: Pt; m?: Pt };

// Okno „Dostosuj okładkę”: podgląd okładki na komputerze i telefonie tak, jak zobaczy ją klient.
// Przeciągnięcie zdjęcia w ramce ustawia kadr (object-position) osobno dla każdego urządzenia.
export default function CoverAdjust({ id, src, pos, title, subtitle }: { id: string; src: string; pos?: Pos; title: string; subtitle?: string }) {
  const t = useTr();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState<Pt>(pos?.d ?? [50, 50]);
  const [m, setM] = useState<Pt>(pos?.m ?? pos?.d ?? [50, 50]);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const im = new Image();
    im.onload = () => setNat({ w: im.naturalWidth, h: im.naturalHeight });
    im.src = src;
  }, [src]);

  function open() {
    setD(pos?.d ?? [50, 50]);
    setM(pos?.m ?? pos?.d ?? [50, 50]);
    setError("");
    dialog.current?.showModal();
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/galleries/${id}/cover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "position", d, m }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Error");
      dialog.current?.close();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="cover-adjust" onClick={open}>
        <svg aria-hidden="true" width="18" height="14" viewBox="0 0 26 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
          <rect x="1" y="2" width="17" height="12" rx="1.5" />
          <path d="M6 18h7M9.5 14v4" strokeLinecap="round" />
          <rect x="18.5" y="6" width="6.5" height="12" rx="1.5" fill="var(--paper)" />
        </svg>
        {t("Kadr na telefon i komputer", "Framing for phone & computer")}
      </button>
      <dialog
        ref={dialog}
        className="modal cover-modal"
        aria-labelledby={`cover-adj-${id}`}
        onClick={(e) => {
          if (e.target === dialog.current && !busy) dialog.current?.close();
        }}
      >
        <div className="modal-body">
          <h2 id={`cover-adj-${id}`}>{t("Okładka u klienta", "Cover as your client sees it")}</h2>
          <p className="hint">
            {t(
              "Przeciągnij zdjęcie w ramce, aby ustawić, co ma być widać. Komputer i telefon ustawiasz osobno.",
              "Drag the photo inside a frame to choose what stays in view. Computer and phone are set separately.",
            )}
          </p>
          <div className="cover-frames">
            <Frame kind="desk" label={t("Komputer", "Computer")} src={src} nat={nat} pt={d} onChange={setD} title={title} subtitle={subtitle} btn={t("Zobacz zdjęcia", "See photos")} />
            <Frame kind="phone" label={t("Telefon", "Phone")} src={src} nat={nat} pt={m} onChange={setM} title={title} subtitle={subtitle} btn={t("Zobacz zdjęcia", "See photos")} />
          </div>
          {error && <p className="error">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn-ghost btn" onClick={() => { setD([50, 50]); setM([50, 50]); }} disabled={busy}>
              {t("Wyśrodkuj", "Center")}
            </button>
            <button type="button" className="btn-ghost btn" onClick={() => dialog.current?.close()} disabled={busy}>
              {t("Anuluj", "Cancel")}
            </button>
            <button type="button" className="btn" onClick={save} disabled={busy}>
              {busy ? t("Zapisuję…", "Saving…") : t("Zapisz", "Save")}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

function Frame({
  kind, label, src, nat, pt, onChange, title, subtitle, btn,
}: {
  kind: "desk" | "phone"; label: string; src: string; nat: { w: number; h: number } | null;
  pt: Pt; onChange: (p: Pt) => void; title: string; subtitle?: string; btn: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; start: Pt } | null>(null);

  // Ile pikseli zdjęcia wystaje poza ramkę (tylko w tym kierunku da się przesuwać)
  function overflow() {
    const el = box.current;
    if (!el || !nat) return { ox: 0, oy: 0 };
    const fw = el.clientWidth, fh = el.clientHeight;
    const s = Math.max(fw / nat.w, fh / nat.h);
    return { ox: nat.w * s - fw, oy: nat.h * s - fh };
  }

  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const { ox, oy } = overflow();
    const clamp = (v: number) => Math.min(100, Math.max(0, v));
    const x = ox > 1 ? clamp(drag.current.start[0] - ((e.clientX - drag.current.x) / ox) * 100) : 50;
    const y = oy > 1 ? clamp(drag.current.start[1] - ((e.clientY - drag.current.y) / oy) * 100) : 50;
    onChange([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  };

  return (
    <div className="cover-frame-wrap">
      <div
        ref={box}
        className={`cover-frame ${kind}`}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, start: pt };
        }}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false} style={{ objectPosition: `${pt[0]}% ${pt[1]}%` }} />
        <div className="cf-shade" />
        <div className="cf-text">
          <span className="cf-title">{title}</span>
          {subtitle && <span className="cf-sub">{subtitle}</span>}
          <span className="cf-btn">{btn}</span>
        </div>
      </div>
      <b>{label}</b>
    </div>
  );
}

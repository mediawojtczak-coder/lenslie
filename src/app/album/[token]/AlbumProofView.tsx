"use client";

import { useEffect, useMemo, useState } from "react";
import AlbumSpreadView from "@/app/panel/galeria/[id]/AlbumSpreadView";
import { albumFormat, type AlbumProject } from "@/lib/album-layout";

type C = { spreadId: string; page: string; text: string; at: string };

// Przeglądarka projektu albumu dla klienta – jedna rozkładówka naraz, miniatury, uwagi i akceptacja
export default function AlbumProofView(p: { token: string; lang: "pl" | "en"; title: string; studio: string | null; project: AlbumProject; photos: { name: string; url: string }[]; status: "sent" | "approved" | "changes"; decidedAt: string | null; comments: C[]; clientName: string }) {
  const en = p.lang === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const byName = useMemo(() => new Map(p.photos.map((x) => [x.name, x])), [p.photos]);
  const fmt = albumFormat(p.project.size);
  const ratio = fmt.w / fmt.h;
  const spreads = p.project.spreads;
  const [i, setI] = useState(0);
  const [comments, setComments] = useState<C[]>(p.comments);
  const [text, setText] = useState("");
  const [name, setName] = useState(p.clientName);
  const [status, setStatus] = useState(p.status);
  const [modal, setModal] = useState<"" | "approve" | "changes">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const s = spreads[i];
  const pageLabel = s.kind === "title" ? t("Strona tytułowa", "Title page") : `${t("Rozkładówka", "Spread")} ${i + 1} · ${t("str.", "p.")} ${i * 2 + 1}–${i * 2 + 2}`;
  const mine = comments.filter((c) => c.spreadId === s.id);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA" || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") setI((x) => Math.min(spreads.length - 1, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [spreads.length]);

  // przesuwanie palcem na telefonie
  const [tx, setTx] = useState<number | null>(null);

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/album-proof", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: p.token, name, ...body }) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { ok?: boolean; error?: string; comments?: C[] } | null;
    setBusy(false);
    if (!d?.ok) {
      setErr(d?.error ?? t("Coś poszło nie tak.", "Something went wrong."));
      return null;
    }
    return d;
  }

  return (
    <main className="ap">
      <header className="ap-head">
        <p className="ap-studio">{p.studio || "Lenslie"}</p>
        <h1>{p.title || t("Wasz album", "Your album")}</h1>
        <p className="ap-sub">
          {t("Projekt albumu", "Album design")} · {fmt.w}×{fmt.h} cm · {spreads.length} {t("rozkładówek", "spreads")}
        </p>
        {status === "approved" ? (
          <p className="ap-badge ok">✓ {t("Projekt zaakceptowany – album trafi do druku", "Design approved – the album goes to print")}</p>
        ) : status === "changes" ? (
          <p className="ap-badge wait">{t("Wysłano prośbę o zmiany – fotograf przygotuje poprawki", "Changes requested – the photographer will update the design")}</p>
        ) : (
          <p className="ap-hint">{t("Przejrzyjcie album, dodajcie uwagi do stron i na końcu zaakceptujcie projekt.", "Flip through the album, comment on pages and approve the design at the end.")}</p>
        )}
      </header>

      <section
        className="ap-stage"
        onTouchStart={(e) => setTx(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (tx === null) return;
          const d = e.changedTouches[0].clientX - tx;
          if (d < -50) setI((x) => Math.min(spreads.length - 1, x + 1));
          if (d > 50) setI((x) => Math.max(0, x - 1));
          setTx(null);
        }}
      >
        <button type="button" className="ap-nav prev" disabled={i === 0} onClick={() => setI(i - 1)} aria-label={t("Poprzednia", "Previous")}>
          ‹
        </button>
        <div className="ap-book" key={s.id}>
          <AlbumSpreadView spread={s} project={p.project} byName={byName} ratio={ratio} />
          <span className="ap-fold" aria-hidden="true" />
        </div>
        <button type="button" className="ap-nav next" disabled={i === spreads.length - 1} onClick={() => setI(i + 1)} aria-label={t("Następna", "Next")}>
          ›
        </button>
      </section>
      <p className="ap-page">
        {pageLabel} <span>/ {spreads.length}</span>
      </p>

      <div className="ap-thumbs" role="tablist">
        {spreads.map((x, k) => (
          <button key={x.id} type="button" className={k === i ? "on" : ""} onClick={() => setI(k)} aria-label={`${k + 1}`}>
            <AlbumSpreadView spread={x} project={p.project} byName={byName} ratio={ratio} />
            {comments.some((c) => c.spreadId === x.id) && <i className="ap-dot" />}
          </button>
        ))}
      </div>

      <section className="ap-card">
        <h2>
          {t("Uwagi do tej strony", "Comments on this page")} <span>{pageLabel}</span>
        </h2>
        {mine.length > 0 && (
          <ul className="ap-comments">
            {mine.map((c, k) => (
              <li key={k}>{c.text}</li>
            ))}
          </ul>
        )}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={800} placeholder={t("Np. „zamieńcie zdjęcie po prawej na inne z tańca”", "E.g. “swap the photo on the right for another one from the dance”")} />
        <div className="ap-row">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Wasze imiona (nieobowiązkowo)", "Your names (optional)")} maxLength={80} />
          <button
            type="button"
            className="ap-btn ghost"
            disabled={busy || !text.trim()}
            onClick={async () => {
              const d = await post({ action: "comment", spreadId: s.id, page: pageLabel, text });
              if (d?.comments) {
                setComments(d.comments);
                setText("");
              }
            }}
          >
            {t("Dodaj uwagę", "Add comment")}
          </button>
        </div>
      </section>

      <div className="ap-decide">
        <button type="button" className="ap-btn" onClick={() => setModal("approve")} disabled={busy}>
          {t("Akceptuję projekt", "Approve the design")}
        </button>
        <button type="button" className="ap-btn ghost" onClick={() => setModal("changes")} disabled={busy}>
          {t("Proszę o zmiany", "Request changes")}
        </button>
        {comments.length > 0 && <span className="ap-count">{t(`Uwagi do stron: ${comments.length}`, `Page comments: ${comments.length}`)}</span>}
      </div>
      {err && <p className="ap-err">{err}</p>}

      {modal && (
        <div className="eg-overlay" role="dialog" aria-modal="true">
          <div className="eg-card">
            <h2>{modal === "approve" ? t("Akceptujecie projekt?", "Approve the design?") : t("Co zmienić?", "What should change?")}</h2>
            <p className="eg-lead">
              {modal === "approve"
                ? t("Po akceptacji fotograf przygotuje album do druku. Możecie jeszcze dopisać krótką wiadomość.", "After approval the photographer will prepare the album for print. You can add a short message.")
                : t("Opiszcie zmiany ogólnie – uwagi do konkretnych stron, które dodaliście, fotograf też zobaczy.", "Describe the changes – the photographer will also see the comments you added to specific pages.")}
            </p>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={1500} className="ap-note" placeholder={modal === "approve" ? t("Wiadomość (nieobowiązkowo)", "Message (optional)") : t("Np. więcej zdjęć z pierwszego tańca", "E.g. more photos from the first dance")} />
            <button
              type="button"
              className="eg-btn"
              disabled={busy || (modal === "changes" && !note.trim() && comments.length === 0)}
              onClick={async () => {
                const d = await post({ action: modal, note });
                if (d) {
                  setStatus(modal === "approve" ? "approved" : "changes");
                  setModal("");
                  setNote("");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
            >
              {busy ? t("Chwila…", "One moment…") : modal === "approve" ? t("Tak, akceptuję", "Yes, approve") : t("Wyślij fotografowi", "Send to the photographer")}
            </button>
            <button type="button" className="eg-skip" onClick={() => setModal("")}>
              {t("Wróć do albumu", "Back to the album")}
            </button>
          </div>
        </div>
      )}
      <p className="ap-foot">{t("Projekt przygotowany w Lenslie", "Designed with Lenslie")}</p>
    </main>
  );
}

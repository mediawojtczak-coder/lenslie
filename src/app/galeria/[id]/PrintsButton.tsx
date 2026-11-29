"use client";

import { useEffect, useRef, useState } from "react";
import PhotoPrintsOrder from "@/components/PhotoPrintsOrder";

// Galeria klienta (tylko PL): „Zamów odbitki” – okno z wyborem zdjęć, papieru i paczkomatu, płatność Przelewy24
export default function PrintsButton({ galleryId, photos, favorites }: { galleryId: string; photos: { name: string; url: string; fileName: string }[]; favorites: string[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [favs, setFavs] = useState(favorites);
  const [open, setOpen] = useState(false);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    const on = (e: Event) => setFavs((e as CustomEvent<string[]>).detail ?? []);
    window.addEventListener("lenslie:favs", on);
    // powrót z płatności
    const u = new URL(window.location.href);
    if (u.searchParams.get("odbitki") === "ok") {
      setPaid(true);
      u.searchParams.delete("odbitki");
      window.history.replaceState(null, "", u.toString());
    }
    return () => window.removeEventListener("lenslie:favs", on);
  }, []);

  const show = () => {
    setOpen(true);
    ref.current?.showModal();
  };
  const close = () => {
    ref.current?.close();
    setOpen(false);
  };

  return (
    <>
      <button type="button" className="g-face-btn" onClick={show} aria-label="Zamów odbitki" title="Zamów odbitki 10×15">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="3" y="5" width="14" height="11" rx="1.5" />
          <path d="M7 19h12a2 2 0 0 0 2-2V9" />
          <path d="m6 13 3-3 3 3 2-2 3 3" />
        </svg>
        <span>Odbitki</span>
      </button>
      <dialog ref={ref} className="modal pp-modal" onClose={() => setOpen(false)} aria-labelledby="pp-title">
        <div className="modal-body">
          <h2 id="pp-title">Zamów odbitki 10×15</h2>
          <p className="modal-lead">Wybierz zdjęcia, a my je wywołamy i wyślemy do Twojego paczkomatu.</p>
          {open && (
            <PhotoPrintsOrder
              mode="client"
              galleryId={galleryId}
              photos={photos}
              presets={[{ label: "Moje ulubione", names: favs }]}
              initial={favs.length >= 1 ? favs : undefined}
              onCancel={close}
            />
          )}
        </div>
      </dialog>
      {paid && (
        <div className="pp-toast" role="status">
          Dziękujemy! Zamówienie odbitek przyjęte – potwierdzenie przyjdzie mailem.
          <button type="button" className="as-link" onClick={() => setPaid(false)}>
            Zamknij
          </button>
        </div>
      )}
    </>
  );
}

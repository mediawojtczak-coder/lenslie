"use client";

import { useEffect, useRef, useState } from "react";
import PhotoPrintsOrder from "@/components/PhotoPrintsOrder";
import type { OwnPrints } from "@/lib/photo-prints-prices";

// Galeria klienta (tylko PL): „Zamów odbitki” – okno z wyborem zdjęć, papieru i paczkomatu, płatność Przelewy24
export default function PrintsButton({
  galleryId,
  favorites,
  own,
}: {
  galleryId: string;
  favorites: string[];
  own?: OwnPrints; // sprzedaje fotograf
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [favs, setFavs] = useState(favorites);
  const [open, setOpen] = useState(false);
  const [paid, setPaid] = useState(false);
  // lista zdjęć pobierana z siatki galerii przy otwarciu okna (bez drugiej kopii w kodzie strony)
  const [photos, setPhotos] = useState<{ name: string; url: string; fileName: string }[]>([]);
  // koszyk odbitek zbierany przyciskiem „Odbitka” w powiększeniu zdjęcia
  const [cart, setCart] = useState<Record<string, number>>({});
  const cartKey = `lenslie-odbitki-${galleryId}`;
  const saveCart = (c: Record<string, number>) => {
    setCart(c);
    try {
      sessionStorage.setItem(cartKey, JSON.stringify(c));
    } catch {
      /* bez pamięci przeglądarki */
    }
    window.dispatchEvent(new CustomEvent("lenslie:print-cart", { detail: c }));
  };

  useEffect(() => {
    const on = (e: Event) => setFavs((e as CustomEvent<string[]>).detail ?? []);
    window.addEventListener("lenslie:favs", on);
    let start: Record<string, number> = {};
    try {
      start = JSON.parse(sessionStorage.getItem(cartKey) ?? "{}") ?? {};
    } catch {
      /* brak */
    }
    setCart(start);
    window.dispatchEvent(new CustomEvent("lenslie:print-cart", { detail: start }));
    // zaznaczenie / odznaczenie zdjęcia do odbitek z siatki albo z powiększenia
    const add = (e: Event) => {
      const { name, qty } = (e as CustomEvent<{ name: string; qty: number }>).detail;
      setCart((c) => {
        const next = { ...c };
        if (qty > 0) next[name] = Math.min(50, qty);
        else delete next[name];
        try {
          sessionStorage.setItem(cartKey, JSON.stringify(next));
        } catch {
          /* bez pamięci przeglądarki */
        }
        setTimeout(() => window.dispatchEvent(new CustomEvent("lenslie:print-cart", { detail: next })), 0);
        return next;
      });
    };
    const openIt = () => show();
    window.addEventListener("lenslie:print-set", add);
    window.addEventListener("lenslie:print-open", openIt);
    // powrót z płatności
    const u = new URL(window.location.href);
    if (u.searchParams.get("odbitki") === "ok") {
      setPaid(true);
      u.searchParams.delete("odbitki");
      window.history.replaceState(null, "", u.toString());
    }
    return () => {
      window.removeEventListener("lenslie:favs", on);
      window.removeEventListener("lenslie:print-set", add);
      window.removeEventListener("lenslie:print-open", openIt);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const inCart = Object.values(cart).reduce((a, b) => a + b, 0);

  const show = () => {
    window.dispatchEvent(
      new CustomEvent("lenslie:print-photos", {
        detail: (list: { name: string; url: string; fileName: string }[]) => setPhotos(list),
      }),
    );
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
        {inCart > 0 && <b className="pp-count">{inCart}</b>}
      </button>
      <dialog ref={ref} className="modal pp-modal" onClose={() => setOpen(false)} aria-labelledby="pp-title">
        <div className="modal-body">
          <h2 id="pp-title">Zamów odbitki 10×15</h2>
          <p className="modal-lead">{own ? "Wybierz zdjęcia i liczbę odbitek – zamówienie trafi prosto do Twojego fotografa." : "Wybierz zdjęcia, a my je wywołamy i wyślemy do Twojego paczkomatu."}</p>
          {open && photos.length > 0 && (
            <PhotoPrintsOrder
              mode="client"
              galleryId={galleryId}
              photos={photos}
              presets={[{ label: "Moje ulubione", names: favs }]}
              initial={favs.length >= 1 ? favs : undefined}
              initialQty={cart}
              onChange={saveCart}
              own={own}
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

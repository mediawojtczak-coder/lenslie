"use client";
import { useRef, useState } from "react";

export default function PanelVideoButton({ id, title, label, close }: { id: string; title: string; label: string; close: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [on, setOn] = useState(false);
  const shut = () => {
    ref.current?.close();
    setOn(false);
  };
  return (
    <>
      <button
        type="button"
        className="pv-btn"
        onClick={() => {
          setOn(true);
          ref.current?.showModal();
        }}
      >
        <span className="pv-ico" aria-hidden />
        {label}
      </button>
      <dialog ref={ref} className="pv-dialog" onClose={() => setOn(false)} onClick={(e) => e.target === ref.current && shut()} aria-label={title}>
        <div className="pv-box">
          <div className="pv-head">
            <strong>{title}</strong>
            <button type="button" className="pv-x" onClick={shut} aria-label={close}>
              ×
            </button>
          </div>
          <div className="pv-frame">
            {on && <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />}
          </div>
        </div>
      </dialog>
    </>
  );
}

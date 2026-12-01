"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Podpis palcem (telefon) albo myszką (komputer) + akceptacja i zgoda na portfolio
export default function SignForm({ token, hash, names }: { token: string; hash: string; names: string[] }) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(0);
  const [name, setName] = useState(names[0] ?? "");
  const [accept, setAccept] = useState(false);
  const [portfolio, setPortfolio] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const cv = canvas.current!;
    const ratio = window.devicePixelRatio || 1;
    const fit = () => {
      const r = cv.getBoundingClientRect();
      cv.width = r.width * ratio;
      cv.height = r.height * ratio;
      const ctx = cv.getContext("2d")!;
      ctx.scale(ratio, ratio);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#2b2623";
    };
    fit();
  }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = e.currentTarget.getContext("2d")!;
    const [x, y] = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const [x, y] = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setDrawn((d) => d + 1);
  };
  const up = () => {
    drawing.current = false;
  };
  const clear = () => {
    const cv = canvas.current!;
    cv.getContext("2d")!.clearRect(0, 0, cv.width, cv.height);
    setDrawn(0);
  };

  async function submit() {
    setError("");
    if (drawn < 8) return setError("Złóż podpis w ramce (palcem albo myszką).");
    if (!accept) return setError("Zaznacz, że akceptujesz treść umowy.");
    setBusy(true);
    const res = await fetch("/api/studio/podpis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, hash, name, accept, portfolio, signature: canvas.current!.toDataURL("image/png") }),
    }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy(false);
    if (!res?.ok || !d?.ok) return setError(d?.error ?? "Nie udało się podpisać. Spróbuj ponownie za chwilę.");
    router.refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="um-sign">
      <label className="um-label" htmlFor="um-name">
        Imię i nazwisko osoby podpisującej
      </label>
      <input id="um-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <div className="um-pad">
        <canvas
          ref={canvas}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label="Pole podpisu – podpisz się palcem albo myszką"
        />
        {drawn === 0 ? <span className="um-pad-hint">Podpisz się tutaj palcem</span> : (
          <button type="button" className="um-clear" onClick={clear}>
            Wyczyść
          </button>
        )}
      </div>
      <label className="um-check">
        <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
        <span>Przeczytałam/em umowę i akceptuję jej treść.</span>
      </label>
      <label className="um-check">
        <input type="checkbox" checked={portfolio} onChange={(e) => setPortfolio(e.target.checked)} />
        <span>Zgadzam się, aby fotograf pokazał wybrane zdjęcia w swoim portfolio i mediach społecznościowych (dobrowolne).</span>
      </label>
      {error && (
        <p className="um-error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="um-btn" disabled={busy} onClick={submit}>
        {busy ? "Podpisuję…" : "Podpisuję umowę"}
      </button>
    </div>
  );
}

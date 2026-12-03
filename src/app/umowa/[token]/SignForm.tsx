"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Podpis palcem (telefon) albo myszką (komputer) + akceptacja i zgoda na portfolio
export default function SignForm({ token, hash, names, lang = "pl" }: { token: string; hash: string; names: string[]; lang?: "pl" | "en" }) {
  const t = (pl: string, en: string) => (lang === "en" ? en : pl);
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
    if (drawn < 8) return setError(t("Złóż podpis w ramce (palcem albo myszką).", "Sign inside the box (with your finger or a mouse)."));
    if (!accept) return setError(t("Zaznacz, że akceptujesz treść umowy.", "Please confirm that you accept the contract."));
    setBusy(true);
    const res = await fetch("/api/studio/podpis", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-lang": lang },
      body: JSON.stringify({ token, hash, name, accept, portfolio, signature: canvas.current!.toDataURL("image/png") }),
    }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy(false);
    if (!res?.ok || !d?.ok) return setError(d?.error ?? t("Nie udało się podpisać. Spróbuj ponownie za chwilę.", "Signing failed. Please try again in a moment."));
    router.refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="um-sign">
      <label className="um-label" htmlFor="um-name">
        {t("Imię i nazwisko osoby podpisującej", "Full name of the person signing")}
      </label>
      <input id="um-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <div className="um-pad">
        <canvas
          ref={canvas}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label={t("Pole podpisu – podpisz się palcem albo myszką", "Signature box – sign with your finger or a mouse")}
        />
        {drawn === 0 ? <span className="um-pad-hint">{t("Podpisz się tutaj palcem", "Sign here with your finger")}</span> : (
          <button type="button" className="um-clear" onClick={clear}>
            {t("Wyczyść", "Clear")}
          </button>
        )}
      </div>
      <label className="um-check">
        <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
        <span>{t("Przeczytałam/em umowę i akceptuję jej treść.", "I have read the contract and accept its terms.")}</span>
      </label>
      <label className="um-check">
        <input type="checkbox" checked={portfolio} onChange={(e) => setPortfolio(e.target.checked)} />
        <span>{t("Zgadzam się, aby fotograf pokazał wybrane zdjęcia w swoim portfolio i mediach społecznościowych (dobrowolne).", "I agree that the photographer may show selected photos in their portfolio and on social media (optional).")}</span>
      </label>
      {error && (
        <p className="um-error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="um-btn" disabled={busy} onClick={submit}>
        {busy ? t("Podpisuję…", "Signing…") : t("Podpisuję umowę", "Sign the contract")}
      </button>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { T, type Lang } from "@/lib/i18n";

// Pełnoekranowa okładka galerii: zdjęcie spokojnie się wyłania, potem tytuł i przycisk
export default function Hero({
  id,
  title,
  subtitle,
  coverUrl,
  locked,
  error,
  studio,
  lang = "pl",
  passwordHint,
  pos,
}: {
  // Kadr okładki ustawiony przez fotografa (komputer / telefon)
  pos?: { d?: [number, number]; m?: [number, number] };
  // Przykładowa galeria: hasło podane na okładce i wpisane w pole
  passwordHint?: string;
  id: string;
  title: string;
  subtitle?: string;
  studio?: string | null;
  coverUrl: string | null;
  locked: boolean;
  error: boolean;
  lang?: Lang;
}) {
  const t = T[lang];
  const [loaded, setLoaded] = useState(!coverUrl);
  const [showForm, setShowForm] = useState(error);
  const imgRef = useRef<HTMLImageElement>(null);

  // Zdjęcie mogło wczytać się z pamięci przeglądarki, zanim strona ożyła – wtedy pokazujemy je od razu.
  // Zabezpieczenie: najpóźniej po 4 s okładka i tak się pokaże.
  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true);
    const t = setTimeout(() => setLoaded(true), 4000);
    return () => clearTimeout(t);
  }, []);

  return (
    <header className={loaded ? "hero-cover is-ready" : "hero-cover"} style={coverPosStyle(pos)}>
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={imgRef} src={coverUrl} alt="" className="hero-img" onLoad={() => setLoaded(true)} fetchPriority="high" decoding="async" />
      ) : (
        <div className="hero-img hero-blank" />
      )}
      <div className="hero-shade" />

      <div className="hero-content">
        {studio && <p className="hero-studio">{studio}</p>}
        <h1 className="hero-title">{title}</h1>
        {subtitle && <p className="hero-sub">{subtitle}</p>}

        {locked ? (
          showForm ? (
            <form method="post" action={`/api/galleries/${id}/unlock`} className="hero-form">
              <label htmlFor="password" className="sr-only">
                {t.password}
              </label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder={t.password}
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                data-1p-ignore
                data-lpignore="true"
                required
                autoFocus
                defaultValue={passwordHint}
              />
              <button type="submit" className="hero-btn">
                {t.open}
              </button>
              {passwordHint && <p className="hero-hint">{lang === "en" ? "Sample gallery – password:" : "Przykładowa galeria – hasło:"} <b>{passwordHint}</b></p>}
              {error && (
                <p className="hero-error" role="alert">
                  {t.wrongPassword}
                </p>
              )}
            </form>
          ) : (
            <>
              <button type="button" className="hero-btn" onClick={() => setShowForm(true)}>
                {t.enter}
              </button>
              {passwordHint && <p className="hero-hint">{lang === "en" ? "Sample gallery – password:" : "Przykładowa galeria – hasło:"} <b>{passwordHint}</b></p>}
            </>
          )
        ) : (
          <a href="#zdjecia" className="hero-btn">
            {t.seePhotos}
          </a>
        )}
      </div>
    </header>
  );
}

// Zmienne CSS z kadrem okładki; telefon bez własnego kadru używa kadru z komputera
export function coverPosStyle(pos?: { d?: [number, number]; m?: [number, number] }) {
  if (!pos?.d && !pos?.m) return undefined;
  const v = (p: [number, number]) => `${p[0]}% ${p[1]}%`;
  const d = pos.d ?? [50, 50];
  return { "--cp-d": v(d), "--cp-m": v(pos.m ?? d) } as React.CSSProperties;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { saveZip, partsSize, type ZipItem, type ZipKind } from "@/lib/zip-client";
import { track } from "@/lib/track";
import { T, type Lang } from "@/lib/i18n";

// Przycisk pobierania wielu zdjęć jako ZIP (cała galeria albo jedna sekcja) – zawsze jeden plik.
// Przy archiwum > 4 GB (Zip64) podpowiadamy program, który na pewno je otworzy na Macu.
export default function DownloadAll({
  items,
  zipName,
  label,
  small = false,
  allowFull = true,
  onDone,
  lang = "pl",
}: {
  items: ZipItem[];
  zipName: string;
  label?: string;
  small?: boolean;
  allowFull?: boolean;
  onDone?: (kind: ZipKind) => void;
  lang?: Lang;
}) {
  const t = T[lang];
  const en = lang === "en";
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [count, setCount] = useState(0);
  const [menu, setMenu] = useState(false);
  const [big, setBig] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const loadedAt = useRef(Date.now());

  useEffect(() => {
    if (!menu) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenu(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menu]);

  const gb = (b: number) => `${(b / 1024 ** 3).toLocaleString(en ? "en-GB" : "pl-PL", { maximumFractionDigits: 1 })} GB`;

  // Linki do plików są ważne 2 godziny – po dłuższym czasie odświeżamy stronę, zamiast pobierać z wygasłych linków
  function stale() {
    if (Date.now() - loadedAt.current < 100 * 60 * 1000) return false;
    if (confirm(en ? "This page has been open for a long time. Refresh it to download the photos?" : "Strona jest otwarta od dawna. Odświeżyć ją, żeby pobrać zdjęcia?")) location.reload();
    return true;
  }

  async function run(kind: ZipKind) {
    setMenu(false);
    if (stale()) return;
    setState("busy");
    setCount(0);
    setBig(kind === "full" && partsSize(items) > 3.9 * 1024 ** 3);
    try {
      const saved = await saveZip(items, zipName, kind, () => setCount((c) => c + 1));
      setState(saved ? "done" : "idle");
      if (saved) {
        track("zip", `${items.length} zdjęć (${kind === "full" ? "pełna rozdzielczość" : "do internetu"})`);
        onDone?.(kind);
      }
    } catch {
      setState("error");
    }
  }

  return (
    <div className={small ? "download-all small" : "download-all"} ref={ref}>
      <button
        className={small ? "btn btn-ghost btn-small" : "btn btn-ghost"}
        type="button"
        onClick={() => (allowFull ? setMenu((v) => !v) : run("web"))}
        disabled={state === "busy"}
        aria-haspopup={allowFull ? "menu" : undefined}
        aria-expanded={allowFull ? menu : undefined}
      >
        {state === "busy" ? t.preparing(count, items.length) : (label ?? t.downloadAll)}
      </button>
      {menu && (
        <div className="dl-pop dl-pop-down" role="menu">
          <button type="button" role="menuitem" onClick={() => run("full")}>
            <strong>{t.full}</strong>
            <span>{t.fullDesc}</span>
          </button>
          <button type="button" role="menuitem" onClick={() => run("web")}>
            <strong>{t.web}</strong>
            <span>{t.webDesc}</span>
          </button>
        </div>
      )}
      {state === "done" && <p className="hint-center">{t.downloadDone}</p>}
      {big && (state === "busy" || state === "done") && (
        <p className="hint-center dl-big">
          {en
            ? `The file is large (${gb(partsSize(items))}). On a Mac, if the unpacked folder is empty, open the ZIP with the free app The Unarchiver.`
            : `Plik jest duży (${gb(partsSize(items))}). Na Macu, jeśli po rozpakowaniu folder jest pusty, otwórz ZIP darmowym programem The Unarchiver (App Store).`}
        </p>
      )}
      {state === "error" && (
        <p className="error hint-center" role="alert">
          {t.downloadError}
        </p>
      )}
    </div>
  );
}

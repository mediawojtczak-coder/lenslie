"use client";

import { useEffect, useRef, useState } from "react";
import { saveZip, zipParts, partsSize, type ZipItem, type ZipKind } from "@/lib/zip-client";
import { track } from "@/lib/track";
import { T, type Lang } from "@/lib/i18n";

// Przycisk pobierania wielu zdjęć jako ZIP (cała galeria albo jedna sekcja).
// Do 4 GB zawsze jeden plik; większe paczki w pełnej rozdzielczości dzielimy na części (patrz zipParts).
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
  const [total, setTotal] = useState(items.length);
  const [menu, setMenu] = useState(false);
  const [parts, setParts] = useState<ZipItem[][] | null>(null);
  const [doneParts, setDoneParts] = useState<number[]>([]);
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
  const partName = (i: number, n: number) => zipName.replace(/\.zip$/, en ? `-part-${i + 1}-of-${n}.zip` : `-czesc-${i + 1}-z-${n}.zip`);

  // Linki do plików są ważne 2 godziny – po dłuższym czasie odświeżamy stronę, zamiast pobierać z wygasłych linków
  function stale() {
    if (Date.now() - loadedAt.current < 100 * 60 * 1000) return false;
    if (confirm(en ? "This page has been open for a long time. Refresh it to download the photos?" : "Strona jest otwarta od dawna. Odświeżyć ją, żeby pobrać zdjęcia?")) location.reload();
    return true;
  }

  async function zip(list: ZipItem[], kind: ZipKind, name: string, part?: number) {
    if (stale()) return;
    setState("busy");
    setCount(0);
    setTotal(list.length);
    try {
      const saved = await saveZip(list, name, kind, () => setCount((c) => c + 1));
      if (part !== undefined) {
        if (saved) setDoneParts((d) => (d.includes(part) ? d : [...d, part]));
        setState("idle");
        return;
      }
      setState(saved ? "done" : "idle");
      if (saved) {
        track("zip", `${list.length} zdjęć (${kind === "full" ? "pełna rozdzielczość" : "do internetu"})`);
        onDone?.(kind);
      }
    } catch {
      setState("error");
    }
  }

  async function run(kind: ZipKind) {
    setMenu(false);
    const ps = zipParts(items, kind);
    if (ps.length > 1) {
      setParts(ps);
      setDoneParts([]);
      setState("idle");
      track("zip", `${items.length} zdjęć w ${ps.length} częściach (pełna rozdzielczość)`);
      onDone?.(kind);
      return;
    }
    setParts(null);
    await zip(items, kind, zipName);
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
        {state === "busy"
          ? t.preparing(count, total)
          : label ?? (
              <>
                {t.downloadAll.split(" ")[0]}
                <span className="dl-more"> {t.downloadAll.split(" ").slice(1).join(" ")}</span>
              </>
            )}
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
      {parts && (
        <div className="dl-parts" role="region" aria-label={en ? "Download in parts" : "Pobieranie w częściach"}>
          <p>
            {en
              ? `This gallery is large (${gb(partsSize(items))}), so it downloads in ${parts.length} files – each one opens normally on any computer or phone. Download them one by one:`
              : `Galeria jest duża (${gb(partsSize(items))}), dlatego pobiera się w ${parts.length} plikach – każdy otworzysz zwykłym dwuklikiem na komputerze i telefonie. Pobierz je po kolei:`}
          </p>
          <div className="dl-parts-list">
            {parts.map((p, i) => (
              <button
                key={i}
                type="button"
                className={doneParts.includes(i) ? "btn btn-ghost btn-small done" : "btn btn-ghost btn-small"}
                disabled={state === "busy"}
                onClick={() => zip(p, "full", partName(i, parts.length), i)}
              >
                {doneParts.includes(i) ? "✓ " : ""}
                {en ? `Part ${i + 1}` : `Część ${i + 1}`} · {p.length} {en ? "photos" : "zdj."} · {gb(partsSize(p))}
              </button>
            ))}
          </div>
          {doneParts.length === parts.length && <p className="hint-center">{t.downloadDone}</p>}
        </div>
      )}
      {state === "done" && <p className="hint-center">{t.downloadDone}</p>}
      {state === "error" && (
        <p className="error hint-center" role="alert">
          {t.downloadError}
        </p>
      )}
    </div>
  );
}

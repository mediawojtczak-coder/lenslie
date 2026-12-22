"use client";

import { useTr } from "@/components/LangProvider";
import { useState } from "react";

// Kopiowanie nazw plików wcześniejszej wersji wyboru (np. do wyszukania w Lightroomie)
export default function CopyNames({ fileNames }: { fileNames: string[] }) {
  const t = useTr();
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(fileNames.join(", "));
          setOk(true);
          setTimeout(() => setOk(false), 1800);
        } catch {
          /* brak dostępu do schowka */
        }
      }}
    >
      {ok ? t("Skopiowano", "Copied") : t("Kopiuj nazwy plików", "Copy file names")}
    </button>
  );
}

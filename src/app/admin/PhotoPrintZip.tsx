"use client";

import { useState } from "react";

// Administrator: pobranie plików zamówienia odbitek jednym ZIP-em (oryginały, w nazwach liczba sztuk)
export default function PhotoPrintZip({ id }: { id: string }) {
  const [state, setState] = useState("");
  async function go() {
    setState("Pobieram…");
    try {
      const res = await fetch(`/api/admin/photo-prints?id=${encodeURIComponent(id)}`);
      const data = (await res.json()) as { files?: { name: string; url: string }[]; paper?: string; error?: string };
      if (!res.ok || !data.files) throw new Error(data.error ?? "Błąd");
      const { downloadZip } = await import("client-zip");
      const list = data.files;
      // po kolei – setki zdjęć naraz zapchałyby przeglądarkę
      async function* files() {
        for (let i = 0; i < list.length; i++) {
          setState(`Pobieram ${i + 1}/${list.length}…`);
          yield { name: list[i].name, input: await fetch(list[i].url) };
        }
      }
      const blob = await downloadZip(files()).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${id}-${data.paper === "mat" ? "mat" : "blysk"}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      setState("");
    } catch (e) {
      setState(e instanceof Error ? e.message : "Błąd");
    }
  }
  return (
    <>
      <button type="button" className="inv-btn" onClick={go} disabled={Boolean(state) && state !== "Błąd"}>
        Pobierz ZIP
      </button>
      {state && <small> {state}</small>}
    </>
  );
}

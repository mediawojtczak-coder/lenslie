import { downloadZip } from "client-zip";

export type ZipItem = { url: string; fileName: string; webUrl: string; webFileName: string; size?: number };

// Pełna rozdzielczość: do 4 GB zawsze jeden plik. Większe archiwa (Zip64) nie otwierają się dwuklikiem na Macu i iPhonie
// (pusty folder), dlatego dopiero wtedy dzielimy je na części – każda poniżej 4 GB otwiera się wszędzie.
export function zipParts(items: ZipItem[], kind: ZipKind): ZipItem[][] {
  if (kind !== "full") return [items];
  const sizeOf = (it: ZipItem) => it.size || 25 * 1024 ** 2; // brak rozmiaru – zakładamy 25 MB
  const all = items.reduce((s, it) => s + sizeOf(it), 0);
  if (all <= 3.9 * 1024 ** 3) return [items];
  // Chrome/Edge zapisują na dysk na bieżąco – części do 3,5 GB; Safari i telefony składają ZIP w pamięci – do 1,9 GB
  const limit = (typeof window !== "undefined" && "showSaveFilePicker" in window ? 3.5 : 1.9) * 1024 ** 3;
  const parts: ZipItem[][] = [];
  let cur: ZipItem[] = [];
  let sum = 0;
  for (const it of items) {
    if (cur.length && sum + sizeOf(it) > limit) {
      parts.push(cur);
      cur = [];
      sum = 0;
    }
    cur.push(it);
    sum += sizeOf(it);
  }
  if (cur.length) parts.push(cur);
  return parts;
}

export const partsSize = (items: ZipItem[]) => items.reduce((s, it) => s + (it.size || 0), 0);
export type ZipKind = "full" | "web";

type SaveWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName?: string;
    types?: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<{ createWritable: () => Promise<WritableStream<Uint8Array>> }>;
};

// Składa ZIP bezpośrednio w przeglądarce klienta.
// W Chrome i Edge plik zapisuje się na dysk na bieżąco, więc działa też przy dużych sesjach.
// Zwraca false, gdy użytkownik anulował zapis.
export async function saveZip(items: ZipItem[], zipName: string, kind: ZipKind, onFile: () => void) {
  const name = kind === "full" ? zipName : zipName.replace(/\.zip$/, "-internet.zip");

  async function* files() {
    for (const it of items) {
      const url = kind === "full" ? it.url : it.webUrl;
      const fileName = kind === "full" ? it.fileName : it.webFileName;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Nie udało się pobrać ${fileName}`);
      yield { name: fileName, input: res };
      onFile();
    }
  }

  const w = window as SaveWindow;
  try {
    if (w.showSaveFilePicker) {
      const handle = await w.showSaveFilePicker({
        suggestedName: name,
        types: [{ description: "Archiwum ZIP", accept: { "application/zip": [".zip"] } }],
      });
      const zip = downloadZip(files());
      const writable = await handle.createWritable();
      await zip.body!.pipeTo(writable);
    } else {
      const blob = await downloadZip(files()).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") return false;
    throw err;
  }
  return true;
}

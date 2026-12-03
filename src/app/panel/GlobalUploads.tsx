"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUploads, cancelUpload, closeUploads } from "@/lib/upload-store";
import UploadPanel from "./galeria/[id]/UploadPanel";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";

// Okienko wgrywania widoczne w całym panelu – wgrywanie nie przerywa się przy przejściu na inną stronę
export default function GlobalUploads() {
  const s = useUploads();
  const path = usePathname();
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const here = Boolean(s && path.startsWith(`/panel/galeria/${s.gallery}`));

  // zamknięcie karty lub przeładowanie strony przerwałoby wgrywanie – pytamy
  useEffect(() => {
    if (!s?.active) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [s?.active]);

  if (!s) return null;
  return (
    <UploadPanel
      items={s.queue}
      collapsedWhen={!here && s.active}
      galleryLink={
        here ? undefined : (
          <Link href={`/panel/galeria/${s.gallery}`} className="up-gal">
            {s.title || t("Galeria", "Gallery")} →
          </Link>
        )
      }
      note={
        s.active && !here
          ? t("Możesz dalej pracować w panelu – nie zamykaj tylko karty.", "Keep working in the panel – just don't close the tab.")
          : !s.active && s.done > 0
            ? t(`Gotowe! Zdjęcia są już w galerii „${s.title}”.`, `Done! The photos are in “${s.title}”.`)
            : undefined
      }
      onCancel={(i) => cancelUpload(i)}
      onCancelAll={() => {
        if (window.confirm(t("Przerwać przesyłanie? Zdjęcia już przesłane zostaną w galerii.", "Stop uploading? Photos already uploaded stay in the gallery."))) cancelUpload();
      }}
      onClose={closeUploads}
    />
  );
}

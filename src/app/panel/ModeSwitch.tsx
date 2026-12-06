"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTr } from "@/components/LangProvider";

// Przełącznik „Galerie | Studio | Zlecenia” na górnym pasku panelu (konta EN – gdy angielskie Studio jest włączone).
// „Zlecenia” (Lenslie Polecenia) pojawia się po włączeniu Poleceń w Studio.
export default function ModeSwitch({ show = true, leads = false }: { show?: boolean; leads?: boolean }) {
  const t = useTr();
  const path = usePathname() ?? "";
  const jobs = path.startsWith("/panel/studio/polecenia");
  const studio = path.startsWith("/panel/studio") && !jobs;
  if (!show) return null;
  return (
    <nav className="mode-switch" aria-label={t("Galerie albo Studio", "Galleries or Studio")}>
      <Link href="/panel" className={studio || jobs ? "" : "on"} aria-current={studio || jobs ? undefined : "page"}>
        {t("Galerie", "Galleries")}
      </Link>
      <Link href="/panel/studio" className={studio ? "on" : ""} aria-current={studio ? "page" : undefined}>
        Studio
      </Link>
      {leads && (
        <Link href="/panel/studio/polecenia" className={jobs ? "on" : ""} aria-current={jobs ? "page" : undefined}>
          Zlecenia
        </Link>
      )}
    </nav>
  );
}

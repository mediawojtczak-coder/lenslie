"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTr } from "@/components/LangProvider";

// Przełącznik „Galerie | Studio” na górnym pasku panelu (konta EN – gdy angielskie Studio jest włączone)
export default function ModeSwitch({ show = true }: { show?: boolean }) {
  const t = useTr();
  const studio = (usePathname() ?? "").startsWith("/panel/studio");
  if (!show) return null;
  return (
    <nav className="mode-switch" aria-label={t("Galerie albo Studio", "Galleries or Studio")}>
      <Link href="/panel" className={studio ? "" : "on"} aria-current={studio ? undefined : "page"}>
        {t("Galerie", "Galleries")}
      </Link>
      <Link href="/panel/studio" className={studio ? "on" : ""} aria-current={studio ? "page" : undefined}>
        Studio
      </Link>
    </nav>
  );
}

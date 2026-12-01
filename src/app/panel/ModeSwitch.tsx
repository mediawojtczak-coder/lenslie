"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Przełącznik „Galerie | Studio” na górnym pasku panelu
export default function ModeSwitch() {
  const studio = (usePathname() ?? "").startsWith("/panel/studio");
  return (
    <nav className="mode-switch" aria-label="Galerie albo Studio">
      <Link href="/panel" className={studio ? "" : "on"} aria-current={studio ? undefined : "page"}>
        Galerie
      </Link>
      <Link href="/panel/studio" className={studio ? "on" : ""} aria-current={studio ? "page" : undefined}>
        Studio
      </Link>
    </nav>
  );
}

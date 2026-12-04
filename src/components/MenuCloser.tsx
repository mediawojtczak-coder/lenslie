"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Zamyka rozwijane menu (details.top-menu) po kliknięciu linku, zmianie strony,
 *  kliknięciu poza menu i klawiszu Esc. */
export default function MenuCloser() {
  const pathname = usePathname();

  const closeAll = () => {
    document.querySelectorAll<HTMLDetailsElement>("details.top-menu[open]").forEach((d) => d.removeAttribute("open"));
  };

  useEffect(() => {
    closeAll();
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target as Element | null;
      if (!el) return;
      const menu = el.closest("details.top-menu");
      if (!menu) {
        closeAll();
        return;
      }
      if (el.closest(".top-menu-panel a")) closeAll();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAll();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return null;
}

"use client";

import { createContext, useContext } from "react";
import { studioT, type StudioLang } from "@/lib/studio-kinds";

const Ctx = createContext<StudioLang>("pl");

// Język panelu Studio dla komponentów klienckich (ustawia go layout Studio)
export function StudioLangProvider({ lang, children }: { lang: StudioLang; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}
export function useStudioLang() {
  return useContext(Ctx);
}
export function useStudioT() {
  return studioT(useContext(Ctx));
}

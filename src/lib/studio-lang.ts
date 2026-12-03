import { getLang } from "@/lib/lang-server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { STUDIO_EN_READY, type StudioLang } from "@/lib/studio-kinds";

// Język panelu Studio: angielski dla kont z językiem EN, gdy wersja jest włączona (albo dla administratora – podgląd)
export async function studioLangFor(email?: string | null): Promise<StudioLang> {
  const lang = await getLang();
  return lang === "en" && (STUDIO_EN_READY || isAdminEmail(email)) ? "en" : "pl";
}

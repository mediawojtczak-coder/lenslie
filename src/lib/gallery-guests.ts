import { cookies } from "next/headers";
import { getMeta, hasAccess, accessCookieName, isExpired, type GalleryMeta } from "@/lib/galleries";
import { getUser } from "@/lib/supabase/server";

// Zdjęcia i filmy od gości wgrywane prosto do zwykłej galerii (przycisk obok Instagrama).
// Pliki leżą w guests/_gal/<galeria>/ i korzystają z tych samych funkcji co „Zdjęcia od gości”
// (identyfikator zaczyna się od „_”, więc nie zderzy się z żadnym wydarzeniem).
export const galGuestId = (galleryId: string) => `_gal/${galleryId}`;
export const GAL_GUEST_LIMIT_GB = 30;

// Przycisk działa w galeriach opublikowanych, aktywnych, z wpisanym Instagramem
export const galGuestsOn = (meta: GalleryMeta | null) => Boolean(meta?.plan && meta?.instagram && !isExpired(meta));

// Czy ta osoba może dodawać (ma dostęp do galerii: hasło/ciasteczko albo link dla gości)
export async function galGuestAccess(id: string, token?: string | null) {
  const meta = await getMeta(id).catch(() => null);
  if (!galGuestsOn(meta)) return { meta, ok: false };
  const store = await cookies();
  const ok = hasAccess(id, meta, store.get(accessCookieName(id))?.value) || Boolean(token && meta?.guest?.enabled && meta.guest.token && token === meta.guest.token);
  return { meta, ok };
}

// Właściciel galerii (fotograf zalogowany w panelu)
export async function galOwner(id: string) {
  const { supabase, user } = await getUser().catch(() => ({ supabase: null, user: null }));
  if (!user || !supabase) return false;
  const { data } = await supabase.from("galleries").select("id").eq("id", id).maybeSingle();
  return Boolean(data);
}

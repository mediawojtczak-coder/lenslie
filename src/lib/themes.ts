import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";

// Motywy galerii klienta. Klasyczny jest darmowy, premium kupuje się raz na konto i używa w każdej galerii.
export type ThemeId = "classic" | "noir" | "minimal" | "rustic" | "kino" | "album" | "mozaika" | "mozaika-noc";
export type Theme = { id: ThemeId; name: string; nameEn: string; desc: string; descEn: string; price: number; swatch: [string, string, string] };

export const THEMES: Theme[] = [
  { id: "classic", name: "Klasyczny", nameEn: "Classic", desc: "Jasny, pudrowy – domyślny", descEn: "Light and powdery – default", price: 0, swatch: ["#fdfcfa", "#3b3633", "#f4e8e3"] },
  { id: "noir", name: "Czarny elegancki", nameEn: "Noir", desc: "Ciemne tło, zdjęcia jak w galerii sztuki", descEn: "Dark background, photos like in an art gallery", price: 19, swatch: ["#131110", "#f2ede8", "#c9a87c"] },
  { id: "minimal", name: "Minimalistyczny", nameEn: "Minimal", desc: "Czysta biel, proste litery, nic poza zdjęciami", descEn: "Pure white, simple type, nothing but photos", price: 19, swatch: ["#ffffff", "#111111", "#ececec"] },
  { id: "rustic", name: "Rustykalny ślubny", nameEn: "Rustic wedding", desc: "Kremowy papier, odręczne litery, szałwia", descEn: "Cream paper, handwritten type, sage", price: 19, swatch: ["#f5eee3", "#4a3b2e", "#a9b39a"] },
  { id: "kino", name: "Kinowy", nameEn: "Cinema", desc: "Ciemny, złote akcenty, okładka jak plakat filmowy", descEn: "Dark with gold accents, a cover like a film poster", price: 19, swatch: ["#0f0e0d", "#e9dfd3", "#c9a87c"] },
  { id: "album", name: "Album z odbitkami", nameEn: "Photo album", desc: "Zdjęcia jak wklejone odbitki w białych ramkach", descEn: "Photos like prints with white borders, pasted in an album", price: 19, swatch: ["#efe6d8", "#4a3b2e", "#fffdf8"] },
  { id: "mozaika", name: "Mozaika", nameEn: "Mosaic", desc: "Nowoczesna, zdjęcia od krawędzi do krawędzi", descEn: "Modern, photos edge to edge", price: 19, swatch: ["#ffffff", "#111111", "#d9d9d9"] },
  { id: "mozaika-noc", name: "Mozaika nocna", nameEn: "Mosaic dark", desc: "Mozaika na czarnym tle", descEn: "The mosaic on a black background", price: 19, swatch: ["#000000", "#f5f5f5", "#3a3a3a"] },
];

// Konta, które mają wszystkie motywy za darmo (prezent od Lenslie)
const FREE_THEME_EMAILS = ["damian.sikora.fotograf@gmail.com", "fotografiapatrycja.k@gmail.com"];
export const themesFreeFor = (email?: string | null) => Boolean(email && FREE_THEME_EMAILS.includes(email.trim().toLowerCase()));

export const isThemeId = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);
export const getTheme = (id?: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

const key = (uid: string) => `profiles/${uid}/themes.json`;

export async function getOwnedThemes(uid: string): Promise<ThemeId[]> {
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key(uid) }));
    const owned = JSON.parse((await res.Body?.transformToString()) ?? "{}").owned;
    return Array.isArray(owned) ? owned.filter(isThemeId) : [];
  } catch {
    return [];
  }
}

export async function addOwnedTheme(uid: string, id: ThemeId) {
  const owned = await getOwnedThemes(uid);
  if (owned.includes(id)) return;
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key(uid), Body: JSON.stringify({ owned: [...owned, id] }), ContentType: "application/json" }));
}

export async function ownsTheme(uid: string, id: ThemeId, email?: string | null) {
  if (getTheme(id).price === 0 || themesFreeFor(email) || (await getOwnedThemes(uid)).includes(id)) return true;
  // abonament Pro albo konto z wykupioną galerią: wszystkie motywy za darmo
  const { activePro } = await import("@/lib/pro");
  if (await activePro(uid)) return true;
  const { freeAddons } = await import("@/lib/perks");
  return freeAddons(uid);
}

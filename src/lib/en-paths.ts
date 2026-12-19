import { STUDIO_EN_READY } from "@/lib/studio-kinds";
// Angielskie adresy stron (lenslie.com/en/pricing → strona /cennik w wersji angielskiej).
// Bez zależności serwerowych – używane w middleware, w metadanych i w przełączniku języka.

const SEGMENTS: Record<string, string> = {
  cennik: "pricing",
  funkcje: "features",
  rejestracja: "sign-up",
  logowanie: "login",
  regulamin: "terms",
  "polityka-prywatnosci": "privacy",
  "alternatywa-pixieset": "pixieset-alternative",
  "galeria-online-dla-fotografa": "client-photo-gallery",
  "znajdz-siebie": "find-yourself",
  poradnik: "guides",
  przypomnienie: "reminder",
  haslo: "password",
  // podstrony funkcji
  "projektor-albumow": "album-designer",
  "druk-albumow": "album-printing",
  "wtyczka-lightroom": "lightroom-plugin",
  "aplikacja-na-komputer": "desktop-app",
  "zdjecia-od-gosci": "guest-uploads",
  "sprzedaz-zdjec": "photo-sales",
  "strona-portfolio": "portfolio-website",
  "rezerwacje-sesji": "session-booking",
  "filmy-w-galerii": "gallery-videos",
  "motywy-galerii": "gallery-themes",
  "wlasna-domena": "custom-domain",
  // poradniki
  "jak-przekazac-zdjecia-klientowi": "how-to-deliver-photos-to-clients",
  "galeria-slubna-online": "how-to-deliver-wedding-photos",
  "jak-klient-wybiera-zdjecia": "how-clients-choose-photos",
  "ile-kosztuje-galeria-online": "online-gallery-cost",
  "jak-sprzedawac-zdjecia-z-sesji": "how-to-sell-photos-from-a-session",
  "wybor-zdjec-do-albumu-slubnego": "choosing-photos-for-a-wedding-album",
  "galeria-zdjec-z-haslem": "password-protected-photo-gallery",
};
const BACK: Record<string, string> = Object.fromEntries(Object.entries(SEGMENTS).map(([pl, en]) => [en, pl]));

// Strony serwisu, na które anglojęzyczny gość jest przenoszony pod adres /en/… (pierwszy człon adresu)
// „studio” – dopiero gdy angielska wersja Studio jest włączona (STUDIO_EN_READY)
const SITE_ROOTS = new Set(["", "cennik", "funkcje", "rejestracja", "logowanie", "regulamin", "polityka-prywatnosci", "alternatywa-pixieset", "galeria-online-dla-fotografa", "znajdz-siebie", "poradnik", ...(STUDIO_EN_READY ? ["studio"] : [])]);

const split = (path: string) => path.replace(/\/+$/, "").split("/").filter(Boolean);

// Czy to strona informacyjna Lenslie (nie panel, nie galeria klienta, nie API)
export function isSitePath(path: string) {
  const first = split(path)[0] ?? "";
  return SITE_ROOTS.has(first);
}

// /cennik → /en/pricing, /funkcje/sprzedaz-zdjec → /en/features/photo-sales, / → /en
export function toEn(path: string) {
  const parts = split(path).map((p) => SEGMENTS[p] ?? p);
  return parts.length ? `/en/${parts.join("/")}` : "/en";
}

// /en/pricing → /cennik (adres strony w aplikacji)
export function fromEn(path: string) {
  const parts = split(path);
  if (parts[0] === "en") parts.shift();
  return `/${parts.map((p) => BACK[p] ?? p).join("/")}`;
}

// Kanoniczny adres i wersje językowe dla Google
export function langAlternates(plPath: string, lang: "pl" | "en") {
  const en = toEn(plPath);
  return { canonical: lang === "en" ? en : plPath, languages: { pl: plPath, en, "x-default": plPath } };
}

// Link wewnętrzny w wersji angielskiej: /cennik → /en/pricing (zachowuje #kotwicę i ?parametry).
// Dzięki temu Google, czytając stronę /en, widzi linki do angielskich podstron (bez przekierowań).
export function localHref(href: string, lang: "pl" | "en") {
  if (lang !== "en" || !href.startsWith("/") || href.startsWith("/en/") || href === "/en") return href;
  const m = href.match(/^([^?#]*)(.*)$/)!;
  const first = split(m[1])[0] ?? "";
  if (!(first in SEGMENTS) && first !== "" && !SITE_ROOTS.has(first)) return href;
  return toEn(m[1]) + m[2];
}

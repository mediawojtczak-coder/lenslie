// Dodatkowy pasek kontaktu pod paskiem galerii – tylko dla wybranych kont (prezent od Lenslie)
export type StudioLinks = { facebook?: string; instagram?: string; phone?: string; igHandle?: string };

// „@nick”, „nick” albo adres profilu → pełny adres Instagrama (albo null, gdy nie da się odczytać)
export function normalizeInstagram(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const m = v.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/i) ?? v.match(/^@?([A-Za-z0-9._]{1,30})$/);
  return m ? `https://www.instagram.com/${m[1]}` : null;
}
export const instagramHandle = (url: string) => "@" + url.replace(/\/+$/, "").split("/").pop();

// Konta z paskiem kontaktu (e-mail konta → linki)
const LINKS: Record<string, StudioLinks> = {
  // Patrycja Kołodziej Fotografia
  "fotografiapatrycja.k@gmail.com": {
    facebook: "https://www.facebook.com/share/18w1Ksfs4B/",
    instagram: "https://www.instagram.com/patrycjakolodziejfotografia",
    phone: "539 094 737",
  },
  // FotoMR Mateusz Rachwalski
  "mateuszrachwalski@interia.eu": {
    facebook: "https://www.facebook.com/fotomrostrow",
    instagram: "https://www.instagram.com/fotomrostrow",
    phone: "500 177 125",
  },
};

// po e-mailu konta fotografa
export const studioLinksFor = (email: string | null | undefined) => (email ? (LINKS[email.trim().toLowerCase()] ?? null) : null);

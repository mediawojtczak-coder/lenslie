import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { r2, BUCKET, galleryPrefix } from "@/lib/r2";
import type { Period, PlanId } from "@/lib/plans";
import type { Sale } from "@/lib/sales";
import type { Video } from "@/lib/videos";
import type { ThemeId } from "@/lib/themes";

// Opis galerii zapisany obok zdjęć w R2: galleries/<id>/meta.json
export type GalleryMeta = {
  title: string;
  // Klient może sam przedłużyć dostęp (domyślnie tak)
  clientExtend?: boolean;
  // Przypomnienia mailowe dla klienta o końcu dostępu (sentFor = data wygaśnięcia, dla której już wysłano)
  // by: „photographer” – adres pary wpisany przez fotografa na kafelku galerii
  reminders?: { email: string; days: number; token: string; sentFor?: string; by?: "photographer" }[];
  // E-mail pary / klienta wpisany przez fotografa na kafelku galerii
  clientEmail?: string;
  // Zdjęcia podmienione przez fotografa na obrobione (nazwy bez rozszerzenia)
  edited?: string[];
  passwordHash?: string;
  // Hasło do udostępnienia klientowi (widoczne tylko dla fotografa w panelu)
  password?: string;
  createdAt: string;
  layout?: "mozaika" | "siatka";
  // Pakiet: rozmiar, okres publikacji i data wygaśnięcia dostępu dla klienta
  // "pro" – galeria w abonamencie Pro (dostęp do końca abonamentu + 30 dni, miejsce z puli konta)
  plan?: PlanId | "pro";
  period?: Period;
  expiresAt?: string;
  // Galeria Pro: limit dostępu dla klienta ustawiony przez fotografa (brak = bez limitu, do końca abonamentu)
  proLimit?: string;
  // Galeria Pro: koniec abonamentu + 30 dni łaski (od tego liczymy usunięcie)
  proUntil?: string;
  // Zdjęcie główne (okładka) – nazwa zdjęcia bez rozszerzenia; brak = pierwsze zdjęcie
  cover?: string;
  // Własna okładka wgrana osobno (nie jest zdjęciem galerii) – data wgrania; ma pierwszeństwo przed `cover`
  coverFile?: string;
  // Kadr okładki u klienta: punkt w procentach (x, y) osobno dla komputera (d) i telefonu (m)
  coverPos?: { d?: [number, number]; m?: [number, number] };
  // Prywatna notatka fotografa do galerii – widoczna tylko w panelu
  note?: string;
  // Data wydarzenia (RRRR-MM-DD) i wiadomość powitalna dla klienta
  eventDate?: string;
  // Instagram fotografa pokazywany tylko w tej galerii (pełny adres profilu)
  instagram?: string;
  welcome?: string;
  // Sekcje (np. Ceremonia, Wesele) i przypisanie zdjęć do sekcji
  sections?: Section[];
  photoSection?: Record<string, string>;
  // Własna kolejność zdjęć ustawiona przez fotografa
  order?: string[];
  // Muzyka do pokazu slajdów (galleries/<id>/music.mp3)
  music?: boolean;
  // Co klient może pobrać: wszystko, tylko wersje do internetu albo nic
  downloads?: Downloads;
  // Znak wodny na zdjęciach w galerii klienta (galleries/<id>/wm/)
  // style: „text” – napis (domyślnie), „stripes” – paski ochronne, „both” – paski i napis
  watermark?: { enabled: boolean; text: string; style?: WmStyle };
  // Osobny link dla gości wesela
  guest?: GuestLink;
  // Zbieranie e-maili oglądających (klient / goście): „ask” – można pominąć, „require” – bez e-maila nie wejdą
  emails?: { mode: "off" | "ask" | "require"; client: boolean; guests: boolean };
  // Sprzedaż zdjęć: pakiet w cenie sesji i dopłata za dodatkowe zdjęcia
  sale?: Sale;
  // Odbitki 10×15 (tylko PL): czy klient może sam zamówić odbitki w galerii
  // mode: "lenslie" – drukuje i wysyła Lenslie; "own" – sprzedaje fotograf (własne ceny i dostawy, 10% prowizji z salda)
  prints?: { client?: boolean; mode?: "lenslie" | "own"; own?: import("@/lib/photo-prints-prices").OwnPrints };
  // Limit wyboru ulubionych (np. 60 zdjęć do albumu)
  pickLimit?: { max: number; label: string };
  // Filmy (oryginały w videos/<id>/, podgląd w Cloudflare Stream) – wyświetlane na górze galerii
  videos?: Video[];
  // Filmy z YouTube (linki) wyświetlane na górze galerii – włącznik i lista
  youtube?: { enabled: boolean; links: import("@/lib/youtube").YtLink[] };
  // Motyw galerii klienta (premium kupowane raz na konto)
  theme?: ThemeId;
  // „Znajdź siebie na zdjęciach”: opłacone, włączone, zgoda fotografa, liczba zindeksowanych zdjęć
  faces?: { enabled: boolean; paid?: boolean; consentAt?: string; indexed?: number };
  // Wysłane automatyczne powiadomienia (daty), czyszczone po przedłużeniu
  // Język galerii widzianej przez klienta
  lang?: "pl" | "en";
  notices?: { expiring?: string; deleting?: string; draft?: string; draftLast?: string };
};

export type Downloads = "all" | "web" | "none";
export type GuestLink = { enabled: boolean; token: string; sections: string[]; downloads: "web" | "none" };

export type WmStyle = "text" | "stripes" | "both";

export function watermarkOn(meta: GalleryMeta | null) {
  const wm = meta?.watermark;
  if (!wm?.enabled) return false;
  return wm.style === "stripes" || Boolean(wm.text.trim());
}

// Zapis znaku wodnego przekazywany do przeglądarki fotografa, która go rysuje: „napis” albo „stripes|napis”, „both|napis”
export function wmSpec(meta: GalleryMeta | null): string | null {
  if (!watermarkOn(meta)) return null;
  const wm = meta!.watermark!;
  const style = wm.style ?? "text";
  return style === "text" ? wm.text.trim() : `${style}|${wm.text.trim()}`;
}

export type Section = { id: string; name: string };

// Galeria Pro: dostęp klienta kończy się wcześniej z dwóch dat – limitu fotografa i końca abonamentu (+ łaska)
export function applyProLimit(meta: GalleryMeta) {
  const until = meta.proUntil ?? meta.expiresAt;
  if (!until) return;
  meta.proUntil = until;
  meta.expiresAt = meta.proLimit && meta.proLimit < until ? meta.proLimit : until;
}

export function isExpired(meta: GalleryMeta | null) {
  return Boolean(meta?.expiresAt && new Date(meta.expiresAt).getTime() < Date.now());
}

const metaKey = (id: string) => `${galleryPrefix(id)}meta.json`;

export async function getMeta(id: string): Promise<GalleryMeta | null> {
  if (!process.env.R2_ENDPOINT) return null;
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: metaKey(id) }));
    const text = await res.Body?.transformToString();
    return text ? (JSON.parse(text) as GalleryMeta) : null;
  } catch (err) {
    const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
    if (e.name === "NoSuchKey" || e.$metadata?.httpStatusCode === 404) return null;
    throw err;
  }
}

export async function saveMeta(id: string, meta: GalleryMeta) {
  await r2.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: metaKey(id),
      Body: JSON.stringify(meta),
      ContentType: "application/json",
    }),
  );
}

// Hasła zapisujemy tylko jako skrót (scrypt), nigdy wprost
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Ciasteczko dostępu: podpis zależny od galerii i jej hasła.
// Zmiana hasła automatycznie unieważnia wcześniejsze dostępy.
function secret() {
  return process.env.SESSION_SECRET || process.env.R2_SECRET_ACCESS_KEY || "";
}

export const accessCookieName = (id: string) => `lg_${id}`;

export function accessToken(id: string, meta: GalleryMeta) {
  return createHmac("sha256", secret())
    .update(`${id}:${meta.passwordHash ?? ""}`)
    .digest("base64url");
}

export function hasAccess(id: string, meta: GalleryMeta | null, cookieValue?: string) {
  if (!meta?.passwordHash) return true;
  if (!cookieValue) return false;
  const expected = Buffer.from(accessToken(id, meta));
  const actual = Buffer.from(cookieValue);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Wersje robocze (nieopublikowane): przypomnienie po 5 dniach, ostatnie ostrzeżenie dzień przed, usunięcie po 7 dniach.
// Galerie założone przed 6.12.2026 – po staremu: przypomnienie po 10 dniach, usunięcie po 20 (ostrzeżenie dzień przed też).
export const DRAFT_REMIND_DAYS = 5;
export const DRAFT_DELETE_DAYS = 7;
const DRAFT_RULE_FROM = Date.parse("2026-12-06T00:00:00+01:00");
const DAY_MS = 24 * 3600 * 1000;
export function draftRule(meta: GalleryMeta) {
  const old = (new Date(meta.createdAt).getTime() || 0) < DRAFT_RULE_FROM;
  return old ? { remind: 10, del: 20 } : { remind: DRAFT_REMIND_DAYS, del: DRAFT_DELETE_DAYS };
}
export function draftStart(meta: GalleryMeta) {
  return new Date(meta.createdAt).getTime();
}
export function draftDeleteDate(meta: GalleryMeta) {
  return new Date(draftStart(meta) + draftRule(meta).del * DAY_MS);
}

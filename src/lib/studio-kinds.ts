// Rodzaj uroczystości i usługa – z nich składa się nazwa usługi w umowie
// Klucze (np. „Ślub”, „zdjecia”) są zapisywane w danych – po angielsku zmieniają się tylko napisy.
export type StudioLang = "pl" | "en";
// Angielska wersja Studio włączona dla wszystkich kont EN (pasek „Nowość”, /en/studio, panel, umowy po angielsku).
// Do tego czasu angielski panel widzi tylko administrator z językiem strony EN (podgląd).
export const STUDIO_EN_READY = false;
// Słownik w miejscu użycia: t("po polsku", "in English")
export const studioT = (lang: StudioLang) => (pl: string, en: string) => (lang === "en" ? en : pl);
export type Service = "zdjecia" | "film" | "oba";
export const SERVICES: { id: Service; label: string; en: string }[] = [
  { id: "zdjecia", label: "Zdjęcia", en: "Photos" },
  { id: "film", label: "Film", en: "Video" },
  { id: "oba", label: "Film i zdjęcia", en: "Photos and video" },
];
export const serviceLabel = (id: Service | undefined, lang: StudioLang = "pl") => {
  const x = SERVICES.find((s) => s.id === id);
  return x ? (lang === "en" ? x.en : x.label) : "";
};

// Waluta Studio (kwoty w umowach, płatnościach i bonach). Polska wersja: złotówki.
export type StudioCur = "PLN" | "EUR" | "GBP" | "USD";
export const STUDIO_CURS: StudioCur[] = ["PLN", "EUR", "GBP", "USD"];
export const isStudioCur = (v: unknown): v is StudioCur => STUDIO_CURS.includes(v as StudioCur);
export function money(n: number, cur: StudioCur = "PLN") {
  const frac = { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 };
  if (cur === "PLN") return `${n.toLocaleString("pl-PL", frac)} zł`;
  const sym = cur === "EUR" ? "€" : cur === "GBP" ? "£" : "$";
  return `${sym}${n.toLocaleString("en-GB", frac)}`;
}
// Data uroczystości: 14.09.2026 (PL) / 14 September 2026 (EN)
export function dateLabel(iso: string, lang: StudioLang = "pl") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "…";
  const [y, m, d] = iso.split("-");
  if (lang === "pl") return `${d}.${m}.${y}`;
  return new Date(Date.UTC(+y, +m - 1, +d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
const OCC: Record<string, { photo: string; from: string }> = {
  "Ślub": { photo: "Reportaż ślubny", from: "ze ślubu" },
  "Ślub + sesja plenerowa": { photo: "Reportaż ślubny + sesja plenerowa", from: "ze ślubu i sesji plenerowej" },
  "Sesja plenerowa": { photo: "Sesja plenerowa", from: "z sesji plenerowej" },
  "Sesja narzeczeńska": { photo: "Sesja narzeczeńska", from: "z sesji narzeczeńskiej" },
  "Chrzciny": { photo: "Reportaż z chrzcin", from: "z chrzcin" },
  "Komunia": { photo: "Reportaż z komunii", from: "z komunii" },
  "Osiemnastka": { photo: "Reportaż z osiemnastki", from: "z osiemnastki" },
  "Inne wydarzenie": { photo: "Reportaż z wydarzenia", from: "z wydarzenia" },
};
const OCC_EN: Record<string, { label: string; photo: string; of: string }> = {
  "Ślub": { label: "Wedding", photo: "Wedding photography", of: "wedding" },
  "Ślub + sesja plenerowa": { label: "Wedding + couple shoot", photo: "Wedding photography + couple shoot", of: "wedding and couple shoot" },
  "Sesja plenerowa": { label: "Couple shoot", photo: "Couple photo shoot", of: "couple shoot" },
  "Sesja narzeczeńska": { label: "Engagement shoot", photo: "Engagement photo shoot", of: "engagement shoot" },
  "Chrzciny": { label: "Christening", photo: "Christening photography", of: "christening" },
  "Komunia": { label: "First Communion", photo: "First Communion photography", of: "First Communion" },
  "Osiemnastka": { label: "18th birthday", photo: "18th birthday photography", of: "18th birthday" },
  "Inne wydarzenie": { label: "Other event", photo: "Event photography", of: "event" },
};
export const OCCASIONS = Object.keys(OCC);
export const occasionLabel = (occ: string, lang: StudioLang = "pl") => (lang === "en" ? (OCC_EN[occ]?.label ?? occ) : occ);
export function kindFor(occasion: string, service: Service, lang: StudioLang = "pl") {
  if (lang === "en") {
    const e = OCC_EN[occasion] ?? OCC_EN["Inne wydarzenie"];
    if (service === "film") return `${e.of.charAt(0).toUpperCase()}${e.of.slice(1)} video`;
    if (service === "oba") return `${e.of.charAt(0).toUpperCase()}${e.of.slice(1)} photos and video`;
    return e.photo;
  }
  const o = OCC[occasion] ?? OCC["Inne wydarzenie"];
  if (service === "film") return occasion === "Ślub" ? "Film ślubny" : `Film ${o.from}`;
  if (service === "oba") return `Film i zdjęcia ${o.from}`;
  return o.photo;
}
export const mediaOf = (c: { kind: string; service?: Service }): Service =>
  c.service ?? (/film/i.test(c.kind) ? (/zdj|reporta/i.test(c.kind) ? "oba" : "film") : "zdjecia");
export const galleryDefault = (m: Service, lang: StudioLang = "pl") =>
  lang === "en"
    ? `a private Lenslie online gallery for 12 months, with the ${m === "film" ? "video" : m === "oba" ? "photos and video" : "photos"} available to download in full resolution`
    : `prywatna galeria online Lenslie na 12 miesięcy, z możliwością pobrania ${m === "film" ? "filmu" : m === "oba" ? "zdjęć i filmu" : "zdjęć"} w pełnej rozdzielczości`;

// starsi klienci mieli tylko „kind” – zgadujemy uroczystość z nazwy
export function occasionFromKind(kind: string) {
  const k = kind.toLowerCase();
  if (k.includes("plener") && (k.includes("ślub") || k.includes("slub"))) return "Ślub + sesja plenerowa";
  if (k.includes("ślub") || k.includes("slub") || k === "film + zdjęcia") return "Ślub";
  if (k.includes("plener")) return "Sesja plenerowa";
  if (k.includes("narzecz")) return "Sesja narzeczeńska";
  if (k.includes("chrzc")) return "Chrzciny";
  if (k.includes("komuni")) return "Komunia";
  if (k.includes("osiemn")) return "Osiemnastka";
  return "Inne wydarzenie";
}

// 1 TB = 1000 GB, tak jak liczą producenci dysków
export const fmtGb = (gb: number, lang: StudioLang = "pl") => {
  const loc = lang === "en" ? "en-GB" : "pl-PL";
  return gb >= 1000 ? `${(gb / 1000).toLocaleString(loc, { maximumFractionDigits: 2 })} TB` : `${gb.toLocaleString(loc, { maximumFractionDigits: 1 })} GB`;
};

// Pola, które fotograf może wstawić do własnej umowy – Lenslie podstawia za nie dane klienta
// Pola mają polskie klucze w obu wersjach językowych (np. {{osoba_1}}) – zmienia się tylko opis
export const PLACEHOLDERS: { key: string; label: string; en: string }[] = [
  { key: "osoba_1", label: "Panna młoda / osoba 1", en: "Bride / person 1" },
  { key: "osoba_2", label: "Pan młody / osoba 2", en: "Groom / person 2" },
  { key: "usluga", label: "Usługa (np. reportaż ślubny)", en: "Service (e.g. wedding photography)" },
  { key: "data", label: "Data uroczystości", en: "Event date" },
  { key: "godzina", label: "Godzina rozpoczęcia", en: "Start time" },
  { key: "miejsce", label: "Miejscowość", en: "Location" },
  { key: "zakres", label: "Zakres zdjęć / nagrania", en: "Coverage (photos / video)" },
  { key: "cena", label: "Cena", en: "Price" },
  { key: "zadatek", label: "Zadatek", en: "Deposit" },
  { key: "doplata", label: "Pozostała kwota", en: "Balance" },
  { key: "termin_doplaty", label: "Termin dopłaty", en: "Balance due" },
  { key: "termin_oddania", label: "Termin oddania", en: "Delivery time" },
  { key: "forma_przekazania", label: "Forma przekazania", en: "Delivery method" },
  { key: "dodatkowe", label: "Dodatkowe ustalenia", en: "Additional terms" },
  { key: "fotograf", label: "Twoje dane (firma, adres, NIP)", en: "Your details (business, address, tax ID)" },
  { key: "data_zawarcia", label: "Data zawarcia umowy", en: "Contract date" },
  { key: "email_pary", label: "E-mail pary", en: "Couple's e-mail" },
  { key: "telefon_pary", label: "Telefon pary", en: "Couple's phone" },
];

// Ankieta dla pary przed uroczystością (wypełniana w portalu pary)
export type SurveyAnswers = {
  schedule: { time: string; what: string }[];
  places: { label: string; address: string }[];
  contacts: { role: string; name: string; phone: string }[];
  groups: string; // zdjęcia grupowe – kto z kim
  special: string; // na czym szczególnie zależy
  notes: string;
};
export type Survey = { answers: SurveyAnswers; updatedAt: string; doneAt?: string; remindedAt?: string };

export function emptySurvey(occasion?: string, lang: StudioLang = "pl"): SurveyAnswers {
  const wedding = !occasion || occasion.startsWith("Ślub");
  const en = lang === "en";
  return {
    schedule: [{ time: "", what: "" }],
    places: wedding
      ? [
          { label: en ? "Bride getting ready" : "Przygotowania Panny Młodej", address: "" },
          { label: en ? "Groom getting ready" : "Przygotowania Pana Młodego", address: "" },
          { label: en ? "Ceremony" : "Ceremonia", address: "" },
          { label: en ? "Reception" : "Przyjęcie", address: "" },
        ]
      : [
          { label: en ? "Ceremony / event" : "Uroczystość", address: "" },
          { label: en ? "Reception" : "Przyjęcie", address: "" },
        ],
    contacts: wedding
      ? [
          { role: en ? "Maid of honour" : "Świadkowa", name: "", phone: "" },
          { role: en ? "Best man" : "Świadek", name: "", phone: "" },
          { role: en ? "Coordinator / venue" : "Koordynator / sala", name: "", phone: "" },
        ]
      : [{ role: en ? "Contact person on the day" : "Osoba do kontaktu w dniu uroczystości", name: "", phone: "" }],
    groups: "",
    special: "",
    notes: "",
  };
}

// ile pól ankiety jest uzupełnionych (do paska postępu)
export function surveyProgress(a: SurveyAnswers) {
  const parts = [a.schedule.some((x) => x.time && x.what), a.places.some((x) => x.address.trim()), a.contacts.some((x) => x.name.trim() && x.phone.trim()), Boolean(a.groups.trim()), Boolean(a.special.trim())];
  return Math.round((parts.filter(Boolean).length / parts.length) * 100);
}

// Typowe zadania przy zleceniu (fotograf może je dodać jednym kliknięciem i zmienić)
export function defaultTasks(service: Service, wedding: boolean, lang: StudioLang = "pl"): string[] {
  const film = service !== "zdjecia";
  const photo = service !== "film";
  if (lang === "en")
    return [
      ...(wedding ? ["Send the couple the questionnaire", "Confirm the timeline for the day"] : ["Confirm the details with the client"]),
      "Charge batteries, format cards",
      "Copy footage to a disk (+ backup)",
      ...(photo ? ["Cull photos", "Edit photos"] : []),
      ...(wedding && photo ? ["Send a sneak peek (a few photos)"] : []),
      ...(film ? ["Edit the video", ...(wedding ? ["Teaser / short film"] : [])] : []),
      "Deliver the gallery",
      ...(wedding ? ["Offer an album"] : []),
      "Ask for a review",
    ];
  return [
    ...(wedding ? ["Wysłać parze ankietę", "Potwierdzić harmonogram dnia"] : ["Potwierdzić szczegóły z klientem"]),
    "Naładować baterie, sformatować karty",
    "Zgrać materiał na dysk (+ kopia)",
    ...(photo ? ["Selekcja zdjęć", "Obróbka zdjęć"] : []),
    ...(wedding && photo ? ["Wysłać zapowiedź (kilka zdjęć)"] : []),
    ...(film ? ["Montaż filmu", ...(wedding ? ["Teaser / krótki film"] : [])] : []),
    "Wydać galerię",
    ...(wedding ? ["Zaproponować album"] : []),
    "Poprosić o opinię",
  ];
}

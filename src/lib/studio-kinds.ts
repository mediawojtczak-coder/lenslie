// Rodzaj uroczystości i usługa – z nich składa się nazwa usługi w umowie
export type Service = "zdjecia" | "film" | "oba";
export const SERVICES: { id: Service; label: string }[] = [
  { id: "zdjecia", label: "Zdjęcia" },
  { id: "film", label: "Film" },
  { id: "oba", label: "Film i zdjęcia" },
];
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
export const OCCASIONS = Object.keys(OCC);
export function kindFor(occasion: string, service: Service) {
  const o = OCC[occasion] ?? OCC["Inne wydarzenie"];
  if (service === "film") return occasion === "Ślub" ? "Film ślubny" : `Film ${o.from}`;
  if (service === "oba") return `Film i zdjęcia ${o.from}`;
  return o.photo;
}
export const mediaOf = (c: { kind: string; service?: Service }): Service =>
  c.service ?? (/film/i.test(c.kind) ? (/zdj|reporta/i.test(c.kind) ? "oba" : "film") : "zdjecia");
export const galleryDefault = (m: Service) =>
  `prywatna galeria online Lenslie na 12 miesięcy, z możliwością pobrania ${m === "film" ? "filmu" : m === "oba" ? "zdjęć i filmu" : "zdjęć"} w pełnej rozdzielczości`;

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
export const fmtGb = (gb: number) => (gb >= 1000 ? `${(gb / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 2 })} TB` : `${gb.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} GB`);

// Pola, które fotograf może wstawić do własnej umowy – Lenslie podstawia za nie dane klienta
export const PLACEHOLDERS: { key: string; label: string }[] = [
  { key: "osoba_1", label: "Panna młoda / osoba 1" },
  { key: "osoba_2", label: "Pan młody / osoba 2" },
  { key: "usluga", label: "Usługa (np. reportaż ślubny)" },
  { key: "data", label: "Data uroczystości" },
  { key: "godzina", label: "Godzina rozpoczęcia" },
  { key: "miejsce", label: "Miejscowość" },
  { key: "zakres", label: "Zakres zdjęć / nagrania" },
  { key: "cena", label: "Cena" },
  { key: "zadatek", label: "Zadatek" },
  { key: "doplata", label: "Pozostała kwota" },
  { key: "termin_doplaty", label: "Termin dopłaty" },
  { key: "termin_oddania", label: "Termin oddania" },
  { key: "forma_przekazania", label: "Forma przekazania" },
  { key: "dodatkowe", label: "Dodatkowe ustalenia" },
  { key: "fotograf", label: "Twoje dane (firma, adres, NIP)" },
  { key: "data_zawarcia", label: "Data zawarcia umowy" },
  { key: "email_pary", label: "E-mail pary" },
  { key: "telefon_pary", label: "Telefon pary" },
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

export function emptySurvey(occasion?: string): SurveyAnswers {
  const wedding = !occasion || occasion.startsWith("Ślub");
  return {
    schedule: [{ time: "", what: "" }],
    places: wedding
      ? [
          { label: "Przygotowania Panny Młodej", address: "" },
          { label: "Przygotowania Pana Młodego", address: "" },
          { label: "Ceremonia", address: "" },
          { label: "Przyjęcie", address: "" },
        ]
      : [
          { label: "Uroczystość", address: "" },
          { label: "Przyjęcie", address: "" },
        ],
    contacts: wedding
      ? [
          { role: "Świadkowa", name: "", phone: "" },
          { role: "Świadek", name: "", phone: "" },
          { role: "Koordynator / sala", name: "", phone: "" },
        ]
      : [{ role: "Osoba do kontaktu w dniu uroczystości", name: "", phone: "" }],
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
export function defaultTasks(service: Service, wedding: boolean): string[] {
  const film = service !== "zdjecia";
  const photo = service !== "film";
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

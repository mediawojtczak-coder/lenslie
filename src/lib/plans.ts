import { usd } from "@/lib/lang";
// Pakiety galerii – jedno miejsce, z którego korzysta cennik (a później płatności i limity)
export type Period = 1 | 3 | 6 | 12;

export type Plan = {
  id: "mala" | "srednia" | "duza" | "xl";
  name: string;
  limitGb: number;
  photos: string;
  forWhom: string;
  nameEn: string;
  photosEn: string;
  forWhomEn: string;
  prices: Record<Period, number>; // zł za galerię
  featured?: boolean;
};

export const PERIODS: Period[] = [1, 3, 6, 12];
export const DEFAULT_PERIOD: Period = 3;

// Pakiety w sprzedaży. Mega (30 GB) wycofana 9.12.2026 – zostaje tylko dla galerii, które już ją mają (LEGACY_PLANS).
export const PLANS: Plan[] = [
  {
    id: "mala",
    name: "Mała",
    limitGb: 1.5,
    photos: "ok. 200 zdjęć",
    forWhom: "Sesje portretowe, rodzinne i biznesowe",
    nameEn: "Small",
    photosEn: "approx. 200 photos",
    forWhomEn: "Portrait, family and business sessions",
    prices: { 1: 5, 3: 8, 6: 10, 12: 12 },
  },
  {
    id: "srednia",
    name: "Średnia",
    limitGb: 5,
    photos: "ok. 650 zdjęć",
    forWhom: "Chrzciny, komunie, urodziny, mniejsze wydarzenia",
    nameEn: "Medium",
    photosEn: "approx. 650 photos",
    forWhomEn: "Christenings, birthdays and smaller events",
    prices: { 1: 7, 3: 11, 6: 14, 12: 18 },
    featured: true,
  },
  {
    id: "duza",
    name: "Duża",
    limitGb: 50,
    photos: "ok. 6500 zdjęć",
    forWhom: "Reportaże ślubne i duże wydarzenia",
    nameEn: "Large",
    photosEn: "approx. 6,500 photos",
    forWhomEn: "Weddings and large events",
    prices: { 1: 10, 3: 15, 6: 19, 12: 25 },
  },
];

export const LEGACY_PLANS: Plan[] = [
  {
    id: "xl",
    name: "Mega",
    limitGb: 30,
    photos: "ok. 4000 zdjęć",
    forWhom: "Pełne wesela w wysokiej rozdzielczości",
    nameEn: "Mega",
    photosEn: "approx. 4,000 photos",
    forWhomEn: "Full weddings in high resolution",
    prices: { 1: 20, 3: 30, 6: 35, 12: 50 },
  },
];

export function periodLabel(p: Period) {
  if (p === 1) return "1 miesiąc";
  if (p === 3) return "3 miesiące";
  return `${p} miesięcy`;
}

export type PlanId = Plan["id"];

// Zapas ponad limit pakietu, żeby pojedyncze zdjęcia nie blokowały pracy
export const TOLERANCE = 0.02;
// Jednostki dziesiętne – tak jak pokazuje Mac (1 GB = 1 000 000 000 bajtów)
export const GB = 1e9;
export const MB = 1e6;

export function getPlan(id: string | undefined | null): Plan | undefined {
  return PLANS.find((p) => p.id === id) ?? LEGACY_PLANS.find((p) => p.id === id);
}

export function isPeriod(n: unknown): n is Period {
  return n === 1 || n === 3 || n === 6 || n === 12;
}

// Limit pakietu w bajtach (bez zapasu) i twardy limit z zapasem
export function planBytes(plan: Plan) {
  return plan.limitGb * GB;
}
export function hardLimitBytes(plan: Plan) {
  return Math.floor(planBytes(plan) * (1 + TOLERANCE));
}

export function addMonths(from: Date, months: number) {
  const d = new Date(from);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) d.setDate(0); // np. 31 stycznia + 1 miesiąc = 28/29 lutego
  return d;
}

// Dopłata przy zmianie pakietu na większy w tym samym okresie
export function upgradeCost(from: Plan, to: Plan, period: Period) {
  return Math.max(0, to.prices[period] - from.prices[period]);
}

export function formatBytes(bytes: number) {
  if (bytes >= GB) return `${(bytes / GB).toLocaleString("pl-PL", { maximumFractionDigits: 2 })} GB`;
  return `${Math.max(0, Math.round(bytes / MB)).toLocaleString("pl-PL")} MB`;
}

// Najmniejszy pakiet, w którym zmieszczą się zdjęcia galerii (z zapasem); null, gdy galeria jest za duża
export function fitPlan(bytes: number): Plan | null {
  return PLANS.find((p) => bytes <= hardLimitBytes(p)) ?? null;
}

// Największy pakiet – limit dla galerii w wersji roboczej
export const MAX_PLAN = PLANS[PLANS.length - 1];

// Cena w przeliczeniu na miesiąc, np. „2,67 zł/mies.”
export function perMonth(price: number, period: Period) {
  return `${(price / period).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł/mies.`;
}

export function zl(n: number) {
  return `${n.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;
}

// Teksty pakietów w wybranym języku serwisu
export const planName = (p: Plan, lang: "pl" | "en" = "pl") => (lang === "en" ? p.nameEn : p.name);
export const planPhotos = (p: Plan, lang: "pl" | "en" = "pl") => (lang === "en" ? p.photosEn : p.photos);
export const planFor = (p: Plan, lang: "pl" | "en" = "pl") => (lang === "en" ? p.forWhomEn : p.forWhom);
export function periodText(p: Period, lang: "pl" | "en" = "pl") {
  if (lang === "en") return p === 1 ? "1 month" : `${p} months`;
  return periodLabel(p);
}
export const periodShort = (p: Period, lang: "pl" | "en" = "pl") => (lang === "en" ? `${p} mo.` : `${p} mies.`);
export function perMonthL(price: number, period: Period, lang: "pl" | "en" = "pl") {
  const v = price / period;
  return lang === "en"
    ? `PLN ${v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${usd(v)})/mo.`
    : perMonth(price, period);
}
export function zlL(n: number, lang: "pl" | "en" = "pl") {
  return lang === "en" ? `PLN ${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${usd(n)})` : zl(n);
}

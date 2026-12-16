import { randomBytes } from "crypto";
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET } from "@/lib/r2";

// Lenslie Polecenia: fotograf z zajętym terminem przekazuje klienta (za jego zgodą) innym fotografom ze Studio.
// Do klienta mogą napisać najwyżej 3 fotografów (czat). Telefon i e-mail klienta widzi tylko ten, komu klient je pokaże.
// Fotograf, który podpisze umowę z klientem, płaci 250 zł: 200 zł dostaje polecający (środki z poleceń), 50 zł Lenslie.
//
// R2:
//   leads/pros/<uid>.json        – ustawienia fotografa (zasięg, rodzaje wydarzeń, kod linku polecającego)
//   leads/pros.json              – lekka lista włączonych fotografów (dopasowanie powiadomień, kody linków)
//   leads/items/<id>.json        – zgłoszenie klienta (z danymi kontaktowymi)
//   leads/index.json             – lista zgłoszeń BEZ danych kontaktowych (dla listy zleceń)
//   leads/tokens/<token>.json    – tajny link klienta → id zgłoszenia
//   leads/chat/<id>/<uid>.json   – rozmowa klienta z jednym fotografem
//   leads/ledger.json            – rozliczenia (umowy, wypłaty, przeniesienia do salda)
//   profiles/<uid>/lead-funds.json – „Środki z poleceń” fotografa

export const LEAD_FEE = 250; // zł, płaci fotograf, który podpisał umowę
export const LEAD_REWARD = 200; // zł, dostaje polecający
export const LEAD_MAX_TAKERS = 3;

export const LEAD_EVENTS = [
  { id: "slub", label: "Ślub", icon: "💍", of: "ślubu" },
  { id: "osiemnastka", label: "Osiemnastka", icon: "🎂", of: "osiemnastki" },
  { id: "chrzciny", label: "Chrzciny", icon: "👶", of: "chrzcin" },
  { id: "komunia", label: "Komunia", icon: "🕊", of: "komunii" },
  { id: "studniowka", label: "Studniówka", icon: "🎓", of: "studniówki" },
  { id: "sesja", label: "Sesja", icon: "📸", of: "sesji" },
  { id: "event", label: "Event / firma", icon: "🎉", of: "eventu" },
  { id: "inne", label: "Inne", icon: "✦", of: "wydarzenia" },
] as const;
export type LeadEvent = (typeof LEAD_EVENTS)[number]["id"];
export const isLeadEvent = (v: unknown): v is LeadEvent => LEAD_EVENTS.some((e) => e.id === v);
export const eventLabel = (id: string) => LEAD_EVENTS.find((e) => e.id === id)?.label ?? "Wydarzenie";
export const eventIcon = (id: string) => LEAD_EVENTS.find((e) => e.id === id)?.icon ?? "✦";
export const eventOf = (id: string) => LEAD_EVENTS.find((e) => e.id === id)?.of ?? "wydarzenia";
// Para (ślub) czy klient (osiemnastka, chrzciny…) – do tekstów
export const isCouple = (id: string) => id === "slub";

export const LEAD_SERVICES = [
  { id: "zdjecia", label: "Zdjęcia" },
  { id: "film", label: "Film" },
  { id: "fotobudka", label: "Fotobudka" },
  { id: "dron", label: "Dron" },
] as const;
export type LeadService = (typeof LEAD_SERVICES)[number]["id"];
export const isLeadService = (v: unknown): v is LeadService => LEAD_SERVICES.some((s) => s.id === v);
export const servicesLabel = (s: string[]) =>
  LEAD_SERVICES.filter((x) => s.includes(x.id))
    .map((x) => x.label)
    .join(" i ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());

export type ProSettings = {
  uid: string;
  enabled: boolean;
  name: string; // nazwa widoczna dla klienta (studio / imię i nazwisko)
  city: string;
  lat?: number;
  lon?: number;
  km: number; // zasięg dojazdu; 0 = cała Polska
  events: LeadEvent[];
  services: LeadService[];
  notify: boolean;
  code: string; // kod w linku polecającym: lenslie.com/polecenie/<code>
  site?: string; // portfolio (opcjonalnie)
  acceptedAt?: string; // akceptacja zasad (250 zł po umowie)
  blocked?: string; // powód blokady (nieopłacona prowizja)
  updatedAt: string;
};
export type ProLite = Pick<ProSettings, "uid" | "enabled" | "city" | "lat" | "lon" | "km" | "events" | "services" | "notify" | "code" | "name" | "blocked">;

export type Taker = { uid: string; name: string; at: string; revealedAt?: string };
export type Lead = {
  id: string;
  token: string; // tajny link klienta
  createdAt: string;
  source: "link" | "instagram" | "kalendarz";
  ref: { uid: string; city: string };
  event: { type: LeadEvent; date: string; city: string; lat?: number; lon?: number; services: LeadService[]; budget: string; note: string };
  client: { names: string; email: string; phone: string };
  consentAt: string;
  takers: Taker[];
  deal?: { uid: string; at: string };
  claim?: { uid: string; at: string; remindedAt?: string }; // klient wskazał w ankiecie fotografa, który nie zgłosił umowy
  survey?: { s1?: string; s2?: string; answer?: string; answeredAt?: string };
  withdrawnAt?: string;
  purgedAt?: string;
};
// To, co widzą fotografowie na liście (bez danych kontaktowych)
export type LeadSummary = {
  id: string;
  createdAt: string;
  refUid: string;
  refCity: string;
  type: LeadEvent;
  date: string;
  city: string;
  lat?: number;
  lon?: number;
  services: LeadService[];
  budget: string;
  note: string;
  takers: string[];
  dealUid?: string;
  closed?: boolean;
};

export type ChatFile = { id: string; name: string; size: number };
export type ChatMsg = { id: string; from: "pro" | "client"; text: string; at: string; file?: ChatFile };
export type Chat = { msgs: ChatMsg[]; proRead?: string; clientRead?: string; clientMailAt?: string };

export type FundsEntry = { id: string; at: string; type: "earn" | "payout" | "wallet"; amount: number; desc: string; ref?: string };
export type Funds = { balance: number; history: FundsEntry[] }; // grosze

export type Payout = {
  id: string;
  uid: string;
  email: string;
  amount: number; // grosze
  at: string;
  account: string;
  kind: "firma" | "rachunek";
  company: string;
  nip: string;
  address: string;
  status: "requested" | "paid";
  paidAt?: string;
};
export type Ledger = {
  deals: { leadId: string; payer: string; referrer: string; at: string }[];
  toWallet: { uid: string; amount: number; at: string }[];
  payouts: Payout[];
};

// ---------- zapis w R2 ----------
async function getJson<T>(key: string): Promise<T | null> {
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    const text = await res.Body?.transformToString();
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}
const putJson = (key: string, v: unknown) => r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: JSON.stringify(v), ContentType: "application/json" }));

// Kolejka zmian jednego pliku na instancję serwera (dwie zmiany naraz nie nadpiszą sobie danych)
const locks = new Map<string, Promise<unknown>>();
function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(key, next.catch(() => undefined));
  return next;
}

const proKey = (uid: string) => `leads/pros/${uid}.json`;
const PROS = "leads/pros.json";
const itemKey = (id: string) => `leads/items/${id}.json`;
const INDEX = "leads/index.json";
const tokenKey = (t: string) => `leads/tokens/${t}.json`;
const chatKey = (id: string, uid: string) => `leads/chat/${id}/${uid}.json`;
const LEDGER = "leads/ledger.json";
const fundsKey = (uid: string) => `profiles/${uid}/lead-funds.json`;

export const isLeadId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{6,40}$/.test(v);
export const isToken = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{32}$/.test(v);
export const isCode = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9-]{3,40}$/.test(v);

// ---------- fotografowie ----------
export const getPro = (uid: string) => getJson<ProSettings>(proKey(uid));
export const listPros = async () => (await getJson<ProLite[]>(PROS)) ?? [];

export async function savePro(p: ProSettings) {
  await putJson(proKey(p.uid), p);
  await serial(PROS, async () => {
    const list = (await listPros()).filter((x) => x.uid !== p.uid);
    const { uid, enabled, city, lat, lon, km, events, services, notify, code, name, blocked } = p;
    list.push({ uid, enabled, city, lat, lon, km, events, services, notify, code, name, blocked });
    await putJson(PROS, list);
  });
}
export async function proByCode(code: string) {
  return (await listPros()).find((p) => p.code === code) ?? null;
}
// Kod linku polecającego z nazwy studia (np. „media-wojtczak”), unikalny
export async function uniqueCode(name: string, uid: string) {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ł/g, "l")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 30) || "fotograf";
  const taken = new Set((await listPros()).filter((p) => p.uid !== uid).map((p) => p.code));
  if (!taken.has(base) && base.length >= 3) return base;
  for (let i = 2; i < 999; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${randomBytes(2).toString("hex")}`;
}

// ---------- położenie (miasto → współrzędne, OpenStreetMap) ----------
const GEO = "leads/geo.json";
export async function geocode(city: string): Promise<{ lat: number; lon: number } | null> {
  const q = city.trim().toLowerCase();
  if (!q) return null;
  const cache = (await getJson<Record<string, { lat: number; lon: number } | null>>(GEO)) ?? {};
  if (q in cache) return cache[q];
  let hit: { lat: number; lon: number } | null = null;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=pl&limit=1&q=${encodeURIComponent(city.trim())}`, {
      headers: { "User-Agent": "Lenslie/1.0 (kontakt@lenslie.com)", "Accept-Language": "pl" },
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json().catch(() => [])) as { lat?: string; lon?: string }[];
    if (data[0]?.lat && data[0]?.lon) hit = { lat: Number(data[0].lat), lon: Number(data[0].lon) };
  } catch {
    return null; // błąd sieci – nie zapisujemy, spróbujemy następnym razem
  }
  await serial(GEO, async () => {
    const c = (await getJson<Record<string, { lat: number; lon: number } | null>>(GEO)) ?? {};
    c[q] = hit;
    await putJson(GEO, c);
  });
  return hit;
}
export function distanceKm(a: { lat?: number; lon?: number }, b: { lat?: number; lon?: number }) {
  if (a.lat == null || a.lon == null || b.lat == null || b.lon == null) return null;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(x)));
}
// Czy zgłoszenie jest w zasięgu fotografa (bez współrzędnych – porównujemy nazwę miasta)
export function inRange(p: Pick<ProLite, "km" | "lat" | "lon" | "city">, l: Pick<LeadSummary, "lat" | "lon" | "city">) {
  if (!p.km) return true;
  const d = distanceKm(p, l);
  if (d == null) return p.city.trim().toLowerCase() === l.city.trim().toLowerCase();
  return d <= p.km;
}

// ---------- zajęte dni fotografa (zlecenia Studio + rezerwacje sesji, limit dzienny) ----------
export async function busyDates(uid: string): Promise<Set<string>> {
  const { listClientSummaries, getSettings } = await import("@/lib/studio");
  const { listUserEvents, listReservations } = await import("@/lib/bookings");
  const [clients, settings, events] = await Promise.all([listClientSummaries(uid).catch(() => []), getSettings(uid).catch(() => null), listUserEvents(uid).catch(() => [])]);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
  const count = new Map<string, number>();
  for (const c of clients) if (c.date && c.date >= today) count.set(c.date, (count.get(c.date) ?? 0) + 1);
  for (const ev of events.slice(0, 10)) {
    const res = await listReservations(ev.id).catch(() => new Map());
    for (const sl of ev.slots) if (sl.date >= today && res.get(sl.id)) count.set(sl.date, (count.get(sl.date) ?? 0) + 1);
  }
  const limit = Math.max(1, settings?.dayLimit ?? 1);
  return new Set([...count.entries()].filter(([, n]) => n >= limit).map(([d]) => d));
}

// ---------- zgłoszenia ----------
export const getLead = (id: string) => getJson<Lead>(itemKey(id));
export const listLeadIndex = async () => (await getJson<LeadSummary[]>(INDEX)) ?? [];
export async function leadByToken(token: string) {
  if (!isToken(token)) return null;
  const t = await getJson<{ id: string }>(tokenKey(token));
  return t ? getLead(t.id) : null;
}
export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
export const leadOpen = (l: Pick<Lead, "deal" | "withdrawnAt" | "event"> | LeadSummary) =>
  "event" in l ? !l.deal && !l.withdrawnAt && l.event.date >= today() : !l.dealUid && !l.closed && l.date >= today();

function summary(l: Lead): LeadSummary {
  return {
    id: l.id,
    createdAt: l.createdAt,
    refUid: l.ref.uid,
    refCity: l.ref.city,
    type: l.event.type,
    date: l.event.date,
    city: l.event.city,
    lat: l.event.lat,
    lon: l.event.lon,
    services: l.event.services,
    budget: l.event.budget,
    note: l.event.note,
    takers: l.takers.map((t) => t.uid),
    dealUid: l.deal?.uid,
    closed: Boolean(l.withdrawnAt || l.purgedAt),
  };
}
export async function saveLead(l: Lead) {
  await putJson(itemKey(l.id), l);
  await serial(INDEX, async () => {
    const list = (await listLeadIndex()).filter((x) => x.id !== l.id);
    list.unshift(summary(l));
    await putJson(INDEX, list.slice(0, 3000));
  });
}
// Zmiana zgłoszenia w kolejce (np. dwóch fotografów klika „Biorę” w tej samej chwili)
export function updateLead<T>(id: string, fn: (l: Lead) => Promise<T> | T): Promise<{ lead: Lead; result: T } | null> {
  return serial(`lead-${id}`, async () => {
    const l = await getLead(id);
    if (!l) return null;
    const result = await fn(l);
    await saveLead(l);
    return { lead: l, result };
  });
}
export async function createLead(l: Omit<Lead, "id" | "token" | "createdAt" | "takers">) {
  const lead: Lead = { ...l, id: `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`, token: randomBytes(16).toString("hex"), createdAt: new Date().toISOString(), takers: [] };
  await putJson(tokenKey(lead.token), { id: lead.id });
  await saveLead(lead);
  return lead;
}

// ---------- czat ----------
export const getChat = async (id: string, uid: string) => (await getJson<Chat>(chatKey(id, uid))) ?? { msgs: [] };
export function updateChat<T>(id: string, uid: string, fn: (c: Chat) => T): Promise<{ chat: Chat; result: T }> {
  return serial(chatKey(id, uid), async () => {
    const c = await getChat(id, uid);
    const result = fn(c);
    await putJson(chatKey(id, uid), c);
    return { chat: c, result };
  });
}
export const newMsg = (from: ChatMsg["from"], text: string): ChatMsg => ({ id: randomBytes(5).toString("hex"), from, text: text.trim().slice(0, 2000), at: new Date().toISOString() });
export async function deleteChats(l: Lead) {
  for (const t of l.takers) {
    const msgs = (await getChat(l.id, t.uid).catch(() => ({ msgs: [] as ChatMsg[] }))).msgs;
    for (const m of msgs) if (m.file) await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: chatFileKey(l.id, t.uid, m.file.id) })).catch(() => undefined);
    await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: chatKey(l.id, t.uid) })).catch(() => undefined);
  }
}
// Załączniki PDF w rozmowie (np. oferta fotografa), usuwane razem z rozmową
export const chatFileKey = (id: string, uid: string, fid: string) => `leads/chat/${id}/files/${uid}/${fid}.pdf`;
export const CHAT_FILE_MAX = 20 * 1024 * 1024;

// ---------- środki z poleceń i rozliczenia ----------
export const getFunds = async (uid: string) => (await getJson<Funds>(fundsKey(uid))) ?? { balance: 0, history: [] };
export function changeFunds(uid: string, e: Omit<FundsEntry, "id" | "at">): Promise<Funds | false> {
  return serial(fundsKey(uid), async () => {
    const f = await getFunds(uid);
    if (e.ref && f.history.some((h) => h.ref === e.ref && h.type === e.type)) return f; // to samo zdarzenie księgujemy raz
    if (e.amount < 0 && f.balance + e.amount < 0) return false;
    f.balance += e.amount;
    f.history.unshift({ ...e, id: randomBytes(5).toString("hex"), at: new Date().toISOString() });
    f.history = f.history.slice(0, 300);
    await putJson(fundsKey(uid), f);
    return f;
  });
}
export const getLedger = async () => (await getJson<Ledger>(LEDGER)) ?? { deals: [], toWallet: [], payouts: [] };
export function updateLedger<T>(fn: (l: Ledger) => T) {
  return serial(LEDGER, async () => {
    const l = await getLedger();
    const r = fn(l);
    await putJson(LEDGER, l);
    return r;
  });
}
export function ledgerStats(l: Ledger) {
  const deals = l.deals.length;
  const paidOut = l.payouts.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);
  const requested = l.payouts.filter((p) => p.status === "requested").reduce((s, p) => s + p.amount, 0);
  const moved = l.toWallet.reduce((s, x) => s + x.amount, 0);
  return {
    deals,
    income: deals * LEAD_FEE * 100,
    lenslie: deals * (LEAD_FEE - LEAD_REWARD) * 100,
    owed: deals * LEAD_REWARD * 100 - paidOut - moved, // należy się fotografom (salda + prośby o wypłatę)
    requested,
    paidOut,
    moved,
  };
}

// ---------- wspólne ----------
export const dateLong = (d: string) =>
  new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
export const weekday = (d: string) => new Intl.DateTimeFormat("pl-PL", { weekday: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
export const leadLink = (origin: string, l: Pick<Lead, "token">) => `${origin}/polecenie/czat/${l.token}`;

import { inflateRawSync } from "zlib";
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { createHash, randomBytes } from "crypto";
import { r2, BUCKET } from "@/lib/r2";
import { listObjects } from "@/lib/photos";
import { isAdminEmail } from "@/lib/supabase/admin";

// Lenslie Studio – klienci fotografa, umowy z podpisem online i zadatki.
// Na razie tylko dla administratora (test na koncie Adama), potem dla wszystkich.
// Studio: konto administratora + testerzy (beta)
export const STUDIO_BETA = ["mateuszrachwalski@interia.eu", "fotografiapatrycja.k@gmail.com"];
// Dostęp do Studio: administrator, testerzy z listy albo fotograf z darmowym miejscem w becie (app_metadata.studio)
type StudioUser = { email?: string | null; app_metadata?: Record<string, unknown> | null } | null | undefined;
// Angielska wersja Studio gotowa do pokazywania (pasek „Nowość” i strona /en/studio dla kont EN)
export const STUDIO_EN_READY = false;

export function studioAllowed(u: StudioUser) {
  const email = u?.email ?? null;
  return isAdminEmail(email) || Boolean(email && STUDIO_BETA.includes(email.toLowerCase())) || u?.app_metadata?.studio === "beta";
}

export type Seller = { name: string; address: string; nip: string; email: string; phone: string };
// Dysk fotografa (wpisywany ręcznie) – pojemność i wolne miejsce w GB
export type Disk = { id: string; name: string; totalGb: number; freeGb: number; updatedAt: string };
// Osoba z ekipy fotografa (bez konta w Lenslie)
export type TeamMember = { id: string; name: string; role: string; phone?: string; email?: string; rate?: string };

// Własny szablon umowy fotografa (tekst z polami {{...}})
export type ContractTemplate = { id: string; name: string; body: string; updatedAt: string; service?: Service };
export type StudioSettings = {
  seller: Seller;
  disks?: Disk[];
  templates?: ContractTemplate[];
  dayLimit?: number; // ile zleceń fotograf przyjmuje jednego dnia (ostrzeżenie w kalendarzu)
  calToken?: string; // tajny link do kalendarza w telefonie
  team?: TeamMember[]; // ekipa: drugi fotograf, operator, asystent…
  invoices?: import("./studio-invoices").InvoiceSettings; // faktury i KSeF
  cur?: StudioCur; // waluta kwot w Studio (domyślnie PLN)
};

export type ContractStatus = "draft" | "sent" | "signed";
export type Payment = { amount: number; at: string; note?: string };

export type StudioClient = {
  id: string;
  uid: string;
  createdAt: string;
  updatedAt: string;
  // zawsze najpierw kobieta, potem mężczyzna
  nameA: string;
  nameB: string;
  email: string;
  phone: string;
  kind: string; // np. „Reportaż ślubny” (składany z rodzaju uroczystości i usługi)
  occasion?: string; // rodzaj uroczystości, np. „Ślub”
  service?: Service; // zdjęcia, film albo film i zdjęcia
  date: string; // RRRR-MM-DD
  place: string;
  hours: string; // zakres zdjęć
  price: number;
  deposit: number;
  balanceDue: string; // termin dopłaty
  delivery: string; // termin oddania zdjęć
  gallery: string; // forma przekazania zdjęć
  extras: string; // dodatkowe ustalenia (trafiają do umowy)
  notes: string; // prywatne notatki fotografa (nie trafiają do umowy)
  body: string; // treść umowy (z szablonu, fotograf może ją poprawić)
  bodyEdited?: boolean;
  status: ContractStatus;
  token?: string;
  sentAt?: string;
  signed?: {
    at: string;
    name: string;
    ip: string;
    ua: string;
    hash: string; // SHA-256 treści umowy w chwili podpisu
    signature: string; // podpis palcem (PNG jako data URL)
    portfolio: boolean; // zgoda na pokazanie zdjęć w portfolio
  };
  payments: Payment[];
  galleryId?: string;
  galleryMailedAt?: string; // kiedy wysłano parze link do galerii
  time?: string; // godzina rozpoczęcia (GG:MM)
  survey?: Survey; // ankieta pary (portal pary)
  tasks?: { id: string; text: string; done: boolean; due?: string }[]; // lista zadań przy zleceniu
  crew?: { memberId: string; role?: string; notifiedAt?: string }[]; // przypisana ekipa
  templateId?: string; // własny szablon umowy (puste = szablon Lenslie)
  disk?: string; // na którym dysku czekają materiały
  deliveredAt?: string; // kiedy zlecenie zostało wydane parze
  // klient dodany z umową podpisaną wcześniej poza Lenslie (np. na papierze)
  external?: { signedOn: string; file?: string; fileName?: string };
  lang?: StudioLang; // język umowy, portalu i maili do pary (domyślnie polski)
  cur?: StudioCur; // waluta kwot tego zlecenia (domyślnie PLN)
};

const clientKey = (uid: string, id: string) => `studio/${uid}/clients/${id}.json`;
const tokenKey = (token: string) => `studio/tokens/${token}.json`;
export { SERVICES, OCCASIONS, kindFor, mediaOf, galleryDefault, occasionFromKind, emptySurvey, surveyProgress, money, dateLabel, type Service, type Survey, type SurveyAnswers, type StudioLang, type StudioCur } from "./studio-kinds";
import { mediaOf, emptySurvey, money, dateLabel, type Service, type Survey, type StudioLang, type StudioCur } from "./studio-kinds";

export const fileKey = (uid: string, id: string) => `studio/${uid}/files/${id}.pdf`;
const settingsKey = (uid: string) => `profiles/${uid}/studio.json`;

async function getJson<T>(key: string): Promise<T | null> {
  try {
    const res = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    const text = await res.Body?.transformToString();
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}
const putJson = (key: string, v: unknown) =>
  r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: JSON.stringify(v), ContentType: "application/json" }));

export const getClient = (uid: string, id: string) => getJson<StudioClient>(clientKey(uid, id));
// Szybka lista: jeden plik z lekkimi wersjami klientów (bez treści umowy, podpisu, ankiety) – zamiast czytać każdego osobno
const indexKey = (uid: string) => `studio/${uid}/index.json`;
const slim = (c: StudioClient): StudioClient => ({ ...c, body: "", signed: undefined, survey: undefined, notes: "", extras: "" });
async function updateIndex(uid: string, fn: (list: StudioClient[]) => StudioClient[]) {
  const cur = await getJson<StudioClient[]>(indexKey(uid));
  if (!cur) return; // indeks zbuduje się sam przy następnym odczycie listy
  await putJson(indexKey(uid), fn(cur));
}
export async function saveClient(c: StudioClient) {
  const next = { ...c, updatedAt: new Date().toISOString() };
  await putJson(clientKey(c.uid, c.id), next);
  await updateIndex(c.uid, (l) => [...l.filter((x) => x.id !== c.id), slim(next)]).catch(() => undefined);
}

export async function deleteClient(c: StudioClient) {
  await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: clientKey(c.uid, c.id) }));
  await updateIndex(c.uid, (l) => l.filter((x) => x.id !== c.id)).catch(() => undefined);
  if (c.token) await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: tokenKey(c.token) })).catch(() => undefined);
  if (c.external?.file) await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: c.external.file })).catch(() => undefined);
}

// Lekka lista klientów do stron Studio (jeden odczyt); pełne dane klienta – getClient
export async function listClientSummaries(uid: string): Promise<StudioClient[]> {
  const idx = await getJson<StudioClient[]>(indexKey(uid));
  if (idx) return sortClients(idx);
  const full = await listClients(uid);
  await putJson(indexKey(uid), full.map(slim)).catch(() => undefined);
  return full.map(slim);
}

function sortClients(list: StudioClient[]) {
  const today = new Date().toISOString().slice(0, 10);
  return [...list].sort((a, b) => {
    const pa = a.date && a.date < today ? 1 : 0;
    const pb = b.date && b.date < today ? 1 : 0;
    if (pa !== pb) return pa - pb;
    return pa ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
  });
}

export async function listClients(uid: string): Promise<StudioClient[]> {
  const objs = await listObjects(`studio/${uid}/clients/`).catch(() => []);
  const list = (await Promise.all(objs.map((o) => getJson<StudioClient>(o.key)))).filter((c): c is StudioClient => Boolean(c));
  // najbliższe wydarzenia na górze, minione na dole
  const today = new Date().toISOString().slice(0, 10);
  return list.sort((a, b) => {
    const pa = a.date && a.date < today ? 1 : 0;
    const pb = b.date && b.date < today ? 1 : 0;
    if (pa !== pb) return pa - pb;
    return pa ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
  });
}

export async function ensureToken(c: StudioClient) {
  if (!c.token) c.token = randomBytes(18).toString("base64url");
  await putJson(tokenKey(c.token), { uid: c.uid, id: c.id });
  return c.token;
}

export async function clientByToken(token: string): Promise<StudioClient | null> {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const ref = await getJson<{ uid: string; id: string }>(tokenKey(token));
  if (!ref) return null;
  const c = await getClient(ref.uid, ref.id);
  return c && c.token === token ? c : null;
}

export const getSettings = (uid: string) => getJson<StudioSettings>(settingsKey(uid));
export const saveSettings = (uid: string, s: StudioSettings) => putJson(settingsKey(uid), s);

export const newClientId = () => `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
export const contractHash = (body: string) => createHash("sha256").update(body, "utf8").digest("hex");
export const paidTotal = (c: Pick<StudioClient, "payments">) => Math.round(c.payments.reduce((s, p) => s + p.amount, 0) * 100) / 100;
export const coupleName = (c: Pick<StudioClient, "nameA" | "nameB">, lang: StudioLang = "pl") => {
  const first = (n: string) => n.trim().split(/\s+/)[0] ?? "";
  return [first(c.nameA), first(c.nameB)].filter(Boolean).join(" & ") || (lang === "en" ? "New client" : "Nowy klient");
};

// Kwota w walucie Studio (bez podanej waluty – złotówki, jak dotąd)
export const zl = (n: number, cur?: StudioCur) => money(n, cur ?? "PLN");
export function plDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "…";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export type ContractFields = Pick<
  StudioClient,
  "nameA" | "nameB" | "kind" | "service" | "date" | "time" | "place" | "hours" | "price" | "deposit" | "balanceDue" | "delivery" | "gallery" | "extras"
>;

// Szablon umowy. To wzór – fotograf powinien go sprawdzić (najlepiej z prawnikiem) i może poprawić przed wysyłką.
export function renderContract(c: ContractFields & { email?: string; phone?: string; lang?: StudioLang; cur?: StudioCur }, seller: Seller, today = new Date(), template?: ContractTemplate | null) {
  if (template?.body?.trim()) return fillTemplate(template.body, c, seller, today);
  if (c.lang === "en") return renderContractEn(c, seller, today);
  const s = (v: string, fallback = "…") => (v && v.trim() ? v.trim() : fallback);
  const left = Math.max(0, Math.round((c.price - c.deposit) * 100) / 100);
  const signedOn = today.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" });
  const sellerLine = [s(seller.name), seller.address?.trim(), seller.nip?.trim() && `NIP ${seller.nip.trim()}`].filter(Boolean).join(", ");
  const kind = s(c.kind, "reportaż ślubny");
  const extras = c.extras?.trim();
  // słowa zależne od usługi: zdjęcia, film albo jedno i drugie
  const m = mediaOf(c);
  const W = {
    zdjecia: { z: "zdjęć", ze: "ze zdjęć", Z: "Zdjęcia zostaną przekazane", je: "je", work: "selekcję i obróbkę zdjęć", get: "zdjęcia", port: "wybrane zdjęcia", scope: "Zakres zdjęć", g: "zdjęć" },
    film: { z: "filmu", ze: "z filmu", Z: "Film zostanie przekazany", je: "go", work: "montaż filmu", get: "film", port: "fragmenty filmu", scope: "Zakres nagrania", g: "filmu" },
    oba: { z: "zdjęć i filmu", ze: "ze zdjęć i filmu", Z: "Zdjęcia i film zostaną przekazane", je: "je", work: "selekcję i obróbkę zdjęć oraz montaż filmu", get: "zdjęcia i film", port: "wybrane zdjęcia i fragmenty filmu", scope: "Zakres realizacji", g: "zdjęć i filmu" },
  }[m];
  const parts = [
    `UMOWA O WYKONANIE USŁUGI: ${kind.toUpperCase()}`,
    `zawarta ${signedOn} r. pomiędzy:`,
    `${sellerLine} – zwanym dalej „Fotografem”,\na\n${s(c.nameA)} oraz ${s(c.nameB)} – zwanymi dalej „Parą”.`,
    `§ 1. Przedmiot umowy\n1. Fotograf wykona usługę: ${kind === "Film + Zdjęcia" ? "film i reportaż zdjęciowy" : kind.charAt(0).toLowerCase() + kind.slice(1)} w dniu ${plDate(c.date)} w miejscowości ${s(c.place)}.\n2. ${W.scope}: ${s(c.hours, "od przygotowań do zakończenia ustalonej części przyjęcia")}.`,
    `§ 2. Wynagrodzenie i zadatek\n1. Wynagrodzenie za wykonanie umowy wynosi ${zl(c.price)}.\n2. Przy podpisaniu umowy Para wpłaca zadatek w wysokości ${zl(c.deposit)}, który zalicza się na poczet wynagrodzenia. Do zadatku stosuje się art. 394 Kodeksu cywilnego.\n3. Pozostała kwota ${zl(left)} płatna jest ${s(c.balanceDue, "do 7 dni po wykonaniu usługi")}.\n4. Termin uważa się za zarezerwowany dla Pary od dnia wpłaty zadatku.`,
    `§ 3. Przekazanie ${W.z}\n1. Fotograf wykona ${W.work} zgodnie ze swoim stylem i przekaże ${W.je} Parze ${s(c.delivery, "w terminie do 60 dni od dnia wydarzenia")}.\n2. ${W.Z} w formie: ${s(c.gallery, `prywatna galeria online Lenslie z możliwością pobrania ${W.g} w pełnej rozdzielczości`)}.\n3. Para powinna pobrać i zabezpieczyć ${W.get} w czasie dostępności galerii.`,
    `§ 4. Prawa autorskie i wizerunek\n1. Autorskie prawa majątkowe do ${W.z} przysługują Fotografowi.\n2. Para może korzystać ${W.ze} do własnego użytku prywatnego, w tym publikować je w mediach społecznościowych, w miarę możliwości z oznaczeniem Fotografa. Wykorzystanie komercyjne wymaga odrębnej zgody.\n3. Fotograf może pokazać ${W.port} w swoim portfolio i mediach społecznościowych tylko wtedy, gdy Para wyrazi na to zgodę przy podpisaniu umowy.`,
    `§ 5. Niewykonanie umowy\n1. W razie choroby lub innej ważnej przyczyny uniemożliwiającej wykonanie umowy Fotograf niezwłocznie zawiadomi Parę i w miarę możliwości zaproponuje zastępstwo innego fotografa o podobnym stylu. Jeśli Para nie przyjmie zastępstwa, Fotograf zwróci wszystkie otrzymane kwoty.\n2. W razie rezygnacji Pary z umowy zadatek pozostaje u Fotografa, zgodnie z art. 394 Kodeksu cywilnego.`,
    ...(extras ? [`§ 6. Dodatkowe ustalenia\n${extras}`] : []),
    `§ ${extras ? 7 : 6}. Postanowienia końcowe\n1. Dane osobowe Pary Fotograf przetwarza w celu wykonania umowy (art. 6 ust. 1 lit. b RODO).\n2. W sprawach nieuregulowanych stosuje się przepisy Kodeksu cywilnego oraz ustawy o prawie autorskim i prawach pokrewnych.\n3. Umowa zostaje zawarta w formie dokumentowej: Fotograf akceptuje jej treść, wysyłając ją Parze, a Para – podpisując ją w serwisie Lenslie. Każda ze stron otrzymuje jej kopię.`,
  ];
  return parts.join("\n\n");
}

// Angielski wzór umowy (ogólny, bez odwołań do polskiego prawa – fotograf może go zastąpić własnym)
function renderContractEn(c: ContractFields & { cur?: StudioCur }, seller: Seller, today: Date) {
  const s = (v: string, fallback = "…") => (v && v.trim() ? v.trim() : fallback);
  const m$ = (n: number) => money(n, c.cur ?? "PLN");
  const left = Math.max(0, Math.round((c.price - c.deposit) * 100) / 100);
  const signedOn = today.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" });
  const sellerLine = [s(seller.name), seller.address?.trim(), seller.nip?.trim() && `Tax ID ${seller.nip.trim()}`].filter(Boolean).join(", ");
  const kind = s(c.kind, "Wedding photography");
  const extras = c.extras?.trim();
  const m = mediaOf(c);
  const W = {
    zdjecia: { what: "the photos", work: "cull and edit the photos", scope: "Photo coverage", port: "selected photos" },
    film: { what: "the video", work: "edit the video", scope: "Video coverage", port: "excerpts from the video" },
    oba: { what: "the photos and video", work: "cull and edit the photos and edit the video", scope: "Coverage", port: "selected photos and video excerpts" },
  }[m];
  const n = (k: number) => `${k}.`;
  const parts = [
    `CONTRACT FOR SERVICES: ${kind.toUpperCase()}`,
    `made on ${signedOn} between:`,
    `${sellerLine} – the “Photographer”,\nand\n${s(c.nameA)} and ${s(c.nameB)} – the “Clients”.`,
    `${n(1)} Services\n1. The Photographer will provide the following service: ${kind.charAt(0).toLowerCase() + kind.slice(1)} on ${dateLabel(c.date, "en")} in ${s(c.place)}.\n2. ${W.scope}: ${s(c.hours, "from the preparations until the end of the agreed part of the reception")}.`,
    `${n(2)} Fee and deposit\n1. The total fee is ${m$(c.price)}.\n2. On signing, the Clients pay a non-refundable booking deposit of ${m$(c.deposit)}, which counts towards the total fee.\n3. The remaining balance of ${m$(left)} is due ${s(c.balanceDue, "within 7 days after the event")}.\n4. The date is reserved for the Clients once the deposit has been received.`,
    `${n(3)} Delivery\n1. The Photographer will ${W.work} in their own style and deliver ${W.what} to the Clients ${s(c.delivery, "within 60 days of the event")}.\n2. Delivery method: ${s(c.gallery, galleryDefaultEn(m))}.\n3. The Clients should download and back up ${W.what} while the gallery is available.`,
    `${n(4)} Copyright and use of images\n1. The Photographer retains copyright in ${W.what}.\n2. The Clients may use ${W.what} for personal, non-commercial purposes, including sharing them on social media, crediting the Photographer where possible. Commercial use requires separate written permission.\n3. The Photographer may show ${W.port} in their portfolio and on social media only if the Clients give their consent when signing this contract.`,
    `${n(5)} Cancellation and inability to perform\n1. If illness or another serious reason prevents the Photographer from performing this contract, the Photographer will notify the Clients without delay and, where possible, propose a replacement photographer of a similar style. If the Clients do not accept the replacement, the Photographer will refund all amounts received.\n2. If the Clients cancel this contract, the deposit is not refunded.`,
    ...(extras ? [`${n(6)} Additional terms\n${extras}`] : []),
    `${n(extras ? 7 : 6)} Final provisions\n1. The Photographer processes the Clients' personal data only to perform this contract.\n2. This contract is made electronically: the Photographer accepts its terms by sending it to the Clients, and the Clients by signing it on Lenslie. Each party receives a copy.`,
  ];
  // numeracja jak w angielskich umowach: „2. Fee and deposit” → punkty 2.1, 2.2…
  return parts.map((part) => {
    const h = /^(\d+)\. /.exec(part);
    return h ? part.replace(/\n(\d+)\. /g, (_x, k: string) => `\n${h[1]}.${k} `) : part;
  }).join("\n\n");
}
const galleryDefaultEn = (m: Service) => `a private Lenslie online gallery for 12 months, with the ${m === "film" ? "video" : m === "oba" ? "photos and video" : "photos"} available to download in full resolution`;

// termin oddania z pola „delivery” (np. „w terminie do 60 dni od ślubu”) – liczba dni od wydarzenia
export function deliveryDays(c: Pick<StudioClient, "delivery">) {
  const m = /(\d{1,3})\s*(dni|days?)/i.exec(c.delivery || "");
  const w = /(\d{1,2})\s*(tygodni|weeks?)/i.exec(c.delivery || "");
  const mo = /(\d{1,2})\s*(miesi|months?)/i.exec(c.delivery || "");
  return m ? Number(m[1]) : w ? Number(w[1]) * 7 : mo ? Number(mo[1]) * 30 : 60;
}

// Własna umowa fotografa: podstawienie pól {{...}} danymi klienta
export function fillTemplate(body: string, c: ContractFields & { email?: string; phone?: string; lang?: StudioLang; cur?: StudioCur }, seller: Seller, today = new Date()) {
  const s = (v: string | undefined, fallback = "…") => (v && v.trim() ? v.trim() : fallback);
  const en = c.lang === "en";
  const m$ = (n: number) => money(n, c.cur ?? "PLN");
  const left = Math.max(0, Math.round((c.price - c.deposit) * 100) / 100);
  const v: Record<string, string> = {
    osoba_1: s(c.nameA),
    osoba_2: s(c.nameB),
    usluga: s(c.kind),
    data: dateLabel(c.date, en ? "en" : "pl"),
    godzina: s(c.time),
    miejsce: s(c.place),
    zakres: s(c.hours),
    cena: m$(c.price),
    zadatek: m$(c.deposit),
    doplata: m$(left),
    termin_doplaty: s(c.balanceDue),
    termin_oddania: s(c.delivery),
    forma_przekazania: s(c.gallery),
    dodatkowe: s(c.extras, en ? "none" : "brak"),
    fotograf: [s(seller.name), seller.address?.trim(), seller.nip?.trim() && `${en ? "Tax ID" : "NIP"} ${seller.nip.trim()}`].filter(Boolean).join(", "),
    data_zawarcia: today.toLocaleDateString(en ? "en-GB" : "pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" }),
    email_pary: s(c.email),
    telefon_pary: s(c.phone),
  };
  const filled = body.replace(/\{\{\s*([a-z_0-9]+)\s*\}\}/gi, (all, k: string) => v[k.toLowerCase()] ?? all).trim();
  return `${filled}\n\n—\n${en ? "This contract is made electronically: the Photographer accepts its terms by sending it to the Clients, and the Clients by signing it on Lenslie. Each party receives a copy." : "Umowa zawarta w formie dokumentowej: Fotograf akceptuje jej treść, wysyłając ją Parze, a Para – podpisując ją w serwisie Lenslie. Każda ze stron otrzymuje jej kopię."}`;
}

// Wyciąga tekst z pliku .docx (to archiwum ZIP z word/document.xml) – bez dodatkowych bibliotek
export function docxToText(buf: Buffer): string {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error("To nie jest plik .docx.");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28);
    const elen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    if (name === "word/document.xml") {
      const lnlen = buf.readUInt16LE(local + 26);
      const lelen = buf.readUInt16LE(local + 28);
      const start = local + 30 + lnlen + lelen;
      const data = buf.subarray(start, start + csize);
      const xml = (method === 8 ? inflateRawSync(data) : data).toString("utf8");
      return xml
        .replace(/<w:tab\/>/g, "\t")
        .replace(/<w:br[^>]*\/>/g, "\n")
        .replace(/<\/w:p>/g, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }
    p += 46 + nlen + elen + clen;
  }
  throw new Error("Nie znalazłem treści w tym pliku .docx.");
}

// Tajny link do kalendarza zleceń (subskrypcja w telefonie)
const calKey = (token: string) => `studio/caltokens/${token}.json`;
export async function linkCalToken(uid: string, token: string, old?: string) {
  if (old && old !== token) await r2.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: calKey(old) })).catch(() => undefined);
  await putJson(calKey(token), { uid });
}
export const uidByCalToken = async (token: string) => (await getJson<{ uid: string }>(calKey(token)))?.uid ?? null;

// zlecenia pogrupowane wg dnia – do ostrzeżeń o kilku zleceniach jednego dnia
export function dayJobsOf(clients: StudioClient[]) {
  const out: Record<string, { id: string; name: string; time?: string }[]> = {};
  for (const c of clients) if (c.date) (out[c.date] ??= []).push({ id: c.id, name: coupleName(c), time: c.time });
  for (const k of Object.keys(out)) out[k].sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));
  return out;
}

// Mail do pary z prośbą o wypełnienie ankiety (ręcznie z Studio albo przypomnienie przed uroczystością)
export async function mailSurvey(c: StudioClient, token: string, uid: string, fallbackEmail?: string, reminder = false) {
  const { sendEmail, emailLayout, siteUrl } = await import("@/lib/email");
  const { getUserBrand } = await import("@/lib/profiles");
  const settings = await getSettings(uid);
  const brand = await getUserBrand(uid).catch(() => null);
  const en = c.lang === "en";
  const from = brand?.studioName || settings?.seller?.name || (en ? "Your photographer" : "Twój fotograf");
  if (en)
    return sendEmail({
      to: c.email,
      subject: reminder ? `Reminder: questionnaire before ${dateLabel(c.date, "en")} – ${from}` : `A few questions before your day – ${from}`,
      fromName: `${from} via Lenslie`,
      replyTo: settings?.seller?.email || fallbackEmail,
      html: emailLayout(
        reminder ? "Your day is coming up" : "A few questions before your day",
        [
          `Hi ${coupleName(c, "en")},`,
          `${from} would like you to fill in a short questionnaire: the timeline for the day, addresses, contacts on the day and a list of group photos. That way nothing gets missed.`,
          "The questionnaire saves as you go – you can come back to it any time. The same link also has your contract and payments.",
        ],
        { label: "Fill in the questionnaire", url: `${siteUrl()}/umowa/${token}#ankieta` },
        "en",
      ),
    }).catch(() => false);
  return sendEmail({
    to: c.email,
    subject: reminder ? `Przypomnienie: ankieta przed ${plDate(c.date)} – ${from}` : `Ankieta przed Waszym dniem – ${from}`,
    fromName: `${from} przez Lenslie`,
    replyTo: settings?.seller?.email || fallbackEmail,
    html: emailLayout(
      reminder ? "Wasz dzień już niedługo" : "Kilka pytań przed Waszym dniem",
      [
        `Dzień dobry ${coupleName(c)},`,
        `${from} prosi o wypełnienie krótkiej ankiety: harmonogram dnia, adresy, kontakty na ten dzień i lista zdjęć grupowych. Dzięki temu nic nie umknie.`,
        "Ankieta zapisuje się sama – możecie wracać do niej kilka razy. Pod tym samym linkiem znajdziecie też umowę i płatności.",
      ],
      { label: "Wypełnij ankietę", url: `${siteUrl()}/umowa/${token}#ankieta` },
    ),
  }).catch(() => false);
}

// Codziennie: pary, którym zostało ≤30 dni do uroczystości, a ankieta nie jest wysłana – jedno przypomnienie
export async function studioReminders(dry = false) {
  const objs = await listObjects("studio/").catch(() => []);
  const keys = objs.map((o) => o.key).filter((k) => /^studio\/[^/]+\/clients\/[^/]+\.json$/.test(k));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
  const limit = new Date(Date.parse(today) + 30 * 86400000).toISOString().slice(0, 10);
  let sent = 0;
  for (const k of keys) {
    const c = await getJson<StudioClient>(k);
    if (!c || c.status !== "signed" || !c.token || !c.email || !c.date) continue;
    if (c.date < today || c.date > limit) continue;
    if (c.survey?.doneAt || c.survey?.remindedAt) continue;
    if (!dry) {
      const ok = await mailSurvey(c, c.token, c.uid, undefined, true);
      if (ok) {
        c.survey = { answers: c.survey?.answers ?? emptySurvey(c.occasion, c.lang), updatedAt: c.survey?.updatedAt ?? new Date().toISOString(), remindedAt: new Date().toISOString() };
        await saveClient(c);
      }
    }
    sent++;
  }
  return sent;
}

// wspólne odczyty/zapisy JSON w R2 dla modułów Studio (bony)
export const readJson = getJson;
export const writeJson = putJson;

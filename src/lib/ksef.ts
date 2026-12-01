import { createCipheriv, createDecipheriv, createHash, publicEncrypt, randomBytes, constants, X509Certificate, type KeyObject } from "crypto";

// Połączenie z KSeF 2.0 (token KSeF fotografa) – wysyłka faktury FA(3) w sesji interaktywnej.
export type KsefEnv = "prod" | "test" | "demo";
const API: Record<KsefEnv, string> = { prod: "https://api.ksef.mf.gov.pl/v2", test: "https://api-test.ksef.mf.gov.pl/v2", demo: "https://api-demo.ksef.mf.gov.pl/v2" };
const QR: Record<KsefEnv, string> = { prod: "https://qr.ksef.mf.gov.pl", test: "https://qr-test.ksef.mf.gov.pl", demo: "https://qr-demo.ksef.mf.gov.pl" };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call<T>(env: KsefEnv, path: string, opts: { method?: string; token?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${API[env]}/${path}`, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers: { Accept: "application/json", ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}), ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  if (!res.ok) {
    let msg = text.slice(0, 400);
    try {
      const j = JSON.parse(text);
      const ex = j?.exception?.exceptionDetailList?.[0] ?? j?.exceptionDetailList?.[0];
      msg = ex ? `${ex.exceptionDescription ?? ""} ${(ex.details ?? []).join(" ")}`.trim() : (j?.title ?? j?.detail ?? msg);
    } catch {
      /* zostaje tekst */
    }
    throw new Error(`KSeF ${res.status}: ${msg}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

type Cert = { certificate: string; usage: string[]; publicKeyId?: string; validFrom?: string; validTo?: string };
async function certFor(env: KsefEnv, usage: "KsefTokenEncryption" | "SymmetricKeyEncryption") {
  const list = await call<Cert[]>(env, "security/public-key-certificates");
  const now = Date.now();
  const ok = list.filter((c) => c.usage?.includes(usage));
  const valid = ok.filter((c) => (!c.validFrom || Date.parse(c.validFrom) <= now) && (!c.validTo || Date.parse(c.validTo) > now));
  const pick = (valid.length ? valid : ok).sort((a, b) => Date.parse(b.validFrom ?? "0") - Date.parse(a.validFrom ?? "0"))[0];
  if (!pick) throw new Error("KSeF nie zwrócił klucza publicznego.");
  const pem = `-----BEGIN CERTIFICATE-----\n${pick.certificate.match(/.{1,64}/g)!.join("\n")}\n-----END CERTIFICATE-----\n`;
  return { key: new X509Certificate(pem).publicKey, publicKeyId: pick.publicKeyId };
}
const oaep = (key: KeyObject, data: Buffer) => publicEncrypt({ key, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, data);

// Logowanie tokenem KSeF → token dostępu
export async function ksefLogin(env: KsefEnv, nip: string, ksefToken: string) {
  const ch = await call<{ challenge: string; timestamp: string; timestampMs?: number }>(env, "auth/challenge", { body: {} });
  const ms = ch.timestampMs ?? Date.parse(ch.timestamp);
  const cert = await certFor(env, "KsefTokenEncryption");
  const encryptedToken = oaep(cert.key, Buffer.from(`${ksefToken}|${ms}`, "utf8")).toString("base64");
  const init = await call<{ referenceNumber: string; authenticationToken: { token: string } | string }>(env, "auth/ksef-token", {
    body: { challenge: ch.challenge, contextIdentifier: { type: "Nip", value: nip }, encryptedToken, ...(cert.publicKeyId ? { publicKeyId: cert.publicKeyId } : {}) },
  });
  const authToken = typeof init.authenticationToken === "string" ? init.authenticationToken : init.authenticationToken.token;
  for (let i = 0; i < 20; i++) {
    const st = await call<{ status: { code: number; description?: string; details?: string[] } }>(env, `auth/${init.referenceNumber}`, { token: authToken });
    if (st.status.code === 200) break;
    if (st.status.code >= 400) throw new Error(`Logowanie do KSeF nieudane: ${st.status.description ?? st.status.code} ${(st.status.details ?? []).join(" ")}`.trim());
    await sleep(800);
    if (i === 19) throw new Error("KSeF długo odpowiada przy logowaniu. Spróbuj za chwilę.");
  }
  const tok = await call<{ accessToken: { token: string } | string }>(env, "auth/token/redeem", { method: "POST", token: authToken });
  return typeof tok.accessToken === "string" ? tok.accessToken : tok.accessToken.token;
}

export const sha256b64 = (b: Buffer) => createHash("sha256").update(b).digest("base64");
export const qrUrl = (env: KsefEnv, nip: string, issueDate: string, xml: string) => {
  const [y, m, d] = issueDate.split("-");
  const hash = createHash("sha256").update(Buffer.from(xml, "utf8")).digest("base64url");
  return `${QR[env]}/invoice/${nip}/${d}-${m}-${y}/${hash}`;
};

// Wysłanie jednej faktury: sesja → faktura → zamknięcie → numer KSeF (jeśli zdąży w kilka sekund)
export async function ksefSend(env: KsefEnv, nip: string, ksefToken: string, xml: string) {
  const access = await ksefLogin(env, nip, ksefToken);
  const cert = await certFor(env, "SymmetricKeyEncryption");
  const key = randomBytes(32);
  const iv = randomBytes(16);
  const session = await call<{ referenceNumber: string }>(env, "sessions/online", {
    token: access,
    body: {
      formCode: { systemCode: "FA (3)", schemaVersion: "1-0E", value: "FA" },
      encryption: { encryptedSymmetricKey: oaep(cert.key, key).toString("base64"), initializationVector: iv.toString("base64"), ...(cert.publicKeyId ? { publicKeyId: cert.publicKeyId } : {}) },
    },
  });
  const plain = Buffer.from(xml, "utf8");
  const c = createCipheriv("aes-256-cbc", key, iv);
  const enc = Buffer.concat([c.update(plain), c.final()]);
  const sent = await call<{ referenceNumber: string }>(env, `sessions/online/${session.referenceNumber}/invoices`, {
    token: access,
    body: { invoiceHash: sha256b64(plain), invoiceSize: plain.length, encryptedInvoiceHash: sha256b64(enc), encryptedInvoiceSize: enc.length, encryptedInvoiceContent: enc.toString("base64") },
  });
  const res = await ksefInvoiceStatus(env, access, session.referenceNumber, sent.referenceNumber, 12);
  await call(env, `sessions/online/${session.referenceNumber}/close`, { method: "POST", token: access }).catch(() => undefined);
  return { sessionRef: session.referenceNumber, invoiceRef: sent.referenceNumber, ...res };
}

export type KsefStatus = { state: "accepted" | "pending" | "rejected"; ksefNumber?: string; error?: string };
export async function ksefInvoiceStatus(env: KsefEnv, access: string, sessionRef: string, invoiceRef: string, tries = 1): Promise<KsefStatus> {
  for (let i = 0; i < tries; i++) {
    const st = await call<{ ksefNumber?: string; status: { code: number; description?: string; details?: string[] } }>(env, `sessions/${sessionRef}/invoices/${invoiceRef}`, { token: access }).catch(() => null);
    if (st?.status?.code === 200 && st.ksefNumber) return { state: "accepted", ksefNumber: st.ksefNumber };
    if (st && st.status.code >= 400) return { state: "rejected", error: `${st.status.description ?? ""} ${(st.status.details ?? []).join(" ")}`.trim() };
    if (i < tries - 1) await sleep(1500);
  }
  return { state: "pending" };
}

// Token KSeF fotografa trzymamy zaszyfrowany (AES-256-GCM, klucz z sekretu serwera)
const secretKey = () => createHash("sha256").update(`lenslie-ksef|${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`).digest();
export function sealSecret(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secretKey(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
export function openSecret(sealed: string) {
  const [iv, tag, enc] = sealed.split(".").map((x) => Buffer.from(x, "base64"));
  const d = createDecipheriv("aes-256-gcm", secretKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

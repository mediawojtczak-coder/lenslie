import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { readJson, writeJson } from "@/lib/studio";
import { sealSecret, openSecret } from "@/lib/ksef";

// Zamek Studio: PIN (min. 4 cyfry) albo Google Authenticator (TOTP). Odblokowanie na 12 godzin w tej przeglądarce.
export type StudioLock = {
  type?: "pin" | "totp";
  pinHash?: string; // scrypt: sól.hash
  totp?: string; // zaszyfrowany sekret base32
  pendingTotp?: string; // sekret w trakcie konfiguracji
  fails?: number;
  blockedUntil?: string;
  reset?: { token: string; until: string };
};

const key = (uid: string) => `profiles/${uid}/studio-lock.json`;
export const getLock = async (uid: string) => (await readJson<StudioLock>(key(uid))) ?? {};
export const saveLock = (uid: string, l: StudioLock) => writeJson(key(uid), l);

const COOKIE = "studio_unlock";
const HOURS = 12;
const secret = () => createHmac("sha256", `lenslie-studio-lock|${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`).digest();
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export function hashPin(pin: string) {
  const salt = randomBytes(16).toString("base64url");
  return `${salt}.${scryptSync(pin, salt, 32).toString("base64url")}`;
}
export function checkPin(pin: string, stored: string) {
  const [salt, h] = stored.split(".");
  const a = scryptSync(pin, salt, 32);
  const b = Buffer.from(h, "base64url");
  return a.length === b.length && timingSafeEqual(a, b);
}

// --- TOTP (RFC 6238, 30 s, 6 cyfr, SHA-1 – zgodne z Google Authenticator) ---
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret() {
  const bytes = randomBytes(20);
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  return bits.match(/.{1,5}/g)!.map((c) => B32[parseInt(c.padEnd(5, "0"), 2)]).join("");
}
function b32decode(s: string) {
  let bits = "";
  for (const ch of s.replace(/=+$/, "").toUpperCase()) bits += B32.indexOf(ch).toString(2).padStart(5, "0");
  return Buffer.from(bits.match(/.{8}/g)!.map((x) => parseInt(x, 2)));
}
function totpAt(secretB32: string, step: number) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", b32decode(secretB32)).update(buf).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
export function checkTotp(secretB32: string, code: string) {
  const step = Math.floor(Date.now() / 30000);
  return [-1, 0, 1].some((d) => totpAt(secretB32, step + d) === code);
}
export const sealTotp = sealSecret;
export const openTotp = openSecret;

// --- odblokowanie (ciasteczko podpisane) ---
export async function setUnlocked(uid: string) {
  const exp = Date.now() + HOURS * 3600 * 1000;
  const v = `${uid}.${exp}`;
  (await cookies()).set(COOKIE, `${v}.${sign(v)}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: HOURS * 3600 });
}
export async function clearUnlocked() {
  (await cookies()).delete(COOKIE);
}
export async function isUnlocked(uid: string) {
  const raw = (await cookies()).get(COOKIE)?.value ?? "";
  const [u, exp, sig] = raw.split(".");
  if (!u || !exp || !sig || u !== uid || Number(exp) < Date.now()) return false;
  const good = sign(`${u}.${exp}`);
  return good.length === sig.length && timingSafeEqual(Buffer.from(good), Buffer.from(sig));
}

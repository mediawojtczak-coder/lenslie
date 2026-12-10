// Skąd przyszedł nowy fotograf: ciasteczko sesyjne z pierwszej strony wizyty (middleware) → zapis przy rejestracji
export const SRC_COOKIE = "ll_src";

export type Touch = { s?: string; m?: string; c?: string; g?: 1; f?: 1; r?: string; l?: string; d?: "m" | "d"; a?: string; x?: 1 };
// x – wejście bez źródła (zapisujemy tylko stronę wejścia i aplikację), a – aplikacja z wbudowaną przeglądarką

// Aplikacja, w której otwarto link (ich przeglądarki zwykle nie przekazują, skąd ktoś przyszedł)
export function inAppName(ua: string | null): string | undefined {
  const u = ua ?? "";
  if (/Instagram/i.test(u)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(u)) return /Messenger|MESSENGER/i.test(u) ? "Messenger" : "Facebook";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(u)) return "TikTok";
  if (/WhatsApp/i.test(u)) return "WhatsApp";
  if (/LinkedInApp/i.test(u)) return "LinkedIn";
  if (/Snapchat/i.test(u)) return "Snapchat";
  if (/Pinterest/i.test(u)) return "Pinterest";
  if (/GSA\//.test(u)) return "aplikacja Google";
  if (/Gmail/i.test(u)) return "Gmail";
  return undefined;
}

// Wejście bez źródła: tylko strona wejścia i aplikacja (nie nadpisuje wcześniejszego źródła)
export function directTouch(url: URL, ua: string | null): Touch {
  return { x: 1, l: cut(url.pathname, 80), a: inAppName(ua) };
}

// Opis szczegółów do maila administratora: skąd, strona wejścia, aplikacja, urządzenie
export function touchWhere(t: Touch | null, label: string) {
  return [
    t?.r && t.r !== label && `z: ${t.r}`,
    t?.l && `wejście: ${t.l === "/" ? "strona główna" : t.l === "/en" ? "strona główna EN" : t.l}`,
    t?.a && `w aplikacji ${t.a}`,
    t?.d === "m" ? "telefon" : "komputer",
  ]
    .filter(Boolean)
    .join(", ");
}


const cut = (v: string | null | undefined, n = 60) => (v ? v.trim().slice(0, n) : undefined);

// Wizyta z reklamy / linku / innej strony; null = wejście bez źródła (nie nadpisuje poprzedniego)
export function touchFrom(url: URL, referer: string | null): Touch | null {
  const p = url.searchParams;
  let r: string | undefined;
  try {
    const h = referer ? new URL(referer).hostname.replace(/^www\./, "") : "";
    if (h && !/(^|\.)lenslie\.com$/.test(h) && !h.endsWith(".vercel.app")) r = cut(h, 80);
  } catch {}
  const t: Touch = {
    s: cut(p.get("utm_source")),
    m: cut(p.get("utm_medium")),
    c: cut(p.get("utm_campaign"), 80),
    g: p.get("gclid") || p.get("gbraid") || p.get("wbraid") ? 1 : undefined,
    f: p.get("fbclid") ? 1 : undefined,
    r,
    l: cut(url.pathname, 80),
  };
  return t.s || t.g || t.f || t.r ? t : null;
}

export function readTouch(raw: string | undefined): Touch | null {
  if (!raw) return null;
  try {
    const t = JSON.parse(decodeURIComponent(raw)) as Touch;
    return t && typeof t === "object" ? t : null;
  } catch {
    return null;
  }
}

export function sourceLabel(t: Touch | null, ref?: string | null): string {
  if (ref) return "Polecenie";
  if (!t || t.x) return t?.a ? `Bezpośrednio (link w aplikacji ${t.a})` : "Bezpośrednio";
  const s = (t.s ?? "").toLowerCase();
  const r = t.r ?? "";
  if (t.g || (s === "google" && /cpc|paid|ads/.test(t.m ?? ""))) return "Reklama Google";
  if (t.f || /facebook|instagram|fb|ig|meta/.test(s)) return /cpc|paid|ads/.test(t.m ?? "") ? "Reklama Facebook / Instagram" : "Facebook / Instagram";
  if (s) return t.s!;
  if (/(^|\.)google\./.test(r)) return "Google (wyszukiwanie)";
  if (/bing\.|duckduckgo|yahoo|ecosia/.test(r)) return "Wyszukiwarka";
  if (/facebook|instagram|fb\.|messenger/.test(r)) return "Facebook / Instagram";
  if (/chatgpt|openai|perplexity|claude\.ai|gemini/.test(r)) return "Asystent AI";
  return r || "Bezpośrednio";
}

import { NextResponse } from "next/server";
import { leadsUser } from "@/lib/leads-auth";
import { savePro, uniqueCode, geocode, isLeadEvent, isLeadService, type ProSettings } from "@/lib/leads";
import { getSettings } from "@/lib/studio";
import { getUserBrand } from "@/lib/profiles";

export const runtime = "nodejs";

// Włączenie / zmiana ustawień / wyłączenie Poleceń
export async function POST(req: Request) {
  const a = await leadsUser(false);
  if ("err" in a) return a.err;
  const { user, pro } = a;
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;

  if (b.action === "off") {
    if (pro) await savePro({ ...pro, enabled: false, updatedAt: new Date().toISOString() });
    return NextResponse.json({ ok: true });
  }

  const city = String(b.city ?? "").trim().slice(0, 60);
  if (city.length < 2) return NextResponse.json({ error: "Wpisz miasto, w którym pracujesz." }, { status: 400 });
  const km = Math.max(0, Math.min(600, Math.round(Number(b.km) || 0)));
  const events = (Array.isArray(b.events) ? b.events : []).filter(isLeadEvent);
  if (!events.length) return NextResponse.json({ error: "Zaznacz przynajmniej jeden rodzaj wydarzenia." }, { status: 400 });
  const services = (Array.isArray(b.services) ? b.services : []).filter(isLeadService);
  if (!services.length) return NextResponse.json({ error: "Zaznacz, co oferujesz (zdjęcia, film…)." }, { status: 400 });
  if (!pro?.acceptedAt && b.accept !== true) return NextResponse.json({ error: "Zaakceptuj zasady Poleceń." }, { status: 400 });

  let name = String(b.name ?? "").trim().slice(0, 80);
  if (!name) {
    const [st, brand] = await Promise.all([getSettings(user.id).catch(() => null), getUserBrand(user.id).catch(() => null)]);
    name = st?.seller?.name || brand?.studioName || (user.email ?? "Fotograf").split("@")[0];
  }
  let site = String(b.site ?? "").trim().slice(0, 200);
  if (site && !/^https?:\/\//i.test(site)) site = `https://${site}`;
  if (site && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(site)) return NextResponse.json({ error: "Sprawdź adres strony z portfolio." }, { status: 400 });

  const geo = pro && pro.city.toLowerCase() === city.toLowerCase() && pro.lat != null ? { lat: pro.lat, lon: pro.lon! } : await geocode(city);
  const next: ProSettings = {
    uid: user.id,
    enabled: true,
    name,
    city,
    lat: geo?.lat,
    lon: geo?.lon,
    km,
    events,
    services,
    notify: b.notify !== false,
    code: pro?.code ?? (await uniqueCode(name, user.id)),
    site: site || undefined,
    acceptedAt: pro?.acceptedAt ?? new Date().toISOString(),
    blocked: pro?.blocked,
    updatedAt: new Date().toISOString(),
  };
  await savePro(next);
  return NextResponse.json({ ok: true, located: Boolean(geo) });
}

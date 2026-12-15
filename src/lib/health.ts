import { alarm } from "@/lib/alarm";
import { pushAdmins } from "@/lib/admin-push";

// Czy działają strony, z których korzystają klienci (alarm, gdy nie) – wołane co 10 minut z crona mailingu
const CHECKS = [
  { name: "pick.lenslie.com", url: "https://pick.lenslie.com/" },
  { name: "pick.lenslie.com (serwer)", url: "https://pick.lenslie.com/api/ruch?d=1" },
];
const UA = { "user-agent": "Lenslie-zdrowie (bot)" };

export async function healthCheck() {
  const out: Record<string, number | string> = {};
  await Promise.all(
    CHECKS.map(async (c) => {
      try {
        let r = await fetch(c.url, { cache: "no-store", signal: AbortSignal.timeout(15000), headers: UA });
        if (!r.ok) { await new Promise((s) => setTimeout(s, 5000)); r = await fetch(c.url, { cache: "no-store", signal: AbortSignal.timeout(15000), headers: UA }); }
        out[c.name] = r.status;
        if (!r.ok) await alarm(c.name, "strona nie odpowiada", new Error(`HTTP ${r.status} – ${c.url}`));
      } catch (e) {
        out[c.name] = "błąd";
        await alarm(c.name, "strona nie odpowiada", new Error(`${(e as Error).message} – ${c.url}`));
      }
    }),
  );
  // błędy zgłoszone przez pick.lenslie.com w ostatnich 10 minutach → push na telefon (szczegóły przychodzą mailem z pick)
  try {
    const r = await fetch(`https://pick.lenslie.com/api/alarmy?since=${Date.now() - 10 * 60e3}`, { cache: "no-store", signal: AbortSignal.timeout(10000), headers: UA });
    const d = (await r.json()) as { alarms?: { t: number; where: string }[] };
    const where = [...new Set((d.alarms ?? []).map((a) => a.where))];
    if (where.length) await pushAdmins("⚠️ Błąd: pick.lenslie.com", `${where.join(", ")} – szczegóły w mailu`.slice(0, 180), "/admin");
    out.alarmy = where.length;
  } catch {
    /* brak odpowiedzi pick.lenslie.com zgłasza sprawdzenie strony wyżej */
  }
  return out;
}

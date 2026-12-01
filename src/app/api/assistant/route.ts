import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { getMeta, isExpired } from "@/lib/galleries";
import { getWallet } from "@/lib/wallet";
import { assistantAllowed, knowledge, SYSTEM_RULES, ASSISTANT_MODEL, AI_PACK, AI_PACK_PRICE, AI_PACK_PRICE_FOREIGN } from "@/lib/assistant";
import { aiQuota, aiCount } from "@/lib/ai-quota";

import { getLang } from "@/lib/lang-server";
import { stripeCurrency } from "@/lib/stripe";
import { foreignKnowledge, STUDIO_KNOWLEDGE } from "@/lib/assistant";
import { studioAllowed, listClientSummaries, coupleName, plDate, paidTotal, deliveryDays, getSettings } from "@/lib/studio";
import { isUnlocked } from "@/lib/studio-lock";

const langRule = (l: "pl" | "en") =>
  l === "en"
    ? "LANGUAGE: The visitor is using the ENGLISH version of Lenslie. Always reply in English, even if the knowledge above is in Polish. Translate feature names and button labels into English."
    : "JĘZYK: Fotograf korzysta z POLSKIEJ wersji Lenslie. Odpowiadaj zawsze po polsku.";

export const maxDuration = 60;

type Msg = { role: "user" | "assistant"; content: string };

// Asystent AI w panelu fotografa – odpowiada na pytania o Lenslie i o galerie zalogowanego fotografa
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  if (!assistantAllowed(user.email)) return NextResponse.json({ error: "Asystent nie jest jeszcze dostępny na tym koncie." }, { status: 403 });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ error: "Asystent nie jest jeszcze skonfigurowany (brak klucza API)." }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { messages?: Msg[] } | null;
  const messages = (body?.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-16)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") return NextResponse.json({ error: "Brak pytania." }, { status: 400 });

  // miesięczny limit pytań: 50 za darmo + dokupione pakiety
  const day = new Date().toISOString().slice(0, 10);
  const quota = await aiQuota(user.id, user.email);
  if (quota.left <= 0) {
    const foreign = await stripeCurrency(user.email).catch(() => null);
    const price = foreign ? `${(AI_PACK_PRICE_FOREIGN / 100).toFixed(0)} ${foreign.toUpperCase()}` : `${AI_PACK_PRICE / 100} zł`;
    const en = (await getLang()) === "en";
    return NextResponse.json(
      {
        error: en
          ? `You've used all ${quota.limit} questions this month. Get ${AI_PACK} more for ${price} from your account balance – or wait until the 1st of next month.`
          : `W tym miesiącu wykorzystano ${quota.limit} pytań. Dokup ${AI_PACK} kolejnych za ${price} z salda konta – albo poczekaj do 1. dnia następnego miesiąca.`,
        buy: { size: AI_PACK, price },
      },
      { status: 402 },
    );
  }

  // dane konta fotografa (tylko jego własne)
  const [{ data: galleries }, { data: profile }, wallet] = await Promise.all([
    supabase.from("galleries").select("id, title, created_at").order("created_at", { ascending: false }).limit(25),
    supabase.from("profiles").select("studio_name").eq("id", user.id).maybeSingle(),
    getWallet(user.id).catch(() => ({ balance: 0, history: [] })),
  ]);
  const list = (galleries ?? []) as { id: string; title: string; created_at: string }[];
  const rows = await Promise.all(
    list.map(async (g) => {
      const [m, sel] = await Promise.all([
        getMeta(g.id).catch(() => null),
        supabase.from("selections").select("id", { count: "exact", head: true }).eq("gallery_id", g.id),
      ]);
      const state = !m?.plan ? "nieopublikowana (szkic)" : isExpired(m) ? "wygasła" : "opublikowana";
      const parts = [
        `„${g.title}” (id: ${g.id}, utworzona ${g.created_at.slice(0, 10)})`,
        state,
        m?.plan ? `pakiet: ${m.plan}` : "",
        m?.expiresAt ? `dostęp dla klienta do ${m.expiresAt.slice(0, 10)}` : "",
        m?.passwordHash || m?.password ? "chroniona hasłem" : "bez hasła",
        m?.clientEmail ? "e-mail klienta wpisany" : "",
        m?.sale?.enabled ? `sprzedaż zdjęć włączona (w pakiecie ${m.sale.included}, dodatkowe po ${m.sale.extraPrice} zł)` : "",
        m?.downloads ? `pobieranie: ${m.downloads}` : "",
        m?.watermark?.enabled ? "znak wodny włączony" : "",
        `wybory klientów: ${sel.count ?? 0}`,
      ].filter(Boolean);
      return `- ${parts.join("; ")}`;
    }),
  );
  const studio = (profile as { studio_name: string | null } | null)?.studio_name;
  const account = `DANE KONTA FOTOGRAFA (zalogowany: ${user.email}):
- nazwa studia: ${studio || "nie ustawiona"}
- saldo konta: ${(wallet.balance / 100).toFixed(2)} zł
- dzisiejsza data: ${day}
- galerie (najnowsze ${list.length}):
${rows.join("\n") || "- brak galerii"}`;

  // Studio: wiedza dla testerów; dane klientów tylko gdy Studio jest odblokowane PIN-em na tym urządzeniu
  let studioText = "";
  if (studioAllowed(user.email)) {
    studioText = STUDIO_KNOWLEDGE;
    if (await isUnlocked(user.id)) {
      const [cl, sset] = await Promise.all([listClientSummaries(user.id).catch(() => []), getSettings(user.id).catch(() => null)]);
      const who = (id: string) => sset?.team?.find((m) => m.id === id);
      const now = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
      const line = (c: (typeof cl)[number]) => {
        const left = Math.max(0, c.price - paidTotal(c));
        const tasks = (c.tasks ?? []).filter((t) => !t.done);
        const waiting = c.date && c.date < now && !c.deliveredAt ? Math.round((Date.parse(now) - Date.parse(c.date)) / 86400000) : null;
        return `- ${coupleName(c)} (id: ${c.id}): ${c.kind}, ${c.date ? plDate(c.date) : "bez daty"}${c.time ? ` ${c.time}` : ""}${c.place ? `, ${c.place}` : ""}; umowa: ${c.external ? "podpisana poza Lenslie" : c.status === "signed" ? "podpisana" : c.status === "sent" ? "wysłana, czeka na podpis" : "szkic"}; do zapłaty: ${left} zł${waiting !== null ? `; czeka na wydanie ${waiting} dni (termin ${deliveryDays(c)} dni)` : c.deliveredAt ? "; wydane" : ""}${(c.crew ?? []).length ? `; ekipa: ${(c.crew ?? []).map((x) => { const m = who(x.memberId); return m ? `${m.name} (${x.role || m.role})` : ""; }).filter(Boolean).join(", ")}` : ""}${tasks.length ? `; otwarte zadania: ${tasks.map((t) => t.text + (t.due ? ` (do ${t.due})` : "")).slice(0, 6).join(", ")}` : ""}`;
      };
      studioText += `\nDANE STUDIO FOTOGRAFA (klienci, ${cl.length}; dziś ${now}):\n${cl.slice(0, 40).map(line).join("\n") || "- brak klientów"}\nLinki do klientów: /panel/studio/<id>.`;
    } else studioText += "\nStudio jest teraz zablokowane na tym urządzeniu – nie znasz danych klientów. Jeśli fotograf pyta o konkretnych klientów, poproś, żeby odblokował Studio PIN-em i zapytał ponownie.";
  }

  const panelCur = await stripeCurrency(user.email).catch(() => null);
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: ASSISTANT_MODEL,
      max_tokens: 900,
      system: [
        { type: "text", text: `${SYSTEM_RULES}\n\nWIEDZA O LENSLIE:\n${knowledge()}`, cache_control: { type: "ephemeral" } },
        { type: "text", text: account },
        ...(studioText ? [{ type: "text", text: studioText }] : []),
        { type: "text", text: langRule(await getLang()) },
        ...(panelCur ? [{ type: "text", text: foreignKnowledge(panelCur) }] : []),
      ],
      messages,
    }),
  }).catch(() => null);
  if (!res?.ok) {
    console.error("assistant:", res?.status, await res?.text().catch(() => ""));
    return NextResponse.json({ error: "Asystent chwilowo nie odpowiada. Spróbuj za chwilę." }, { status: 502 });
  }
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("").trim();
  await aiCount(user.id).catch(() => undefined);
  const left = quota.unlimited ? null : quota.left - 1;
  return NextResponse.json({ text: text || "Nie udało mi się odpowiedzieć – spróbuj zadać pytanie inaczej.", left });
}

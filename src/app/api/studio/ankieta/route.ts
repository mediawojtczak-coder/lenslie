import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { NextResponse } from "next/server";
import { inbox } from "@/lib/inbox";
import { clientByToken, saveClient, getSettings, coupleName, plDate, emptySurvey, dateLabel, type SurveyAnswers } from "@/lib/studio";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { getUserBrand } from "@/lib/profiles";

export const runtime = "nodejs";

const s = (v: unknown, max: number) => String(v ?? "").slice(0, max);

function clean(raw: unknown, occasion?: string, lang: "pl" | "en" = "pl"): SurveyAnswers {
  const r = (raw ?? {}) as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v.slice(0, 40) : []);
  const base = emptySurvey(occasion, lang);
  return {
    schedule: arr(r.schedule).map((x: Record<string, unknown>) => ({ time: s(x?.time, 5), what: s(x?.what, 200) })),
    places: arr(r.places).map((x: Record<string, unknown>) => ({ label: s(x?.label, 80), address: s(x?.address, 300) })),
    contacts: arr(r.contacts).map((x: Record<string, unknown>) => ({ role: s(x?.role, 80), name: s(x?.name, 120), phone: s(x?.phone, 40) })),
    groups: s(r.groups, 4000),
    special: s(r.special, 4000),
    notes: s(r.notes, 4000),
    ...(Array.isArray(r.places) ? {} : { places: base.places }),
  };
}

// Para zapisuje ankietę w portalu (zapis automatyczny) albo wysyła ją fotografowi
export async function POST(req: Request) {
  const E = errFor(await getLang());
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const c = await clientByToken(String(body.token ?? ""));
  if (!c || c.status === "draft") return NextResponse.json({ error: E("Nie znaleziono strony. Sprawdź link.") }, { status: 404 });
  const now = new Date().toISOString();
  const finish = body.done === true;
  const firstDone = finish && !c.survey?.doneAt;
  c.survey = { ...c.survey, answers: clean(body.answers, c.occasion, c.lang === "en" ? "en" : "pl"), updatedAt: now, ...(finish ? { doneAt: now } : {}) };
  await saveClient(c);
  const en = c.lang === "en";
  if (firstDone)
    await inbox(
      c.uid,
      en
        ? { kind: "survey", title: `${coupleName(c, "en")} filled in the questionnaire`, text: `${c.kind}, ${dateLabel(c.date, "en")}`, url: `/panel/studio/${c.id}` }
        : { kind: "survey", title: `${coupleName(c)} wypełnili ankietę`, text: `${c.kind}, ${plDate(c.date)}`, url: `/panel/studio/${c.id}` },
    );
  if (en && (firstDone || (finish && body.notify === true))) {
    const settings = await getSettings(c.uid);
    const brand = await getUserBrand(c.uid).catch(() => null);
    const to = settings?.seller?.email || brand?.email;
    const who = coupleName(c, "en");
    if (to)
      await sendEmail({
        to,
        subject: `📝 ${who} filled in the questionnaire`,
        html: emailLayout(
          `${who} filled in the questionnaire`,
          [`Your clients have sent their questionnaire (${c.kind.toLowerCase()}, ${dateLabel(c.date, "en")}). You'll find the timeline, addresses, contacts and group photo list on the client page.`],
          { label: "See the answers", url: `${siteUrl()}/panel/studio/${c.id}` },
          "en",
        ),
      }).catch(() => undefined);
    return NextResponse.json({ ok: true, at: now });
  }
  if (firstDone || (finish && body.notify === true)) {
    const settings = await getSettings(c.uid);
    const brand = await getUserBrand(c.uid).catch(() => null);
    const to = settings?.seller?.email || brand?.email;
    if (to)
      await sendEmail({
        to,
        subject: `📝 ${coupleName(c)} wypełnili ankietę`,
        html: emailLayout(
          `${coupleName(c)} wypełnili ankietę`,
          [`Para przesłała ankietę przed uroczystością (${c.kind.toLowerCase()}, ${plDate(c.date)}). Harmonogram, adresy, kontakty i listę zdjęć grupowych znajdziesz w karcie klienta.`],
          { label: "Zobacz odpowiedzi", url: `${siteUrl()}/panel/studio/${c.id}` },
        ),
      }).catch(() => undefined);
  }
  return NextResponse.json({ ok: true, at: now });
}

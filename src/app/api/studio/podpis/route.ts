import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { NextResponse } from "next/server";
import { inbox } from "@/lib/inbox";
import { headers } from "next/headers";
import { clientByToken, saveClient, contractHash, getSettings, coupleName, plDate, zl, dateLabel } from "@/lib/studio";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { getUserBrand } from "@/lib/profiles";

export const runtime = "nodejs";

// Para podpisuje umowę (strona /umowa/<token>): imię i nazwisko, podpis palcem, zgoda na portfolio
export async function POST(req: Request) {
  const E = errFor(await getLang());
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const c0 = await clientByToken(String(body.token ?? ""));
  if (!c0) return NextResponse.json({ error: E("Nie znaleziono umowy. Sprawdź link.") }, { status: 404 });
  const c = c0;
  const en = c.lang === "en";
  if (c.status === "signed") return NextResponse.json({ ok: true, already: true });
  if (c.status !== "sent") return NextResponse.json({ error: errFor(en ? "en" : "pl", true)("Ta umowa nie jest jeszcze gotowa do podpisu.") }, { status: 400 });

  const Ec = errFor(en ? "en" : "pl", true);
  const name = String(body.name ?? "").trim().slice(0, 120);
  const signature = String(body.signature ?? "");
  if (name.length < 3) return NextResponse.json({ error: Ec("Wpisz swoje imię i nazwisko.") }, { status: 400 });
  if (body.accept !== true) return NextResponse.json({ error: Ec("Zaznacz, że akceptujesz treść umowy.") }, { status: 400 });
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature) || signature.length < 800 || signature.length > 400_000) {
    return NextResponse.json({ error: Ec("Złóż podpis w ramce (palcem albo myszką).") }, { status: 400 });
  }
  // treść, którą para widziała, musi być tą samą, która jest zapisana (fotograf mógł ją w międzyczasie zmienić)
  if (String(body.hash ?? "") !== contractHash(c.body)) {
    return NextResponse.json({ error: Ec("Fotograf właśnie zmienił treść umowy. Odśwież stronę i przeczytaj nową wersję.") }, { status: 409 });
  }

  const h = await headers();
  c.status = "signed";
  c.signed = {
    at: new Date().toISOString(),
    name,
    ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 60),
    ua: (h.get("user-agent") ?? "").slice(0, 300),
    hash: contractHash(c.body),
    signature,
    portfolio: body.portfolio === true,
  };
  await saveClient(c);
  const settings = await getSettings(c.uid);
  const brand = await getUserBrand(c.uid).catch(() => null);
  const link = `${siteUrl()}/umowa/${c.token}`;
  if (en) {
    const fromEn = brand?.studioName || settings?.seller?.name || "Your photographer";
    const whoEn = coupleName(c, "en");
    const d = dateLabel(c.date, "en");
    await inbox(c.uid, { kind: "contract", title: `${whoEn} signed the contract`, text: `${c.kind}, ${d}`, url: `/panel/studio/${c.id}` });
    await sendEmail({
      to: c.email,
      subject: `Signed contract – ${fromEn}`,
      fromName: `${fromEn} via Lenslie`,
      replyTo: settings?.seller?.email || brand?.email || undefined,
      html: emailLayout(
        "Contract signed – thank you!",
        [
          `Your contract with ${fromEn} (${c.kind.toLowerCase()}, ${d}) has been signed by ${name}.`,
          c.deposit > 0 ? `You'll find the payment details for the ${zl(c.deposit, c.cur)} deposit at the link below.` : "",
          "The same link is your page: the contract to print, payments and a short questionnaire before your day (timeline, addresses, contacts, group photos) – fill it in whenever you have a moment.",
        ].filter(Boolean),
        { label: "Open your page", url: link },
        "en",
      ),
    }).catch(() => undefined);
    const toEn = settings?.seller?.email || brand?.email;
    if (toEn)
      await sendEmail({
        to: toEn,
        subject: `✍️ ${whoEn} signed the contract`,
        html: emailLayout(
          `${whoEn} signed the contract`,
          [
            `${name} signed the contract: ${c.kind.toLowerCase()}, ${d}${c.place ? `, ${c.place}` : ""}.`,
            `Portfolio consent: ${c.signed.portfolio ? "yes" : "no"}.`,
            c.deposit > 0 ? `When the ${zl(c.deposit, c.cur)} deposit reaches your account, mark it as paid in Studio.` : "",
          ].filter(Boolean),
          { label: "Open in Lenslie Studio", url: `${siteUrl()}/panel/studio/${c.id}` },
          "en",
        ),
      }).catch(() => undefined);
    return NextResponse.json({ ok: true });
  }
  await inbox(c.uid, { kind: "contract", title: `${coupleName(c)} podpisali umowę`, text: `${c.kind}, ${plDate(c.date)}`, url: `/panel/studio/${c.id}` });
  const from = brand?.studioName || settings?.seller?.name || "Fotograf";
  const who = coupleName(c);
  // kopia dla pary
  await sendEmail({
    to: c.email,
    subject: `Podpisana umowa – ${from}`,
    fromName: `${from} przez Lenslie`,
    replyTo: settings?.seller?.email || brand?.email || undefined,
    html: emailLayout(
      "Umowa podpisana – dziękujemy!",
      [
        `Umowa z ${from} (${c.kind.toLowerCase()}, ${plDate(c.date)}) została podpisana przez: ${name}.`,
        c.deposit > 0 ? `Dane do wpłaty zadatku ${zl(c.deposit, c.cur)} znajdziesz pod linkiem poniżej.` : "",
        "Pod tym samym linkiem jest Wasza strona: umowa do wydruku, płatności, a także krótka ankieta przed uroczystością (harmonogram, adresy, kontakty, zdjęcia grupowe) – wypełnijcie ją w wolnej chwili.",
      ].filter(Boolean),
      { label: "Otwórz Waszą stronę", url: link },
    ),
  }).catch(() => undefined);
  // powiadomienie dla fotografa
  const to = settings?.seller?.email || brand?.email;
  if (to) {
    await sendEmail({
      to,
      subject: `✍️ ${who} podpisali umowę`,
      html: emailLayout(
        `${who} podpisali umowę`,
        [
          `${name} podpisał(a) umowę: ${c.kind.toLowerCase()}, ${plDate(c.date)}${c.place ? `, ${c.place}` : ""}.`,
          `Zgoda na portfolio: ${c.signed.portfolio ? "tak" : "nie"}.`,
          c.deposit > 0 ? `Gdy zadatek ${zl(c.deposit, c.cur)} wpłynie na Twoje konto, oznacz go w Studio jako wpłacony.` : "",
        ].filter(Boolean),
        { label: "Otwórz w Lenslie Studio", url: `${siteUrl()}/panel/studio/${c.id}` },
      ),
    }).catch(() => undefined);
  }
  return NextResponse.json({ ok: true });
}

import { errFor } from "@/lib/studio-err";
import { studioLangFor } from "@/lib/studio-lang";
import { dateLabel, isStudioCur, type StudioCur, type StudioLang } from "@/lib/studio-kinds";
import { getLang } from "@/lib/lang-server";
import { isUnlocked } from "@/lib/studio-lock";
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { ownsGallery } from "@/lib/lr";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { getUserBrand } from "@/lib/profiles";
import { getMeta } from "@/lib/galleries";
import { getDomainByUser, domainActive } from "@/lib/domains";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2, BUCKET } from "@/lib/r2";
import {
  studioAllowed,
  getClient,
  saveClient,
  deleteClient,
  ensureToken,
  fileKey,
  emptySurvey,
  mailSurvey,
  linkCalToken,
  kindFor,
  OCCASIONS,
  type Service,
  getSettings,
  saveSettings,
  newClientId,
  renderContract,
  coupleName,
  zl,
  plDate,
  paidTotal,
  type StudioClient,
  type Seller,
  type StudioSettings,
} from "@/lib/studio";

export const runtime = "nodejs";

const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const money = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
};

function cleanSeller(raw: unknown, email: string): Seller {
  const r = (raw ?? {}) as Record<string, unknown>;
  return { name: str(r.name, 120), address: str(r.address, 200), nip: str(r.nip, 20), email: str(r.email, 120) || email, phone: str(r.phone, 30) };
}

// Lenslie Studio: klienci, umowy, wpłaty (tylko dla kont z dostępem do Studio)
export async function POST(req: Request) {
  const { user } = await getUser();
  // angielskie umowy i maile do par: konta EN, gdy angielskie Studio jest włączone (administrator – podgląd)
  const lang: StudioLang = await studioLangFor(user?.email);
  const E = errFor(lang, true);
  if (!user || !studioAllowed(user)) return NextResponse.json({ error: E("Brak dostępu.") }, { status: 403 });
  if (!(await isUnlocked(user.id))) return NextResponse.json({ error: E("Studio jest zablokowane – odśwież stronę i podaj PIN albo kod.") }, { status: 423 });
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = str(body.action, 30);

  if (action === "settings") {
    const seller = cleanSeller(body.seller, user.email ?? "");
    if (!seller.name) return NextResponse.json({ error: E("Podaj nazwę firmy albo imię i nazwisko.") }, { status: 400 });
    const prev = await getSettings(user.id);
    const cur = isStudioCur(body.cur) ? body.cur : prev?.cur;
    await saveSettings(user.id, { ...prev, seller, ...(cur ? { cur } : {}) });
    return NextResponse.json({ ok: true });
  }

  if (action === "disk-save" || action === "disk-delete") {
    const prev = await getSettings(user.id);
    const base: StudioSettings = prev ?? { seller: cleanSeller({}, user.email ?? "") };
    let disks = base.disks ?? [];
    const did = str(body.diskId, 40);
    if (action === "disk-delete") {
      disks = disks.filter((d) => d.id !== did);
    } else {
      const name = str(body.name, 60);
      if (!name) return NextResponse.json({ error: E("Podaj nazwę dysku.") }, { status: 400 });
      const totalGb = money(body.totalGb);
      const freeGb = money(body.freeGb);
      if (totalGb > 0 && freeGb > totalGb) return NextResponse.json({ error: E("Wolne miejsce nie może być większe niż pojemność dysku.") }, { status: 400 });
      const now = new Date().toISOString();
      const found = disks.find((d) => d.id === did);
      if (found) disks = disks.map((d) => (d.id === did ? { ...d, name, totalGb, freeGb, updatedAt: now } : d));
      else {
        if (disks.length >= 60) return NextResponse.json({ error: E("Za dużo dysków.") }, { status: 400 });
        disks = [...disks, { id: newClientId(), name, totalGb, freeGb, updatedAt: now }];
      }
    }
    await saveSettings(user.id, { ...base, disks });
    return NextResponse.json({ ok: true });
  }

  if (action === "template-save" || action === "template-delete" || action === "day-limit" || action === "cal-token") {
    const prev = await getSettings(user.id);
    const base: StudioSettings = prev ?? { seller: cleanSeller({}, user.email ?? "") };
    let templates = base.templates ?? [];
    const tid = str(body.templateId, 40);
    if (action === "template-delete") templates = templates.filter((t) => t.id !== tid);
    if (action === "template-save") {
      const name = str(body.name, 80) || "Moja umowa";
      const text = String(body.body ?? "").trim().slice(0, 60000);
      if (text.length < 100) return NextResponse.json({ error: E("Treść umowy jest za krótka – wklej całą umowę.") }, { status: 400 });
      const now = new Date().toISOString();
      const sv = str(body.service, 10);
      const service: Service | undefined = sv === "zdjecia" || sv === "film" || sv === "oba" ? sv : undefined;
      // jedna umowa na każdą usługę: zdjęcia, film, film i zdjęcia – nowa podmienia starą
      const same = service ? templates.find((t) => t.service === service) : templates.find((t) => t.id === tid);
      if (same) templates = templates.map((t) => (t.id === same.id ? { ...t, name, body: text, updatedAt: now, service } : t));
      else {
        if (templates.length >= 20) return NextResponse.json({ error: E("Za dużo szablonów.") }, { status: 400 });
        templates = [...templates, { id: newClientId(), name, body: text, updatedAt: now, service }];
      }
    }
    const next: StudioSettings = { ...base, templates };
    if (action === "day-limit") next.dayLimit = Math.min(10, Math.max(1, Math.round(Number(body.dayLimit) || 1)));
    if (action === "cal-token") next.calToken = body.reset === true || !base.calToken ? randomBytes(18).toString("base64url") : base.calToken;
    await saveSettings(user.id, next);
    if (action === "cal-token" && next.calToken) await linkCalToken(user.id, next.calToken, base.calToken);
    return NextResponse.json({ ok: true, calToken: next.calToken });
  }

  if (action === "team-save" || action === "team-delete") {
    const prev = await getSettings(user.id);
    const base: StudioSettings = prev ?? { seller: cleanSeller({}, user.email ?? "") };
    let team = base.team ?? [];
    const mid = str(body.memberId, 30);
    if (action === "team-delete") team = team.filter((m) => m.id !== mid);
    else {
      const m = (body.member ?? {}) as Record<string, unknown>;
      const name = str(m.name, 80);
      if (!name) return NextResponse.json({ error: E("Podaj imię i nazwisko.") }, { status: 400 });
      const email = str(m.email, 120).toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: E("Niepoprawny e-mail.") }, { status: 400 });
      const member = { id: mid || newClientId(), name, role: str(m.role, 60) || "Drugi fotograf", phone: str(m.phone, 30) || undefined, email: email || undefined, rate: str(m.rate, 60) || undefined };
      if (team.some((x) => x.id === member.id)) team = team.map((x) => (x.id === member.id ? member : x));
      else {
        if (team.length >= 40) return NextResponse.json({ error: E("Za dużo osób w ekipie.") }, { status: 400 });
        team = [...team, member];
      }
    }
    await saveSettings(user.id, { ...base, team });
    return NextResponse.json({ ok: true });
  }

  if (action === "preview") {
    const settings = await getSettings(user.id);
    const seller = settings?.seller ?? cleanSeller({}, user.email ?? "");
    const tpl = (settings?.templates ?? []).find((t) => t.id === str(body.templateId, 40));
    const existing = str(body.id, 40) ? await getClient(user.id, str(body.id, 40)) : null;
    const lc = { lang: existing?.lang ?? lang, cur: existing?.cur ?? studioCur(settings, lang) };
    return NextResponse.json({ body: renderContract({ ...fieldsFrom(body, lc.lang), email: str(body.email, 120), phone: str(body.phone, 30), ...lc }, seller, new Date(), tpl) });
  }

  if (action === "save") {
    const id = str(body.id, 40);
    const existing = id ? await getClient(user.id, id) : null;
    if (id && !existing) return NextResponse.json({ error: E("Nie znaleziono klienta.") }, { status: 404 });
    if (existing?.status === "signed" && !existing.external) return NextResponse.json({ error: E("Umowa jest już podpisana – nie można jej zmienić.") }, { status: 400 });
    const settings0 = await getSettings(user.id);
    const lc = { lang: existing?.lang ?? lang, cur: existing?.cur ?? studioCur(settings0, lang) };
    const f = fieldsFrom(body, lc.lang);
    if (!f.nameA && !f.nameB) return NextResponse.json({ error: E("Podaj imiona i nazwiska pary.") }, { status: 400 });
    if (f.deposit > f.price && f.price > 0) return NextResponse.json({ error: E("Zadatek nie może być wyższy niż cena.") }, { status: 400 });
    const settings = settings0;
    const seller = settings?.seller ?? cleanSeller({}, user.email ?? "");
    const tpl = (settings?.templates ?? []).find((t) => t.id === str(body.templateId, 40));
    const edited = body.bodyEdited === true && typeof body.body === "string" && body.body.trim().length > 50;
    const now = new Date().toISOString();
    const c: StudioClient = {
      id: existing?.id ?? newClientId(),
      uid: user.id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      ...f,
      email: str(body.email, 120).toLowerCase(),
      phone: str(body.phone, 30),
      notes: str(body.notes, 2000),
      body: edited ? String(body.body).slice(0, 30000) : renderContract({ ...f, email: str(body.email, 120), phone: str(body.phone, 30), ...lc }, seller, new Date(), tpl),
      ...lc,
      templateId: tpl?.id,
      bodyEdited: edited,
      // zmiana treści wysłanej umowy – para zobaczy nową wersję pod tym samym linkiem
      status: existing?.status ?? "draft",
      token: existing?.token,
      sentAt: existing?.sentAt,
      payments: existing?.payments ?? [],
      galleryId: existing?.galleryId,
      galleryMailedAt: existing?.galleryMailedAt,
      external: existing?.external,
      disk: existing?.disk,
      deliveredAt: existing?.deliveredAt,
    };
    // klient z umową podpisaną poza Lenslie – bez szablonu umowy
    if (!existing && body.imported === true) {
      const on = str(body.signedOn, 10);
      c.status = "signed";
      c.body = "";
      c.bodyEdited = false;
      c.external = { signedOn: /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : now.slice(0, 10) };
      if (body.depositPaid === true && c.deposit > 0) c.payments = [{ amount: c.deposit, at: now, note: lc.lang === "en" ? "deposit (paid earlier)" : "zadatek (wpłacony wcześniej)" }];
    }
    if (c.external) c.body = "";
    await saveClient(c);
    return NextResponse.json({ ok: true, id: c.id });
  }

  const c = await getClient(user.id, str(body.id, 40));
  if (!c) return NextResponse.json({ error: E("Nie znaleziono klienta.") }, { status: 404 });

  if (action === "send") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return NextResponse.json({ error: E("Dodaj poprawny e-mail pary.") }, { status: 400 });
    if (c.status === "signed") return NextResponse.json({ error: E("Umowa jest już podpisana.") }, { status: 400 });
    const settings = await getSettings(user.id);
    if (!settings?.seller?.name) return NextResponse.json({ error: E("Najpierw uzupełnij swoje dane do umowy (Studio → Ustawienia).") }, { status: 400 });
    const token = await ensureToken(c);
    c.status = "sent";
    c.sentAt = new Date().toISOString();
    await saveClient(c);
    const brand = await getUserBrand(user.id).catch(() => null);
    const from = brand?.studioName || settings.seller.name;
    const link = `${siteUrl()}/umowa/${token}`;
    const ok = c.lang === "en"
      ? await sendEmail({
          to: c.email,
          subject: `Your contract to sign – ${from}`,
          fromName: `${from} via Lenslie`,
          replyTo: settings.seller.email || user.email || undefined,
          html: emailLayout(
            "Your contract is ready to sign",
            [
              "Hello,",
              `${from} has sent you a contract: ${c.kind.toLowerCase()} on ${dateLabel(c.date, "en")}${c.place ? `, ${c.place}` : ""}.`,
              c.deposit > 0
                ? `Read it at your own pace, sign with your finger on a phone or with a mouse on a computer, then pay the ${zl(c.deposit, c.cur)} deposit – you'll see the payment details after signing.`
                : "Read it at your own pace and sign with your finger on a phone or with a mouse on a computer.",
              "After signing, you'll both receive a copy of the contract by e-mail.",
            ],
            { label: "View and sign the contract", url: link },
            "en",
          ),
        })
      : await sendEmail({
      to: c.email,
      subject: `Umowa do podpisu – ${from}`,
      fromName: `${from} przez Lenslie`,
      replyTo: settings.seller.email || user.email || undefined,
      html: emailLayout(
        "Twoja umowa czeka na podpis",
        [
          "Dzień dobry,",
          `${from} przesyła umowę: ${c.kind.toLowerCase()} w dniu ${plDate(c.date)}${c.place ? `, ${c.place}` : ""}.`,
          c.deposit > 0
            ? `Przeczytaj ją spokojnie, podpisz palcem na telefonie albo myszką na komputerze, a potem wpłać zadatek ${zl(c.deposit, c.cur)} – dane do przelewu zobaczysz po podpisaniu.`
            : "Przeczytaj ją spokojnie i podpisz palcem na telefonie albo myszką na komputerze.",
          "Po podpisaniu oboje dostaniecie kopię umowy mailem.",
        ],
        { label: "Zobacz i podpisz umowę", url: link },
      ),
    });
    return NextResponse.json({ ok: true, mailed: ok, link });
  }

  if (action === "gallery-mail") {
    if (!c.galleryId) return NextResponse.json({ error: E("Najpierw wybierz galerię tej pary.") }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return NextResponse.json({ error: E("Dodaj poprawny e-mail pary.") }, { status: 400 });
    if (!(await ownsGallery(user.id, c.galleryId).catch(() => false))) return NextResponse.json({ error: E("To nie jest Twoja galeria.") }, { status: 403 });
    const meta = await getMeta(c.galleryId).catch(() => null);
    if (!meta) return NextResponse.json({ error: E("Nie znaleziono galerii.") }, { status: 404 });
    const expired = Boolean(meta.expiresAt && new Date(meta.expiresAt).getTime() < Date.now());
    if (!meta.plan || expired) return NextResponse.json({ error: E("Galeria nie jest jeszcze opublikowana – opublikuj ją, a potem wyślij link.") }, { status: 400 });
    const dom = await getDomainByUser(user.id).catch(() => null);
    const link = domainActive(dom) && dom!.verified ? `https://${dom!.host}/${c.galleryId}` : `${siteUrl()}/galeria/${c.galleryId}`;
    const settings = await getSettings(user.id);
    const brand = await getUserBrand(user.id).catch(() => null);
    const enC = c.lang === "en";
    const from = brand?.studioName || settings?.seller?.name || (enC ? "Your photographer" : "Twój fotograf");
    const ok = enC
      ? await sendEmail({
          to: c.email,
          subject: `Your photos are ready – ${from}`,
          fromName: `${from} via Lenslie`,
          replyTo: settings?.seller?.email || user.email || undefined,
          html: emailLayout(
            "Your photos are ready",
            [
              `Hi ${coupleName(c, "en")},`,
              `Your gallery “${meta.title}” from ${from} is ready. You can view the photos, mark your favourites and download everything in full quality.`,
              ...(meta.password ? [`Gallery password: ${meta.password}`] : []),
              "Please download and back up your photos while the gallery is available.",
            ],
            { label: "Open the gallery", url: link },
            "en",
          ),
        })
      : await sendEmail({
      to: c.email,
      subject: `Wasze zdjęcia są gotowe – ${from}`,
      fromName: `${from} przez Lenslie`,
      replyTo: settings?.seller?.email || user.email || undefined,
      html: emailLayout(
        "Wasze zdjęcia są gotowe",
        [
          `Dzień dobry ${coupleName(c)},`,
          `Galeria „${meta.title}” od ${from} czeka na Was. Możecie oglądać zdjęcia, zaznaczać ulubione i pobrać wszystko w pełnej jakości.`,
          ...(meta.password ? [`Hasło do galerii: ${meta.password}`] : []),
          "Pobierzcie i zabezpieczcie zdjęcia w czasie, gdy galeria jest dostępna.",
        ],
        { label: "Otwórz galerię", url: link },
      ),
    });
    if (!ok) return NextResponse.json({ error: E("Nie udało się wysłać maila. Spróbuj za chwilę.") }, { status: 502 });
    c.galleryMailedAt = new Date().toISOString();
    c.deliveredAt = c.deliveredAt ?? c.galleryMailedAt; // wysłanie galerii = zlecenie wydane
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "file-url") {
    if (!c.external) return NextResponse.json({ error: E("PDF dodaje się tylko do umów podpisanych poza Lenslie.") }, { status: 400 });
    const size = Number(body.size) || 0;
    if (size <= 0 || size > 20 * 1024 * 1024) return NextResponse.json({ error: E("Plik może mieć najwyżej 20 MB.") }, { status: 400 });
    const url = await getSignedUrl(r2, new PutObjectCommand({ Bucket: BUCKET, Key: fileKey(user.id, c.id), ContentType: "application/pdf" }), { expiresIn: 900 });
    return NextResponse.json({ ok: true, url });
  }

  if (action === "file-done") {
    if (!c.external) return NextResponse.json({ error: E("Brak umowy.") }, { status: 400 });
    c.external = { ...c.external, file: fileKey(user.id, c.id), fileName: str(body.name, 120) || "umowa.pdf" };
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "delivery") {
    if ("disk" in body) c.disk = str(body.disk, 60) || undefined;
    if (body.delivered === true) c.deliveredAt = new Date().toISOString();
    if (body.delivered === false) c.deliveredAt = undefined;
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "survey-mail") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return NextResponse.json({ error: E("Dodaj poprawny e-mail pary.") }, { status: 400 });
    if (c.status !== "signed") return NextResponse.json({ error: E("Ankietę wysyłamy po podpisaniu umowy.") }, { status: 400 });
    const token = await ensureToken(c);
    c.survey = { answers: c.survey?.answers ?? emptySurvey(c.occasion, c.lang), updatedAt: c.survey?.updatedAt ?? new Date().toISOString(), doneAt: c.survey?.doneAt, remindedAt: new Date().toISOString() };
    await saveClient(c);
    const ok = await mailSurvey(c, token, user.id, user.email ?? undefined);
    return NextResponse.json(ok ? { ok: true } : { error: E("Nie udało się wysłać maila.") }, { status: ok ? 200 : 502 });
  }

  if (action === "tasks") {
    const raw = Array.isArray(body.tasks) ? (body.tasks as Record<string, unknown>[]).slice(0, 60) : [];
    c.tasks = raw
      .map((t) => ({ id: str(t.id, 20) || Math.random().toString(36).slice(2, 10), text: str(t.text, 200), done: t.done === true, due: /^\d{4}-\d{2}-\d{2}$/.test(str(t.due, 10)) ? str(t.due, 10) : undefined }))
      .filter((t) => t.text);
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "crew") {
    const settings = await getSettings(user.id);
    const ids = new Set((settings?.team ?? []).map((m) => m.id));
    const raw = Array.isArray(body.crew) ? (body.crew as Record<string, unknown>[]).slice(0, 12) : [];
    const prev = new Map((c.crew ?? []).map((x) => [x.memberId, x]));
    c.crew = raw
      .map((x) => ({ memberId: str(x.memberId, 30), role: str(x.role, 60) || undefined, notifiedAt: prev.get(str(x.memberId, 30))?.notifiedAt }))
      .filter((x, i, a) => ids.has(x.memberId) && a.findIndex((y) => y.memberId === x.memberId) === i);
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "crew-mail") {
    const settings = await getSettings(user.id);
    const m = (settings?.team ?? []).find((x) => x.id === str(body.memberId, 30));
    const slot = (c.crew ?? []).find((x) => x.memberId === m?.id);
    if (!m || !slot) return NextResponse.json({ error: E("Ta osoba nie jest przypisana do zlecenia.") }, { status: 400 });
    if (!m.email) return NextResponse.json({ error: E("Dodaj e-mail tej osoby w zakładce Ekipa.") }, { status: 400 });
    const brand = await getUserBrand(user.id).catch(() => null);
    const from = brand?.studioName || settings?.seller?.name || (lang === "en" ? "Photographer" : "Fotograf");
    const a = c.survey?.answers;
    const sched = a?.schedule.filter((x) => x.time || x.what).sort((x, y) => x.time.localeCompare(y.time)).map((x) => `${x.time} ${x.what}`.trim()) ?? [];
    const places = a?.places.filter((x) => x.address.trim()).map((x) => `${x.label}: ${x.address}`) ?? [];
    const ok = lang === "en"
      ? await sendEmail({
          to: m.email,
          subject: `Job ${dateLabel(c.date, "en")} – ${coupleName(c, "en")} (${from})`,
          fromName: `${from} via Lenslie`,
          replyTo: settings?.seller?.email || user.email || undefined,
          html: emailLayout(
            `Job: ${coupleName(c, "en")}`,
            [
              `Hi ${m.name.split(" ")[0]}! ${from} would like you on this job as: ${slot.role || m.role}.`,
              `${c.kind}, ${dateLabel(c.date, "en")}${c.time ? `, starting ${c.time}` : ""}${c.place ? `, ${c.place}` : ""}.`,
              ...(c.hours ? [`Coverage: ${c.hours}.`] : []),
              ...(sched.length ? [`Timeline: ${sched.join(" · ")}`] : []),
              ...(places.length ? [`Addresses: ${places.join(" · ")}`] : []),
              "Arrange the details directly with the photographer – just reply to this e-mail.",
            ],
            undefined,
            "en",
          ),
        }).catch(() => false)
      : await sendEmail({
      to: m.email,
      subject: `Zlecenie ${plDate(c.date)} – ${coupleName(c)} (${from})`,
      fromName: `${from} przez Lenslie`,
      replyTo: settings?.seller?.email || user.email || undefined,
      html: emailLayout(
        `Zlecenie: ${coupleName(c)}`,
        [
          `Cześć ${m.name.split(" ")[0]}! ${from} zaprasza Cię do zlecenia jako: ${slot.role || m.role}.`,
          `${c.kind}, ${plDate(c.date)}${c.time ? `, start ${c.time}` : ""}${c.place ? `, ${c.place}` : ""}.`,
          ...(c.hours ? [`Zakres: ${c.hours}.`] : []),
          ...(sched.length ? [`Harmonogram: ${sched.join(" · ")}`] : []),
          ...(places.length ? [`Adresy: ${places.join(" · ")}`] : []),
          "Szczegóły ustalisz bezpośrednio z fotografem – odpowiedz na tego maila.",
        ],
      ),
    }).catch(() => false);
    if (!ok) return NextResponse.json({ error: E("Nie udało się wysłać maila.") }, { status: 502 });
    c.crew = (c.crew ?? []).map((x) => (x.memberId === m.id ? { ...x, notifiedAt: new Date().toISOString() } : x));
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "link") {
    const token = await ensureToken(c);
    await saveClient(c);
    return NextResponse.json({ ok: true, link: `${siteUrl()}/umowa/${token}` });
  }

  if (action === "payment") {
    const amount = money(body.amount);
    if (amount <= 0) return NextResponse.json({ error: E("Podaj kwotę wpłaty.") }, { status: 400 });
    c.payments = [...c.payments, { amount, at: new Date().toISOString(), note: str(body.note, 80) || undefined }];
    await saveClient(c);
    if (body.notify === true && c.email) {
      const settings = await getSettings(user.id);
      const left = Math.max(0, Math.round((c.price - paidTotal(c)) * 100) / 100);
      if (c.lang === "en") {
        const fromEn = settings?.seller?.name || "Your photographer";
        await sendEmail({
          to: c.email,
          subject: `Payment received: ${zl(amount, c.cur)} – ${fromEn}`,
          fromName: `${fromEn} via Lenslie`,
          replyTo: settings?.seller?.email || user.email || undefined,
          html: emailLayout(
            "Thank you for your payment",
            [
              "Hello,",
              `${fromEn} confirms receiving your payment of ${zl(amount, c.cur)} (${coupleName(c, "en")}, ${dateLabel(c.date, "en")}).`,
              left > 0 ? `Balance remaining: ${zl(left, c.cur)} – ${c.balanceDue || "as per the contract"}.` : "The full fee has been paid. Thank you!",
            ],
            undefined,
            "en",
          ),
        }).catch(() => undefined);
        return NextResponse.json({ ok: true });
      }
      const from = settings?.seller?.name || "Fotograf";
      await sendEmail({
        to: c.email,
        subject: `Potwierdzenie wpłaty ${zl(amount, c.cur)} – ${from}`,
        fromName: `${from} przez Lenslie`,
        replyTo: settings?.seller?.email || user.email || undefined,
        html: emailLayout("Dziękujemy za wpłatę", [
          "Dzień dobry,",
          `${from} potwierdza otrzymanie wpłaty ${zl(amount, c.cur)} (${coupleName(c)}, ${plDate(c.date)}).`,
          left > 0 ? `Do zapłaty pozostało ${zl(left, c.cur)} – ${c.balanceDue || "zgodnie z umową"}.` : "Całość wynagrodzenia jest opłacona. Dziękujemy!",
        ]),
      }).catch(() => undefined);
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "payment-remove") {
    const at = str(body.at, 40);
    c.payments = c.payments.filter((p) => p.at !== at);
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "gallery") {
    const gid = str(body.galleryId, 80);
    if (gid && !(await ownsGallery(user.id, gid).catch(() => false))) return NextResponse.json({ error: E("To nie jest Twoja galeria.") }, { status: 403 });
    c.galleryId = gid || undefined;
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "notes") {
    c.notes = str(body.notes, 2000);
    await saveClient(c);
    return NextResponse.json({ ok: true });
  }

  if (action === "delete") {
    await deleteClient(c);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: E("Nieznana akcja.") }, { status: 400 });
}

// Waluta nowych zleceń: z ustawień Studio, a bez ustawienia – złotówki (PL) albo euro (EN)
function studioCur(settings: { cur?: StudioCur } | null | undefined, lang: StudioLang): StudioCur {
  return settings?.cur ?? (lang === "en" ? "EUR" : "PLN");
}

function kindFields(b: Record<string, unknown>, lang: StudioLang = "pl") {
  const occasion = str(b.occasion, 60);
  const sv = str(b.service, 10);
  const service: Service | undefined = sv === "film" || sv === "oba" || sv === "zdjecia" ? sv : undefined;
  if (occasion && OCCASIONS.includes(occasion) && service) return { kind: kindFor(occasion, service, lang), occasion, service };
  return { kind: str(b.kind, 80) || (lang === "en" ? "Wedding photography" : "Reportaż ślubny"), occasion: undefined, service };
}

function fieldsFrom(b: Record<string, unknown>, lang: StudioLang = "pl") {
  const date = str(b.date, 10);
  return {
    nameA: str(b.nameA, 80),
    nameB: str(b.nameB, 80),
    ...kindFields(b, lang),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    time: /^\d{1,2}:\d{2}$/.test(str(b.time, 5)) ? str(b.time, 5) : undefined,
    place: str(b.place, 120),
    hours: str(b.hours, 200),
    price: money(b.price),
    deposit: money(b.deposit),
    balanceDue: str(b.balanceDue, 120),
    delivery: str(b.delivery, 120),
    gallery: str(b.gallery, 200),
    extras: str(b.extras, 3000),
  };
}

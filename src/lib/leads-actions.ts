import { adminClient } from "@/lib/supabase/admin";
import { sendEmail, emailLayout, siteUrl, notifyAdmins } from "@/lib/email";
import { inbox } from "@/lib/inbox";
import {
  listPros,
  getPro,
  inRange,
  busyDates,
  updateLead,
  changeFunds,
  updateLedger,
  leadLink,
  dateLong,
  eventLabel,
  eventOf,
  isCouple,
  servicesLabel,
  LEAD_REWARD,
  LEAD_FEE,
  type Lead,
} from "@/lib/leads";

// Powiadomienia i rozliczenia Poleceń (tylko po stronie serwera)

export async function userEmail(uid: string) {
  const db = adminClient();
  if (!db) return null;
  const { data } = await db.auth.admin.getUserById(uid).catch(() => ({ data: null }));
  return data?.user?.email ?? null;
}

const P = "/panel/studio/polecenia";
export const whoClient = (l: Lead) => (isCouple(l.event.type) ? "para" : "klient");

// Mail do klienta (osoba, która sama wysłała zgłoszenie – wiadomości dotyczą wyłącznie jej zgłoszenia)
export function mailClient(l: Lead, subject: string, title: string, lines: string[], button: string) {
  if (!l.client.email || l.withdrawnAt || l.purgedAt) return Promise.resolve(false);
  return sendEmail({ to: l.client.email, subject, html: emailLayout(title, lines, { label: button, url: leadLink(siteUrl(), l) }) }).catch(() => false);
}

// Nowe zgłoszenie: powiadomienie fotografów, którzy mogą je wziąć (rodzaj, zasięg, wolny dzień)
export async function notifyNewLead(l: Lead) {
  const pros = (await listPros()).filter((p) => p.enabled && p.notify && !p.blocked && p.uid !== l.ref.uid && (!p.events.length || p.events.includes(l.event.type)) && inRange(p, l.event));
  let sent = 0;
  for (const p of pros.slice(0, 60)) {
    const busy = await busyDates(p.uid).catch(() => new Set<string>());
    if (busy.has(l.event.date)) continue;
    const title = `Nowy klient na Twój wolny dzień: ${eventLabel(l.event.type).toLowerCase()} ${dateLong(l.event.date)}`;
    const text = `${l.event.city}${l.event.budget ? ` · budżet ${l.event.budget}` : ""} · ${servicesLabel(l.event.services) || "zdjęcia"}`;
    await inbox(p.uid, { kind: "lead", title, text, url: P });
    const to = await userEmail(p.uid);
    if (to)
      await sendEmail({
        to,
        subject: title,
        html: emailLayout(
          "Nowy klient w Poleceniach",
          [
            `${eventLabel(l.event.type)} ${dateLong(l.event.date)}, ${l.event.city}. ${text.split(" · ").slice(1).join(" · ")}`,
            l.event.note ? `„${l.event.note}”` : "",
            `Masz ten dzień wolny w kalendarzu Studio. Napisać do klienta może najwyżej ${3} fotografów – kto pierwszy, ten lepszy.`,
          ].filter(Boolean),
          { label: "Zobacz zlecenie", url: `${siteUrl()}${P}` },
        ),
      }).catch(() => undefined);
    sent++;
  }
  return sent;
}

// Fotograf podpisał umowę i zapłacił 250 zł: 200 zł dla polecającego, zgłoszenie zamknięte
export async function markDeal(leadId: string, payer: string) {
  const r = await updateLead(leadId, (l) => {
    if (l.deal) return false;
    l.deal = { uid: payer, at: new Date().toISOString() };
    if (l.claim?.uid === payer) l.claim = undefined;
    return true;
  });
  if (!r || !r.result) return;
  const l = r.lead;
  await changeFunds(l.ref.uid, { type: "earn", amount: LEAD_REWARD * 100, desc: `${eventLabel(l.event.type)} ${dateLong(l.event.date)} · ${l.client.names || "klient"}`, ref: `lead-${l.id}` });
  await updateLedger((g) => {
    if (!g.deals.some((d) => d.leadId === l.id)) g.deals.push({ leadId: l.id, payer, referrer: l.ref.uid, at: new Date().toISOString() });
  });
  // odblokowanie fotografa, jeśli blokada dotyczyła tego zgłoszenia
  const pro = await getPro(payer);
  if (pro?.blocked?.includes(l.id)) {
    const { savePro } = await import("@/lib/leads");
    await savePro({ ...pro, blocked: undefined, updatedAt: new Date().toISOString() });
  }
  await inbox(l.ref.uid, { kind: "lead", title: `+${LEAD_REWARD} zł za polecenie`, text: `Klient (${eventLabel(l.event.type).toLowerCase()} ${dateLong(l.event.date)}) podpisał umowę z innym fotografem z Lenslie.`, url: `${P}?v=srodki` });
  const to = await userEmail(l.ref.uid);
  if (to)
    await sendEmail({
      to,
      subject: `Dostajesz ${LEAD_REWARD} zł za polecenie klienta`,
      html: emailLayout(
        `+${LEAD_REWARD} zł za polecenie`,
        [
          `Klient, którego poleciłeś (${eventLabel(l.event.type).toLowerCase()} ${dateLong(l.event.date)}, ${l.event.city}), podpisał umowę z fotografem z Lenslie.`,
          `${LEAD_REWARD} zł czeka w „Środkach z poleceń”. Możesz je wypłacić na konto albo płacić nimi w Lenslie.`,
        ],
        { label: "Środki z poleceń", url: `${siteUrl()}${P}?v=srodki` },
      ),
    }).catch(() => undefined);
  await notifyAdmins(`Polecenia: umowa podpisana (+${LEAD_FEE} zł)`, "Polecenia – prowizja opłacona", [
    `${eventLabel(l.event.type)} ${dateLong(l.event.date)}, ${l.event.city}.`,
    `Zapłacił: ${(await userEmail(payer)) ?? payer}. Polecający: ${to ?? l.ref.uid} (+${LEAD_REWARD} zł do środków z poleceń).`,
  ]).catch(() => undefined);
}

// Ankieta do klienta: czy wybrał fotografa (przyciski z fotografami, z którymi rozmawiał)
export async function sendSurvey(l: Lead, second: boolean) {
  const base = `${siteUrl()}/api/leads/survey?t=${l.token}`;
  const btns = [...l.takers.map((t) => ({ label: `Tak – ${t.name}`, url: `${base}&a=${t.uid}` })), { label: "Jeszcze szukamy / nie wybraliśmy", url: `${base}&a=none` }];
  const html = emailLayout(
    second ? "Kto robił Wam zdjęcia?" : "Czy wybraliście fotografa?",
    [
      second
        ? `Mamy nadzieję, że ${dateLong(l.event.date)} był wyjątkowym dniem! Czy ostatecznie zdjęcia robił ktoś z fotografów, z którymi rozmawialiście w Lenslie?`
        : `Kilka tygodni temu szukaliście fotografa ${eventOf(l.event.type)} na ${dateLong(l.event.date)}. Czy wybraliście kogoś z fotografów, z którymi rozmawialiście w Lenslie?`,
      "Jedno kliknięcie pomoże nam dbać o jakość fotografów w Lenslie.",
    ],
  ).replace(
    /<\/div>\s*<p style="font-size:12px/,
    `${btns.map((b) => `<p style="margin:10px 0"><a href="${b.url}" style="display:block;text-align:center;border:1px solid #e0d3c6;color:#3b3633;text-decoration:none;padding:12px 18px;border-radius:12px;font-size:14px">${b.label.replace(/[<>&"]/g, "")}</a></p>`).join("")}</div>\n<p style="font-size:12px`,
  );
  if (!l.client.email || l.withdrawnAt || l.purgedAt) return false;
  return sendEmail({ to: l.client.email, subject: second ? "Kto robił Wam zdjęcia?" : "Czy znaleźliście już fotografa?", html }).catch(() => false);
}

// Klient wskazał fotografa, który nie zgłosił umowy – przypomnienie o prowizji
export async function remindClaim(l: Lead, uid: string) {
  await inbox(uid, {
    kind: "lead",
    title: `Rozlicz polecenie: ${LEAD_FEE} zł`,
    text: `Klient (${eventLabel(l.event.type).toLowerCase()} ${dateLong(l.event.date)}) potwierdził, że wybrał Ciebie. Kliknij „Podpisaliśmy umowę”, żeby rozliczyć prowizję.`,
    url: `${P}?v=rozmowy&l=${l.id}`,
  });
  const to = await userEmail(uid);
  if (to)
    await sendEmail({
      to,
      subject: `Rozlicz polecenie klienta – ${LEAD_FEE} zł`,
      html: emailLayout(
        "Klient potwierdził współpracę",
        [
          `Klient z Poleceń (${eventLabel(l.event.type).toLowerCase()} ${dateLong(l.event.date)}, ${l.event.city}) odpowiedział w ankiecie, że wybrał Ciebie.`,
          `Zgodnie z zasadami Poleceń prowizja wynosi ${LEAD_FEE} zł (${LEAD_REWARD} zł trafia do fotografa, który polecił klienta). Rozlicz ją w ciągu 14 dni – inaczej dostęp do Poleceń zostanie zablokowany.`,
        ],
        { label: "Rozlicz prowizję", url: `${siteUrl()}${P}?v=rozmowy&l=${l.id}` },
      ),
    }).catch(() => undefined);
}

// Codziennie (cron): ankiety do klientów, blokada za nieopłaconą prowizję, usuwanie starych danych (RODO)
export async function leadsDaily(dry = false) {
  const { listLeadIndex, getLead, updateLead: upd, deleteChats, getPro: gp, savePro, today: td } = await import("@/lib/leads");
  const now = Date.now();
  const DAY = 86_400_000;
  const t = td();
  let surveys = 0,
    blocked = 0,
    purged = 0;
  for (const s of await listLeadIndex()) {
    if (s.closed && !s.takers.length) continue;
    const l = await getLead(s.id);
    if (!l || l.purgedAt) continue;
    const eventAt = Date.parse(`${l.event.date}T12:00:00Z`);

    // 1) ankieta 21 dni po pierwszej rozmowie i 3 dni po wydarzeniu (jeśli nikt nie zgłosił umowy)
    if (!l.deal && !l.withdrawnAt && l.takers.length && (!l.survey?.answer || l.survey.answer === "none")) {
      const first = Math.min(...l.takers.map((x) => Date.parse(x.at)));
      const s1 = !l.survey?.s1 && now - first >= 21 * DAY && now < eventAt;
      const s2 = !l.survey?.s2 && now - eventAt >= 3 * DAY && now - eventAt < 30 * DAY;
      if (s1 || s2) {
        if (!dry) {
          await sendSurvey(l, s2);
          await upd(l.id, (x) => {
            x.survey = { ...(x.survey ?? {}), [s2 ? "s2" : "s1"]: new Date().toISOString(), ...(s2 && x.survey?.answer === "none" ? { answer: undefined } : {}) };
          });
        }
        surveys++;
      }
    }

    // 2) klient wskazał fotografa, który nie rozliczył prowizji: przypomnienie po 7 dniach, blokada po 14
    if (l.claim && !l.deal) {
      const age = now - Date.parse(l.claim.at);
      if (age >= 14 * DAY) {
        const p = await gp(l.claim.uid);
        if (p && !p.blocked) {
          if (!dry) {
            await savePro({ ...p, blocked: `lead:${l.id}`, updatedAt: new Date().toISOString() });
            await inbox(p.uid, { kind: "lead", title: "Dostęp do Poleceń wstrzymany", text: "Prowizja za polecenie nie została rozliczona. Rozlicz ją, a dostęp wróci od razu.", url: `${P}?v=rozmowy&l=${l.id}` });
            await notifyAdmins("Polecenia: fotograf zablokowany (nieopłacona prowizja)", "Polecenia – blokada", [`${p.name} (${(await userEmail(p.uid)) ?? p.uid}) nie rozliczył prowizji za klienta ${l.event.date}, ${l.event.city}.`]).catch(() => undefined);
          }
          blocked++;
        }
      } else if (age >= 7 * DAY && !l.claim.remindedAt) {
        if (!dry) {
          await remindClaim(l, l.claim.uid);
          await upd(l.id, (x) => void (x.claim && (x.claim.remindedAt = new Date().toISOString())));
        }
      }
    }

    // 3) 180 dni po wydarzeniu: usuwamy dane kontaktowe klienta i rozmowy (zostaje samo rozliczenie)
    if (l.event.date < t && now - eventAt > 180 * DAY && !l.claim) {
      if (!dry) {
        await deleteChats(l);
        await upd(l.id, (x) => {
          x.client = { names: "Klient", email: "", phone: "" };
          x.event.note = "";
          x.purgedAt = new Date().toISOString();
        });
      }
      purged++;
    }
  }
  return { surveys, blocked, purged };
}

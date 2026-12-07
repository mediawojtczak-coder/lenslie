import PanelVideo from "@/components/PanelVideo";
import Link from "next/link";
import { notFound } from "next/navigation";
import SideLogout from "@/components/SideLogout";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed, listClientSummaries, getSettings, coupleName, zl, paidTotal, deliveryDays, dateLabel, type StudioClient } from "@/lib/studio";
import { studioLangFor } from "@/lib/studio-lang";
import { studioT, type StudioCur } from "@/lib/studio-kinds";
import DeliveryBoard, { type DeliveryItem } from "./DeliveryBoard";
import DisksBoard from "./DisksBoard";
import CalendarView from "./CalendarView";
import TemplatesManager from "./TemplatesManager";
import VouchersBoard from "./VouchersBoard";
import InvoicesBoard from "./InvoicesBoard";
import StudioFeedback from "./StudioFeedback";
import LockButton from "./LockButton";
import TeamBoard from "./TeamBoard";
import CrewPicker from "./CrewPicker";
import { listInvoices } from "@/lib/studio-invoices";
import { getClient } from "@/lib/studio";
import { getShop, listVouchers } from "@/lib/vouchers";
import { getPayout } from "@/lib/sales";
import { siteUrl } from "@/lib/email";
import { fmtGb } from "@/lib/studio-kinds";
import StudioSettingsForm from "./StudioSettingsForm";
import LeadsPromo from "@/components/LeadsPromo";
import { showLeadsPromo } from "@/lib/leads-promo";

export const dynamic = "force-dynamic";

type T = (pl: string, en: string) => string;
function contractPill(c: StudioClient, t: T) {
  if (c.external) return <span className="st-pill st-ok">{t("Podpisana poza Lenslie", "Signed outside Lenslie")}</span>;
  if (c.status === "signed") return <span className="st-pill st-ok">{t("Podpisana", "Signed")}</span>;
  if (c.status === "sent") return <span className="st-pill st-wait">{t("Wysłana – czeka", "Sent – waiting")}</span>;
  return <span className="st-pill st-mute">{t("Szkic", "Draft")}</span>;
}
function payPill(c: StudioClient, t: T) {
  const paid = paidTotal(c);
  if (c.price > 0 && paid >= c.price) return <span className="st-pill st-ok">{t("Opłacone w całości", "Paid in full")}</span>;
  if (c.deposit > 0 && paid >= c.deposit) return <span className="st-pill st-ok">{t("Wpłacono", "Paid")} {zl(paid, c.cur)}</span>;
  if (c.deposit > 0) return <span className={c.status === "signed" ? "st-pill st-wait" : "st-pill st-mute"}>{t("Zadatek", "Deposit")} {zl(c.deposit, c.cur)}</span>;
  return <span className="st-pill st-mute">–</span>;
}

// Lenslie Studio: lista klientów fotografa (umowy, wpłaty, galerie)
export default async function Studio({ searchParams }: { searchParams: Promise<{ tab?: string; m?: string; klient?: string; opinia?: string }> }) {
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) notFound();
  const { tab, m, klient, opinia } = await searchParams;
  const [clients, settings, leadsPromo] = await Promise.all([listClientSummaries(user.id), getSettings(user.id), showLeadsPromo(user.id).catch(() => false)]);
  const L = await studioLangFor(user.email);
  const t = studioT(L);
  const en = L === "en";
  const plDate = (d: string) => dateLabel(d, L);
  const cur: StudioCur = settings?.cur ?? (en ? "EUR" : "PLN");
  const year = String(new Date().getFullYear());
  const signed = clients.filter((c) => c.status === "signed").length;
  const waiting = clients.filter((c) => c.status === "sent").length;
  const paid = clients.reduce((s, c) => s + paidTotal(c), 0);
  const settingsTab = tab === "ustawienia" || (!settings?.seller?.name && tab !== "wydanie" && tab !== "dyski" && tab !== "kalendarz" && tab !== "bony" && tab !== "faktury" && tab !== "zadania" && tab !== "ekipa");
  const deliveryTab = !settingsTab && tab === "wydanie";
  const disksTab = !settingsTab && tab === "dyski";
  const calTab = !settingsTab && tab === "kalendarz";
  const vouchersTab = !settingsTab && tab === "bony";
  const invoicesTab = !settingsTab && tab === "faktury";
  const tasksTab = !settingsTab && tab === "zadania";
  const teamTab = !settingsTab && tab === "ekipa";
  const clientsTab = !settingsTab && !deliveryTab && !disksTab && !calTab && !vouchersTab && !invoicesTab && !tasksTab && !teamTab;
  // otwarte zadania ze wszystkich zleceń: najpierw z terminem (najbliższe), potem wg daty uroczystości
  const openTasks = clients
    .flatMap((c) => (c.tasks ?? []).filter((t) => !t.done).map((t) => ({ ...t, client: c })))
    .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999") || (a.client.date || "9999").localeCompare(b.client.date || "9999"));
  const disks = settings?.disks ?? [];

  // najbliższe zlecenie na górze, potem nadchodzące po kolei, na końcu minione (od najnowszych)
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
  const upcoming = clients.filter((c) => c.date && c.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const undated = clients.filter((c) => !c.date);
  const past = clients.filter((c) => c.date && c.date < today).sort((a, b) => b.date.localeCompare(a.date));
  const next = upcoming[0];
  const rest = [...upcoming.slice(1), ...undated];
  const daysTo = next ? Math.round((Date.parse(next.date) - Date.parse(today)) / 86400000) : 0;
  // zlecenia do wydania: po dacie uroczystości, jeszcze nie wydane
  const day = 86400000;
  const toItem = (c: StudioClient): DeliveryItem => {
    const waiting = Math.max(0, Math.round((Date.parse(today) - Date.parse(c.date)) / day));
    return { id: c.id, name: coupleName(c, L), kind: c.kind, date: c.date, dateLabel: plDate(c.date), waiting, left: deliveryDays(c) - waiting, disk: c.disk ?? "", deliveredAt: c.deliveredAt };
  };
  const toDeliver = past.filter((c) => !c.deliveredAt).map(toItem).sort((a, b) => a.left - b.left || b.waiting - a.waiting);
  const delivered = past
    .filter((c) => c.deliveredAt)
    .sort((a, b) => (b.deliveredAt ?? "").localeCompare(a.deliveredAt ?? ""))
    .slice(0, 15)
    .map((c) => ({ ...toItem(c), waiting: Math.max(0, Math.round((Date.parse(c.deliveredAt!.slice(0, 10)) - Date.parse(c.date)) / day)) }));
  const daysLabel = daysTo === 0 ? t("Dziś", "Today") : daysTo === 1 ? t("Jutro", "Tomorrow") : en ? `In ${daysTo} days` : `Za ${daysTo} dni`;

  // ekipa: kto jest zajęty którego dnia (do ostrzeżeń przy przypisywaniu)
  const team = (settings?.team ?? []).map((m) => ({ id: m.id, name: m.name, role: m.role }));
  const busyOn = (c: StudioClient) => [...new Set(clients.filter((x) => x.id !== c.id && c.date && x.date === c.date).flatMap((x) => (x.crew ?? []).map((y) => y.memberId)))];
  const crewCell = (c: StudioClient) => <CrewPicker clientId={c.id} team={team} crew={c.crew ?? []} busyIds={busyOn(c)} />;

  const row = (c: StudioClient, isPast = false) => (
    <div className={isPast ? "st-row st-row-crew past" : "st-row st-row-crew"} key={c.id}>
      <span>
        <Link href={`/panel/studio/${c.id}`} className="st-stretch">
          {coupleName(c, L)}
        </Link>
        <small>
          {c.kind}
          {c.place ? ` · ${c.place}` : ""}
        </small>
      </span>
      <span>{c.date ? plDate(c.date) : "–"}</span>
      {contractPill(c, t)}
      {payPill(c, t)}
      <span className="st-crew-cell">{crewCell(c)}</span>
      <span aria-hidden="true">›</span>
    </div>
  );

  return (
    <div className="app-body">
      <aside className="app-side">
        <Link href="/panel/studio/nowy" className="btn btn-wide">
          {t("+ Nowa umowa", "+ New contract")}
        </Link>
        <Link href="/panel/studio/nowy?istniejacy=1" className="st-side-add">
          {t("+ Klient z podpisaną umową", "+ Client with a signed contract")}
        </Link>
        <nav aria-label="Studio">
          <Link href="/panel/studio" className={clientsTab ? "side-link active" : "side-link"}>
            {t("Klienci", "Clients")}
          </Link>
          <Link href="/panel/studio?tab=zadania" className={tasksTab ? "side-link active" : "side-link"}>
            {t("Zadania", "Tasks")} {openTasks.length > 0 && <span className="st-side-count">{openTasks.length}</span>}
          </Link>
          <Link href="/panel/studio?tab=kalendarz" className={calTab ? "side-link active" : "side-link"}>
            {t("Kalendarz", "Calendar")}
          </Link>
          <Link href="/panel/studio?tab=wydanie" className={deliveryTab ? "side-link active" : "side-link"}>
            {t("Do wydania", "To deliver")} {toDeliver.length > 0 && <span className="st-side-count">{toDeliver.length}</span>}
          </Link>
          {!en && (
            <Link href="/panel/studio?tab=faktury" className={invoicesTab ? "side-link active" : "side-link"}>
              Faktury
            </Link>
          )}
          <Link href="/panel/studio?tab=bony" className={vouchersTab ? "side-link active" : "side-link"}>
            {t("Bony podarunkowe", "Gift vouchers")}
          </Link>
          <Link href="/panel/studio?tab=dyski" className={disksTab ? "side-link active" : "side-link"}>
            {t("Dyski", "Disks")}
          </Link>
          <Link href="/panel/rezerwacje" className="side-link">
            {t("Rezerwacje sesji", "Session bookings")}
          </Link>
          <Link href="/panel/studio?tab=ustawienia" className={settingsTab ? "side-link active" : "side-link"}>
            {t("Dane i umowy", "Details & contracts")}
          </Link>
          <Link href="/panel/studio?tab=ekipa" className={teamTab ? "side-link active" : "side-link"}>
            {t("Ekipa", "Crew")}
          </Link>
          {!en && (
            <Link href="/panel/studio/polecenia" className="st-pol-btn">
              <b>
                ✦ Polecenia <em>NOWOŚĆ</em>
              </b>
              <small>Klienci na Twoje wolne dni</small>
            </Link>
          )}
        </nav>
        <LockButton />
        <SideLogout />
      </aside>
      <main className="app-main">
        {!en && clientsTab && leadsPromo && <LeadsPromo />}
        <div className="app-head">
          <h1>{settingsTab ? t("Twoje dane i umowy", "Your details & contracts") : calTab ? t("Kalendarz zleceń", "Job calendar") : vouchersTab ? t("Bony podarunkowe", "Gift vouchers") : invoicesTab ? "Faktury" : tasksTab ? t("Zadania", "Tasks") : teamTab ? t("Ekipa", "Crew") : deliveryTab ? t("Do wydania", "To deliver") : disksTab ? t("Dyski", "Disks") : "Lenslie Studio"}</h1>
        </div>
        {disksTab ? <PanelVideo pair={{ pl: "pl7", en: "en7" }} lang={en ? "en" : "pl"} /> : settingsTab || clientsTab ? <PanelVideo pair={{ pl: "pl6", en: "en6" }} lang={en ? "en" : "pl"} /> : null}
        <StudioFeedback key={opinia ? "o" : "z"} open={Boolean(opinia)} />

        {settingsTab ? (
          <>
          <div className="st-card" style={{ maxWidth: 560 }}>
            {!settings?.seller?.name && (
              <p className="hint-inline" style={{ marginTop: 0 }}>
                {t("Zanim wyślesz pierwszą umowę, uzupełnij dane, które pojawią się w umowie jako „Fotograf”. Wpisujesz je tylko raz.", "Before you send your first contract, fill in the details that will appear in it as “Photographer”. You only do this once.")}
              </p>
            )}
            <StudioSettingsForm seller={settings?.seller ?? { name: "", address: "", nip: "", email: user.email ?? "", phone: "" }} cur={cur} />
          </div>
          {settings?.seller?.name && <TemplatesManager templates={settings.templates ?? []} />}
          </>
        ) : teamTab ? (
          <TeamBoard
            team={settings?.team ?? []}
            jobs={Object.fromEntries(
              (settings?.team ?? []).map((m) => [
                m.id,
                clients
                  .filter((c) => c.date && c.date >= today && (c.crew ?? []).some((x) => x.memberId === m.id))
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((c) => ({ clientId: c.id, name: coupleName(c, L), date: c.date, dateLabel: plDate(c.date), role: (c.crew ?? []).find((x) => x.memberId === m.id)?.role })),
              ]),
            )}
          />
        ) : tasksTab ? (
          openTasks.length === 0 ? (
            <div className="st-card st-empty">
              <p>{t("Nie masz otwartych zadań.", "You have no open tasks.")}</p>
              <p className="hint-inline">{t("Zadania dodajesz w karcie klienta – są też gotowe „typowe zadania” dla ślubu, filmu i sesji.", "Add tasks on the client page – there are ready-made “typical tasks” for weddings, video and shoots too.")}</p>
            </div>
          ) : (
            <div className="st-list">
              <div className="st-row tk-row head">
                <span>{t("Zadanie", "Task")}</span>
                <span>{t("Zlecenie", "Job")}</span>
                <span>{t("Termin", "Due")}</span>
              </div>
              {openTasks.map((t) => (
                <Link href={`/panel/studio/${t.client.id}`} className={t.due && t.due < today ? "st-row tk-row late" : "st-row tk-row"} key={`${t.client.id}-${t.id}`}>
                  <span>{t.text}</span>
                  <span>
                    {coupleName(t.client, L)}
                    <small>{t.client.date ? plDate(t.client.date) : ""}</small>
                  </span>
                  <span>{t.due ? plDate(t.due) : "–"}</span>
                </Link>
              ))}
            </div>
          )
        ) : invoicesTab && !en ? (
          await (async () => {
            const [list, pc] = await Promise.all([listInvoices(user.id), klient ? getClient(user.id, klient.slice(0, 40)) : Promise.resolve(null)]);
            const inv = settings?.invoices;
            const nip = (inv?.ksef?.nip || settings?.seller?.nip || "").replace(/\D/g, "");
            return (
              <InvoicesBoard
                settings={{ vat: inv?.vat ?? "zw", rate: inv?.rate ?? "23", exemptBasis: inv?.exemptBasis ?? "art. 113 ust. 1 ustawy o VAT", address1: inv?.address1 ?? "", address2: inv?.address2 ?? "", place: inv?.place ?? "" }}
                ksef={inv?.ksef?.on ? { env: inv.ksef.env, nip: inv.ksef.nip, checkedAt: inv.ksef.checkedAt } : null}
                sellerOk={Boolean(settings?.seller?.name && nip.length === 10)}
                invoices={list.map((i) => ({ id: i.id, token: i.token, number: i.number, issueDate: i.issueDate, buyer: i.buyer.name, email: i.buyer.email, total: i.total, mailedAt: i.mailedAt, ksef: i.ksef ? { state: i.ksef.state, ksefNumber: i.ksef.ksefNumber, error: i.ksef.error, env: i.ksef.env } : undefined }))}
                prefill={pc ? { clientId: pc.id, name: coupleName(pc), email: pc.email, line: `${pc.kind}${pc.date ? ` – ${plDate(pc.date)}` : ""}`, price: String(Math.max(0, pc.price)).replace(".", ","), saleDate: pc.date && pc.date <= today ? pc.date : today } : null}
              />
            );
          })()
        ) : vouchersTab ? (
          await (async () => {
            const [shop, vouchers, payout] = await Promise.all([getShop(user.id), listVouchers(user.id), getPayout(user.id).catch(() => null)]);
            return (
              <VouchersBoard
                shopUrl={`${siteUrl()}/bony/${shop.token}`}
                products={shop.products}
                vouchers={vouchers.map((v) => ({ id: v.id, name: v.name, amount: v.amount, code: v.code, token: v.token, buyer: v.buyer, recipient: v.recipient, status: v.status, createdAt: v.createdAt, validUntil: v.validUntil, usedAt: v.usedAt }))}
                payoutOk={Boolean(payout?.account || payout?.blik || payout?.paypal)}
                cur={cur}
              />
            );
          })()
        ) : calTab ? (
          <CalendarView
            clients={clients}
            month={/^\d{4}-\d{2}$/.test(m ?? "") ? m! : today.slice(0, 7)}
            today={today}
            dayLimit={settings?.dayLimit ?? 1}
            calUrl={settings?.calToken ? `${siteUrl()}/api/studio/kalendarz/${settings.calToken}.ics` : null}
            lang={L}
          />
        ) : deliveryTab ? (
          <DeliveryBoard items={toDeliver} done={delivered} disks={[...disks].sort((a, b) => b.freeGb - a.freeGb).map((d) => ({ id: d.id, name: d.name, free: fmtGb(d.freeGb) }))} />
        ) : disksTab ? (
          <DisksBoard disks={disks} clients={clients.map((c) => ({ id: c.id, name: coupleName(c, L), dateLabel: c.date ? plDate(c.date) : "", disk: c.disk ?? "" }))} />
        ) : (
          <>
            <div className="st-tiles">
              <div className="st-tile">
                <b>{clients.filter((c) => c.date.startsWith(year) || c.createdAt.startsWith(year)).length}</b>
                <span>{en ? `clients in ${year}` : `klientów w ${year}`}</span>
              </div>
              <div className="st-tile">
                <b>{signed}</b>
                <span>{t("podpisanych umów", "signed contracts")}</span>
              </div>
              <div className="st-tile">
                <b>{zl(paid, cur)}</b>
                <span>{t("wpłat od klientów", "paid by clients")}</span>
              </div>
              <div className="st-tile">
                <b>{waiting}</b>
                <span>{t("czeka na podpis", "awaiting signature")}</span>
              </div>
            </div>

            {clients.length === 0 ? (
              <div className="st-card st-empty">
                <p>{t("Nie masz jeszcze klientów w Studio.", "You don't have any clients in Studio yet.")}</p>
                <p className="hint-inline">{t("Przygotuj pierwszą umowę – para podpisze ją palcem na telefonie, a Ty zobaczysz tu jej status i wpłaty.", "Prepare your first contract – your clients sign it with a finger on their phone, and you'll see its status and payments here.")}</p>
                <Link href="/panel/studio/nowy" className="st-btn">
                  {t("+ Nowa umowa", "+ New contract")}
                </Link>
              </div>
            ) : (
              <>
                {next && (
                  <div className="st-next">
                    <div className="st-next-when">
                      <span className="st-next-kicker">{t("Najbliższe zlecenie", "Next job")}</span>
                      <b>{daysLabel}</b>
                      <small>{plDate(next.date)}</small>
                    </div>
                    <div className="st-next-main">
                      <h2>
                        <Link href={`/panel/studio/${next.id}`} className="st-stretch">
                          {coupleName(next, L)}
                        </Link>
                      </h2>
                      <p>
                        {next.kind}
                        {next.place ? ` · ${next.place}` : ""}
                        {next.hours ? ` · ${next.hours}` : ""}
                      </p>
                      <div className="st-next-pills">
                        {contractPill(next, t)}
                        {payPill(next, t)}
                        {next.price - paidTotal(next) > 0 && <span className="st-next-left">{t("Do dopłaty", "Balance due")} {zl(Math.round((next.price - paidTotal(next)) * 100) / 100, next.cur)}</span>}
                      </div>
                    </div>
                    {team.length > 0 && (
                      <div className="st-next-crew">
                        <span>{t("Ekipa", "Crew")}</span>
                        {crewCell(next)}
                      </div>
                    )}
                    <span className="st-next-go" aria-hidden="true">›</span>
                  </div>
                )}
                {(rest.length > 0 || past.length > 0) && (
                  <div className="st-list">
                    <div className="st-row st-row-crew head">
                      <span>{next ? t("Kolejne zlecenia", "Upcoming jobs") : t("Klient", "Client")}</span>
                      <span>{t("Data", "Date")}</span>
                      <span>{t("Umowa", "Contract")}</span>
                      <span>{t("Płatności", "Payments")}</span>
                      <span>{t("Ekipa", "Crew")}</span>
                      <span />
                    </div>
                    {rest.map((c) => row(c))}
                    {past.length > 0 && <div className="st-sep">{t("Minione", "Past")}</div>}
                    {past.map((c) => row(c, true))}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

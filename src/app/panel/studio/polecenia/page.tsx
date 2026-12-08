import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed, getSettings } from "@/lib/studio";
import { getUserBrand } from "@/lib/profiles";
import { getWallet } from "@/lib/wallet";
import { getBilling } from "@/lib/billing";
import { siteUrl } from "@/lib/email";
import {
  getPro,
  listLeadIndex,
  busyDates,
  leadOpen,
  inRange,
  distanceKm,
  getLead,
  getChat,
  getFunds,
  LEAD_EVENTS,
  LEAD_SERVICES,
  LEAD_FEE,
  LEAD_REWARD, LEAD_MAX_TAKERS,
  type LeadSummary,
} from "@/lib/leads";
import SetupForm from "./SetupForm";
import LeadsBoard, { type BoardLead } from "./LeadsBoard";
import ProChats, { type ConvItem } from "./ProChats";
import FundsView from "./FundsView";
import RecommendBox from "./RecommendBox";
import "./polecenia.css";

export const dynamic = "force-dynamic";

const TABS = [
  ["zlecenia", "Zlecenia"],
  ["rozmowy", "Rozmowy"],
  ["moje", "Moje polecenia"],
  ["srodki", "Środki z poleceń"],
  ["ustawienia", "Ustawienia"],
] as const;

// Lenslie Polecenia – osobna, „premium” strona w Studio
export default async function Polecenia({ searchParams }: { searchParams: Promise<{ v?: string; l?: string; polec?: string; oplacone?: string }> }) {
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) notFound();
  const sp = await searchParams;
  const pro = await getPro(user.id);
  const v = !pro?.enabled ? "ustawienia" : (TABS.find(([k]) => k === sp.v)?.[0] ?? (sp.polec ? "moje" : "zlecenia"));

  const index = pro?.enabled ? await listLeadIndex() : [];
  const mine = index.filter((x) => x.takers.includes(user.id));
  const funds = pro?.enabled ? await getFunds(user.id) : { balance: 0, history: [] };
  const origin = siteUrl();

  // licznik nieprzeczytanych wiadomości (zakładka „Rozmowy”)
  const convs: ConvItem[] = [];
  if (pro?.enabled && (v === "rozmowy" || v === "zlecenia")) {
    // wszystkie rozmowy wczytujemy równolegle (nie jedna po drugiej)
    const loaded = await Promise.all(mine.slice(0, 40).map((s) => Promise.all([getLead(s.id), getChat(s.id, user.id)])));
    for (const [l, c] of loaded) {
      if (!l) continue;
      const t = l.takers.find((x) => x.uid === user.id);
      const last = c.msgs[c.msgs.length - 1];
      convs.push({
        id: l.id,
        names: l.client.names,
        type: l.event.type,
        date: l.event.date,
        city: l.event.city,
        services: l.event.services,
        budget: l.event.budget,
        note: l.event.note,
        refCity: l.ref.city,
        revealed: Boolean(t?.revealedAt),
        deal: l.deal?.uid ?? null,
        claimed: l.claim?.uid === user.id,
        withdrawn: Boolean(l.withdrawnAt || l.purgedAt),
        unread: c.msgs.filter((m) => m.from === "client" && (!c.proRead || m.at > c.proRead)).length,
        lastAt: last?.at ?? t?.at ?? l.createdAt,
      });
    }
    convs.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  }
  const unread = convs.reduce((s, c) => s + c.unread, 0);

  const head = (
    <nav className="lp-nav">
      <Link href="/panel/studio" className="lp-back">
        ← Studio
      </Link>
      <div className="lp-brand">
        Lenslie <span>POLECENIA</span>
      </div>
      {pro?.enabled && (
        <div className="lp-tabs">
          {TABS.map(([k, label]) => (
            <Link key={k} href={`/panel/studio/polecenia?v=${k}`} className={v === k ? "on" : ""}>
              {label}
              {k === "rozmowy" && unread > 0 && <em>{unread}</em>}
              {k === "srodki" && funds.balance > 0 && <em>{Math.round(funds.balance / 100)} zł</em>}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );

  if (v === "ustawienia") {
    const [st, brand] = await Promise.all([getSettings(user.id).catch(() => null), getUserBrand(user.id).catch(() => null)]);
    return (
      <div className="lp">
        {head}
        <SetupForm
          initial={
            pro ?? {
              name: st?.seller?.name || brand?.studioName || "",
              city: "",
              km: 100,
              events: ["slub", "osiemnastka", "chrzciny", "komunia", "sesja"],
              services: ["zdjecia"],
              notify: true,
              site: "",
            }
          }
          enabled={Boolean(pro?.enabled)}
          accepted={Boolean(pro?.acceptedAt)}
          events={LEAD_EVENTS.map((e) => ({ id: e.id, label: e.label }))}
          services={LEAD_SERVICES.map((s) => ({ id: s.id, label: s.label }))}
          fee={LEAD_FEE}
          reward={LEAD_REWARD}
        />
      </div>
    );
  }
  const me = pro!;

  if (v === "rozmowy") {
    const [wallet, billing] = await Promise.all([getWallet(user.id), getBilling(user.id)]);
    return (
      <div className="lp">
        {head}
        {sp.oplacone && <p className="lp-alert ok">Dziękujemy! Prowizja jest rozliczona – {LEAD_REWARD} zł trafia do fotografa, który polecił Ci klienta.</p>}
        {me.blocked && <p className="lp-alert">Dostęp do nowych zleceń jest wstrzymany, bo klient potwierdził współpracę z Tobą, a prowizja nie została rozliczona. Rozlicz ją poniżej, a dostęp wróci od razu.</p>}
        <ProChats me={user.id} convs={convs} open={sp.l ?? convs[0]?.id ?? null} balance={wallet.balance} billing={billing} fee={LEAD_FEE} reward={LEAD_REWARD} />
      </div>
    );
  }

  if (v === "srodki") {
    return (
      <div className="lp">
        {head}
        <FundsView balance={funds.balance} history={funds.history} />
      </div>
    );
  }

  if (v === "moje") {
    const my = index.filter((x) => x.refUid === user.id);
    return (
      <div className="lp">
        {head}
        <section className="lp-main" style={{ marginTop: 30 }}>
          <div>
            <div className="lp-k">Klienci, których poleciłeś</div>
            {my.length === 0 ? (
              <div className="lp-empty" style={{ marginTop: 16 }}>
                <b>Jeszcze nikogo nie poleciłeś</b>
                Gdy ktoś zapyta o zajęty termin, wyślij mu swój link (obok). Klient sam wpisze dane i wyrazi zgodę. Za każdą podpisaną umowę dostajesz {LEAD_REWARD} zł.
              </div>
            ) : (
              <div className="lp-box" style={{ marginTop: 16 }}>
                {my.map((x) => {
                  const n = x.takers.length;
                  const status = x.dealUid ? `Umowa podpisana · +${LEAD_REWARD} zł` : x.closed ? "Klient wycofał zgłoszenie" : n >= LEAD_MAX_TAKERS ? "Komplet – rozmawiają z klientem" : n ? "Klient rozmawia z fotografami" : "Czekamy na fotografów z wolnym terminem";
                  return (
                    <div className="lp-row lp-myrow" key={x.id}>
                      <span>
                        {LEAD_EVENTS.find((e) => e.id === x.type)?.label} · {fmtDate(x.date)} · {x.city}
                        <small>{status}</small>
                      </span>
                      <b className="lp-takers">
                        <span>
                          {n}
                          <em>/{LEAD_MAX_TAKERS}</em>
                        </span>
                        <small>{n === 1 ? "fotograf odpisał" : "fotografów odpisało"}</small>
                      </b>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <aside className="lp-side">
            <RecommendBox code={me.code} origin={origin} date={sp.polec ?? ""} events={LEAD_EVENTS.map((e) => ({ id: e.id, label: e.label }))} reward={LEAD_REWARD} />
          </aside>
        </section>
      </div>
    );
  }

  // zlecenia
  const busy = await busyDates(user.id).catch(() => new Set<string>());
  const open = index.filter((x) => leadOpen(x) && x.refUid !== user.id);
  const board: BoardLead[] = open.map((x: LeadSummary) => ({
    id: x.id,
    type: x.type,
    date: x.date,
    city: x.city,
    km: distanceKm(me, x),
    services: x.services,
    budget: x.budget,
    note: x.note,
    refCity: x.refCity,
    takers: x.takers.length,
    mine: x.takers.includes(user.id),
    free: !busy.has(x.date),
    near: inRange(me, x),
    fits: !me.events.length || me.events.includes(x.type),
  }));
  const near = board.filter((b) => b.near && b.fits);
  const my = index.filter((x) => x.refUid === user.id);
  return (
    <div className="lp">
      {head}
      <section className="lp-hero">
        <div>
          <div className="lp-k">Lenslie Studio · Polecenia</div>
          <h1>
            Klienci, którym ktoś
            <br />
            musiał <em>odmówić terminu.</em>
          </h1>
          <p className="lp-lead">
            Fotografowie z Lenslie przekazują sobie zapytania na zajęte terminy. Śluby, osiemnastki, chrzciny, komunie i inne wydarzenia – klient sam się na to zgadza. Zgłoś się, porozmawiaj na czacie – płacisz {LEAD_FEE} zł tylko wtedy, gdy podpiszecie umowę.
          </p>
        </div>
        <div className="lp-stats">
          <div className="lp-st">
            <b>{board.length}</b>
            <span>otwartych zleceń w Polsce</span>
          </div>
          <div className="lp-st">
            <b>{near.length}</b>
            <span>w Twoim zasięgu ({me.km ? `${me.km} km` : "cała Polska"})</span>
          </div>
          <div className="lp-st">
            <b>{near.filter((b) => b.free).length}</b>
            <span>pasuje do Twoich wolnych dni</span>
          </div>
        </div>
      </section>
      {me.blocked && <p className="lp-alert">Dostęp do nowych zleceń jest wstrzymany – rozlicz prowizję w zakładce „Rozmowy”.</p>}
      <section className="lp-main">
        <LeadsBoard leads={board} events={LEAD_EVENTS.map((e) => ({ id: e.id, label: e.label, icon: e.icon }))} fee={LEAD_FEE} blocked={Boolean(me.blocked)} />
        <aside className="lp-side">
          <div className="lp-panel">
            <div className="lp-k">Masz zajęty termin?</div>
            <h3>Nie odsyłaj klienta z niczym.</h3>
            <p>Wyślij mu link – klient sam potwierdzi dane i zgodę, a jego zapytanie zobaczą fotografowie z wolnym terminem. Za podpisaną umowę dostajesz {LEAD_REWARD} zł.</p>
            <Link href="/panel/studio/polecenia?v=moje" className="lp-btn light wide">
              + Poleć klienta innym fotografom
            </Link>
          </div>
          <div className="lp-box">
            <h4>Środki z poleceń</h4>
            <div className="lp-amt">{Math.round(funds.balance / 100)} zł</div>
            {funds.history
              .filter((h) => h.type === "earn")
              .slice(0, 3)
              .map((h) => (
                <div className="lp-row" key={h.id}>
                  <span>{h.desc}</span>
                  <b>+{Math.round(h.amount / 100)} zł</b>
                </div>
              ))}
            <div className="lp-two">
              <Link href="/panel/studio/polecenia?v=srodki" className="lp-btn" style={{ textAlign: "center" }}>
                Wypłać
              </Link>
              <Link href="/panel/studio/polecenia?v=srodki" className="lp-btn ghost" style={{ textAlign: "center" }}>
                Użyj w Lenslie
              </Link>
            </div>
          </div>
          <div className="lp-box">
            <h4>Twoje polecenia</h4>
            <div className="lp-row">
              Poleceni klienci <b>{my.length}</b>
            </div>
            <div className="lp-row">
              Znaleźli fotografa <b>{my.filter((x) => x.dealUid).length}</b>
            </div>
            <div className="lp-row">
              Wzięte przez Ciebie <b>{mine.length}</b>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}

function fmtDate(d: string) {
  return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
}

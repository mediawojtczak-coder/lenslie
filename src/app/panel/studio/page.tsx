import Link from "next/link";
import { notFound } from "next/navigation";
import SideLogout from "@/components/SideLogout";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed, listClients, getSettings, coupleName, plDate, zl, paidTotal, type StudioClient } from "@/lib/studio";
import StudioSettingsForm from "./StudioSettingsForm";

export const dynamic = "force-dynamic";

function contractPill(c: StudioClient) {
  if (c.status === "signed") return <span className="st-pill st-ok">Podpisana</span>;
  if (c.status === "sent") return <span className="st-pill st-wait">Wysłana – czeka</span>;
  return <span className="st-pill st-mute">Szkic</span>;
}
function payPill(c: StudioClient) {
  const paid = paidTotal(c);
  if (c.price > 0 && paid >= c.price) return <span className="st-pill st-ok">Opłacone w całości</span>;
  if (c.deposit > 0 && paid >= c.deposit) return <span className="st-pill st-ok">Wpłacono {zl(paid)}</span>;
  if (c.deposit > 0) return <span className={c.status === "signed" ? "st-pill st-wait" : "st-pill st-mute"}>Zadatek {zl(c.deposit)}</span>;
  return <span className="st-pill st-mute">–</span>;
}

// Lenslie Studio: lista klientów fotografa (umowy, wpłaty, galerie)
export default async function Studio({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user } = await getUser();
  if (!user || !studioAllowed(user.email)) notFound();
  const { tab } = await searchParams;
  const [clients, settings] = await Promise.all([listClients(user.id), getSettings(user.id)]);
  const year = String(new Date().getFullYear());
  const signed = clients.filter((c) => c.status === "signed").length;
  const waiting = clients.filter((c) => c.status === "sent").length;
  const paid = clients.reduce((s, c) => s + paidTotal(c), 0);
  const settingsTab = tab === "ustawienia" || !settings?.seller?.name;

  return (
    <div className="app-body">
      <aside className="app-side">
        <Link href="/panel/studio/nowy" className="btn btn-wide">
          + Nowa umowa
        </Link>
        <nav aria-label="Studio">
          <Link href="/panel/studio" className={settingsTab ? "side-link" : "side-link active"}>
            Klienci
          </Link>
          <Link href="/panel/rezerwacje" className="side-link">
            Rezerwacje sesji
          </Link>
          <Link href="/panel/studio?tab=ustawienia" className={settingsTab ? "side-link active" : "side-link"}>
            Dane do umów
          </Link>
        </nav>
        <SideLogout />
      </aside>
      <main className="app-main">
        <div className="app-head">
          <h1>{settingsTab ? "Twoje dane do umów" : "Lenslie Studio"}</h1>
        </div>

        {settingsTab ? (
          <div className="st-card" style={{ maxWidth: 560 }}>
            {!settings?.seller?.name && (
              <p className="hint-inline" style={{ marginTop: 0 }}>
                Zanim wyślesz pierwszą umowę, uzupełnij dane, które pojawią się w umowie jako „Fotograf”. Wpisujesz je tylko raz.
              </p>
            )}
            <StudioSettingsForm seller={settings?.seller ?? { name: "", address: "", nip: "", email: user.email ?? "", phone: "" }} />
          </div>
        ) : (
          <>
            <div className="st-tiles">
              <div className="st-tile">
                <b>{clients.filter((c) => c.date.startsWith(year) || c.createdAt.startsWith(year)).length}</b>
                <span>klientów w {year}</span>
              </div>
              <div className="st-tile">
                <b>{signed}</b>
                <span>podpisanych umów</span>
              </div>
              <div className="st-tile">
                <b>{zl(paid)}</b>
                <span>wpłat od klientów</span>
              </div>
              <div className="st-tile">
                <b>{waiting}</b>
                <span>czeka na podpis</span>
              </div>
            </div>

            {clients.length === 0 ? (
              <div className="st-card st-empty">
                <p>Nie masz jeszcze klientów w Studio.</p>
                <p className="hint-inline">Przygotuj pierwszą umowę – para podpisze ją palcem na telefonie, a Ty zobaczysz tu jej status i wpłaty.</p>
                <Link href="/panel/studio/nowy" className="st-btn">
                  + Nowa umowa
                </Link>
              </div>
            ) : (
              <div className="st-list">
                <div className="st-row head">
                  <span>Klient</span>
                  <span>Data</span>
                  <span>Umowa</span>
                  <span>Płatności</span>
                  <span />
                </div>
                {clients.map((c) => (
                  <Link href={`/panel/studio/${c.id}`} className="st-row" key={c.id}>
                    <span>
                      {coupleName(c)}
                      <small>
                        {c.kind}
                        {c.place ? ` · ${c.place}` : ""}
                      </small>
                    </span>
                    <span>{plDate(c.date)}</span>
                    {contractPill(c)}
                    {payPill(c)}
                    <span aria-hidden="true">›</span>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

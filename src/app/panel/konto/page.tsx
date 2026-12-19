import { redirect } from "next/navigation";
import Link from "next/link";
import { activePro } from "@/lib/pro";
import SideLogout from "@/components/SideLogout";
import { getUser } from "@/lib/supabase/server";
import { logoUrl } from "@/lib/profiles";
import AccountForms from "./AccountForms";
import { getBilling } from "@/lib/billing";
import { getWallet, TOPUPS, TOPUPS_FOREIGN } from "@/lib/wallet";
import { getOrder } from "@/lib/p24";
import WalletCard from "./WalletCard";
import ReferralCard from "./ReferralCard";
import DomainCard from "./DomainCard";
import PayoutCard from "./PayoutCard";
import StripeConnectCard from "./StripeConnectCard";
import { stripeAllowed, cardMode, stripeCurrency } from "@/lib/stripe";
import { refreshConnect, CONNECT_COUNTRIES, SALES_FEE_PERCENT } from "@/lib/stripe-connect";
import { headers } from "next/headers";
import { getPayout } from "@/lib/sales";
import { getDomainByUser, domainActive, DOMAIN_PRICE, vercelEnabled } from "@/lib/domains";
import { getRefUser, REWARD, THRESHOLD } from "@/lib/referrals";
import { siteUrl } from "@/lib/email";
import RefreshSoon from "../galeria/[id]/RefreshSoon";
import { getLang } from "@/lib/lang-server";
import { tr } from "@/lib/lang";
import NewsCard from "./NewsCard";
import PushCard from "./PushCard";
import { freeGalleries } from "@/lib/first-free";

export const dynamic = "force-dynamic";

// Konto fotografa: nazwa studia i logo widoczne w galeriach klientów, zmiana hasła
export default async function Konto({ searchParams }: { searchParams: Promise<{ "nowe-haslo"?: string; platnosc?: string; tab?: string }> }) {
  const sp = await searchParams;
  const TABS = ["saldo", "studio", "faktury", "wplaty", "domena", "polecenia", "powiadomienia", "logowanie"] as const;
  type Tab = (typeof TABS)[number];
  const lang = await getLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const { supabase, user } = await getUser();
  if (!user) redirect("/logowanie");
  // wersja angielska z płatnościami kartą: bez salda w zł i poleceń (nagrody w zł)
  const card = cardMode(user!.email, lang);
  const hidden: Tab[] = [];
  const first: Tab = "saldo";
  const asked: Tab = sp["nowe-haslo"] ? "logowanie" : (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : first;
  const tab: Tab = hidden.includes(asked) ? first : asked;
  // saldo w walucie fotografa (wersja angielska z kartą)
  const walletCur = card ? await stripeCurrency(user!.email, lang).catch(() => null) : null;
  const fwallet = walletCur ? await getWallet(user!.id, walletCur).catch(() => null) : null;
  const { data, error } = await supabase.from("profiles").select("studio_name, logo_key").eq("id", user!.id).maybeSingle();
  const [wallet, billing, refUser] = await Promise.all([
    getWallet(user!.id),
    getBilling(user!.id),
    getRefUser(user!.id).catch(() => null),
  ]);
  const domainRec = await getDomainByUser(user!.id).catch(() => null);
  const payout = await getPayout(user!.id).catch(() => null);
  // Płatności kartą w galeriach angielskich (Stripe Connect) – na razie tylko dla administratora
  const cardOn = tab === "wplaty" && lang === "en" && stripeAllowed(user!.email);
  const connect = cardOn ? await refreshConnect(user!.id).catch(() => null) : null;
  // Kraj firmy: najpierw z danych do faktury, inaczej z lokalizacji (IP) – fotograf może go zmienić
  const ipCountry = cardOn ? (billing?.country ?? (await headers()).get("x-vercel-ip-country") ?? "GB") : "GB";
  const order = sp.platnosc ? await getOrder(sp.platnosc) : null;
  const payment = order && order.ownerId === user!.id ? order : null;
  const profile = (data ?? null) as { studio_name: string | null; logo_key: string | null } | null;

  return (
    <div className="app-body">
      <aside className="app-side">
        <Link href="/panel" className="link-quiet back-link">← {t("Wszystkie galerie", "All galleries")}</Link>
        <nav aria-label={t("Konto", "Account")}>
          {(
            [
              ["saldo", t("Saldo i historia", "Balance & history")],
              ["studio", t("Studio i logo", "Studio & logo")],
              ["faktury", t("Dane do faktury", "Invoice details")],
              ["wplaty", t("Wpłaty od klientów", "Client payments")],
              ["domena", t("Własna domena", "Custom domain")],
              ["polecenia", t("Poleć Lenslie", "Refer a friend")],
              ["powiadomienia", t("Powiadomienia na telefonie", "Phone notifications")],
              ["logowanie", t("Logowanie, hasło i nowości", "Sign-in, password & news")],
            ] as [Tab, string][]
          ).filter(([k]) => !hidden.includes(k)).map(([k, label]) => (
            <Link key={k} href={`/panel/konto?tab=${k}`} className={tab === k ? "side-link active" : "side-link"} aria-current={tab === k ? "page" : undefined}>
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <SideLogout />
      </aside>
      <main className="app-main">
        <div className="settings">
          {payment && payment.status === "paid" && (
            <p className="success-box">{t("Doładowanie przyjęte. Dziękujemy!", "Top-up received. Thank you!")}</p>
          )}
          {payment && payment.status !== "paid" && (
            <p className="warn-inline">
              {t("Czekamy na potwierdzenie płatności od Przelewy24. Strona odświeży się sama.", "Waiting for payment confirmation. The page refreshes by itself.")}
              <RefreshSoon />
            </p>
          )}
          {tab === "saldo" && !walletCur && <WalletCard balance={wallet.balance} history={wallet.history} billing={billing} topups={TOPUPS} />}
          {tab === "saldo" && walletCur && fwallet && (
            <WalletCard balance={fwallet.balance} history={fwallet.history} billing={billing} topups={TOPUPS_FOREIGN} cur={walletCur} />
          )}
          {tab === "wplaty" && cardOn && (
            <StripeConnectCard
              status={connect ? (connect.ready ? "ready" : "pending") : "none"}
              country={ipCountry}
              countries={CONNECT_COUNTRIES}
              fee={SALES_FEE_PERCENT()}
              pro={Boolean(await activePro(user!.id).catch(() => null))}
            />
          )}
          {tab === "wplaty" && <PayoutCard payout={payout} />}
          {tab === "domena" && (vercelEnabled() ? <DomainCard
            rec={domainRec ? { host: domainRec.host, paidUntil: domainRec.paidUntil } : null}
            active={domainActive(domainRec)}
            price={(await activePro(user!.id).catch(() => null)) ? 0 : DOMAIN_PRICE}
            balance={wallet.balance}
            enabled={vercelEnabled()}
          /> : <p className="hint-inline">{t("Własne domeny nie są jeszcze włączone.", "Custom domains are not enabled yet.")}</p>)}
          {tab === "polecenia" && refUser && (
            <ReferralCard
              link={`${siteUrl()}/rejestracja?polecenie=${refUser.code}`}
              invited={refUser.invited}
              reward={REWARD}
              threshold={THRESHOLD}
              galleryMode={card}
              credits={card ? await freeGalleries(user!.id) : 0}
            />
          )}
          {sp["nowe-haslo"] && <p className="warn-inline">{t("Ustaw nowe hasło poniżej.", "Set a new password below.")}</p>}
          {error && (
            <p className="warn-inline">
              {t("Profil nie jest jeszcze gotowy.", "Your profile is not ready yet.")}
            </p>
          )}
          {(tab === "studio" || tab === "faktury" || tab === "logowanie") && <AccountForms
            section={tab === "faktury" ? "billing" : tab === "logowanie" ? "password" : "studio"}
            email={user!.email ?? ""}
            studioName={profile?.studio_name ?? ""}
            logoUrl={await logoUrl(profile?.logo_key)}
            billing={billing}
          />}
          {tab === "powiadomienia" && <PushCard />}
          {tab === "logowanie" && <NewsCard on={Boolean((user!.user_metadata?.marketing as { on?: boolean } | undefined)?.on)} lang={lang === "en" ? "en" : "pl"} />}
        </div>
      </main>
    </div>
  );
}

import { redirect } from "next/navigation";
import PanelVideo from "@/components/PanelVideo";
import { viewerCur, addonLabel, proFromLabel } from "@/lib/viewer-cur";
import Link from "next/link";
import SideLogout from "@/components/SideLogout";
import { getUser } from "@/lib/supabase/server";
import { getLang } from "@/lib/lang-server";
import { tr, money } from "@/lib/lang";
import { listUserGuestEvents, guestActive, GUEST_PRICE, GUEST_LIMIT_GB } from "@/lib/guest-events";
import CreateGuestEvent from "./CreateGuestEvent";
import { freeAddons } from "@/lib/perks";

export const dynamic = "force-dynamic";

// Lista wydarzeń „Zdjęcia od gości”
export default async function Goscie() {
  const { user } = await getUser();
  if (!user) redirect("/logowanie");
  const perks = user ? await freeAddons(user.id).catch(() => false) : false;
  const lang = await getLang();
  const cur = await viewerCur();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const events = await listUserGuestEvents(user!.id).catch(() => []);
  const fmt = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "pl-PL", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="app-body">
      <aside className="app-side">
        <Link href="/panel" className="link-quiet back-link">← {t("Galerie", "Galleries")}</Link>
        <CreateGuestEvent label={t("Nowe wydarzenie", "New event")} className="btn btn-wide" />
        <nav aria-label={t("Zdjęcia od gości", "Guest uploads")}>
          <span className="side-link active">{t("Moje wydarzenia", "My events")}</span>
          <Link href="/panel/goscie/oferta" className="side-link">{t("Oferta i cennik", "Offer & pricing")}</Link>
        </nav>
        <SideLogout />
      </aside>
      <main className="app-main">
        <div className="app-head">
          <h1>{t("Zdjęcia od gości", "Guest uploads")}</h1>
        </div>
        <PanelVideo pair={{ pl: "pl5", en: "en5" }} lang={lang === "en" ? "en" : "pl"} />
        {events.length === 0 ? (
          <div className="empty-state">
            <p>{t("Goście wesela wrzucają swoje zdjęcia z telefonów – po zeskanowaniu kodu QR ze stołu.", "Wedding guests upload their phone photos – after scanning a QR code on the table.")}</p>
            <p className="hint-inline">
              {t(
                `Bez aplikacji i logowania. ${perks ? "Za darmo – masz wykupioną galerię w Lenslie" : `Za darmo po wykupieniu pierwszej galerii w Lenslie (bez galerii ${addonLabel("guests", GUEST_PRICE, lang, cur)})`} za wydarzenie: rok dodawania i oglądania, do ${GUEST_LIMIT_GB} GB zdjęć, kartki z kodem QR do druku.`,
                `No app, no login. ${perks ? "Free – you have a paid Lenslie gallery" : `Free once you buy your first Lenslie gallery (otherwise ${addonLabel("guests", GUEST_PRICE, lang, cur)})`} per event: a year of uploads and viewing, up to ${GUEST_LIMIT_GB} GB, printable QR table cards.`,
              )}
            </p>
            <CreateGuestEvent label={t("Utwórz wydarzenie", "Create an event")} className="btn" />
          </div>
        ) : (
          <ul className="booking-list">
            {events.map((e) => (
              <li key={e.id}>
                <Link href={`/panel/goscie/${e.id}`} className="booking-item">
                  <div>
                    <h2>{e.title}</h2>
                    <p>{e.date ? fmt.format(new Date(`${e.date}T12:00:00Z`)) : t("Bez daty", "No date")}</p>
                  </div>
                  <div className="booking-nums">
                    <span className={guestActive(e) ? "order-status paid" : "order-status"}>
                      {guestActive(e) ? t("Aktywne", "Active") : e.status === "draft" ? t("Do aktywacji", "Not activated") : t("Wygasło", "Expired")}
                    </span>
                    {e.expiresAt && <small>{t("do", "until")} {fmt.format(new Date(e.expiresAt))}</small>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

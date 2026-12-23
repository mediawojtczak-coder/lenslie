import { STUDIO_EN_READY } from "@/lib/studio-kinds";
import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { ogImage } from "@/lib/og";
import { getLang } from "@/lib/lang-server";
import { tr } from "@/lib/lang";
import LangSwitch from "@/components/LangSwitch";
import MenuCloser from "@/components/MenuCloser";
import GoogleTag, { CookieSettings } from "@/components/GoogleTag";
import FunnelBeacon from "@/components/FunnelBeacon";
import SiteAssistant from "@/components/SiteAssistant";
import { sitePublic } from "@/lib/assistant";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    openGraph: { siteName: "Lenslie", type: "website", locale: lang === "en" ? "en_GB" : "pl_PL", images: [ogImage(lang)] },
    twitter: { card: "summary_large_image", images: [ogImage(lang)] },
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  return (
    <>
      <header className="top">
        <Link href="/" className="wordmark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="" width={28} height={28} className="wordmark-ico" />
          Lenslie
        </Link>
        <nav>
          {(lang === "pl" || STUDIO_EN_READY) && <Link href="/studio">Studio</Link>}
          <Link href="/cennik">{t("Cennik", "Pricing")}</Link>
          <Link href="/logowanie">{t("Zaloguj", "Log in")}</Link>
          {process.env.REGISTRATION_OPEN === "1" && (
            <Link href="/rejestracja" className="nav-cta">
              {t("Załóż konto", "Sign up")}
            </Link>
          )}
          <LangSwitch />
        </nav>
        {/* Telefon: jedno menu rozwijane zamiast dwóch wierszy linków */}
        <details className="top-menu">
          <summary aria-label={t("Menu", "Menu")}>
            <span />
            <span />
          </summary>
          <div className="top-menu-panel">
            {(lang === "pl" || STUDIO_EN_READY) && <Link href="/studio">Lenslie Studio</Link>}
            <Link href="/cennik">{t("Cennik", "Pricing")}</Link>
            <Link href="/poradnik">{t("Poradnik", "Guide")}</Link>
            <Link href="/logowanie">{t("Zaloguj", "Log in")}</Link>
            {process.env.REGISTRATION_OPEN === "1" && (
              <Link href="/rejestracja" className="top-menu-cta">
                {t("Załóż darmowe konto", "Create a free account")}
              </Link>
            )}
            <LangSwitch />
          </div>
        </details>
        <MenuCloser />
      </header>
      <main>{children}</main>
      <SiteAssistant on={sitePublic()} />
      <footer className="site-footer">
        <p className="wordmark">Lenslie</p>
        <nav aria-label={t("Stopka", "Footer")}>
          <Link href="/cennik">{t("Cennik", "Pricing")}</Link>
          <Link href="/rejestracja">{t("Załóż konto", "Sign up")}</Link>
          <Link href="/znajdz-siebie">{t("Znajdź siebie", "Find me")}</Link>
          <Link href="/przypomnienie">{t("Przypomnienie dla klienta", "Client reminder")}</Link>
          <Link href="/poradnik">{t("Poradnik", "Guide")}</Link>
          <a href={lang === "en" ? "https://pick.lenslie.com/en" : "https://pick.lenslie.com/"}>{t("Program do selekcji zdjęć", "Photo culling app")}</a>
          <a href={lang === "en" ? "https://pick.lenslie.com/en/styl" : "https://pick.lenslie.com/styl"}>{t("Wtyczka Lightroom AI", "AI Lightroom plug-in")}</a>
          {lang === "pl" && <a href="https://pick.lenslie.com/program-do-selekcji-zdjec-slubnych">Selekcja zdjęć ślubnych</a>}
          <Link href="/galeria-online-dla-fotografa">{t("Galeria online dla fotografa", "Client photo gallery")}</Link>
          {(lang === "pl" || STUDIO_EN_READY) && <Link href="/studio">Lenslie Studio</Link>}
          {lang === "pl" && <Link href="/odbitki">Odbitki 10×15</Link>}
          <Link href="/alternatywa-pixieset">{t("Alternatywa dla Pixieset", "Pixieset alternative")}</Link>
          {lang === "pl" && <Link href="/alternatywa-zalamo">Alternatywa dla Zalamo</Link>}
          {lang === "pl" && <Link href="/alternatywa-photonesto">Alternatywa dla Photonesto</Link>}
          {lang === "pl" && <Link href="/alternatywa-pic-time">Alternatywa dla Pic-Time</Link>}
          <a href={lang === "en" ? "https://www.youtube.com/@Lenslie-en" : "https://www.youtube.com/@platformalenslie"} target="_blank" rel="noopener">
            {t("Filmy na YouTube", "YouTube tutorials")}
          </a>
          <Link href="/regulamin">{t("Regulamin", "Terms of service")}</Link>
          <Link href="/polityka-prywatnosci">{t("Polityka prywatności", "Privacy policy")}</Link>
          <CookieSettings label={t("Ustawienia cookie", "Cookie settings")} />
        </nav>
        <p className="site-copy">© {new Date().getFullYear()} Lenslie. {t("Galerie zdjęć dla fotografów.", "Photo galleries for photographers.")}</p>
      </footer>
      <GoogleTag clarity />
      <FunnelBeacon />
    </>
  );
}
